# Manual do desenvolvedor — Agenda de Reparos

Guia para quem for manter, depurar ou evoluir o app. Para o uso do dia a dia, veja o [`MANUAL_DE_USO.md`](MANUAL_DE_USO.md). Para a primeira implantação, veja o [`README.md`](README.md).

---

## Sumário
1. [Visão geral e decisões de arquitetura](#1-visão-geral-e-decisões-de-arquitetura)
2. [Estrutura do repositório](#2-estrutura-do-repositório)
3. [Rodando localmente](#3-rodando-localmente)
4. [Testes automatizados (emuladores + navegador)](#4-testes-automatizados-emuladores--navegador)
5. [Fluxo da aplicação](#5-fluxo-da-aplicação)
6. [Modelo de dados (Firestore)](#6-modelo-de-dados-firestore)
7. [Criptografia de ponta a ponta](#7-criptografia-de-ponta-a-ponta)
8. [Regras de negócio](#8-regras-de-negócio)
9. [Mapa do `app.js`](#9-mapa-do-appjs)
10. [Como fazer as mudanças mais comuns](#10-como-fazer-as-mudanças-mais-comuns)
11. [Segurança](#11-segurança)
12. [Deploy e operação](#12-deploy-e-operação)
13. [Depuração e problemas conhecidos](#13-depuração-e-problemas-conhecidos)
14. [Limitações e ideias de evolução](#14-limitações-e-ideias-de-evolução)
15. [Ferramentas e custos](#15-ferramentas-e-custos)

---

## 1. Visão geral e decisões de arquitetura

| Decisão | Motivo |
|---|---|
| **Site estático** (HTML + CSS + JS puro, sem build, sem framework) | Hospedagem grátis no GitHub Pages; qualquer dev edita com um editor de texto; nada para compilar ou atualizar. |
| **Firebase** (Authentication + Cloud Firestore), plano Spark | Login, recuperação de senha e banco sincronizado sem servidor próprio e sem custo. |
| **Firebase JS SDK 10.14.1 por ES modules do CDN `gstatic`** | Sem `npm` em produção. A versão está **fixada** nos `import` do `app.js`. |
| **Usuário único**, autorizado por **UID nas regras** do Firestore | O app é de uma pessoa só. O e-mail não aparece no código (o repositório é público). |
| **Criptografia de ponta a ponta** dos dados pessoais (Web Crypto, AES-256-GCM) | Nem quem acessa o Console do Firebase lê nomes, telefones e endereços. |
| **Toda a lógica roda no cliente** (filtros, painel, métricas) | O banco só guarda documentos; isso permite criptografar campos sem perder funcionalidade. |
| **Cache persistente do Firestore** (IndexedDB) | Funciona offline e sincroniza depois. |

Histórico: o app nasceu como artefato do Claude (persistência própria) e foi portado para GitHub Pages + Firebase. O formato do backup é compatível com as duas versões (veja a [seção 6.4](#64-formato-do-backup)).

---

## 2. Estrutura do repositório

```
/
├── index.html            # marcação das telas + CSS (incl. as 4 paletas)
├── app.js                # toda a lógica (ES module)
├── config.js             # configuração do Firebase e do ambiente (window.APP_CONFIG)
├── firestore.rules       # regras de segurança (copiar para o Console do Firebase)
├── manifest.webmanifest  # PWA: nome, ícones, cores
├── icon-192.png, icon-512.png, apple-touch-icon.png
├── .nojekyll             # o GitHub Pages serve os arquivos como estão
├── README.md             # implantação passo a passo
├── CHANGELOG.md          # histórico de versões (tags vX.Y.Z)
├── MANUAL_DE_USO.md      # manual do usuário
├── MANUAL_DO_DESENVOLVEDOR.md
└── dev/                  # NÃO é usado pelo app: ferramentas de teste
    ├── package.json      # firebase (SDK), firebase-tools (emuladores), playwright
    ├── firebase.json     # portas dos emuladores
    ├── rodar-testes.sh   # sobe emuladores → roda o teste → desliga
    └── testes/e2e.js     # teste de ponta a ponta
```

> A pasta `dev/` também é publicada pelo GitHub Pages, por ser um site estático, mas não contém segredos e não é carregada pelo app.

### `config.js`
```js
window.APP_CONFIG = {
  firebase: { apiKey, authDomain, projectId, storageBucket, messagingSenderId, appId }, // do Console do Firebase
  dominioProducao: "",  // domínio próprio que também deve contar como produção (opcional)
  emulador: false       // true = usa os emuladores locais (127.0.0.1:9099 e :8080); só para testes
};
```
Os valores de `firebase` **não são segredos**: são feitos para ficar no navegador. Quem protege os dados são as regras e a criptografia. Se `apiKey` contiver `COLE`, o app mostra "Falta configurar o Firebase".

---

## 3. Rodando localmente

Qualquer servidor estático serve. Abrir o arquivo direto (`file://`) não funciona, por causa dos ES modules.

```bash
python3 -m http.server 8000      # na raiz do repositório
# abra http://localhost:8000
```

- Fora de `*.github.io` (e de `dominioProducao`), o app roda em **modo desenvolvimento**: mostra a faixa amarela "Ambiente de desenvolvimento" e **esconde "Esqueceu a senha?"**. A regra está no topo do `app.js` (constante `PROD`).
- Com o `config.js` de produção, o app local fala com o **Firebase real**. Para isso, inclua `localhost` em *Authentication > Settings > Authorized domains* (já vem por padrão). **Cuidado:** nesse modo você mexe nos dados reais.
- Para mexer sem risco, use os **emuladores** ([seção 4](#4-testes-automatizados-emuladores--navegador)) com `emulador: true` num `config.js` local. Não comite essa alteração.

---

## 4. Testes automatizados (emuladores + navegador)

O teste de ponta a ponta usa os **emuladores oficiais do Firebase** (Auth e Firestore, que rodam na sua máquina sem tocar na nuvem) e o **Playwright** (Chromium).

### Requisitos
- Node.js 18 ou mais novo
- Java 11 ou mais novo (exigido pelo emulador do Firestore)

### Rodar
```bash
cd dev
npm install
npx playwright install chromium   # só na primeira vez
npm run testar
```

O `rodar-testes.sh`:
1. gera `dev/regras-teste.rules` a partir de `../firestore.rules`;
2. sobe os emuladores (projeto `demo-reparos`; o prefixo `demo-` impede qualquer acesso à nuvem);
3. roda `testes/e2e.js`;
4. desliga tudo, mesmo se o teste falhar.

O teste serve o app a partir da raiz do repositório, **substitui o `config.js`** por um que aponta para os emuladores, entrega o SDK do Firebase a partir de `node_modules` no lugar do CDN e simula dois endereços: `localhost` (desenvolvimento) e `teste.github.io` (produção).

### O que é verificado (19 checagens)
- **Ambientes:** faixa e "Esqueceu a senha?" corretos em desenvolvimento e em produção.
- **Regras:** um usuário sem permissão é barrado.
- **Primeiro acesso:** criação da frase-chave e código de recuperação; o app abre no Painel (sem janela por cima), com o aviso da senha inicial; "Trocar agora" e "Já troquei" escondem o aviso de vez.
- **Cadastro:** cliente novo, cliente recorrente e as etiquetas de novo/retorno.
- **Criptografia:** consulta o banco "por fora" e confere que nomes e telefones **não aparecem**.
- **Painel:** a métrica de clientes novos x recorrentes aparece.
- **Backup:** sai criptografado.
- **Recuperação:** sair, frase errada, recuperação pelo código de recuperação.
- **Esqueceu a senha:** o e-mail de redefinição é gerado.
- **Erros:** nenhum erro de JavaScript na página.

Capturas de tela vão para `dev/saida/`, que é ignorada pelo Git.

### Explorar manualmente com os emuladores
```bash
cd dev && npm run emuladores                       # deixa rodando
# crie um usuário de teste:
curl -s -X POST 'http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signUp?key=fake' \
  -H 'content-type: application/json' \
  -d '{"email":"dev@exemplo.com","password":"Teste-1234","returnSecureToken":true}'
# copie o localId para dev/regras-teste.rules (no lugar de PENDENTE); o emulador recarrega sozinho
```
Para usar o app servido por `http.server` com os emuladores, faça um `config.js` local com `emulador: true` e `projectId: "demo-reparos"`. Úteis:
- Ler o banco sem regras: `curl -H 'Authorization: Bearer owner' 'http://127.0.0.1:8080/v1/projects/demo-reparos/databases/(default)/documents/clientes'`
- Zerar o banco: `curl -X DELETE 'http://127.0.0.1:8080/emulator/v1/projects/demo-reparos/databases/(default)/documents'`
- Links de "Esqueceu a senha": `curl 'http://127.0.0.1:9099/emulator/v1/projects/demo-reparos/oobCodes'`

> **Dica de depuração:** se o navegador não conseguir falar com `127.0.0.1` a partir de outra origem, é a proteção de rede local do Chromium. O teste já lança o navegador com as flags que a desligam.

---

## 5. Fluxo da aplicação

```
carrega index.html → config.js → app.js (módulo)
        │
        ├─ Firebase não configurado → tela "Falta configurar o Firebase"
        │
onAuthStateChanged
        ├─ sem usuário ───────────────► tela LOGIN (#v-login)
        │                                 └─ "Esqueceu a senha?" (só PROD) → sendPasswordResetEmail
        └─ com usuário ─► escuta config/cofre
                              ├─ permission-denied → sair("sem permissão")
                              ├─ cofre não existe (confirmado pelo servidor) → COFRE: criar frase-chave
                              │      → mostra código de recuperação → Continuar
                              ├─ chave no IndexedDB válida para o cofre → APP
                              └─ senão → COFRE: desbloquear (frase) ou recuperar (código)
APP (entrarApp → startData)
        ├─ escuta coleções clientes, atendimentos, reparos → decifra → render
        ├─ escuta config/painel, config/preferencias (paleta), config/conta (aviso #avisoSenha no topo; nunca um diálogo)
        └─ migração: documentos antigos sem campo "p" são cifrados e regravados
```

- A função `gate()` decide entre as telas de cofre e o app. Ela é chamada a cada mudança em `config/cofre`.
- `sair(msg, soDeUid)` apaga a chave do aparelho (IndexedDB) e faz `signOut`. O parâmetro `soDeUid` evita derrubar um login novo que tenha acontecido enquanto uma desconexão por "sem permissão" ainda estava em andamento.
- **Navegação:** por hash (`#painel`, `#atendimentos`, `#clientes`, `#reparos`); `go()` mostra a seção e chama o render dela.
- **Renderização:** funções `render*()` geram HTML com template strings. **Todo** valor vindo do banco passa por `esc()`. Mantenha isso.

---

## 6. Modelo de dados (Firestore)

Tudo fica na raiz do banco. Os IDs são gerados no cliente por `uid()` (timestamp em base 36 + aleatório).

### 6.1 Coleções
**`clientes/{id}`**
| Campo | Tipo | Cifrado | Observação |
|---|---|---|---|
| `nome`, `telefone`, `obs` | string | **sim** (dentro de `p`) | |
| `criadoEm`, `atualizadoEm` | number (ms) | não | |

**`atendimentos/{id}`**
| Campo | Tipo | Cifrado | Observação |
|---|---|---|---|
| `clienteId` | string | não | referência a `clientes/{id}` |
| `cliente`, `whats` | string | **sim** | cópia do nome e do telefone no momento do salvamento (o app exibe o dado atual do cadastro; ver `nomeCli()`) |
| `apto`, `endereco`, `obs`, `motivo` | string | **sim** | |
| `local` | `"teg"` \| `"outro"` | não | `"teg"` = "Teg - Apto" (prédio) |
| `dataHora` | string `YYYY-MM-DDTHH:mm` (hora local) | não | data do agendamento |
| `itens[]` | `{rid, nome, qtd, horas, custoHora, materiais, deslocamento, lucro}` | não | **cópia** dos valores do catálogo no momento da escolha |
| `deslocamento` | number | não | deslocamento do atendimento (cobrado uma vez) |
| `deslManual` | bool | não | se o usuário editou o deslocamento |
| `valorFinal` | number \| null | não | `null` = usa o valor sugerido |
| `etapas` | `{contato, precificado, agendado, iniciado, finalizado}` → string data/hora local | não | presença = etapa concluída |
| `fracassado` | bool | não | |
| `criadoEm`, `atualizadoEm` | number | não | |
| `p` | string | — | envelope cifrado (ver [seção 7](#7-criptografia-de-ponta-a-ponta)) |

**`reparos/{id}`** (catálogo; não cifrado): `nome`, `horas`, `custoHora`, `materiais`, `deslocamento`, `lucro` (%).

### 6.2 Documentos de configuração (`config/…`)
| Documento | Conteúdo |
|---|---|
| `config/cofre` | dados da criptografia (ver [seção 7](#7-criptografia-de-ponta-a-ponta)) |
| `config/conta` | `{senhaTrocada: true, trocadaEm, informadoPeloUsuario?}`. Sem ele, o Painel mostra o aviso da senha inicial. É gravado ao trocar a senha em **Conta** ou ao tocar em **Já troquei**: uma troca feita pelo link de redefinição não é detectável pelo app. |
| `config/painel` | `{ordem: [ids], ocultos: [ids], periodo}` do painel personalizável |
| `config/preferencias` | `{paleta}` |

### 6.3 Armazenamento local
| Onde | Chave | Conteúdo |
|---|---|---|
| `localStorage` | `ar-paleta` | paleta, para pintar a tela antes do login |
| IndexedDB `ar-cofre`, store `k` | UID do usuário | `CryptoKey` AES-GCM **não exportável** (a chave de dados) |
| IndexedDB do Firestore | — | cache offline (com os campos **cifrados**) |

### 6.4 Formato do backup
- **v1 (legível, legado):** `{app:"agenda-reparos", versao:1, clientes?, atendimentos, reparos, painel}`. Vem da versão do Claude ou de versões anteriores deste app.
- **v2 (atual, cifrado):** `{app, versao:2, cifrado:true, exportadoEm, cofre:{v, iter, iterRec, salt, saltRec, wrapSenha, wrapRec, check}, dados:"v1:…"}`. Em `dados` vai o JSON `{clientes, atendimentos, reparos, painel}` cifrado com a chave de dados. O `cofre` vai junto para permitir abrir o backup mesmo depois que a frase-chave mudar ou em outro projeto.
- A restauração aceita os dois formatos. Cada documento passa por `put()`, que cifra de novo com a chave atual.

---

## 7. Criptografia de ponta a ponta

### 7.1 Esquema
```
chave de dados (DK): AES-GCM 256, aleatória, gerada no 1º acesso
   ├─ embrulhada por KEK₁ = PBKDF2-SHA256(frase-chave, salt, 600.000 iterações) → cofre.wrapSenha
   └─ embrulhada por KEK₂ = PBKDF2-SHA256(código normalizado, saltRec, 150.000) → cofre.wrapRec
cofre.check = AES-GCM(DK, "ok")   → valida se uma chave é a do cofre atual
```
- `config/cofre` = `{v:1, iter, iterRec, salt, saltRec, wrapSenha:{iv,ct}, wrapRec:{iv,ct}, check, criadoEm}`, tudo em base64.
- **Código de recuperação:** 32 caracteres do alfabeto `ABCDEFGHJKLMNPQRSTUVWXYZ23456789` (160 bits), em grupos de 4. `normCode()` remove traços e espaços e passa para maiúsculas.
- **Envelope de campo:** `"v1:" + base64(iv de 12 bytes) + ":" + base64(texto cifrado AES-GCM)`. Os campos sensíveis de um documento viram um único JSON cifrado no campo `p` (`selar()`); `abrirDoc()` faz o inverso. Os resultados ficam num cache por `p` (`decCache`).
- **Campos sensíveis:** constante `SENS` no `app.js`.
- **No aparelho:** a DK fica no IndexedDB como `CryptoKey` com `extractable: false`. O JavaScript consegue usá-la, mas não exportá-la. Ela é apagada em **Sair**.
- **Trocar a frase-chave:** desembrulha a DK como exportável com a frase atual e reembrulha com a nova. A DK **não muda**, então os dados não precisam ser cifrados de novo.
- **Migração automática:** no primeiro snapshot confirmado pelo servidor, documentos sem `p` que tenham campos sensíveis são cifrados e regravados.
- Documento que não decifra (por exemplo, cifrado com outra DK) aparece com `_ilegivel: true` e gera um aviso no topo.

### 7.2 Invariantes — não quebre
1. **Nunca** grave campos de `SENS` fora de `put()` / `selar()`.
2. **Nunca** mude a DK sem reciframento completo. Se um dia for preciso rotacionar a chave, faça uma rotina que leia tudo, gere uma DK nova, recifre tudo, atualize o cofre e só então descarte a antiga.
3. Ao mudar o formato do envelope, crie `"v2:"` e mantenha a leitura de `"v1:"`.
4. Diminuir as iterações do PBKDF2 enfraquece a proteção. Aumentar é seguro: o valor fica salvo no cofre (`iter`) e é aplicado na próxima troca de frase.

### 7.3 O que a criptografia **não** protege
- Campos não sensíveis (valores, datas, reparos, etapas).
- Um aparelho desbloqueado nas mãos de outra pessoa: a chave está no IndexedDB.
- O CSV exportado, que é legível por definição.
- Código malicioso publicado no repositório: ele rodaria com a chave em memória. Por isso o GitHub precisa de 2FA (ver [seção 11](#11-segurança)).

---

## 8. Regras de negócio

| Regra | Onde (`app.js`) |
|---|---|
| Preço do catálogo = `(horas × custoHora + materiais) × (1 + lucro/100) + deslocamento` | `precoRp()` |
| Atendimento: soma por item `qtd × (horas × custoHora + materiais)`, lucro aplicado sobre isso, **deslocamento uma vez só** | `calc()` |
| Deslocamento automático: 0 em "Teg - Apto"; senão, o **maior** deslocamento entre os itens (a menos que `deslManual`) | `deslAuto()`, `autoDesl()` |
| Valor final = `valorFinal` se preenchido; senão, o sugerido | `calc().final` |
| Status = última etapa marcada; `fracassado` tem prioridade | `etapaIdx()`, `status()` |
| Duração do reparo = `finalizado − iniciado` | `duracao()`, `fdur()` |
| Marcação automática: "contato" ao criar; "precificado" ao incluir o 1º reparo; "agendado" ao preencher data/hora | `openAt()`, `addItem()`, handler de `a_dataHora` |
| Validações ao salvar: cliente, apto (se Teg), motivo (se fracassou), iniciado antes de finalizado, data se agendado | `saveAt()` |
| **Cliente novo x recorrente:** atendimentos não fracassados do cliente em ordem cronológica (`ordemAt` = dataHora ou contato); o 1º é "novo", os demais são "retorno n" | `historico()`, `seqCli()`, `chaveCli()` |
| Atendimentos antigos sem `clienteId` são agrupados por telefone (≥ 8 dígitos) ou pelo nome em minúsculas | `chaveCli()` |
| Duplicidade de cliente: mesmo telefone (≥ 8 dígitos) ou mesmo nome (sem diferenciar maiúsculas) | `achaDup()` |
| Data de referência para os períodos do painel: finalizado, senão dataHora, senão contato | `refData()` |
| Título do evento no Outlook/.ics: `"<reparos> – <cliente>"`, reparos unidos por `" + "` e com `"2x "` quando a quantidade é maior que 1; sem reparo, `"Reparo – <cliente>"` | `tituloEvento()`, `listaReparos()` |
| Datas são **strings de hora local** (`localStr()`); nunca use `toISOString()` para elas | utilidades |

---

## 9. Mapa do `app.js`

O arquivo é dividido por comentários `/* ---------- seção ---------- */`:

| Seção | Conteúdo |
|---|---|
| ambiente | `PROD`, faixa de desenvolvimento, visibilidade do "Esqueceu a senha?" |
| paletas | `PALETAS`, `setPaleta()`; as cores ficam no CSS (`[data-paleta=…]`) |
| utilidades | `esc`, `num`, `brl`, `uid`, datas, `fdur`, auto-rótulos das tabelas `.stack` |
| regras de negócio | `precoRp`, `calc`, etapas, status, duração, helpers de cliente, `historico` |
| Firebase | inicialização, emuladores, cache persistente |
| criptografia | KDF, embrulho de chave, `encStr`/`decStr`, IndexedDB, `selar`/`abrirDoc` |
| (persistência) | `put`, `del`, `saveDash`, `savePref`, `startData`, `stopData` |
| autenticação | login, esqueci a senha, `gate()`, telas do cofre, troca de senha e de frase, `sair()` |
| navegação | `VIEWS`, `go()`, `renderAll()` |
| lista de atendimentos | `ticket()`, `renderLista()` |
| clientes | `renderClientes()`, `openCli()`, histórico, migração de legados |
| catálogo de reparos | `renderRp()`, `openRp()` |
| ficha de atendimento | `openAt()`, seletor de cliente, itens, resumo de preço, etapas, Outlook (`outlookUrl`, `ics`), `saveAt()` |
| diálogos e avisos | `openDlg`, `close`, `toast` |
| CSV e backup | exportação, backup cifrado, `abreBackup()`, restauração |
| painel | `WID`, `widget()`, `renderDash()`, personalização |

**Padrões do código:**
- Estado global em `S = {at, rp, cl, dash}`. A ficha em edição fica em `E`, uma cópia profunda; campos `_modo`, `_novo` e `_dupOk` são temporários e removidos antes de salvar.
- `put()` atualiza `S` na hora (otimista) e grava em seguida. O snapshot do Firestore confirma depois.
- Eventos por **delegação** (`addEventListener` no contêiner e checagem de `data-*`).
- Ao re-renderizar enquanto o usuário digita, atualize só a parte que muda (ex.: `drawSum()`), nunca o campo em foco.

---

## 10. Como fazer as mudanças mais comuns

**Novo campo num atendimento**
1. Inclua o `<input id="a_campo">` no template de `openAt()`.
2. Trate em `#atSheet` → `input` (`E.campo = t.value`).
3. Se for dado pessoal, adicione o nome em `SENS.atendimentos`. Os documentos antigos continuam válidos: o campo simplesmente não existe neles.
4. Se fizer sentido, inclua no CSV e no `descr()` (Outlook).

**Novo bloco no painel**
1. Acrescente `["id", "Título", largo?1:0]` em `WID`. Painéis já salvos recebem o bloco no fim automaticamente (`dashCfg()`).
2. Implemente o `if (k === "id")` em `widget(k, P)`. `A` são os atendimentos do período; use `hbars()` para barras horizontais.

**Nova paleta**
1. No CSS do `index.html`, crie `[data-paleta=nome]{--bg;--card;--soft;--line;--ink;--mut;--pri;--pri2;--acc;--acc2;--link}`. `--pri` leva texto branco por cima e `--acc` leva texto escuro: confira o contraste.
2. Adicione `["nome", "Rótulo", [bg, pri, acc]]` em `PALETAS`.

**Nova etapa de atendimento**
Inclua em `ETAPAS`. Atenção: a ordem define o status e a barra de progresso, e o CSV ganha uma coluna.

**Mudar a regra de preço**
Altere `calc()` e `precoRp()`. Os atendimentos guardam cópias dos valores do catálogo (`itens[]`), então os antigos não mudam quando o catálogo muda.

**Atualizar o SDK do Firebase**
Troque `10.14.1` nos três `import` do `app.js` **e** em `dev/package.json`, rode os testes e confira as notas de versão: `persistentLocalCache` e `onSnapshot` já mudaram de API no passado.

---

## 11. Segurança

**Regras do Firestore** (`firestore.rules`): leitura e escrita em **qualquer** documento só para `request.auth.uid == "<UID>"`. O UID é colado no Console, em *Firestore > Regras*; o arquivo do repositório mantém o marcador `COLE_AQUI_O_UID`.

**Checklist de configuração no Console do Firebase**
- Authentication: provedor e-mail/senha ativo; **criação de conta desativada** (*Settings > User actions*); proteção contra enumeração de e-mails ligada (padrão).
- *Authorized domains*: `desolateelf-dev.github.io` (e `localhost` só se necessário).
- Recomendado: restringir a API key no Google Cloud Console (*APIs e serviços > Credenciais*) a *HTTP referrers* `https://desolateelf-dev.github.io/*`.
- Recomendado: **App Check** com reCAPTCHA (gratuito), para o banco aceitar só o app.

**Contas**
- 2FA obrigatório nas contas **GitHub** (de quem pode publicar) e **Google** (dona do projeto Firebase).
- O repositório é público: **nunca** comite e-mails, senhas, UIDs, backups ou CSVs.

**XSS:** todo dado do banco é escapado com `esc()` antes de entrar no HTML. Links externos só saem de valores construídos pelo app (`waLink`, `outlookUrl`).

---

## 12. Deploy e operação

### Versionamento
- **Versionamento semântico:** `MAIOR` quando muda algo incompatível (ex.: formato de dados ou do cofre); `MENOR` para recurso novo; `CORREÇÃO` para correções.
- **A cada publicação:**
  1. atualize `APP_VERSAO`, no topo do `app.js`;
  2. registre a mudança no [`CHANGELOG.md`](CHANGELOG.md);
  3. rode os testes;
  4. faça o commit;
  5. crie a tag e envie:
```bash
git tag -a v1.2.0 -m "v1.2.0: resumo da mudança"
git push origin main --tags
```
- **Voltar a uma versão anterior:** `git checkout v1.0.1 -- .`, depois commit e push em `main`. Os dados do Firebase não voltam junto.

### Publicação
- **Publicar:** um push para a branch `main` publica o app. O GitHub Pages está configurado em *Settings > Pages* → *Deploy from a branch* → `main` / `(root)`, e leva de 1 a 10 minutos.
- O CDN do GitHub Pages guarda cópias por ~10 minutos. Se alguém continuar vendo a versão antiga, peça um recarregamento forçado.
- **Antes de publicar:** rode `cd dev && npm run testar`.
- **Mudou `firestore.rules`?** Cole a nova versão no Console. O arquivo no repositório **não** é aplicado sozinho.
- **Mudou dados de forma incompatível?** Escreva uma migração no cliente (como a de cifrar documentos legados em `startData`) e mantenha a leitura do formato antigo.
- **Backup:** o plano Spark não tem backup automático do Firestore. Oriente o usuário a usar **Conta > Baixar backup** com frequência.

---

## 13. Depuração e problemas conhecidos

| Sintoma | Causa provável | O que fazer |
|---|---|---|
| "Falta configurar o Firebase" | `config.js` ainda com `COLE_AQUI…` | Preencher com os dados do Console |
| Login falha com `auth/unauthorized-domain` (no console) | domínio não autorizado | *Authentication > Settings > Authorized domains* |
| "Este usuário não tem permissão…" | UID nas regras diferente do usuário, ou regras não publicadas | Conferir o UID em *Authentication > Users* e publicar as regras |
| "Esqueceu a senha?" não aparece | rodando fora de `*.github.io` / `dominioProducao` | Esperado em desenvolvimento |
| E-mail de redefinição não chega | filtro de spam (comum no Hotmail) | Ver lixo eletrônico; personalizar o remetente em *Authentication > Templates* |
| "Frase-chave incorreta" com a frase certa | cofre trocado em outro aparelho, ou acentos e maiúsculas diferentes (a frase diferencia maiúsculas e acentos) | Tentar variações ou usar o código de recuperação |
| Aviso "X registro(s) não puderam ser lidos" | documento cifrado com outra chave de dados (ex.: cofre recriado) | Restaurar backup com a frase antiga; não apague o cofre manualmente |
| Dados não aparecem e "Ainda carregando…" | sem rede ou cache persistente indisponível (aba anônima) | Ver Network no DevTools; o app funciona sem o cache persistente |
| Teste local não fala com os emuladores | proteção de rede local do Chromium | Usar as flags do `e2e.js` |
| `resource-exhausted` / `quota-exceeded` | cota diária do Spark esgotada | Normaliza no dia seguinte; investigar laços de leitura/gravação |

**Ferramentas úteis:** DevTools > Application (IndexedDB `ar-cofre`, `localStorage`); Console do Firebase > *Firestore > Dados* (os documentos devem mostrar `p: "v1:…"`); *Firestore > Uso* (cotas).

> **Nunca** apague `config/cofre` no Console: sem ele, os dados cifrados ficam ilegíveis e o app pede para criar uma proteção **nova** (com outra chave).

---

## 14. Limitações e ideias de evolução

**Limitações conhecidas**
- Um único usuário (as regras liberam um UID). Para mais usuários, por exemplo um ajudante, seria preciso UIDs nas regras e compartilhamento da chave de dados (embrulhar a DK para cada usuário).
- Todos os documentos são carregados no cliente. Isso é tranquilo até alguns milhares de atendimentos; acima disso, paginar por período.
- Sem bloqueio por inatividade: a chave fica no aparelho até **Sair**.
- O Outlook é integrado por link e `.ics`, sem sincronização bidirecional. A sincronização real exigiria Microsoft Graph, com app registrado e OAuth.
- O `.gitignore` da raiz veio do modelo Next.js do GitHub; é inofensivo.

**Ideias**
- Bloqueio por inatividade (PIN ou frase após X minutos)
- App Check
- Telefone mascarado nas listas
- "Exportar dados deste cliente" (LGPD)
- Lembrete de backup mensal
- Fotos do antes e depois (o Firebase Storage hoje exige o plano Blaze, que é pago por uso; alternativa gratuita: fotos pequenas e comprimidas dentro do próprio Firestore)
- Recibo em PDF para o cliente

---

## 15. Ferramentas e custos

| Ferramenta | Uso | Custo |
|---|---|---|
| Git / GitHub | código e histórico (`DesolateElf-dev/Marido-de-aluguel`) | grátis |
| GitHub Pages | hospedagem estática | grátis (1 GB de site, 100 GB de tráfego por mês) |
| Firebase Authentication | login, redefinição de senha | grátis no Spark |
| Cloud Firestore | banco + sincronização + cache offline | grátis no Spark (por dia: 50 mil leituras, 20 mil gravações, 20 mil exclusões; 1 GB armazenado) |
| Firebase JS SDK 10.14.1 (CDN gstatic) | cliente do Firebase | grátis |
| Web Crypto API | AES-GCM, PBKDF2 | nativo do navegador |
| Google Fonts | Barlow / Barlow Condensed | grátis |
| Node.js, Java, firebase-tools, Playwright | **só desenvolvimento** (emuladores e testes) | grátis, open source |

O plano Spark **não tem cartão cadastrado**: ao estourar uma cota, o serviço para até o dia seguinte e **nada é cobrado**. Só há custo ao migrar para o plano Blaze ou contratar um domínio próprio.
