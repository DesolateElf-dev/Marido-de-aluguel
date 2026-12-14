# Histórico de versões

Formato: [versionamento semântico](https://semver.org/lang/pt-BR/) — `MAIOR.MENOR.CORREÇÃO`.
Cada versão tem uma tag `vX.Y.Z` no GitHub (aba *Tags* / *Releases* do repositório). A versão em uso aparece no app em **Conta**, no rodapé.

## [1.1.0] — 2026-12-14
### Alterado
- O título do evento enviado ao **Outlook** (link e arquivo .ics) agora traz o **reparo e o cliente**: `Trocar chuveiro – Dona Marta`. Com vários reparos: `2x Trocar torneira + Instalar varal – Sr. Paulo`. Sem reparo escolhido: `Reparo – Cliente`.
### Corrigido
- Ao abrir uma janela ou tela, o app não "rouba" mais o cursor de quem já começou a digitar em outro campo (o texto podia ir para o campo errado).
### Adicionado
- Número da versão exibido em **Conta**.
- Este `CHANGELOG.md` e as tags de versão no GitHub.

## [1.0.1] — 2026-12-14
### Corrigido
- O app passa a abrir sempre no **Painel**. O lembrete de troca da senha inicial deixou de ser uma janela por cima da tela inicial e virou um aviso discreto no topo, com **Trocar agora** e **Já troquei** (para quem trocou a senha pelo link de "Esqueceu a senha?").
- As quatro abas cabem na tela do iPhone.

## [1.0.0] — 2026-12-14
Primeira versão publicada no GitHub Pages, com o Firebase configurado.
- Login com e-mail e senha, troca de senha e "Esqueceu a senha?" (só em produção).
- Atendimentos com etapas, duração do reparo, motivo de não realização e opção **Teg - Apto**.
- Catálogo de reparos com cálculo de preço (hora, materiais, deslocamento, lucro).
- Cadastro de clientes e métrica de **clientes novos x recorrentes**.
- Painel personalizável; 4 paletas escuras.
- Envio ao Outlook (link e .ics); CSV; backup.
- Criptografia de ponta a ponta dos dados dos clientes (frase-chave + código de recuperação) e backup criptografado.
- Manuais de uso e do desenvolvedor; testes automatizados com os emuladores do Firebase.
