// Teste de ponta a ponta da Agenda de Reparos contra os emuladores do Firebase.
// Rode com: npm run testar (dentro de dev/). Capturas de tela vão para dev/saida/.
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path");

const RAIZ = path.resolve(__dirname, "../..");                       // pasta do app
const SDK = path.dirname(require.resolve("firebase/package.json")); // SDK servido no lugar do gstatic
const SAIDA = path.resolve(__dirname, "../saida"); fs.mkdirSync(SAIDA, { recursive: true });
const PROJ = "demo-reparos", AUTH = "http://127.0.0.1:9099", FS = "http://127.0.0.1:8080";
const DEV = "http://localhost:8123/", PROD = "https://teste.github.io/app/";
const EMAIL = "dono@exemplo.com", SENHA = "SenhaInicial-123", NOVA = "SenhaNova-456";
const F1 = "frase chave de teste 1", F2 = "frase depois de esquecer";
const CFG = `window.APP_CONFIG={firebase:{apiKey:"fake-key",authDomain:"${PROJ}.firebaseapp.com",projectId:"${PROJ}",appId:"1:1:web:1"},emulador:true};`;
const TIPOS = { ".html": "text/html", ".js": "text/javascript", ".png": "image/png", ".webmanifest": "application/manifest+json" };

let falhas = 0;
const ok = (cond, msg) => { console.log((cond ? "✓ " : "✗ ") + msg); if (!cond) falhas++ };
const espera = ms => new Promise(r => setTimeout(r, ms));
const post = (u, b, h = {}) => fetch(u, { method: "POST", headers: { "content-type": "application/json", ...h }, body: JSON.stringify(b) }).then(r => r.json());
const bancoBruto = async col => JSON.stringify(await (await fetch(`${FS}/v1/projects/${PROJ}/databases/(default)/documents/${col}`, { headers: { Authorization: "Bearer owner" } })).json());

async function contexto(b) {
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, acceptDownloads: true });
  await c.route("https://www.gstatic.com/firebasejs/**", r => r.fulfill({ body: fs.readFileSync(path.join(SDK, path.basename(new URL(r.request().url()).pathname))), contentType: "text/javascript" }));
  for (const base of [DEV, PROD]) await c.route(base + "**", r => {
    let p = new URL(r.request().url()).pathname.replace(new URL(base).pathname, "/"); if (p === "/") p = "/index.html";
    if (p === "/config.js") return r.fulfill({ body: CFG, contentType: "text/javascript" });
    const f = path.join(RAIZ, p); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: "" });
    r.fulfill({ body: fs.readFileSync(f), contentType: TIPOS[path.extname(f)] || "text/plain" });
  });
  return c;
}
async function entrar(p, base, email, senha) { await p.goto(base); await p.waitForSelector("#v-login:not([hidden])"); await p.fill("#lEmail", email); await p.fill("#lSenha", senha); await p.click("#lOk") }

(async () => {
  // usuários de teste e regras com o UID real
  const dono = await post(`${AUTH}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=fake`, { email: EMAIL, password: SENHA, returnSecureToken: true });
  await post(`${AUTH}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=fake`, { email: "intruso@exemplo.com", password: "Intruso-123", returnSecureToken: true });
  fs.writeFileSync(path.resolve(__dirname, "../regras-teste.rules"), fs.readFileSync(path.join(RAIZ, "firestore.rules"), "utf8").replaceAll("COLE_AQUI_O_UID", dono.localId));
  await espera(3000); // o emulador recarrega as regras sozinho

  // o Chromium bloqueia páginas "de fora" falando com 127.0.0.1; os emuladores precisam disso
  const b = await chromium.launch({ args: ["--disable-features=BlockInsecurePrivateNetworkRequests,PrivateNetworkAccessSendPreflights,PrivateNetworkAccessRespectPreflightResults,LocalNetworkAccessChecks"] });
  globalThis.__b = b; const erros = [];
  let c = await contexto(b), p = await c.newPage(); p.on("pageerror", e => erros.push(e.message));

  // 1. ambiente de desenvolvimento e acesso negado
  await p.goto(DEV); await p.waitForSelector("#v-login:not([hidden])");
  ok(await p.isVisible("#envbar") && !(await p.isVisible("#lEsqueci")), "dev: faixa de desenvolvimento visível e sem 'Esqueceu a senha'");
  await entrar(p, DEV, "intruso@exemplo.com", "Intruso-123");
  await p.waitForFunction(() => /permissão/.test(document.querySelector("#lErr").textContent), null, { timeout: 15000 });
  ok(await p.isVisible("#v-login"), "usuário sem permissão é barrado pelas regras"); await espera(1500);

  // 2. primeiro acesso: frase-chave, código de recuperação, troca de senha
  await entrar(p, DEV, EMAIL, SENHA); await p.waitForSelector("#cf-criar:not([hidden])", { timeout: 15000 });
  await p.fill("#cfNova", F1); await p.fill("#cfNova2", F1); await p.click("#cfBtnCriar");
  await p.waitForSelector("#cf-codigo:not([hidden])", { timeout: 30000 });
  const CODIGO = await p.textContent("#cfCodigo"); ok(/^([A-Z0-9]{4}-){7}[A-Z0-9]{4}$/.test(CODIGO), "código de recuperação gerado");
  await p.check("#cfGuardei"); await p.click("#cfContinuar");
  await p.waitForSelector("#avisoSenha:not([hidden])", { timeout: 15000 });
  ok(await p.isVisible("#v-painel") && !(await p.isVisible("#dlgConta.open")), "app abre no Painel, sem janela por cima");
  ok(true, "aviso discreto da senha inicial aparece no topo");
  await p.click("#avTrocar"); await p.waitForSelector("#dlgConta.open");
  await p.fill("#sAtual", SENHA); await p.fill("#sNova", NOVA); await p.fill("#sNova2", NOVA); await p.click("#sBtn");
  await p.waitForFunction(() => document.querySelector("#sOk").textContent || document.querySelector("#sErr").textContent, null, { timeout: 20000 });
  ok(!!(await p.textContent("#sOk")), "senha trocada " + await p.textContent("#sErr"));
  await p.click("#dlgConta [data-close]");
  await espera(800); ok(await p.isHidden("#avisoSenha"), "aviso some depois de trocar a senha");
  // "Já troquei" (senha trocada fora do app): apaga o registro, recarrega, dispensa e confere que não volta
  await fetch(`${FS}/v1/projects/${PROJ}/databases/(default)/documents/config/conta`, { method: "DELETE", headers: { Authorization: "Bearer owner" } });
  await p.reload(); await p.waitForSelector("#avisoSenha:not([hidden])", { timeout: 15000 });
  ok(!(await p.isVisible("#dlgConta.open")), "sem registro de troca, o app continua abrindo no Painel (só o aviso)");
  await p.click("#avJa"); await espera(800); await p.reload(); await p.waitForSelector("#v-app:not([hidden])"); await espera(2500);
  ok(await p.isHidden("#avisoSenha"), "'Já troquei' esconde o aviso de vez");

  // 3. catálogo, cliente novo, cliente recorrente, criptografia no banco
  await p.goto(DEV + "#reparos"); await p.waitForSelector("#exemplos"); await p.click("#exemplos"); await espera(800);
  await p.click("#novoAt"); await p.click('[data-cm="novo"]'); await p.waitForFunction(() => document.activeElement?.id === "a_novoNome"); await p.fill("#a_novoNome", "Joana Prado"); await p.fill("#a_novoTel", "(11) 95555-4444");
  await p.fill("#a_apto", "77"); await p.selectOption("#a_add", { index: 1 }); await p.fill("#a_dataHora", "2030-01-10T09:00");
  const reparo1 = (await p.$eval("#a_itens .item span", e => e.firstChild.textContent)).trim();
  const assunto = new URL(await p.getAttribute("#a_cal a.btn.blue", "href")).searchParams.get("subject");
  ok(assunto === `${reparo1} – Joana Prado`, `título do evento no Outlook = "reparo – cliente" (${assunto})`);
  await p.click("#a_ok"); await espera(1000);
  await p.click("#novoAt"); await p.fill("#a_busca", "Joana"); await p.click("#a_picks .pick"); await p.fill("#a_apto", "77"); await p.click("#a_ok"); await espera(1000);
  await p.goto(DEV + "#atendimentos"); await p.waitForSelector(".ticket");
  const tags = await p.$$eval(".ticket .tag.novo, .ticket .tag.ret", t => t.map(x => x.textContent));
  ok(tags.includes("Cliente novo") && tags.some(t => t.startsWith("Retorno")), "atendimentos marcados como cliente novo / retorno");
  const bruto = (await bancoBruto("clientes")) + (await bancoBruto("atendimentos"));
  ok(!/Joana|95555/.test(bruto) && bruto.includes('"p"'), "dados pessoais gravados criptografados no banco");
  await p.goto(DEV + "#painel"); await p.waitForTimeout(800);
  ok((await p.textContent("#dash")).includes("Taxa de retorno"), "painel mostra a métrica de clientes novos x recorrentes");
  await p.screenshot({ path: path.join(SAIDA, "painel.png"), fullPage: true });

  // 4. backup criptografado
  await p.click("#conta"); const [dl] = await Promise.all([p.waitForEvent("download"), p.click("#backup")]);
  const bk = fs.readFileSync(await dl.path(), "utf8"); ok(JSON.parse(bk).cifrado && !/Joana/.test(bk), "backup sai criptografado");

  // 5. sair, entrar com a senha nova, recuperar os dados com o código
  await p.click("#sair"); await espera(1500);
  await entrar(p, DEV, EMAIL, NOVA); await p.waitForSelector("#cf-abrir:not([hidden])", { timeout: 15000 }); ok(true, "depois de sair, pede a frase-chave");
  await p.fill("#cfFrase", "frase errada qualquer"); await p.click("#cfBtnAbrir");
  await p.waitForFunction(() => document.querySelector("#cfErrAbrir").textContent, null, { timeout: 30000 }); ok(true, "frase errada recusada");
  await p.click("#cfEsqueci"); await p.fill("#cfRec", CODIGO); await p.fill("#cfRecNova", F2); await p.fill("#cfRecNova2", F2); await p.click("#cfBtnRec");
  await p.waitForSelector("#v-app:not([hidden])", { timeout: 30000 });
  await p.goto(DEV + "#clientes"); await espera(1000); ok((await p.textContent("#tabCli")).includes("Joana Prado"), "código de recuperação devolve o acesso aos dados");
  await c.close();

  // 6. produção: 'Esqueceu a senha' aparece e envia o e-mail
  c = await contexto(b); p = await c.newPage(); p.on("pageerror", e => erros.push(e.message));
  await p.goto(PROD); await p.waitForSelector("#v-login:not([hidden])");
  ok(!(await p.isVisible("#envbar")) && await p.isVisible("#lEsqueci"), "produção: sem faixa e com 'Esqueceu a senha'");
  await p.click("#lEsqueci"); await p.fill("#rEmail", EMAIL); await p.click("#rBtn");
  await p.waitForFunction(() => document.querySelector("#rOk").textContent, null, { timeout: 15000 });
  const oob = await (await fetch(`${AUTH}/emulator/v1/projects/${PROJ}/oobCodes`)).json();
  ok(oob.oobCodes.some(o => o.requestType === "PASSWORD_RESET" && o.email === EMAIL), "e-mail de redefinição de senha gerado");

  ok(erros.length === 0, "nenhum erro de JavaScript" + (erros.length ? ": " + erros.join(" | ") : ""));
  await b.close();
  console.log(falhas ? `\n${falhas} verificação(ões) falharam.` : "\nTodos os testes passaram.");
  process.exit(falhas ? 1 : 0);
})().catch(async e => { console.error("FALHOU:", e.message); try { for (const pg of (globalThis.__b?.contexts() || []).flatMap(c => c.pages())) console.error("  telas:", await pg.evaluate(() => ["loading","login","cofre","app"].filter(v => !document.querySelector("#v-" + v).hidden).join(","), ), await pg.evaluate(() => document.querySelector("#v-loading").textContent + " | " + document.querySelector("#lErr").textContent)) } catch (x) {} process.exit(1) });
