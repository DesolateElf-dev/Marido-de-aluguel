#!/usr/bin/env bash
# Sobe os emuladores do Firebase (login + banco), roda o teste de ponta a ponta e desliga tudo.
# Uso: cd dev && npm install && npx playwright install chromium && npm run testar
set -euo pipefail
cd "$(dirname "$0")"
# regras de teste = regras reais, com um UID provisório (o teste troca pelo UID do usuário criado)
sed 's/COLE_AQUI_O_UID/PENDENTE/' ../firestore.rules > regras-teste.rules
npx firebase emulators:start --only auth,firestore --project demo-reparos > emuladores.log 2>&1 &
EMU=$!
trap 'kill $EMU 2>/dev/null; pkill -f cloud-firestore-emulator 2>/dev/null || true' EXIT
for i in $(seq 1 90); do grep -q "All emulators ready" emuladores.log && break; sleep 2; done
grep -q "All emulators ready" emuladores.log || { echo "Emuladores não subiram; veja dev/emuladores.log"; exit 1; }
node testes/e2e.js
