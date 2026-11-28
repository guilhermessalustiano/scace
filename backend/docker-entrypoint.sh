#!/bin/sh
# Executado a cada início do container: aplica migrations pendentes,
# cria o admin inicial (se o banco estiver vazio) e inicia o comando.
set -e

echo "[entrypoint] Aplicando migrations..."
npx prisma migrate deploy

echo "[entrypoint] Verificando usuário inicial..."
node prisma/seed.js

exec "$@"
