# Manual de uso — Agenda de Reparos

App para organizar os atendimentos de pequenos reparos: clientes, agendamentos, preços, etapas do serviço, Outlook e painel de resultados. Funciona no celular e no computador, pelo navegador.

- **Endereço do app:** https://desolateelf-dev.github.io/Marido-de-aluguel/
- **Quem pode entrar:** só o e-mail cadastrado no Firebase. Qualquer outra pessoa vê apenas a tela de login.

---

## Sumário
1. [Antes de tudo: as três "chaves"](#1-antes-de-tudo-as-três-chaves)
2. [Primeiro acesso](#2-primeiro-acesso)
3. [Uso no dia a dia](#3-uso-no-dia-a-dia)
4. [Recuperar a conta (esqueci a senha de login)](#4-recuperar-a-conta-esqueci-a-senha-de-login)
5. [Recuperar o acesso aos dados (esqueci a frase-chave)](#5-recuperar-o-acesso-aos-dados-esqueci-a-frase-chave)
6. [Celular novo, perdido ou roubado](#6-celular-novo-perdido-ou-roubado)
7. [Backup e exportação](#7-backup-e-exportação)
8. [Ferramentas usadas e custos](#8-ferramentas-usadas-e-custos)
9. [Dúvidas frequentes](#9-dúvidas-frequentes)

---

## 1. Antes de tudo: as três "chaves"

O app tem duas camadas de proteção, cada uma com sua chave, e um código reserva:

| Chave | Para que serve | Se esquecer… |
|---|---|---|
| **Senha de login** | Entrar no app (junto com o e-mail). | Dá para criar outra pelo e-mail: "Esqueceu a senha?". |
| **Frase-chave** | Ler os dados dos clientes (nome, telefone, endereço, observações), que ficam **criptografados**. | Use o **código de recuperação**. |
| **Código de recuperação** | Reserva da frase-chave. São 32 letras e números, como `ABCD-EFGH-…`. | Se a frase-chave **e** o código forem perdidos, os dados dos clientes **não podem mais ser lidos por ninguém**. |

> **Regra de ouro:** anote o código de recuperação **em papel** e guarde em casa, longe do celular. Não guarde só no próprio celular.

---

## 2. Primeiro acesso

Você vai precisar de: o e-mail de acesso e a **senha inicial** (combinada com quem instalou o app).

### 2.1 Entrar
1. Abra o endereço do app no navegador do celular (Safari no iPhone, Chrome no Android).
2. Em **Usuário (e-mail)**, digite o e-mail de acesso.
3. Em **Senha**, digite a senha inicial. O botão **Mostrar** exibe o que você digitou.
4. Toque em **Entrar**.

### 2.2 Criar a frase-chave (proteção dos dados)
Logo depois do primeiro login aparece a tela **Dados protegidos > Crie sua frase-chave**.
1. Invente uma frase **fácil de lembrar e difícil de adivinhar**, com pelo menos 10 caracteres. Exemplo: `chuveiro azul do apto 42`.
   - Ela deve ser **diferente** da senha de login.
2. Digite a frase duas vezes e toque em **Ativar proteção**. Pode levar 1 ou 2 segundos.

### 2.3 Guardar o código de recuperação
1. O app mostra o **código de recuperação**.
2. **Anote no papel**, letra por letra. Se quiser, toque em **Copiar código** e guarde também num lugar seguro fora do celular, como um gerenciador de senhas.
3. Marque **"Anotei o código num lugar seguro"** e toque em **Continuar**.

> Este código só aparece **agora**. Se perder, dá para gerar outro depois (veja a [seção 5.3](#53-perdi-o-código-de-recuperação-mas-sei-a-frase-chave)).

### 2.4 Trocar a senha inicial
O app abre no **Painel**. No topo aparece o aviso "Você ainda está com a senha inicial?".
1. Toque em **Trocar agora**. A janela **Conta** abre na parte de senha.
2. Em **Senha atual**, digite a senha inicial.
3. Em **Nova senha**, digite uma senha só sua, com pelo menos 8 caracteres, e repita.
4. Toque em **Salvar nova senha**. O aviso some.

Se a senha já foi trocada de outro jeito (pelo link de "Esqueceu a senha?" ou pelo Console do Firebase), toque em **Já troquei**: o aviso não aparece mais.

### 2.5 Escolher as cores (opcional)
Em **Conta > Aparência** há quatro paletas, todas no modo escuro: **Cobalto**, **Cobre**, **Petróleo** e **Grafite & lima**. A escolha vale para todos os aparelhos.

### 2.6 Instalar como aplicativo no celular (recomendado)
- **iPhone (Safari):** toque em **Compartilhar** (quadrado com seta) e depois em **Adicionar à Tela de Início**.
- **Android (Chrome):** toque em **⋮** e depois em **Instalar app** ou **Adicionar à tela inicial**.

O ícone de chave inglesa aparece na tela inicial e abre o app em tela cheia.

### 2.7 Cadastrar os tipos de reparo
Na aba **Reparos**, toque em **Começar com alguns exemplos** ou em **+ Novo tipo de reparo**. Para cada tipo, informe:
- **Horas de trabalho** estimadas
- **Custo da hora**
- **Materiais consumíveis** (R$)
- **Deslocamento** (R$)
- **Lucro** (%)

O app calcula o **preço sugerido** assim: (horas × custo da hora + materiais) × (1 + lucro %) + deslocamento.

---

## 3. Uso no dia a dia

### 3.1 Novo atendimento
Toque em **+ Novo atendimento**.

1. **Cliente**
   - **Cliente cadastrado:** busque pelo nome ou pelo telefone e toque no cliente. O app mostra se é o **primeiro atendimento** ou se o cliente está **voltando**.
   - **+ Novo cliente:** digite o nome e o telefone. O cliente é cadastrado quando você salva. Se o nome ou o telefone já existir, o app avisa e oferece **Usar este cadastro**, para evitar duplicados.
2. **Agendamento**
   - **Teg - Apto** (nosso prédio): informe o número do apartamento. Aqui o deslocamento é R$ 0 por padrão.
   - **Outro endereço:** digite o endereço completo.
   - **Data e hora** do serviço.
3. **Reparos:** escolha um ou mais no catálogo e ajuste a quantidade. Se o tipo não existir, use **+ Cadastrar novo tipo de reparo**, sem sair da ficha.
4. **Valor:** o app soma mão de obra, materiais, lucro e deslocamento. Para cobrar outro valor, preencha **Valor final**. Se deixar vazio, vale o valor sugerido.
5. **Etapas:** toque no círculo de cada etapa quando ela acontecer. O app registra data e hora, e você pode ajustar.
   1. Primeiro contato (WhatsApp)
   2. Precificado
   3. Agendado
   4. Iniciado (começo do reparo)
   5. Finalizado (fim do reparo). Aqui o app mostra a **duração do reparo**.
6. **Não aconteceu?** Marque **"O atendimento não aconteceu (fracassou)"** e informe o **motivo**. Há atalhos como "Achou caro" e "Sem resposta".
7. Toque em **Salvar atendimento**.

### 3.2 Enviar para o Outlook
Com data e hora preenchidas, a ficha mostra:
- **Adicionar ao Outlook:** abre o Outlook pessoal (Hotmail/Outlook.com) com o evento já preenchido. O título do evento traz o reparo e o cliente (ex.: "Trocar chuveiro – Dona Marta") e a descrição traz telefone, valor e observações. Basta salvar lá.
- **Outlook do trabalho:** o mesmo, para contas corporativas.
- **Baixar .ics:** arquivo que funciona em qualquer agenda (Outlook, Google Agenda, iPhone).

Depois de salvar um agendamento novo, também aparece um aviso com o link **Adicionar ao Outlook**.

### 3.3 Clientes
Na aba **Clientes**:
- Toque no nome para ver e editar os dados, as observações e o **histórico** de atendimentos.
- O telefone abre o **WhatsApp** direto.
- A **Situação** mostra se o cliente é **Novo** (1 atendimento) ou **Recorrente** (2 ou mais).
- **+ Atendimento**, dentro da ficha do cliente, abre um atendimento já com ele escolhido.

### 3.4 Painel
A aba **Painel** mostra os resultados do período escolhido: este mês, últimos 30 dias, este ano ou tudo.
- **Resumo:** faturado, valor em aberto, finalizados, taxa de sucesso, ticket médio e ganho por hora real.
- **Clientes novos x recorrentes:** clientes novos, atendimentos de retorno, clientes que voltaram, % do faturamento vindo de recorrentes, taxa de retorno e gráfico dos últimos 6 meses.
- **Também:** próximos agendamentos, atendimentos por etapa, faturamento por mês, reparos mais feitos, prédio x outros endereços, tempo de reparo e motivos de não realização.
- **Personalizar:** reordena os blocos com ↑ ↓ e esconde ou mostra cada um.

---

## 4. Recuperar a conta (esqueci a senha de login)

> O botão **"Esqueceu a senha?"** só aparece no endereço oficial do app, o ambiente produtivo. Se ele não aparecer, confira se o endereço é o da [página inicial](#manual-de-uso--agenda-de-reparos).

1. Na tela de login, toque em **Esqueceu a senha?**.
2. Digite o e-mail de acesso e toque em **Enviar link**.
3. Abra o e-mail que chega do Firebase (remetente `noreply@…firebaseapp.com`). **Confira a caixa de spam e a de lixo eletrônico**: no Hotmail isso é comum.
4. Clique no link, crie a nova senha e volte ao app para entrar com ela.

**Importante:** trocar a senha de login **não mexe** na frase-chave. Os dados continuam protegidos pela mesma frase.

**Outros casos:**
- **"Muitas tentativas. Aguarde alguns minutos":** o Firebase bloqueia temporariamente depois de várias senhas erradas. Espere de 15 a 30 minutos e tente de novo.
- **Perdeu o acesso ao próprio e-mail:** o administrador do projeto Firebase (quem criou o projeto) pode definir uma senha nova em **Console do Firebase > Authentication > Usuários > ⋮ > Redefinir senha**, ou trocar o e-mail do usuário.
- **Para trocar a senha estando logado:** use **Conta > Trocar senha**.

---

## 5. Recuperar o acesso aos dados (esqueci a frase-chave)

A frase-chave é pedida no primeiro acesso de cada aparelho e sempre que você entra de novo depois de tocar em **Sair**.

### 5.1 Esqueci a frase-chave, mas tenho o código de recuperação
1. Na tela **Desbloquear dados**, toque em **Esqueci a frase-chave**.
2. Digite o **código de recuperação**. Pode ser com ou sem traços, em maiúsculas ou minúsculas.
3. Crie uma **nova frase-chave** e repita.
4. Toque em **Definir nova frase-chave**.

A nova frase passa a valer em **todos os aparelhos**. O código de recuperação continua o mesmo.

### 5.2 Quero trocar a frase-chave (sei a atual)
**Conta > Frase-chave dos dados**: digite a atual e a nova, duas vezes, e toque em **Trocar frase-chave**.

### 5.3 Perdi o código de recuperação, mas sei a frase-chave
**Conta > "Perdeu o código de recuperação? Gerar um novo"**: digite a frase-chave e toque em **Gerar novo código**. Anote o novo código; o anterior **deixa de valer**.

### 5.4 Perdi a frase-chave **e** o código
Os dados dos clientes (nomes, telefones, endereços, observações) **não podem ser recuperados**: nem pelo app, nem pelo Firebase, nem por um programador. É isso que garante que ninguém mais consiga lê-los.

O que ainda dá para aproveitar:
- Valores, datas, reparos e etapas continuam no banco, sem os dados pessoais.
- Um **CSV** exportado antes (veja a [seção 7](#7-backup-e-exportação)) tem os dados legíveis.
- Um aparelho que **ainda esteja desbloqueado** (onde ninguém tocou em Sair) continua lendo os dados. Nele, vá em **Conta** e **gere um novo código de recuperação** ou **troque a frase-chave**. Para isso é preciso saber a frase atual. Se não souber, use esse aparelho para **exportar um CSV** e recadastrar.

---

## 6. Celular novo, perdido ou roubado

- **Celular novo:** abra o app, entre com e-mail e senha e digite a frase-chave. Pronto: os dados vêm da nuvem.
- **Celular perdido ou roubado:**
  1. Em outro aparelho, entre no app e troque a **senha de login** (**Conta > Trocar senha**). O aparelho perdido perde o acesso à nuvem em até 1 hora.
  2. Troque também a **senha da conta de e-mail**.
  3. Se o celular perdido não tinha bloqueio de tela, considere que os dados já baixados nele podem ter sido vistos.
- **Celular emprestado ou compartilhado:** ao terminar, toque em **Conta > Sair**. Isso apaga a chave dos dados daquele aparelho.

---

## 7. Backup e exportação

| Opção | Onde | Como sai | Para quê |
|---|---|---|---|
| **Baixar backup** | Conta | **Criptografado** (só abre com a frase-chave ou o código de recuperação) | Cópia de segurança completa. Recomendado uma vez por mês. |
| **Restaurar backup** | Conta | — | Traz de volta um backup deste app ou da versão antiga do Claude. |
| **Exportar CSV** | Atendimentos | **Legível**, abre no Excel | Planilhas e contabilidade. **Guarde com cuidado** e apague quando não precisar mais. |

Ao restaurar um backup feito **antes de uma troca de frase-chave**, o app pede a frase daquela época ou o código de recuperação.

Para trazer os dados da versão antiga (a do Claude), baixe o backup lá, restaure aqui e depois, na aba **Clientes**, toque em **Criar clientes a partir deles**.

---

## 8. Ferramentas usadas e custos

| Ferramenta | O que faz no app | Custo | Limite gratuito × uso esperado |
|---|---|---|---|
| **GitHub** (repositório `DesolateElf-dev/Marido-de-aluguel`) | Guarda o código do app e o histórico de versões (Git). | Grátis | Repositórios públicos ilimitados. |
| **GitHub Pages** | Hospeda o app no endereço `desolateelf-dev.github.io`. | Grátis | 1 GB de site e 100 GB de tráfego por mês; o app tem ~0,1 MB. |
| **Firebase Authentication** (Google) | Login com e-mail e senha, "Esqueceu a senha?" e bloqueio de tentativas. | Grátis (plano Spark) | 50 mil usuários ativos por mês; o app usa 1. |
| **Cloud Firestore** (Google) | Banco de dados na nuvem, sincronizado entre os aparelhos. | Grátis (plano Spark) | Por dia: 50 mil leituras e 20 mil gravações; 1 GB de armazenamento. O uso esperado é de centenas de leituras e dezenas de gravações por dia, e cerca de 1 MB a cada mil atendimentos. |
| **Web Crypto** (do próprio navegador) | Criptografia AES-256 dos dados dos clientes. | Grátis | Sem limite. |
| **Google Fonts** | Fontes Barlow e Barlow Condensed. | Grátis | Sem limite. |
| **Outlook** (Microsoft) | Recebe os agendamentos por link ou arquivo .ics. | Grátis | Usa a conta Outlook que você já tem. |

**Resumo: custo mensal R$ 0.**
- O plano Spark do Firebase **não tem cartão de crédito cadastrado**. Se algum limite fosse ultrapassado, o app ficaria fora do ar até o dia seguinte, mas **nunca geraria cobrança**.
- Custos só aparecem se vocês escolherem algo opcional:
  - domínio próprio, como `reparos.com.br`: cerca de R$ 40 por ano;
  - plano Blaze do Firebase: cobrança por uso, só necessário para recursos avançados;
  - login com código por SMS.
- O app **não depende** de assinatura do Claude nem de nenhum outro serviço pago.

---

## 9. Dúvidas frequentes

**Abri o app e apareceu "Ambiente de desenvolvimento".**
Você está num endereço de testes. Use o endereço oficial.

**O app diz "Ainda carregando seus dados…".**
Confira a internet. O que for salvo sem conexão fica guardado no aparelho e sincroniza quando a conexão voltar.

**Atualizaram o app e eu não vejo a novidade.**
Feche o app e abra de novo. Se não resolver, puxe a página para baixo para recarregar (ou use Ctrl+Shift+R no computador). O GitHub Pages leva até 10 minutos para atualizar.

**Aparece o aviso "Você ainda está com a senha inicial?", mas eu já troquei.**
Isso acontece quando a senha foi trocada pelo link de "Esqueceu a senha?". Toque em **Já troquei** e o aviso some de vez.

**Posso usar no computador?**
Sim. Abra o mesmo endereço, entre com e-mail e senha e digite a frase-chave.

**Alguém com o link consegue ver meus clientes?**
Não. Sem e-mail e senha, a pessoa vê só a tela de login. Mesmo quem tiver acesso ao banco de dados vê os dados pessoais embaralhados, sem a frase-chave.
