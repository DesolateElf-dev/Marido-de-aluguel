// Agenda de Reparos — versão independente (GitHub Pages + Firebase, plano gratuito)
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getAuth, onAuthStateChanged, signInWithEmailAndPassword, signOut, sendPasswordResetEmail,
  updatePassword, reauthenticateWithCredential, EmailAuthProvider, connectAuthEmulator } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager, collection, doc,
  onSnapshot, setDoc, deleteDoc, connectFirestoreEmulator } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

// Versão do app: siga o CHANGELOG.md e crie a tag vX.Y.Z no GitHub a cada publicação
const APP_VERSAO = "1.1.0";

const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
// põe o cursor num campo depois que a tela aparece, mas nunca "rouba" o cursor de quem já começou a digitar
const digitando = () => { const a = document.activeElement; return !!a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) };
const focarDepois = (alvo, ms = 30) => setTimeout(() => { if (!digitando()) (typeof alvo === "function" ? alvo() : alvo)?.focus() }, ms);
const CFG = window.APP_CONFIG || {};

/* ---------- ambiente ---------- */
const host = location.hostname;
const PROD = host.endsWith(".github.io") || (!!CFG.dominioProducao && host === CFG.dominioProducao);
$("#envbar").hidden = PROD;
$("#lEsqueci").hidden = !PROD; // "Esqueceu a senha" só no ambiente produtivo

/* ---------- paletas (todas escuras) ---------- */
const PALETAS = [
  ["cobalto", "Cobalto", ["#0d1219", "#2350d6", "#ffc81e"]],
  ["cobre", "Cobre", ["#130f0d", "#b4532a", "#5fd0bd"]],
  ["petroleo", "Petróleo", ["#0a1414", "#0f7676", "#f2c14e"]],
  ["grafite", "Grafite & lima", ["#111111", "#333333", "#c6f432"]],
];
function setPaleta(p) {
  if (!PALETAS.some(x => x[0] === p)) p = "cobalto";
  document.documentElement.dataset.paleta = p;
  try { localStorage.setItem("ar-paleta", p) } catch (e) {}
  const m = document.querySelector('meta[name=theme-color]');
  if (m) m.content = getComputedStyle(document.documentElement).getPropertyValue("--pri").trim();
  $$(".sw").forEach(b => { b.classList.toggle("on", b.dataset.p === p); b.setAttribute("aria-pressed", b.dataset.p === p) });
}
$("#versao").textContent = "Versão " + APP_VERSAO;
$("#sws").innerHTML = PALETAS.map(([k, l, c]) => `<button type="button" class="sw" data-p="${k}"><i>${c.map(x => `<b style="background:${x}"></b>`).join("")}</i>${l}</button>`).join("");
$("#sws").addEventListener("click", e => { const b = e.target.closest(".sw"); if (b) { setPaleta(b.dataset.p); savePref() } });
setPaleta(document.documentElement.dataset.paleta);

/* ---------- utilidades ---------- */
const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const num = v => { const n = parseFloat(String(v ?? "").replace(",", ".")); return isFinite(n) ? n : 0 };
const brl = n => (Number(n) || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const pad = n => String(n).padStart(2, "0");
const localStr = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
const nowStr = () => localStr(new Date());
const pdate = s => s ? new Date(s) : null;
const fdt = s => { const d = pdate(s); return d && !isNaN(d) ? d.toLocaleString("pt-BR", { weekday: "short", day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }) : "" };
const fdur = ms => { if (!(ms > 0)) return ""; const m = Math.round(ms / 60000), h = Math.floor(m / 60); return h ? `${h}h ${pad(m % 60)}min` : `${m} min` };
new MutationObserver(() => { for (const c of document.querySelectorAll(".stack td:not([data-l])")) { let i = 0, p = c; while (p = p.previousElementSibling) i += p.colSpan; c.dataset.l = c.closest("table").rows[0].cells[i]?.textContent || "" } }).observe(document.body, { childList: true, subtree: true });

const ETAPAS = [["contato", "Primeiro contato", "via WhatsApp"], ["precificado", "Precificado", "orçamento enviado"], ["agendado", "Agendado", "data e hora marcadas"], ["iniciado", "Iniciado", "começo do reparo"], ["finalizado", "Finalizado", "fim do reparo"]];
const MOTIVOS = ["Cliente desistiu", "Achou caro", "Sem resposta", "Fora do meu tipo de serviço", "Não conseguimos conciliar horário"];
const TEG = "Teg - Apto";
const COLS = { atendimentos: "at", reparos: "rp", clientes: "cl" };
let S = { at: [], rp: [], cl: [], dash: null }, ready = false, view = "painel", filtro = "todos", editingDash = false;

/* ---------- regras de negócio ---------- */
const precoRp = r => (num(r.horas) * num(r.custoHora) + num(r.materiais)) * (1 + num(r.lucro) / 100) + num(r.deslocamento);
function calc(a) {
  let mo = 0, mat = 0, luc = 0, h = 0;
  for (const i of a.itens || []) { const q = num(i.qtd) || 1, b = q * (num(i.horas) * num(i.custoHora) + num(i.materiais)); mo += q * num(i.horas) * num(i.custoHora); mat += q * num(i.materiais); luc += b * num(i.lucro) / 100; h += q * num(i.horas) }
  const desl = num(a.deslocamento), sug = mo + mat + luc + desl;
  return { mo, mat, luc, desl, sug, horas: h, final: a.valorFinal != null && a.valorFinal !== "" ? num(a.valorFinal) : sug };
}
const deslAuto = a => a.local === "teg" ? 0 : Math.max(0, ...(a.itens || []).map(i => num(i.deslocamento)));
const etapaIdx = a => { let k = -1; ETAPAS.forEach(([e], i) => { if (a.etapas?.[e]) k = i }); return k };
const status = a => a.fracassado ? "fracassado" : (ETAPAS[etapaIdx(a)]?.[0] || "contato");
const duracao = a => { const i = pdate(a.etapas?.iniciado), f = pdate(a.etapas?.finalizado); return i && f ? f - i : 0 };
const ondeTxt = a => a.local === "teg" ? `${TEG} ${a.apto || ""}`.trim() : (a.endereco || "Endereço não informado");
const digits = s => String(s || "").replace(/\D/g, "");
const cliOf = a => a && a.clienteId ? S.cl.find(c => c.id === a.clienteId) : null;
const nomeCli = a => cliOf(a)?.nome || a.cliente || "Sem nome";
const telCli = a => cliOf(a)?.telefone || a.whats || "";
// chave do cliente: o cadastro, ou (atendimentos antigos) telefone/nome digitados
const chaveCli = a => a.clienteId || ("legado:" + (digits(a.whats).length >= 8 ? digits(a.whats) : String(a.cliente || "").trim().toLowerCase()));
const ordemAt = a => (pdate(a.dataHora || a.etapas?.contato) || new Date(a.criadoEm || 0)).getTime();
// histórico por cliente: atendimentos que não fracassaram, em ordem cronológica
function historico() { const m = {}; for (const a of S.at) if (!a.fracassado) (m[chaveCli(a)] = m[chaveCli(a)] || []).push(a); for (const k in m) m[k].sort((x, y) => ordemAt(x) - ordemAt(y)); return m }
const seqCli = (a, H) => (H[chaveCli(a)] || []).indexOf(a) + 1; // 1 = cliente novo, 2+ = retorno, 0 = fracassado
const waLink = t => { let d = digits(t); if (d.length < 10) return ""; if (d.length <= 11) d = "55" + d; return "https://wa.me/" + d };
function achaDup(nome, tel, ignorarId) { const d = digits(tel), n = String(nome || "").trim().toLowerCase(); return S.cl.find(c => c.id !== ignorarId && ((d.length >= 8 && digits(c.telefone) === d) || (n && String(c.nome).trim().toLowerCase() === n))) }
const refData = a => pdate(a.etapas?.finalizado || a.dataHora || a.etapas?.contato) || new Date(a.criadoEm || 0);

/* ---------- Firebase ---------- */
const configurado = CFG.firebase && CFG.firebase.apiKey && !/COLE/.test(CFG.firebase.apiKey);
let auth = null, fs = null, unsubs = [];
if (configurado) {
  const app = initializeApp(CFG.firebase);
  auth = getAuth(app); auth.languageCode = "pt-BR";
  if (CFG.emulador) {
    connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
    fs = initializeFirestore(app, {});
    connectFirestoreEmulator(fs, "127.0.0.1", 8080);
  } else {
    let cache; try { cache = persistentLocalCache({ tabManager: persistentMultipleTabManager() }) } catch (e) {}
    fs = initializeFirestore(app, cache ? { localCache: cache } : {});
  }
} else {
  $("#v-loading").innerHTML = '<div style="max-width:440px;padding:20px;text-align:center"><h2 style="font-size:30px;color:var(--ink)">Falta configurar o Firebase</h2><p>Preencha o arquivo <b>config.js</b> com os dados do seu projeto Firebase (veja o README).</p></div>';
}
/* ---------- criptografia dos dados dos clientes (Web Crypto, AES-256-GCM) ----------
   Uma chave de dados aleatória cifra os campos pessoais antes de irem para o Firebase.
   Ela fica guardada em config/cofre "embrulhada" duas vezes: pela frase-chave e pelo código de recuperação.
   No aparelho, a chave fica no IndexedDB como CryptoKey não exportável. */
const te = new TextEncoder(), td = new TextDecoder();
const ITER = 600000, ITER_REC = 150000;
const SENS = { clientes: ["nome", "telefone", "obs"], atendimentos: ["cliente", "whats", "apto", "endereco", "obs", "motivo"] };
const rand = n => crypto.getRandomValues(new Uint8Array(n));
const b64 = buf => { const u = new Uint8Array(buf); let s = ""; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s) };
const ub64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const CODE_ABC = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const genCode = () => Array.from(rand(32), b => CODE_ABC[b & 31]).join("").match(/.{4}/g).join("-");
const normCode = c => String(c || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
async function kdf(secret, salt, iter) {
  const base = await crypto.subtle.importKey("raw", te.encode(secret), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey({ name: "PBKDF2", salt, iterations: iter, hash: "SHA-256" }, base, { name: "AES-GCM", length: 256 }, false, ["wrapKey", "unwrapKey"]);
}
async function wrapK(dk, kek) { const iv = rand(12); return { iv: b64(iv), ct: b64(await crypto.subtle.wrapKey("raw", dk, kek, { name: "AES-GCM", iv })) } }
const unwrapK = (w, kek, ext) => crypto.subtle.unwrapKey("raw", ub64(w.ct), kek, { name: "AES-GCM", iv: ub64(w.iv) }, { name: "AES-GCM", length: 256 }, ext, ["encrypt", "decrypt"]);
async function encStr(key, str) { const iv = rand(12); return "v1:" + b64(iv) + ":" + b64(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, te.encode(str))) }
async function decStr(key, s) { const [, iv, ct] = String(s).split(":"); return td.decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: ub64(iv) }, key, ub64(ct))) }
async function naoExportavel(k) { return crypto.subtle.importKey("raw", await crypto.subtle.exportKey("raw", k), { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]) }
const idbOpen = () => new Promise((res, rej) => { const q = indexedDB.open("ar-cofre", 1); q.onupgradeneeded = () => q.result.createObjectStore("k"); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error) });
async function idb(mode, k, v) {
  try { const d = await idbOpen(); return await new Promise((res, rej) => { const st = d.transaction("k", mode === "get" ? "readonly" : "readwrite").objectStore("k"); const q = mode === "get" ? st.get(k) : mode === "set" ? st.put(v, k) : st.delete(k); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error) }) }
  catch (e) { return undefined }
}
let KEY = null, COFRE = null, cofreUnsub = null, etapaCodigo = false, appIniciado = false;
const decCache = new Map();
async function verificaChave(k, c) { try { return (await decStr(k, c.check)) === "ok" } catch (e) { return false } }
async function selar(col, obj) {
  const o = JSON.parse(JSON.stringify(obj)), f = SENS[col]; if (!f) return o;
  if (!KEY) throw { code: "cofre-trancado" };
  const pv = {}; for (const k of f) if (k in o) { pv[k] = o[k]; delete o[k] }
  o.p = await encStr(KEY, JSON.stringify(pv)); return o;
}
async function abrirDoc(raw) {
  if (!raw.p) return raw;
  const { p, ...o } = raw;
  let pv = decCache.get(p);
  if (!pv) { try { pv = JSON.parse(await decStr(KEY, p)); decCache.set(p, pv) } catch (e) { return { ...o, _ilegivel: true } } }
  return { ...o, ...pv };
}
const note = t => { const n = $("#note"); n.textContent = t || ""; n.hidden = !t };

async function put(col, obj) {
  obj.atualizadoEm = Date.now();
  const arr = S[COLS[col]], i = arr.findIndex(x => x.id === obj.id); i < 0 ? arr.push(obj) : arr[i] = obj;
  renderAll();
  try { await setDoc(doc(fs, col, obj.id), await selar(col, obj)) }
  catch (e) { toast("Não foi possível salvar (" + (e.code || "erro") + "). Tente de novo.") }
}
async function del(col, id) {
  S[COLS[col]] = S[COLS[col]].filter(x => x.id !== id); renderAll();
  try { await deleteDoc(doc(fs, col, id)) } catch (e) { toast("Não foi possível excluir (" + (e.code || "erro") + ").") }
}
const saveDash = () => setDoc(doc(fs, "config", "painel"), S.dash).catch(() => {});
function savePref() { if (fs && auth?.currentUser) setDoc(doc(fs, "config", "preferencias"), { paleta: document.documentElement.dataset.paleta }).catch(() => {}) }

function startData() {
  ready = false; let pend = Object.keys(COLS).length, negado = false;
  const t = setTimeout(() => note("Ainda carregando seus dados… se demorar, confira a internet. O que você salvar fica guardado e sincroniza depois."), 10000);
  const got = m => { if (!m.fromCache && --pend <= 0) { clearTimeout(t); note("") } };
  const fail = e => {
    clearTimeout(t);
    if (e.code === "permission-denied" && !negado) { negado = true; sair("Este usuário não tem permissão para acessar os dados.", auth.currentUser?.uid) }
    else if (!negado) note("Não foi possível ler os dados agora (" + (e.code || "erro") + ").");
  };
  for (const col of Object.keys(COLS)) {
    let seq = 0, migrado = false;
    unsubs.push(onSnapshot(collection(fs, col), { includeMetadataChanges: false }, async s => {
      const my = ++seq, raws = s.docs.map(d => ({ ...d.data(), id: d.id }));
      const docs = await Promise.all(raws.map(abrirDoc)); if (my !== seq) return;
      S[COLS[col]] = docs; ready = true; got(s.metadata); renderAll();
      const ileg = docs.filter(d => d._ilegivel).length;
      if (ileg) note(`${ileg} registro(s) não puderam ser lidos com a chave deste aparelho.`);
      if (!migrado && !s.metadata.fromCache && SENS[col]) { // dados gravados antes da criptografia: cifra agora
        migrado = true;
        for (const raw of raws) if (!raw.p && SENS[col].some(k => raw[k])) await setDoc(doc(fs, col, raw.id), await selar(col, raw)).catch(() => {});
      }
    }, fail));
  }
  unsubs.push(onSnapshot(doc(fs, "config", "painel"), s => { if (s.exists()) S.dash = { ...s.data() }; if (view === "painel" && ready) renderDash() }, fail));
  unsubs.push(onSnapshot(doc(fs, "config", "preferencias"), s => { if (s.exists() && s.data().paleta) setPaleta(s.data().paleta) }, fail));
  unsubs.push(onSnapshot(doc(fs, "config", "conta"), s => {
    // lembrete discreto no topo (nunca abre janela por cima da tela inicial)
    if (s.metadata.fromCache && !s.exists()) return;
    $("#avisoSenha").hidden = !!(s.exists() && s.data().senhaTrocada);
  }, fail));
}
function stopData() { unsubs.forEach(u => u()); unsubs = []; $("#avisoSenha").hidden = true; S = { at: [], rp: [], cl: [], dash: null }; ready = false }

/* ---------- autenticação ---------- */
const msgAuth = e => ({
  "auth/invalid-credential": "E-mail ou senha incorretos.", "auth/wrong-password": "Senha incorreta.", "auth/user-not-found": "E-mail ou senha incorretos.",
  "auth/invalid-email": "E-mail inválido.", "auth/too-many-requests": "Muitas tentativas. Aguarde alguns minutos e tente de novo.",
  "auth/network-request-failed": "Sem conexão com a internet.", "auth/weak-password": "Senha fraca: use pelo menos 8 caracteres.",
  "auth/requires-recent-login": "Por segurança, saia e entre de novo antes de trocar a senha.", "auth/user-disabled": "Este acesso foi desativado.",
  "auth/missing-password": "Informe a senha."
}[e.code] || "Algo deu errado (" + (e.code || e.message) + ").");

function show(v) { for (const k of ["loading", "login", "cofre", "app"]) $("#v-" + k).hidden = k !== v }
if (auth) onAuthStateChanged(auth, u => {
  stopData(); cofreUnsub?.(); cofreUnsub = null; KEY = null; COFRE = null; appIniciado = false; etapaCodigo = false; decCache.clear();
  if (u) {
    $("#ctEmail").textContent = u.email; $("#ctUser").value = u.email; show("loading");
    cofreUnsub = onSnapshot(doc(fs, "config", "cofre"), s => {
      if (s.metadata.fromCache && !s.exists()) return; // espera o servidor confirmar que não existe
      COFRE = s.exists() ? s.data() : null; gate();
    }, e => { if (e.code === "permission-denied") sair("Este usuário não tem permissão para acessar os dados.", u.uid); else $("#v-loading").textContent = "Não foi possível conectar (" + (e.code || "erro") + ")." });
  } else { show("login"); fecharTodos(); focarDepois($("#lEmail")) }
});
async function gate() {
  if (etapaCodigo) return;
  if (!COFRE) return cofreModo("criar");
  if (KEY && await verificaChave(KEY, COFRE)) return entrarApp();
  const k = await idb("get", auth.currentUser.uid);
  if (k && await verificaChave(k, COFRE)) { KEY = k; return entrarApp() }
  if (k) await idb("del", auth.currentUser.uid);
  KEY = null; if (appIniciado) { stopData(); appIniciado = false }
  cofreModo("abrir");
}
function entrarApp() { if (appIniciado) return; appIniciado = true; fecharTodos(); show("app"); startData(); go() }
function cofreModo(m) {
  show("cofre"); for (const k of ["criar", "codigo", "abrir", "recuperar"]) $("#cf-" + k).hidden = k !== m;
  $$("#v-cofre .err").forEach(e => e.textContent = "");
  focarDepois(() => $(`#cf-${m} input`));
}
function validaFrase(a, b) { if (a.length < 10) return "A frase-chave precisa ter pelo menos 10 caracteres."; if (a !== b) return "As duas frases não são iguais."; return "" }
async function ocupado(btn, fn) { const t = btn.textContent; btn.disabled = true; btn.textContent = "Aguarde…"; try { await fn() } finally { btn.disabled = false; btn.textContent = t } }
$("#cf-criar").addEventListener("submit", e => { e.preventDefault(); const a = $("#cfNova").value, b = $("#cfNova2").value, er = validaFrase(a, b); if (er) return $("#cfErrCriar").textContent = er;
  ocupado($("#cfBtnCriar"), async () => {
    try {
      const dk = await crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, true, ["encrypt", "decrypt"]);
      const salt = rand(16), saltRec = rand(16), code = genCode();
      const c = { v: 1, iter: ITER, iterRec: ITER_REC, salt: b64(salt), saltRec: b64(saltRec), wrapSenha: await wrapK(dk, await kdf(a, salt, ITER)), wrapRec: await wrapK(dk, await kdf(normCode(code), saltRec, ITER_REC)), check: await encStr(dk, "ok"), criadoEm: nowStr() };
      KEY = await naoExportavel(dk); await idb("set", auth.currentUser.uid, KEY);
      etapaCodigo = true; await setDoc(doc(fs, "config", "cofre"), c); COFRE = c;
      $("#cfCodigo").textContent = code; $("#cfGuardei").checked = false; $("#cfContinuar").disabled = true; $("#cfNova").value = $("#cfNova2").value = "";
      cofreModo("codigo");
    } catch (err) { etapaCodigo = false; KEY = null; $("#cfErrCriar").textContent = "Não foi possível criar a proteção (" + (err.code || err.message || "erro") + ")." }
  });
});
$("#cfGuardei").onchange = e => $("#cfContinuar").disabled = !e.target.checked;
$("#cfCopiar").onclick = async () => { try { await navigator.clipboard.writeText($("#cfCodigo").textContent); toast("Código copiado. Guarde fora do celular também.") } catch (e) { toast("Não deu para copiar: anote o código à mão.") } };
$("#cfContinuar").onclick = () => { etapaCodigo = false; $("#cfCodigo").textContent = ""; gate() };
$("#cf-abrir").addEventListener("submit", e => { e.preventDefault(); const f = $("#cfFrase").value; if (!f) return $("#cfErrAbrir").textContent = "Digite a frase-chave.";
  ocupado($("#cfBtnAbrir"), async () => {
    try { const k = await unwrapK(COFRE.wrapSenha, await kdf(f, ub64(COFRE.salt), COFRE.iter), false); KEY = k; await idb("set", auth.currentUser.uid, k); $("#cfFrase").value = ""; gate() }
    catch (err) { $("#cfErrAbrir").textContent = "Frase-chave incorreta." }
  });
});
$("#cfEsqueci").onclick = () => cofreModo("recuperar");
$("#cfVoltar").onclick = () => cofreModo("abrir");
$("#cf-recuperar").addEventListener("submit", e => { e.preventDefault();
  const code = normCode($("#cfRec").value), a = $("#cfRecNova").value, b = $("#cfRecNova2").value;
  if (code.length !== 32) return $("#cfErrRec").textContent = "O código de recuperação tem 32 letras e números.";
  const er = validaFrase(a, b); if (er) return $("#cfErrRec").textContent = er;
  ocupado($("#cfBtnRec"), async () => {
    let dk; try { dk = await unwrapK(COFRE.wrapRec, await kdf(code, ub64(COFRE.saltRec), COFRE.iterRec || ITER_REC), true) } catch (err) { return $("#cfErrRec").textContent = "Código de recuperação incorreto." }
    KEY = await naoExportavel(dk); await idb("set", auth.currentUser.uid, KEY);
    const salt = rand(16); await setDoc(doc(fs, "config", "cofre"), { ...COFRE, salt: b64(salt), iter: ITER, wrapSenha: await wrapK(dk, await kdf(a, salt, ITER)) });
    $("#cfRec").value = $("#cfRecNova").value = $("#cfRecNova2").value = ""; toast("Nova frase-chave definida."); gate();
  });
});
$("#cfSair").onclick = () => sair();
// na Conta: trocar frase-chave e gerar novo código de recuperação
async function chaveExportavel(frase) { return unwrapK(COFRE.wrapSenha, await kdf(frase, ub64(COFRE.salt), COFRE.iter), true) }
$("#fFrase").addEventListener("submit", e => { e.preventDefault(); const er = $("#fErr"), at = $("#fAtual").value, a = $("#fNova").value, b = $("#fNova2").value; er.textContent = $("#fOk").textContent = "";
  const v = validaFrase(a, b); if (v) return er.textContent = v;
  ocupado($("#fBtn"), async () => {
    let dk; try { dk = await chaveExportavel(at) } catch (err) { return er.textContent = "A frase-chave atual está incorreta." }
    const salt = rand(16); await setDoc(doc(fs, "config", "cofre"), { ...COFRE, salt: b64(salt), iter: ITER, wrapSenha: await wrapK(dk, await kdf(a, salt, ITER)) });
    $("#fAtual").value = $("#fNova").value = $("#fNova2").value = ""; $("#fOk").textContent = "Frase-chave alterada em todos os aparelhos.";
  });
});
$("#novoCodigo").onclick = () => { $("#ncBox").hidden = false; $("#ncFrase").focus() };
$("#ncBtn").onclick = () => ocupado($("#ncBtn"), async () => {
  const er = $("#ncErr"); er.textContent = "";
  let dk; try { dk = await chaveExportavel($("#ncFrase").value) } catch (err) { return er.textContent = "Frase-chave incorreta." }
  const code = genCode(), saltRec = rand(16);
  await setDoc(doc(fs, "config", "cofre"), { ...COFRE, saltRec: b64(saltRec), iterRec: ITER_REC, wrapRec: await wrapK(dk, await kdf(normCode(code), saltRec, ITER_REC)) });
  $("#ncFrase").value = ""; $("#ncCodigo").textContent = code; $("#ncCodigoBox").hidden = false; er.textContent = "";
});

$("#fLogin").addEventListener("submit", async e => {
  e.preventDefault(); const em = $("#lEmail").value.trim(), pw = $("#lSenha").value; $("#lErr").textContent = "";
  if (!em || !pw) { $("#lErr").textContent = "Informe e-mail e senha."; return }
  $("#lOk").disabled = true; $("#lOk").textContent = "Entrando…";
  try { await signInWithEmailAndPassword(auth, em, pw); $("#lSenha").value = "" }
  catch (err) { $("#lErr").textContent = msgAuth(err) }
  finally { $("#lOk").disabled = false; $("#lOk").textContent = "Entrar" }
});
$("#lEsqueci").onclick = () => { if (!PROD) return; $("#fLogin").hidden = true; $("#fReset").hidden = false; $("#rEmail").value = $("#lEmail").value; $("#rErr").textContent = $("#rOk").textContent = ""; $("#rEmail").focus() };
$("#rVoltar").onclick = () => { $("#fReset").hidden = true; $("#fLogin").hidden = false; $("#lEmail").focus() };
$("#fReset").addEventListener("submit", async e => {
  e.preventDefault(); if (!PROD) return;
  const em = $("#rEmail").value.trim(); $("#rErr").textContent = $("#rOk").textContent = "";
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em)) { $("#rErr").textContent = "Informe um e-mail válido."; return }
  $("#rBtn").disabled = true;
  try { await sendPasswordResetEmail(auth, em, { url: location.origin + location.pathname }); $("#rOk").textContent = "Pronto! Se este e-mail tiver acesso, o link chega em alguns minutos." }
  catch (err) { if (err.code === "auth/user-not-found") $("#rOk").textContent = "Pronto! Se este e-mail tiver acesso, o link chega em alguns minutos."; else $("#rErr").textContent = msgAuth(err) }
  finally { $("#rBtn").disabled = false }
});
document.addEventListener("click", e => { const b = e.target.closest("[data-eye]"); if (!b) return; const i = $("#" + b.dataset.eye), v = i.type === "password"; i.type = v ? "text" : "password"; b.textContent = v ? "Ocultar" : "Mostrar" });

function abrirConta(aviso) {
  $("#ctAviso").hidden = !aviso; $("#sErr").textContent = $("#sOk").textContent = "";
  openDlg("#dlgConta", aviso ? "#sAtual" : null);
}
$("#conta").onclick = () => abrirConta(false);
$("#avTrocar").onclick = () => { abrirConta(true); setTimeout(() => $("#secSenha").scrollIntoView({ block: "start" }), 40) };
$("#avJa").onclick = async () => { // trocou pelo link "Esqueceu a senha?" ou pelo Console: só registra e esconde o aviso
  $("#avisoSenha").hidden = true;
  await setDoc(doc(fs, "config", "conta"), { senhaTrocada: true, trocadaEm: nowStr(), informadoPeloUsuario: true }).catch(() => toast("Não foi possível salvar. Tente de novo."));
};
$("#fSenha").addEventListener("submit", async e => {
  e.preventDefault(); const a = $("#sAtual").value, n = $("#sNova").value, n2 = $("#sNova2").value, er = $("#sErr");
  er.textContent = $("#sOk").textContent = "";
  if (!a) return er.textContent = "Informe a senha atual.";
  if (n.length < 8) return er.textContent = "A nova senha precisa ter pelo menos 8 caracteres.";
  if (n !== n2) return er.textContent = "As duas senhas novas não são iguais.";
  if (n === a) return er.textContent = "A nova senha precisa ser diferente da atual.";
  $("#sBtn").disabled = true;
  try {
    const u = auth.currentUser;
    await reauthenticateWithCredential(u, EmailAuthProvider.credential(u.email, a));
    await updatePassword(u, n);
    await setDoc(doc(fs, "config", "conta"), { senhaTrocada: true, trocadaEm: nowStr() }).catch(() => {});
    $("#sAtual").value = $("#sNova").value = $("#sNova2").value = ""; $("#ctAviso").hidden = true;
    $("#sOk").textContent = "Senha alterada com sucesso.";
  } catch (err) { er.textContent = err.code === "auth/invalid-credential" || err.code === "auth/wrong-password" ? "A senha atual está incorreta." : msgAuth(err) }
  finally { $("#sBtn").disabled = false }
});
async function sair(msg, soDeUid) {
  if (soDeUid && auth.currentUser?.uid !== soDeUid) return; // evita derrubar um login novo feito no meio tempo
  if (auth.currentUser) await idb("del", auth.currentUser.uid); KEY = null; decCache.clear(); await signOut(auth).catch(() => {}); if (msg) $("#lErr").textContent = msg }
$("#sair").onclick = () => sair();

/* ---------- navegação ---------- */
const VIEWS = ["painel", "atendimentos", "clientes", "reparos"];
function go() {
  const h = location.hash.slice(1); view = VIEWS.includes(h) ? h : "painel";
  for (const v of VIEWS) $("#v-" + v).hidden = v !== view;
  $$("#tabs a").forEach(a => a.classList.toggle("on", a.dataset.v === view)); renderAll();
}
addEventListener("hashchange", go);
function renderAll() {
  if (!ready) { $("#lista").innerHTML = $("#dash").innerHTML = $("#tabRp").innerHTML = $("#tabCli").innerHTML = '<p class="mut">Carregando…</p>'; return }
  if (view === "painel") renderDash(); if (view === "atendimentos") renderLista(); if (view === "reparos") renderRp(); if (view === "clientes") renderClientes();
  if ($("#dlgCli").classList.contains("open") && CLI) drawHistCli();
}

/* ---------- lista de atendimentos ---------- */
function ticket(a, H) {
  const st = status(a), k = etapaIdx(a), c = calc(a), sq = H ? seqCli(a, H) : 0;
  const rp = (a.itens || []).map(i => i.nome).join(", ");
  const lab = st === "fracassado" ? "Não realizado" : ETAPAS.find(e => e[0] === st)[1];
  return `<button class="ticket ${st === "fracassado" ? "fail" : st === "finalizado" ? "done" : ""}" data-at="${esc(a.id)}">
  <h3>${esc(nomeCli(a))}</h3><span class="val">${brl(c.final)}</span>
  <span class="meta">${a.local === "teg" ? `<span class="tag teg">${esc(ondeTxt(a))}</span> ` : esc(ondeTxt(a)) + " · "}${a.dataHora ? esc(fdt(a.dataHora)) + " · " : ""}<b>${esc(lab)}</b>${st === "finalizado" && duracao(a) ? " · " + esc(fdur(duracao(a))) : ""}${rp ? "<br>" + esc(rp) : ""}${a.fracassado && a.motivo ? "<br>Motivo: " + esc(a.motivo) : ""}${sq ? `<br><span class="tag ${sq === 1 ? "novo" : "ret"}">${sq === 1 ? "Cliente novo" : "Retorno · " + sq + "º atendimento"}</span>` : ""}</span>
  <span class="rail">${ETAPAS.map((e, i) => `<i class="${i <= k ? "on" : ""}"></i>`).join("")}</span></button>`;
}
function renderLista() {
  const q = $("#busca").value.trim().toLowerCase();
  const cnt = { todos: S.at.length, fracassado: 0 }; ETAPAS.forEach(([e]) => cnt[e] = 0); S.at.forEach(a => cnt[status(a)]++);
  $("#filtros").innerHTML = [["todos", "Todos"], ...ETAPAS.map(e => [e[0], e[1]]), ["fracassado", "Não realizados"]].map(([k, l]) => `<button class="chip ${filtro === k ? "on" : ""}" data-f="${k}">${l}<b>${cnt[k] || 0}</b></button>`).join("");
  let L = S.at.filter(a => filtro === "todos" || status(a) === filtro);
  if (q) L = L.filter(a => [nomeCli(a), a.apto, a.endereco, telCli(a), ...(a.itens || []).map(i => i.nome)].join(" ").toLowerCase().includes(q));
  L.sort((x, y) => (pdate(y.dataHora || y.etapas?.contato) || 0) - (pdate(x.dataHora || x.etapas?.contato) || 0));
  const H = historico();
  $("#lista").innerHTML = L.length ? L.map(a => ticket(a, H)).join("") : (S.at.length ? '<div class="empty">Nenhum atendimento com esse filtro.</div>' : `<div class="empty"><h3>Nenhum atendimento ainda</h3>Toque em <b>+ Novo atendimento</b> quando um vizinho chamar no WhatsApp.</div>`);
}
$("#filtros").addEventListener("click", e => { const b = e.target.closest("[data-f]"); if (b) { filtro = b.dataset.f; renderLista() } });
$("#busca").addEventListener("input", renderLista);
document.addEventListener("click", e => { const t = e.target.closest("[data-at]"); if (t) { const a = S.at.find(a => a.id === t.dataset.at); if (a) openAt(a) } });

/* ---------- clientes ---------- */
function renderClientes() {
  const q = $("#buscaCli").value.trim().toLowerCase(), qd = digits(q), H = historico();
  const leg = S.at.filter(a => !cliOf(a));
  $("#migra").hidden = !leg.length;
  if (leg.length) $("#migraTxt").textContent = `${leg.length} atendimento${leg.length > 1 ? "s" : ""} ainda sem cliente cadastrado.`;
  let L = S.cl.map(c => { const at = S.at.filter(a => a.clienteId === c.id), ok = at.filter(a => !a.fracassado); return { c, n: ok.length, fat: at.filter(a => status(a) === "finalizado").reduce((s, a) => s + calc(a).final, 0), ult: ok.reduce((m, a) => Math.max(m, ordemAt(a)), 0) } });
  if (q) L = L.filter(({ c }) => String(c.nome).toLowerCase().includes(q) || (qd.length >= 3 && digits(c.telefone).includes(qd)));
  L.sort((a, b) => b.ult - a.ult || String(a.c.nome).localeCompare(b.c.nome));
  const tot = S.cl.length, rec = S.cl.filter(c => statsCli(c.id).n > 1).length;
  $("#cliResumo").textContent = tot ? `${tot} cliente${tot > 1 ? "s" : ""} · ${rec} recorrente${rec === 1 ? "" : "s"}` : "";
  $("#tabCli").innerHTML = L.length ? `<table class="stack"><thead><tr><th>Cliente</th><th>Telefone</th><th class="n">Atendimentos</th><th class="n">Total pago</th><th>Último</th><th>Situação</th></tr></thead><tbody>${L.map(({ c, n, fat, ult }) => { const w = waLink(c.telefone); return `<tr><td><button class="link" data-cli="${esc(c.id)}"><b>${esc(c.nome)}</b></button></td><td>${c.telefone ? (w ? `<a href="${esc(w)}" target="_blank" rel="noopener">${esc(c.telefone)}</a>` : esc(c.telefone)) : ""}</td><td class="n">${n}</td><td class="n">${brl(fat)}</td><td>${ult ? esc(new Date(ult).toLocaleDateString("pt-BR")) : ""}</td><td><span class="tag ${n > 1 ? "ret" : n === 1 ? "novo" : ""}">${n > 1 ? "Recorrente" : n === 1 ? "Novo" : "Sem atendimentos"}</span></td></tr>` }).join("")}</tbody></table>`
    : (S.cl.length ? '<div class="empty">Nenhum cliente com essa busca.</div>' : '<div class="empty"><h3>Nenhum cliente cadastrado</h3>Os clientes são cadastrados aqui ou direto ao criar um atendimento.</div>');
}
$("#buscaCli").addEventListener("input", renderClientes);
$("#novoCli").onclick = () => openCli(null);
$("#tabCli").addEventListener("click", e => { const b = e.target.closest("[data-cli]"); if (b) openCli(S.cl.find(c => c.id === b.dataset.cli)) });
let CLI = null;
function openCli(c) {
  const n = !c; CLI = c ? { ...c } : { id: uid(), nome: "", telefone: "", obs: "", criadoEm: Date.now() };
  $("#cliSheet").innerHTML = `<header><h2 id="cliTitle">${n ? "Novo cliente" : "Cliente"}</h2><button class="btn sm onpri" data-close>Fechar</button></header>
  <div class="sb"><div class="g2"><label class="f"><span>Nome</span><input id="c_nome" value="${esc(CLI.nome)}" autocomplete="off"></label>
  <label class="f"><span>Telefone / WhatsApp</span><input id="c_tel" type="tel" inputmode="tel" value="${esc(CLI.telefone)}" placeholder="(11) 90000-0000"></label></div>
  <label class="f"><span>Observações <span class="hint">opcional</span></span><textarea id="c_obs">${esc(CLI.obs || "")}</textarea></label>
  <p class="err" id="c_err"></p>${n ? "" : '<div class="sec"><h3>Histórico</h3><div id="c_hist"></div></div>'}</div>
  <div class="foot">${n ? "" : '<button class="btn danger" id="c_del">Excluir</button>'}<span class="sp"></span>${n ? "" : '<button class="btn" id="c_at">+ Atendimento</button>'}<button class="btn pri" id="c_ok">Salvar cliente</button></div>`;
  if (!n) drawHistCli();
  $("#c_ok").onclick = () => {
    const v = { ...CLI, nome: $("#c_nome").value.trim(), telefone: $("#c_tel").value.trim(), obs: $("#c_obs").value.trim() };
    if (!v.nome) return $("#c_err").textContent = "Informe o nome do cliente.";
    const d = achaDup("", v.telefone, v.id); if (d) return $("#c_err").textContent = `Esse telefone já é de ${d.nome}.`;
    put("clientes", v); close("#dlgCli"); toast("Cliente salvo.");
  };
  if (!n) {
    $("#c_at").onclick = () => { close("#dlgCli"); openAt(null, CLI.id) };
    $("#c_del").onclick = e => { const k = S.at.filter(a => a.clienteId === CLI.id).length; if (e.target.dataset.sure) { del("clientes", CLI.id); close("#dlgCli") } else { e.target.dataset.sure = 1; e.target.textContent = k ? `Excluir? (${k} atendimento${k > 1 ? "s" : ""} continuam salvos)` : "Toque de novo para excluir" } };
  }
  openDlg("#dlgCli", n ? "#c_nome" : null);
}
function drawHistCli() {
  const el = $("#c_hist"); if (!el || !CLI) return; const H = historico();
  const L = S.at.filter(a => a.clienteId === CLI.id).sort((x, y) => ordemAt(y) - ordemAt(x));
  el.innerHTML = L.length ? `<div class="list">${L.map(a => ticket(a, H)).join("")}</div>` : '<p class="mut">Nenhum atendimento ainda.</p>';
}
$("#dlgCli").addEventListener("click", e => { const t = e.target.closest("[data-at]"); if (t) close("#dlgCli") }, true);
// atendimentos antigos (antes do cadastro de clientes): cria/associa clientes
$("#migraBtn").onclick = async e => {
  e.target.disabled = true; let novos = 0, ligados = 0;
  const leg = S.at.filter(a => !cliOf(a)).sort((x, y) => ordemAt(y) - ordemAt(x));
  for (const a of leg) {
    let c = achaDup(a.cliente, a.whats);
    if (!c) { c = { id: uid(), nome: String(a.cliente || "Sem nome").trim(), telefone: String(a.whats || "").trim(), obs: "", criadoEm: a.criadoEm || Date.now() }; await put("clientes", c); novos++ }
    await put("atendimentos", { ...a, clienteId: c.id }); ligados++;
  }
  e.target.disabled = false; toast(`${novos} cliente${novos === 1 ? "" : "s"} criado${novos === 1 ? "" : "s"} e ${ligados} atendimento${ligados === 1 ? "" : "s"} associado${ligados === 1 ? "" : "s"}.`);
};

/* ---------- catálogo de reparos ---------- */
function renderRp() {
  const L = [...S.rp].sort((a, b) => String(a.nome).localeCompare(b.nome));
  $("#tabRp").innerHTML = L.length ? `<table class="stack"><thead><tr><th>Reparo</th><th class="n">Horas</th><th class="n">Custo/h</th><th class="n">Materiais</th><th class="n">Desloc.</th><th class="n">Lucro</th><th class="n">Preço sugerido</th><th></th></tr></thead><tbody>${L.map(r => `<tr><td><b>${esc(r.nome)}</b></td><td class="n">${esc(num(r.horas).toLocaleString("pt-BR"))} h</td><td class="n">${brl(r.custoHora)}</td><td class="n">${brl(r.materiais)}</td><td class="n">${brl(r.deslocamento)}</td><td class="n">${esc(num(r.lucro))}%</td><td class="n"><b>${brl(precoRp(r))}</b></td><td class="n"><button class="btn sm" data-rp="${esc(r.id)}">Editar</button></td></tr>`).join("")}</tbody></table>`
    : `<div class="empty"><h3>Cadastre os reparos que você faz</h3>Cada tipo guarda horas estimadas, custo da hora, materiais, deslocamento e lucro.<br><br><button class="btn pri" id="exemplos">Começar com alguns exemplos</button></div>`;
}
$("#tabRp").addEventListener("click", e => {
  const b = e.target.closest("[data-rp]"); if (b) openRp(S.rp.find(r => r.id === b.dataset.rp));
  if (e.target.id === "exemplos") { [["Trocar chuveiro", 1, 60, 15, 10, 30], ["Instalar suporte de TV", 1.5, 60, 25, 10, 30], ["Trocar torneira", 1, 60, 10, 10, 30], ["Montar móvel", 3, 50, 5, 10, 25], ["Trocar tomada/interruptor", 0.5, 60, 8, 10, 30], ["Instalar varal de teto", 1, 60, 10, 10, 30]].forEach(([nome, horas, custoHora, materiais, deslocamento, lucro]) => put("reparos", { id: uid(), nome, horas, custoHora, materiais, deslocamento, lucro })); toast("Exemplos adicionados — ajuste os valores à sua realidade.") }
});
$("#novoRp").onclick = () => openRp(null);
let rpCb = null;
function openRp(r, cb) {
  rpCb = cb || null; const n = !r; r = r ? { ...r } : { id: uid(), nome: "", horas: 1, custoHora: 60, materiais: 0, deslocamento: 10, lucro: 30 };
  const f = (k, l, h, step) => `<label class="f"><span>${l}${h ? ` <span class="hint">${h}</span>` : ""}</span><input id="r_${k}" inputmode="decimal" type="number" step="${step || "0.01"}" min="0" value="${esc(r[k])}"></label>`;
  $("#rpSheet").innerHTML = `<header><h2 id="rpTitle">${n ? "Novo tipo de reparo" : "Editar reparo"}</h2><button class="btn sm onpri" data-close>Fechar</button></header>
 <div class="sb"><label class="f"><span>Nome do reparo</span><input id="r_nome" value="${esc(r.nome)}" placeholder="Ex.: Trocar resistência do chuveiro"></label>
 <div class="g3">${f("horas", "Horas de trabalho", "estimadas", "0.25")}${f("custoHora", "Custo da hora", "R$")}${f("materiais", "Materiais consumíveis", "R$")}${f("deslocamento", "Deslocamento", "R$")}${f("lucro", "Lucro", "%", "1")}</div>
 <div class="sum"><div class="big"><span>Preço sugerido</span><span id="r_preco"></span></div></div><p class="err" id="r_err"></p></div>
 <div class="foot">${n ? "" : '<button class="btn danger" id="r_del">Excluir</button>'}<span class="sp"></span><button class="btn" data-close>Cancelar</button><button class="btn pri" id="r_ok">Salvar reparo</button></div>`;
  const read = () => ({ ...r, nome: $("#r_nome").value.trim(), ...Object.fromEntries(["horas", "custoHora", "materiais", "deslocamento", "lucro"].map(k => [k, num($("#r_" + k).value)])) });
  const upd = () => $("#r_preco").textContent = brl(precoRp(read())); upd();
  $("#rpSheet").oninput = upd;
  $("#r_ok").onclick = () => { const v = read(); if (!v.nome) { $("#r_err").textContent = "Dê um nome ao reparo."; return } put("reparos", v); close("#dlgRp"); if (rpCb) rpCb(v) };
  if (!n) $("#r_del").onclick = e => { if (e.target.dataset.sure) { del("reparos", r.id); close("#dlgRp") } else { e.target.dataset.sure = 1; e.target.textContent = "Toque de novo para excluir" } };
  openDlg("#dlgRp", "#r_nome");
}

/* ---------- ficha de atendimento ---------- */
let E = null;
function openAt(a, preCli) {
  const n = !a; E = a ? JSON.parse(JSON.stringify(a)) : { id: uid(), clienteId: preCli || null, cliente: "", whats: "", local: "teg", apto: "", endereco: "", dataHora: "", itens: [], deslocamento: 0, deslManual: false, valorFinal: null, etapas: { contato: nowStr() }, fracassado: false, motivo: "", obs: "", criadoEm: Date.now() };
  E.etapas = E.etapas || {}; E.itens = E.itens || [];
  const c0 = cliOf(E);
  if (c0) { E._modo = "conhecido"; E.cliente = c0.nome; E.whats = c0.telefone || "" }
  else if (!n) { E.clienteId = null; E._modo = "novo"; E._novo = { nome: E.cliente || "", tel: E.whats || "" } } // atendimento antigo sem cadastro
  else { E.clienteId = null; E._modo = S.cl.length ? "conhecido" : "novo" }
  E._novo = E._novo || { nome: "", tel: "" };
  $("#atSheet").innerHTML = `<header><h2 id="atTitle">${n ? "Novo atendimento" : "Atendimento"}</h2><button class="btn sm onpri" data-close>Fechar</button></header>
 <div class="sb">
  <h3 style="font-size:22px;margin-bottom:10px">Cliente</h3>
  <div class="seg" role="group" aria-label="Cliente"><button type="button" data-cm="conhecido">Cliente cadastrado</button><button type="button" data-cm="novo">+ Novo cliente</button></div>
  <div id="cm_conhecido"><div id="a_cliSel"></div><div id="a_cliBusca"><input id="a_busca" type="search" placeholder="Buscar por nome ou telefone…" autocomplete="off" aria-label="Buscar cliente"><div class="picks" id="a_picks"></div></div></div>
  <div id="cm_novo"><div class="g2"><label class="f"><span>Nome do cliente</span><input id="a_novoNome" value="${esc(E._novo.nome)}" autocomplete="off"></label>
  <label class="f"><span>Telefone / WhatsApp</span><input id="a_novoTel" type="tel" inputmode="tel" value="${esc(E._novo.tel)}" placeholder="(11) 90000-0000"></label></div><div id="a_dup"></div>
  ${!n ? "" : '<p class="hint" style="margin-top:0">O cliente é cadastrado automaticamente ao salvar o atendimento.</p>'}</div>
  <div class="sec"><h3>Agendamento</h3>
   <div class="seg" role="group" aria-label="Local"><button type="button" data-local="teg">${TEG}</button><button type="button" data-local="outro">Outro endereço</button></div>
   <div class="g2"><label class="f" id="w_apto"><span>Número do apartamento</span><input id="a_apto" value="${esc(E.apto)}" placeholder="Ex.: 42B"></label>
   <label class="f" id="w_end"><span>Endereço</span><input id="a_endereco" value="${esc(E.endereco)}" placeholder="Rua, número, complemento"></label>
   <label class="f"><span>Data e hora</span><input id="a_dataHora" type="datetime-local" value="${esc(E.dataHora)}"></label></div>
  </div>
  <div class="sec"><h3>Reparos</h3>
   <div id="a_itens"></div>
   <div class="g2" style="margin-top:10px"><select id="a_add" aria-label="Adicionar reparo do catálogo"></select><button class="btn" id="a_novoRp" type="button">+ Cadastrar novo tipo de reparo</button></div>
   <div class="sum" id="a_sum"></div>
   <div class="g2" style="margin-top:12px"><label class="f"><span>Deslocamento <span class="hint" id="a_deslHint"></span></span><input id="a_deslocamento" type="number" step="0.01" min="0" inputmode="decimal" value="${esc(E.deslocamento)}"></label>
   <label class="f"><span>Valor final <span class="hint">deixe vazio para usar o sugerido</span></span><input id="a_valorFinal" type="number" step="0.01" min="0" inputmode="decimal" value="${E.valorFinal == null ? "" : esc(E.valorFinal)}"></label></div>
  </div>
  <div class="sec"><h3>Etapas</h3><div class="steps" id="a_steps"></div><div id="a_dur"></div>
   <label class="f" style="margin-top:14px;display:flex;gap:10px;align-items:center"><input type="checkbox" id="a_fail" style="width:22px;min-height:22px" ${E.fracassado ? "checked" : ""}><span style="margin:0">O atendimento não aconteceu (fracassou)</span></label>
   <div class="failbox" id="a_failbox"><label class="f"><span>Motivo</span><textarea id="a_motivo">${esc(E.motivo)}</textarea></label><div class="chips" style="margin:0">${MOTIVOS.map(m => `<button type="button" class="chip" data-m="${esc(m)}">${esc(m)}</button>`).join("")}</div></div>
  </div>
  <div class="sec"><label class="f"><span>Observações</span><textarea id="a_obs">${esc(E.obs)}</textarea></label></div>
  <div class="sec" id="a_cal"></div>
  <p class="err" id="a_err"></p>
 </div>
 <div class="foot">${n ? "" : '<button class="btn danger" id="a_del">Excluir</button>'}<span class="sp"></span><button class="btn" data-close>Cancelar</button><button class="btn pri" id="a_ok">Salvar atendimento</button></div>`;
  drawCli(); drawLocal(); drawItens(); drawSteps(); drawFail(); drawCal();
  openDlg("#dlgAt", n ? (E._modo === "novo" ? "#a_novoNome" : (E.clienteId ? null : "#a_busca")) : null);
}
function statsCli(id) { const L = S.at.filter(a => a.clienteId === id && !a.fracassado); return { n: L.length, ult: L.reduce((m, a) => Math.max(m, ordemAt(a)), 0) } }
function drawCli() {
  $$("[data-cm]").forEach(b => b.classList.toggle("on", b.dataset.cm === E._modo));
  $("#cm_conhecido").hidden = E._modo !== "conhecido"; $("#cm_novo").hidden = E._modo !== "novo";
  const c = cliOf(E);
  $("#a_cliBusca").hidden = !!c;
  if (c) {
    const st = statsCli(c.id), ant = S.at.filter(a => a.clienteId === c.id && !a.fracassado && a.id !== E.id).length;
    $("#a_cliSel").innerHTML = `<div class="cliCard"><span><b>${esc(c.nome)}</b><br><span class="hint">${esc(c.telefone || "sem telefone")} · ${ant ? `${ant} atendimento${ant > 1 ? "s" : ""} anterior${ant > 1 ? "es" : ""} — <b class="okt">recorrente</b>` : "primeiro atendimento — <b class=\"okt\">cliente novo</b>"}</span></span><button type="button" class="btn sm" data-trocar>Trocar</button></div>`;
  } else { $("#a_cliSel").innerHTML = ""; drawPicks() }
  drawDup();
}
function drawPicks() {
  const q = $("#a_busca").value.trim().toLowerCase(), qd = digits(q);
  let L = S.cl.map(c => ({ c, st: statsCli(c.id) }));
  if (q) L = L.filter(({ c }) => String(c.nome).toLowerCase().includes(q) || (qd.length >= 3 && digits(c.telefone).includes(qd)));
  L.sort((a, b) => b.st.ult - a.st.ult || String(a.c.nome).localeCompare(b.c.nome));
  $("#a_picks").innerHTML = S.cl.length ? (L.length ? L.slice(0, 8).map(({ c, st }) => `<button type="button" class="pick" data-pick="${esc(c.id)}"><b>${esc(c.nome)}</b><span class="hint">${esc(c.telefone || "")}${st.n ? ` · ${st.n} atend.` : ""}</span></button>`).join("") + (L.length > 8 ? `<p class="hint">Mais ${L.length - 8} — continue digitando para filtrar.</p>` : "")
    : `<p class="hint">Nenhum cliente encontrado. <button type="button" class="link" data-cm="novo">Cadastrar como novo cliente</button></p>`)
    : '<p class="hint">Ainda não há clientes cadastrados. Use “+ Novo cliente”.</p>';
}
function drawDup() {
  const el = $("#a_dup"); if (!el) return;
  const d = E._modo === "novo" ? achaDup(E._novo.nome, E._novo.tel) : null;
  el.innerHTML = d ? `<div class="note">Já existe um cliente parecido: <b>${esc(d.nome)}</b>${d.telefone ? " (" + esc(d.telefone) + ")" : ""}. <button type="button" class="link" data-pick="${esc(d.id)}">Usar este cadastro</button></div>` : "";
}
function fillAdd() { $("#a_add").innerHTML = `<option value="">Adicionar reparo do catálogo…</option>` + [...S.rp].sort((a, b) => String(a.nome).localeCompare(b.nome)).map(r => `<option value="${esc(r.id)}">${esc(r.nome)} — ${brl(precoRp(r))}</option>`).join("") }
function drawLocal() { $$("[data-local]").forEach(b => b.classList.toggle("on", b.dataset.local === E.local)); $("#w_apto").hidden = E.local !== "teg"; $("#w_end").hidden = E.local === "teg" }
function autoDesl() {
  if (!E.deslManual) { E.deslocamento = deslAuto(E); $("#a_deslocamento").value = E.deslocamento }
  $("#a_deslHint").textContent = E.local === "teg" ? "no prédio: R$ 0 por padrão" : "maior deslocamento entre os reparos";
}
function drawItens() {
  fillAdd();
  $("#a_itens").innerHTML = E.itens.length ? E.itens.map((i, k) => `<div class="item"><span>${esc(i.nome)}<br><span class="hint">${esc(num(i.horas).toLocaleString("pt-BR"))} h · ${brl(i.custoHora)}/h · mat. ${brl(i.materiais)} · lucro ${esc(num(i.lucro))}%</span></span><input type="number" min="1" step="1" value="${esc(i.qtd || 1)}" data-q="${k}" aria-label="Quantidade"><span class="n" id="iv${k}"></span><button class="btn sm ghost" type="button" data-rm="${k}" aria-label="Remover">✕</button></div>`).join("") : '<p class="mut" style="margin:0">Nenhum reparo adicionado. Escolha um do catálogo abaixo ou cadastre um novo.</p>';
  autoDesl(); drawSum();
}
function drawSum() {
  const c = calc(E), aj = E.valorFinal != null && E.valorFinal !== "";
  E.itens.forEach((i, k) => { const el = $("#iv" + k); if (el) el.textContent = brl((num(i.qtd) || 1) * (num(i.horas) * num(i.custoHora) + num(i.materiais)) * (1 + num(i.lucro) / 100)) });
  $("#a_sum").innerHTML = `<div><span>Mão de obra (${esc(c.horas.toLocaleString("pt-BR"))} h)</span><span>${brl(c.mo)}</span></div><div><span>Materiais consumíveis</span><span>${brl(c.mat)}</span></div><div><span>Lucro</span><span>${brl(c.luc)}</span></div><div><span>Deslocamento</span><span>${brl(c.desl)}</span></div><div class="big"><span>${aj ? "Valor final (ajustado)" : "Valor final"}</span><span>${brl(c.final)}</span></div>${aj ? `<div class="hint"><span>Sugerido pelo cálculo</span><span>${brl(c.sug)}</span></div>` : ""}`;
  $("#a_valorFinal").placeholder = brl(c.sug);
}
function drawSteps() {
  $("#a_steps").innerHTML = ETAPAS.map(([e, l, h], i) => `<div class="step ${E.etapas[e] ? "on" : ""}"><button type="button" class="dot" data-st="${e}" aria-pressed="${!!E.etapas[e]}" aria-label="Marcar ${l}">${E.etapas[e] ? "✓" : i + 1}</button><span><b>${l}</b><span class="hint">${h}</span></span><input type="datetime-local" data-sti="${e}" value="${esc(E.etapas[e] || "")}" aria-label="Data e hora: ${l}"></div>`).join("");
  drawDur();
}
function drawDur() { const d = duracao(E); $("#a_dur").innerHTML = d > 0 ? `<div class="dur">Duração do reparo: ${esc(fdur(d))}</div>` : (E.etapas.iniciado && !E.etapas.finalizado ? '<p class="hint">A duração aparece quando o reparo for finalizado.</p>' : "") }
function drawFail() { $("#a_failbox").hidden = !E.fracassado }
const fimEvento = a => new Date(pdate(a.dataHora).getTime() + Math.max(1, calc(a).horas || 1) * 3600000);
const listaReparos = (a, sep) => (a.itens || []).map(i => (num(i.qtd) > 1 ? i.qtd + "x " : "") + i.nome).join(sep);
// título do evento no Outlook/.ics: "Reparo(s) – Cliente", ex.: "Trocar chuveiro – Dona Marta"
const tituloEvento = a => `${listaReparos(a, " + ") || "Reparo"} – ${nomeCli(a)}`;
const descr = a => [`Cliente: ${nomeCli(a)}`, telCli(a) ? `WhatsApp: ${telCli(a)}` : "", `Reparos: ${listaReparos(a, ", ") || "—"}`, `Valor: ${brl(calc(a).final)}`, a.obs ? `Obs.: ${a.obs}` : ""].filter(Boolean).join("\n");
function outlookUrl(a, h) {
  const s = pdate(a.dataHora), e = fimEvento(a);
  const off = d => { const m = -d.getTimezoneOffset(), sg = m >= 0 ? "+" : "-", A = Math.abs(m); return `${localStr(d)}:00${sg}${pad(Math.floor(A / 60))}:${pad(A % 60)}` };
  const P = { path: "/calendar/action/compose", rru: "addevent", subject: tituloEvento(a), startdt: off(s), enddt: off(e), location: ondeTxt(a), body: descr(a) };
  return `https://${h}/calendar/0/deeplink/compose?` + Object.entries(P).map(([k, v]) => k + "=" + encodeURIComponent(v)).join("&");
}
function ics(a) {
  const s = pdate(a.dataHora), e = fimEvento(a);
  const z = d => d.toISOString().replace(/[-:]/g, "").replace(/\.\d+/, "");
  const t = v => String(v).replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/[,;]/g, m => "\\" + m);
  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Agenda de Reparos//PT-BR", "METHOD:PUBLISH", "BEGIN:VEVENT", `UID:${a.id}@agenda-reparos`, `DTSTAMP:${z(new Date())}`, `DTSTART:${z(s)}`, `DTEND:${z(e)}`, `SUMMARY:${t(tituloEvento(a))}`, `LOCATION:${t(ondeTxt(a))}`, `DESCRIPTION:${t(descr(a))}`, "BEGIN:VALARM", "TRIGGER:-PT1H", "ACTION:DISPLAY", "DESCRIPTION:Lembrete de reparo", "END:VALARM", "END:VEVENT", "END:VCALENDAR"].join("\r\n");
}
function saveFile(filename, data, mime) {
  try { const u = URL.createObjectURL(new Blob([data], { type: mime })); const a = document.createElement("a"); a.href = u; a.download = filename; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 5000); return true }
  catch (e) { toast("Este navegador não permitiu salvar o arquivo."); return false }
}
function calHtml(a) {
  if (!a.dataHora) return '<p class="hint" style="margin:0">Informe a data e a hora para enviar ao Outlook.</p>';
  return `<h3 style="font-size:22px;margin-bottom:10px">Outlook</h3><div class="bar" style="margin:0"><a class="btn blue" href="${esc(outlookUrl(a, "outlook.live.com"))}" target="_blank" rel="noopener">Adicionar ao Outlook</a><a class="btn" href="${esc(outlookUrl(a, "outlook.office.com"))}" target="_blank" rel="noopener">Outlook do trabalho</a><button class="btn" type="button" data-ics>Baixar .ics</button></div><p class="hint">Abre o Outlook com o evento já preenchido (cliente, local, reparos e valor, com duração estimada). Basta tocar em Salvar lá.</p>`;
}
function drawCal() { $("#a_cal").innerHTML = calHtml(E) }

$("#atSheet").addEventListener("input", e => {
  const t = e.target, id = t.id;
  if (["a_apto", "a_endereco", "a_obs", "a_motivo"].includes(id)) E[id.slice(2)] = t.value;
  if (id === "a_busca") drawPicks();
  if (id === "a_novoNome" || id === "a_novoTel") { E._novo[id === "a_novoNome" ? "nome" : "tel"] = t.value; E.cliente = E._novo.nome; E.whats = E._novo.tel; drawDup() }
  if (id === "a_dataHora") { E.dataHora = t.value; if (t.value && !E.etapas.agendado) { E.etapas.agendado = nowStr(); drawSteps() } }
  if (id === "a_deslocamento") { E.deslocamento = num(t.value); E.deslManual = t.value !== ""; if (t.value === "") autoDesl(); drawSum() }
  if (id === "a_valorFinal") { E.valorFinal = t.value === "" ? null : num(t.value); drawSum() }
  if (t.dataset.q != null) { E.itens[t.dataset.q].qtd = Math.max(1, num(t.value) || 1); drawSum() }
  if (t.dataset.sti) {
    if (t.value) E.etapas[t.dataset.sti] = t.value; else delete E.etapas[t.dataset.sti];
    const b = t.closest(".step"); b.classList.toggle("on", !!t.value); b.querySelector(".dot").textContent = t.value ? "✓" : ETAPAS.findIndex(x => x[0] === t.dataset.sti) + 1; drawDur();
  }
  if (["a_novoNome", "a_novoTel", "a_apto", "a_endereco", "a_obs", "a_dataHora"].includes(id) || t.dataset.q != null) drawCal();
});
$("#atSheet").addEventListener("change", e => {
  if (e.target.id === "a_add" && e.target.value) { const r = S.rp.find(x => x.id === e.target.value); if (r) addItem(r) }
  if (e.target.id === "a_fail") { E.fracassado = e.target.checked; drawFail(); if (E.fracassado) $("#a_motivo").focus() }
});
function addItem(r) {
  E.itens.push({ rid: r.id, nome: r.nome, qtd: 1, horas: num(r.horas), custoHora: num(r.custoHora), materiais: num(r.materiais), deslocamento: num(r.deslocamento), lucro: num(r.lucro) });
  if (!E.etapas.precificado) { E.etapas.precificado = nowStr(); drawSteps() } drawItens(); drawCal();
}
$("#atSheet").addEventListener("click", e => {
  const t = e.target.closest("button"); if (!t) return;
  if (t.dataset.cm) { E._modo = t.dataset.cm; if (E._modo === "novo") { E.clienteId = null; E.cliente = E._novo.nome; E.whats = E._novo.tel } else if (!E.clienteId) { E.cliente = ""; E.whats = "" } drawCli(); drawCal(); focarDepois(() => E._modo === "novo" ? $("#a_novoNome") : $("#a_busca"), 20) }
  if (t.dataset.pick) { const c = S.cl.find(x => x.id === t.dataset.pick); if (c) { E.clienteId = c.id; E._modo = "conhecido"; E.cliente = c.nome; E.whats = c.telefone || ""; drawCli(); drawCal() } }
  if (t.dataset.trocar != null) { E.clienteId = null; E.cliente = E.whats = ""; $("#a_busca").value = ""; drawCli(); drawCal(); $("#a_busca").focus() }
  if (t.dataset.local) { E.local = t.dataset.local; drawLocal(); autoDesl(); drawSum(); drawCal() }
  if (t.dataset.rm != null) { E.itens.splice(+t.dataset.rm, 1); drawItens(); drawCal() }
  if (t.id === "a_novoRp") openRp(null, r => addItem(r));
  if (t.dataset.st) { const k = t.dataset.st; if (E.etapas[k]) delete E.etapas[k]; else E.etapas[k] = nowStr(); drawSteps() }
  if (t.dataset.m) { E.motivo = t.dataset.m; $("#a_motivo").value = t.dataset.m }
  if (t.dataset.ics != null && saveFile(`reparo-${nomeCli(E).replace(/[^\w-]+/g, "-")}.ics`, ics(E), "text/calendar")) toast("Arquivo baixado. Abra-o para adicionar ao Outlook.");
  if (t.id === "a_del") { if (t.dataset.sure) { del("atendimentos", E.id); close("#dlgAt") } else { t.dataset.sure = 1; t.textContent = "Toque de novo para excluir" } }
  if (t.id === "a_ok") saveAt();
});
function saveAt() {
  const err = m => { $("#a_err").textContent = m };
  if (E._modo === "conhecido" && !cliOf(E)) return err("Escolha um cliente cadastrado ou cadastre um novo.");
  if (E._modo === "novo" && !E._novo.nome.trim()) return err("Informe o nome do novo cliente.");
  if (E.local === "teg" && !String(E.apto).trim()) return err("Informe o número do apartamento.");
  if (E.fracassado && !String(E.motivo).trim()) return err("Informe o motivo de o atendimento não ter acontecido.");
  if (E.etapas.finalizado && !E.etapas.iniciado) return err("Marque quando o reparo foi iniciado para calcular a duração.");
  if (duracao(E) < 0) return err("O fim do reparo está antes do início. Confira as horas.");
  if (E.etapas.agendado && !E.dataHora) return err("Informe a data e hora do agendamento.");
  const novoAg = E.dataHora && !E.fracassado && (S.at.find(a => a.id === E.id) || {}).dataHora !== E.dataHora;
  if (E._modo === "novo") {
    const d = achaDup(E._novo.nome, E._novo.tel);
    if (d && !E._dupOk) { E._dupOk = true; drawDup(); return err(`Já existe ${d.nome} no cadastro. Toque em “Usar este cadastro” ou em Salvar de novo para criar outro cliente.`) }
    const c = { id: uid(), nome: E._novo.nome.trim(), telefone: E._novo.tel.trim(), obs: "", criadoEm: Date.now() };
    put("clientes", c); E.clienteId = c.id;
  }
  const c = cliOf(E); E.cliente = c ? c.nome : E.cliente; E.whats = c ? (c.telefone || "") : E.whats;
  const a = E; delete a._modo; delete a._novo; delete a._dupOk; put("atendimentos", a); close("#dlgAt");
  if (novoAg) toast(`${nomeCli(a)}: agendado para ${fdt(a.dataHora)}.`, `<a href="${esc(outlookUrl(a, "outlook.live.com"))}" target="_blank" rel="noopener">Adicionar ao Outlook</a>`);
  else toast("Atendimento salvo.");
}

/* ---------- diálogos e avisos ---------- */
let lastFocus = null;
function openDlg(sel, focus) { lastFocus = document.activeElement; $(sel).classList.add("open"); document.body.style.overflow = "hidden"; focarDepois(() => focus ? $(focus) : $(sel + " [data-close]")) }
function close(sel) { $(sel).classList.remove("open"); if (!$$(".dlg.open").length) { document.body.style.overflow = ""; lastFocus?.focus?.() } }
function fecharTodos() { $$(".dlg.open").forEach(d => d.classList.remove("open")); document.body.style.overflow = "" }
$$(".dlg").forEach(d => d.addEventListener("click", e => { if (e.target === d || e.target.closest("[data-close]")) close("#" + d.id) }));
addEventListener("keydown", e => { if (e.key === "Escape") { const o = $$(".dlg.open").pop(); if (o) close("#" + o.id) } });
let tt; function toast(m, extra) { const t = $("#toast"); t.innerHTML = `<span>${esc(m)}</span>${extra || ""}`; t.classList.add("show"); clearTimeout(tt); tt = setTimeout(() => t.classList.remove("show"), extra ? 9000 : 3500) }
$("#novoAt").onclick = () => openAt(null);

/* ---------- CSV e backup ---------- */
$("#csv").onclick = () => {
  const q = v => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const H = historico();
  const rows = [["Cliente", "WhatsApp", "Tipo de cliente", "Local", "Data e hora", "Reparos", "Valor final", "Status", "Motivo", "Contato", "Precificado", "Agendado", "Iniciado", "Finalizado", "Duração"]];
  for (const a of S.at) { const sq = seqCli(a, H); rows.push([nomeCli(a), telCli(a), sq === 1 ? "Novo" : sq > 1 ? "Retorno (" + sq + "º)" : "—", ondeTxt(a), a.dataHora, (a.itens || []).map(i => i.nome).join(" + "), calc(a).final.toFixed(2).replace(".", ","), status(a), a.motivo, ...ETAPAS.map(([e]) => a.etapas?.[e] || ""), fdur(duracao(a))]) }
  toast("Atenção: o CSV sai sem criptografia. Guarde-o com cuidado.");
  saveFile("atendimentos.csv", "\ufeff" + rows.map(r => r.map(q).join(";")).join("\r\n"), "text/csv");
};
$("#backup").onclick = async () => {
  if (!KEY || !COFRE) return;
  const dados = await encStr(KEY, JSON.stringify({ clientes: S.cl, atendimentos: S.at, reparos: S.rp, painel: S.dash }));
  const { v, iter, iterRec, salt, saltRec, wrapSenha, wrapRec, check } = COFRE;
  if (saveFile(`backup-agenda-reparos-${nowStr().slice(0, 10)}.json`, JSON.stringify({ app: "agenda-reparos", versao: 2, cifrado: true, exportadoEm: nowStr(), cofre: { v, iter, iterRec, salt, saltRec, wrapSenha, wrapRec, check }, dados }), "application/json"))
    toast("Backup criptografado baixado. Para abri-lo é preciso a frase-chave ou o código de recuperação.");
};
function pedeFrase() { // pergunta a frase-chave (ou código) de um backup feito com outra proteção
  return new Promise(res => {
    $("#pfFrase").value = ""; $("#pfErr").textContent = ""; openDlg("#dlgFrase", "#pfFrase");
    const fim = v => { $("#pfOk").onclick = $("#pfCancel").onclick = null; close("#dlgFrase"); res(v) };
    $("#pfOk").onclick = () => fim($("#pfFrase").value); $("#pfCancel").onclick = () => fim(null);
  });
}
async function abreBackup(j) {
  try { return JSON.parse(await decStr(KEY, j.dados)) } catch (e) {}
  for (;;) {
    const f = await pedeFrase(); if (f == null) throw { cancel: true };
    const c = j.cofre; let k = null;
    try { k = await unwrapK(c.wrapSenha, await kdf(f, ub64(c.salt), c.iter), false) } catch (e) {}
    if (!k && normCode(f).length === 32) try { k = await unwrapK(c.wrapRec, await kdf(normCode(f), ub64(c.saltRec), c.iterRec || ITER_REC), false) } catch (e) {}
    if (k) return JSON.parse(await decStr(k, j.dados));
    toast("Frase-chave ou código incorreto.");
  }
}
$("#restaurar").onchange = async e => {
  const f = e.target.files[0]; e.target.value = ""; if (!f) return;
  try {
    let j = JSON.parse(await f.text()); if (j.app !== "agenda-reparos") throw 0;
    if (j.cifrado) { try { j = { ...j, ...(await abreBackup(j)) } } catch (x) { if (x && x.cancel) return; throw x } }
    const at = Array.isArray(j.atendimentos) ? j.atendimentos : [], rp = Array.isArray(j.reparos) ? j.reparos : [];
    const cl = Array.isArray(j.clientes) ? j.clientes : [];
    for (const c of cl) if (c && c.id) await put("clientes", { ...c });
    for (const r of rp) if (r && r.id) await put("reparos", { ...r });
    for (const a of at) if (a && a.id) await put("atendimentos", { ...a });
    if (j.painel && typeof j.painel === "object") { S.dash = j.painel; await saveDash() }
    toast(`Backup restaurado: ${cl.length} clientes, ${at.length} atendimentos e ${rp.length} tipos de reparo.`); renderAll();
  } catch (err) { toast("Esse arquivo não parece um backup da Agenda de Reparos.") }
};

/* ---------- painel ---------- */
const WID = [["kpis", "Resumo do período", 1], ["clientes", "Clientes novos x recorrentes", 1], ["proximos", "Próximos agendamentos", 0], ["funil", "Atendimentos por etapa", 0], ["mensal", "Faturamento por mês", 1], ["top", "Reparos mais feitos", 0], ["local", "Prédio x outros endereços", 0], ["tempo", "Tempo de reparo", 0], ["fracassos", "Motivos de não realização", 0]];
function dashCfg() { const c = S.dash || {}; const ord = (c.ordem || []).filter(k => WID.some(w => w[0] === k)); for (const w of WID) if (!ord.includes(w[0])) ord.push(w[0]); return { ordem: ord, ocultos: c.ocultos || [], periodo: c.periodo || "mes" } }
function noPeriodo(d, p) {
  if (!d || isNaN(d)) return false; const n = new Date();
  if (p === "mes") return d.getFullYear() === n.getFullYear() && d.getMonth() === n.getMonth();
  if (p === "30") return n - d <= 30 * 864e5 && d <= n; if (p === "ano") return d.getFullYear() === n.getFullYear(); return true;
}
function hbars(rows, fmt) { const mx = Math.max(1, ...rows.map(r => r[1])); return rows.length ? `<div class="hb">${rows.map(([l, v]) => `<span>${esc(l)}</span><span class="t"><i style="width:${v / mx * 100}%"></i></span><span class="v">${esc(fmt ? fmt(v) : v)}</span>`).join("")}</div>` : '<p class="mut">Sem dados no período.</p>' }
function widget(k, P) {
  const A = S.at.filter(a => noPeriodo(refData(a), P));
  const fin = A.filter(a => status(a) === "finalizado"), fal = A.filter(a => a.fracassado);
  if (k === "kpis") {
    const fat = fin.reduce((s, a) => s + calc(a).final, 0), ab = S.at.filter(a => !a.fracassado && status(a) !== "finalizado").reduce((s, a) => s + calc(a).final, 0);
    const enc = fin.length + fal.length, hrs = fin.reduce((s, a) => s + duracao(a), 0) / 36e5;
    return `<div class="kpis"><div class="kpi"><span>Faturado</span><strong>${brl(fat)}</strong></div><div class="kpi"><span>Em aberto (previsto)</span><strong>${brl(ab)}</strong></div><div class="kpi"><span>Finalizados</span><strong>${fin.length}</strong></div><div class="kpi"><span>Taxa de sucesso</span><strong>${enc ? Math.round(fin.length / enc * 100) + "%" : "—"}</strong></div><div class="kpi"><span>Ticket médio</span><strong>${fin.length ? brl(fat / fin.length) : "—"}</strong></div><div class="kpi"><span>Ganho por hora real</span><strong>${hrs > 0 ? brl(fat / hrs) : "—"}</strong></div></div>`;
  }
  if (k === "proximos") {
    const n = new Date(), L = S.at.filter(a => !a.fracassado && a.dataHora && !a.etapas?.finalizado && pdate(a.dataHora) >= new Date(n - 6 * 36e5)).sort((x, y) => pdate(x.dataHora) - pdate(y.dataHora)).slice(0, 5);
    return L.length ? `<div class="up">${L.map(a => { const d = pdate(a.dataHora); return `<button data-at="${esc(a.id)}"><span class="when">${pad(d.getHours())}:${pad(d.getMinutes())}<small>${esc(d.toLocaleDateString("pt-BR", { weekday: "short", day: "2-digit", month: "2-digit" }))}</small></span><span><b>${esc(nomeCli(a))}</b><br><span class="hint">${esc(ondeTxt(a))} · ${esc((a.itens || []).map(i => i.nome).join(", ") || "—")}</span></span></button>` }).join("")}</div>` : '<p class="mut">Nenhum agendamento pela frente.</p>';
  }
  if (k === "clientes") {
    const H = historico(), per = A.filter(a => !a.fracassado);
    let nov = 0, ret = 0, fN = 0, fR = 0; const cR = new Set();
    per.forEach(a => { const sq = seqCli(a, H), v = status(a) === "finalizado" ? calc(a).final : 0; if (sq === 1) { nov++; fN += v } else if (sq > 1) { ret++; fR += v; cR.add(chaveCli(a)) } });
    const G = Object.values(H), voltaram = G.filter(L => L.length > 1).length;
    const n = new Date(), M = [];
    for (let i = 5; i >= 0; i--) { const d = new Date(n.getFullYear(), n.getMonth() - i, 1); let a1 = 0, a2 = 0; S.at.forEach(a => { if (a.fracassado) return; const r = refData(a); if (r.getFullYear() === d.getFullYear() && r.getMonth() === d.getMonth()) seqCli(a, H) === 1 ? a1++ : a2++ }); M.push([d, a1, a2]) }
    const mx = Math.max(1, ...M.map(m => m[1] + m[2]));
    return `<div class="kpis"><div class="kpi"><span>Clientes novos</span><strong>${nov}</strong></div><div class="kpi"><span>Atendimentos de retorno</span><strong>${ret}</strong></div><div class="kpi"><span>Clientes que voltaram</span><strong>${cR.size}</strong></div><div class="kpi"><span>Faturamento de recorrentes</span><strong>${fN + fR > 0 ? Math.round(fR / (fN + fR) * 100) + "%" : "—"}</strong></div><div class="kpi"><span>Taxa de retorno (geral)</span><strong>${G.length ? Math.round(voltaram / G.length * 100) + "%" : "—"}</strong></div></div>
    <div class="cols stk">${M.map(([d, a1, a2]) => `<div class="c"><b>${a1 + a2 || ""}</b><span class="bars" style="height:${(a1 + a2) / mx * 100}%"><i class="r" style="flex:${a2}"></i><i class="nv" style="flex:${a1}"></i></span><em>${esc(d.toLocaleDateString("pt-BR", { month: "short" }).replace(".", ""))}</em></div>`).join("")}</div>
    <p class="hint"><span class="lg nv"></span>Primeiro atendimento do cliente &nbsp; <span class="lg r"></span>Retorno — últimos 6 meses. Taxa de retorno: ${voltaram} de ${G.length} clientes já contrataram mais de uma vez.</p>`;
  }
  if (k === "funil") return hbars([...ETAPAS.map(([e, l]) => [l, A.filter(a => status(a) === e).length]), ["Não realizados", fal.length]]);
  if (k === "mensal") {
    const n = new Date(), M = [];
    for (let i = 5; i >= 0; i--) { const d = new Date(n.getFullYear(), n.getMonth() - i, 1); M.push([d, S.at.filter(a => { const f = pdate(a.etapas?.finalizado); return status(a) === "finalizado" && f && f.getFullYear() === d.getFullYear() && f.getMonth() === d.getMonth() }).reduce((s, a) => s + calc(a).final, 0)]) }
    const mx = Math.max(1, ...M.map(m => m[1]));
    return `<div class="cols">${M.map(([d, v]) => `<div class="c"><b>${v ? esc(brl(v).replace(/,\d\d$/, "")) : ""}</b><i style="height:${v / mx * 100}%"></i><em>${esc(d.toLocaleDateString("pt-BR", { month: "short" }).replace(".", ""))}</em></div>`).join("")}</div><p class="hint">Atendimentos finalizados nos últimos 6 meses (independe do período escolhido).</p>`;
  }
  if (k === "top") { const c = {}; A.filter(a => !a.fracassado).forEach(a => (a.itens || []).forEach(i => c[i.nome] = (c[i.nome] || 0) + (num(i.qtd) || 1))); return hbars(Object.entries(c).sort((a, b) => b[1] - a[1]).slice(0, 6)) }
  if (k === "local") { const t = fin.filter(a => a.local === "teg"), o = fin.filter(a => a.local !== "teg"); const s = L => L.reduce((x, a) => x + calc(a).final, 0); return hbars([[TEG, s(t)], ["Outros endereços", s(o)]], brl) + `<p class="hint">${t.length} no prédio · ${o.length} fora (finalizados)</p>` }
  if (k === "tempo") {
    const c = {}; fin.forEach(a => { const d = duracao(a); if (d > 0) { const nm = (a.itens || []).map(i => i.nome).join(" + ") || "Sem reparo"; (c[nm] = c[nm] || []).push(d) } });
    const R = Object.entries(c).map(([n, v]) => [n, v.reduce((a, b) => a + b, 0) / v.length]).sort((a, b) => b[1] - a[1]).slice(0, 6);
    const all = fin.map(duracao).filter(d => d > 0);
    return (all.length ? `<p style="margin:0 0 10px">Média geral: <b>${esc(fdur(all.reduce((a, b) => a + b, 0) / all.length))}</b></p>` : "") + hbars(R, fdur);
  }
  if (k === "fracassos") { const c = {}; fal.forEach(a => { const m = (a.motivo || "Sem motivo").trim(); c[m] = (c[m] || 0) + 1 }); return hbars(Object.entries(c).sort((a, b) => b[1] - a[1]).slice(0, 6)) }
}
function renderDash() {
  const c = dashCfg(); $("#periodo").value = c.periodo; $("#dash").classList.toggle("editing", editingDash); $("#personalizar").textContent = editingDash ? "Concluir" : "Personalizar";
  const ks = c.ordem.filter(k => editingDash || !c.ocultos.includes(k));
  $("#dash").innerHTML = (editingDash ? '<p class="hint" style="grid-column:1/-1;margin:0">Use as setas para reordenar e “Ocultar” para esconder cada bloco.</p>' : "") + ks.map(k => {
    const w = WID.find(x => x[0] === k), off = c.ocultos.includes(k);
    return `<section class="w ${w[2] ? "wide" : ""} ${off ? "off" : ""}"><div class="wtools"><button class="btn sm" data-mv="${k}" data-d="-1" aria-label="Mover para cima">↑</button><button class="btn sm" data-mv="${k}" data-d="1" aria-label="Mover para baixo">↓</button><button class="btn sm" data-hide="${k}">${off ? "Mostrar" : "Ocultar"}</button></div><h3>${esc(w[1])}</h3>${off ? "" : widget(k, c.periodo)}</section>`;
  }).join("") + (!S.at.length && !editingDash ? '<div class="empty" style="grid-column:1/-1"><h3>Seu painel se preenche sozinho</h3>Cadastre os <a href="#reparos">tipos de reparo</a> e depois o primeiro atendimento.</div>' : "");
}
$("#personalizar").onclick = () => { editingDash = !editingDash; renderDash() };
$("#periodo").onchange = e => { S.dash = { ...dashCfg(), periodo: e.target.value }; renderDash(); saveDash() };
$("#dash").addEventListener("click", e => {
  const b = e.target.closest("button"); if (!b) return; const c = dashCfg();
  if (b.dataset.mv) { const i = c.ordem.indexOf(b.dataset.mv), j = i + +b.dataset.d; if (j < 0 || j >= c.ordem.length) return;[c.ordem[i], c.ordem[j]] = [c.ordem[j], c.ordem[i]] }
  else if (b.dataset.hide) { const k = b.dataset.hide; c.ocultos = c.ocultos.includes(k) ? c.ocultos.filter(x => x !== k) : [...c.ocultos, k] } else return;
  S.dash = c; renderDash(); saveDash();
});
