# Agenda de Reparos

Endereço do app: **https://desolateelf-dev.github.io/Marido-de-aluguel/**

App para registrar atendimentos de pequenos reparos: clientes, agendamentos (incluindo **Teg - Apto**), catálogo de reparos com cálculo de preço, etapas do atendimento com duração do reparo, envio ao Outlook e painel personalizável.

Tudo roda em serviços **gratuitos**:

| Parte | Serviço | Custo |
|---|---|---|
| Hospedagem do app | GitHub Pages | grátis |
| Login, senha e "Esqueceu a senha" | Firebase Authentication | grátis (plano Spark) |
| Banco de dados sincronizado | Cloud Firestore | grátis (plano Spark: 1 GB, 50 mil leituras/dia) |

Não é preciso cadastrar cartão de crédito em nenhum deles.

---

## Passo a passo para colocar no ar (cerca de 15 minutos)

### 1. Criar o projeto no Firebase
1. Acesse <https://console.firebase.google.com> com uma conta Google e clique em **Criar projeto** (ex.: `agenda-reparos`). O Google Analytics pode ficar desativado.
2. No menu **Criação > Authentication**, clique em **Vamos começar** e ative o provedor **E-mail/senha**.
3. Ainda em Authentication, aba **Usuários**, clique em **Adicionar usuário**:
   - E-mail: o e-mail de quem vai usar o app
   - Senha: a senha inicial combinada (ela será trocada no primeiro acesso)
4. Copie o **UID do usuário** que aparece na lista (vai ser usado no passo 2).
5. Em Authentication > **Configurações > Ações do usuário**, **desmarque "Ativar criação (inscrição)"**. Assim ninguém consegue criar conta nova pelo app.
6. Em Authentication > **Configurações > Domínios autorizados**, clique em **Adicionar domínio** e coloque `desolateelf-dev.github.io`.
7. (Opcional) Em Authentication > **Modelos**, mude o idioma dos e-mails para **Português (Brasil)**.

### 2. Criar o banco de dados e proteger os dados
1. Menu **Criação > Firestore Database > Criar banco de dados**. Escolha o local `southamerica-east1 (São Paulo)` e o **modo de produção**.
2. Na aba **Regras**, apague tudo, cole o conteúdo do arquivo [`firestore.rules`](firestore.rules), troque `COLE_AQUI_O_UID` pelo UID copiado no passo 1.4 e clique em **Publicar**.

Com isso, só esse usuário consegue ler ou gravar dados. Qualquer outra pessoa, mesmo com o link do app, vê apenas a tela de login.

### 3. Ligar o app ao Firebase
1. No Firebase, clique na engrenagem ⚙ > **Configurações do projeto** > **Seus apps** > ícone **`</>`** (Web). Dê um apelido e registre (não precisa marcar Hosting).
2. Copie os valores de `firebaseConfig` e cole no arquivo [`config.js`](config.js), no lugar dos textos `COLE_AQUI...` / `SEU-PROJETO`.

> Esses valores não são senhas: o Firebase foi feito para que fiquem visíveis no navegador. Quem protege os dados são as regras do passo 2 e o login.

### 4. Publicar no GitHub Pages
1. Crie uma conta em <https://github.com> (se ainda não tiver) e um repositório novo, por exemplo `agenda-reparos`.
2. Envie todos os arquivos desta pasta para o repositório (pelo botão **Add file > Upload files** do site, ou com `git push`).
3. No repositório: **Settings > Pages > Build and deployment**, em *Source* escolha **Deploy from a branch**, branch `main`, pasta `/ (root)`, e salve.
4. Em 1 ou 2 minutos o app estará em `https://desolateelf-dev.github.io/Marido-de-aluguel/`.

> Observação: no plano gratuito do GitHub, o repositório do Pages precisa ser **público**. Isso expõe apenas o código do app, nunca os dados (eles ficam no Firebase, protegidos pelo login). Por isso nenhum e-mail nem senha está escrito nos arquivos.

### 5. Primeiro acesso
1. Abra o link, entre com o e-mail e a senha inicial.
2. O app pede para **trocar a senha** logo no primeiro acesso. Depois disso, dá para trocar quando quiser em **Conta**.
3. No celular, use **Compartilhar > Adicionar à Tela de Início** (iPhone) ou **⋮ > Instalar app** (Android) para ter um ícone como se fosse um aplicativo.

---

## Segurança

- **Login obrigatório** com e-mail e senha (Firebase Authentication, com bloqueio automático após muitas tentativas erradas).
- **Regras do banco** liberam leitura e escrita somente para o UID cadastrado.
- **Inscrição desativada**: não é possível criar novas contas pelo app.
- **Troca de senha** em Conta: pede a senha atual antes de aceitar a nova (mínimo de 8 caracteres).
- **Criptografia dos dados dos clientes (de ponta a ponta):** nome, telefone, endereço, apartamento, observações e motivos são cifrados **no próprio aparelho** (AES-256-GCM, Web Crypto do navegador) antes de ir para o Firebase. No banco, e até no Console do Firebase, aparece só texto embaralhado. Valores, datas e reparos ficam abertos para o painel funcionar.
  - No primeiro acesso, o app pede uma **frase-chave** (diferente da senha de login) e mostra um **código de recuperação**. **Anote o código em papel**: se a frase-chave for esquecida, só ele devolve o acesso. O "Esqueceu a senha?" recupera o login, mas **não** os dados.
  - Cada aparelho pede a frase-chave uma vez; ela é pedida de novo depois de **Sair**.
  - Em **Conta** dá para trocar a frase-chave e gerar um novo código de recuperação.
  - Dados gravados antes da criptografia são cifrados automaticamente no primeiro acesso.
  - O **backup** sai criptografado. O **CSV** sai legível (para abrir no Excel), então guarde-o com cuidado.
- **Esqueceu a senha?** envia um link de redefinição para o e-mail. Esse botão só aparece no **ambiente produtivo** (o endereço `*.github.io` ou o domínio configurado em `config.js`). Em qualquer outro endereço (ex.: abrindo o arquivo no computador para testes) o app mostra a faixa "Ambiente de desenvolvimento" e esconde essa opção.

## Clientes
- A aba **Clientes** guarda nome, telefone (com link direto para o WhatsApp) e observações, além do histórico de atendimentos, do total pago e da situação de cada um (novo ou recorrente).
- Ao criar um atendimento, ele escolhe um **cliente cadastrado** (busca por nome ou telefone) ou toca em **+ Novo cliente**. O novo cliente é cadastrado ao salvar. Se o nome ou o telefone já existir, o app avisa e oferece usar o cadastro existente.
- **Métrica de clientes novos x recorrentes:** cada atendimento que não fracassou é classificado como *primeiro atendimento do cliente* (cliente novo) ou *retorno* (2º, 3º…). O painel mostra, no período escolhido: clientes novos, atendimentos de retorno, clientes que voltaram, % do faturamento vindo de recorrentes, a taxa de retorno geral (clientes que contrataram mais de uma vez) e um gráfico dos últimos 6 meses.
- Atendimentos criados antes do cadastro de clientes (ou vindos de um backup antigo) aparecem com um aviso em Clientes. O botão **Criar clientes a partir deles** cria os cadastros e junta atendimentos do mesmo telefone ou do mesmo nome.

## Aparência
Em **Conta > Aparência** há 4 paletas, todas em modo escuro: **Cobalto**, **Cobre**, **Petróleo** e **Grafite & lima**. A escolha fica salva e acompanha o login em qualquer aparelho.

## Trazer os dados da versão do Claude
Na versão do Claude, use **Tipos de reparo > Baixar backup**. Aqui, abra **Conta > Restaurar backup** e escolha o arquivo. Depois, em **Clientes**, toque em **Criar clientes a partir deles**.

## Outlook
Ao salvar um agendamento, o botão **Adicionar ao Outlook** abre o Outlook (pessoal ou do trabalho) com o evento já preenchido. Também é possível **Baixar .ics**, que funciona em qualquer agenda.

## Custos

Dentro do uso de um profissional autônomo, o custo é **zero**:

| Item | Limite gratuito | Uso estimado do app |
|---|---|---|
| GitHub Pages | 1 GB de site, 100 GB de tráfego/mês | ~0,1 MB de site |
| Firebase Authentication (e-mail/senha) | 50 mil usuários ativos/mês | 1 usuário |
| Cloud Firestore — leituras | 50 mil por dia | algumas centenas por dia |
| Cloud Firestore — gravações | 20 mil por dia | dezenas por dia |
| Cloud Firestore — armazenamento | 1 GB | ~1 MB a cada mil atendimentos |
| E-mails de "Esqueceu a senha" | incluídos | — |
| Criptografia | embutida no navegador | — |

- O plano **Spark** do Firebase não tem cartão cadastrado: se algum limite estourasse, o serviço pararia até o dia seguinte, **sem cobrança**.
- Custos só apareceriam se vocês escolhessem algo pago: domínio próprio (ex.: `.com.br`, cerca de R$ 40/ano), mudar para o plano Blaze do Firebase (cobrança por uso) ou verificação em duas etapas por SMS.
- O app é independente da assinatura do Claude.

## Arquivos
| Arquivo | Para que serve |
|---|---|
| `index.html` | telas e estilos (paletas) |
| `app.js` | lógica do app, login e banco de dados |
| `config.js` | dados do projeto Firebase (preencher no passo 3) |
| `firestore.rules` | regras de segurança do banco (colar no passo 2) |
| `manifest.webmanifest`, `*.png` | ícone e instalação no celular |
| `MANUAL_DE_USO.md` | manual do usuário: primeiro acesso, recuperação de conta e de dados, custos |
| `MANUAL_DO_DESENVOLVEDOR.md` | arquitetura, modelo de dados, criptografia, testes e depuração |
| `dev/` | testes automatizados com os emuladores do Firebase (não é usado pelo app) |
