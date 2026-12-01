#!/usr/bin/env bash
# Importa um dump do MariaDB/MySQL para o container MySQL do Compose.
#
# Uso: scripts/import-dump.sh [--force] <arquivo.sql>
#
# - Remove linhas específicas do MariaDB (sandbox mode) e os comandos
#   CREATE DATABASE / USE do dump, importando no banco $MYSQL_DATABASE.
# - Recusa importar se o banco já tiver usuários, a menos que --force
#   seja passado (nesse caso o banco é APAGADO e recriado).
set -euo pipefail

FORCE=0
DUMP=""
for arg in "$@"; do
  case "$arg" in
    --force) FORCE=1 ;;
    -h|--help) sed -n '2,9p' "$0"; exit 0 ;;
    *) DUMP="$arg" ;;
  esac
done

if [ -z "$DUMP" ]; then
  echo "Uso: $0 [--force] <arquivo.sql>" >&2
  exit 1
fi
if [ ! -f "$DUMP" ]; then
  echo "Erro: arquivo '$DUMP' não encontrado." >&2
  exit 1
fi
DUMP="$(cd "$(dirname "$DUMP")" && pwd)/$(basename "$DUMP")"

cd "$(dirname "$0")/.."
if [ ! -f .env ]; then
  echo "Erro: .env não encontrado na raiz do projeto (cp .env.example .env)." >&2
  exit 1
fi
set -a; . ./.env; set +a
DB="${MYSQL_DATABASE:-scace}"
DB_USER="${MYSQL_USER:-scace}"

mysql_root() {
  docker compose exec -T -e MYSQL_PWD="$MYSQL_ROOT_PASSWORD" db \
    mysql -uroot --default-character-set=utf8mb4 "$@"
}

echo "==> Parando backend/frontend (se estiverem rodando)..."
docker compose stop backend frontend >/dev/null 2>&1 || true

echo "==> Iniciando o MySQL..."
docker compose up -d db

echo -n "==> Aguardando o MySQL ficar saudável"
for _ in $(seq 1 60); do
  status="$(docker inspect -f '{{.State.Health.Status}}' "$(docker compose ps -q db)" 2>/dev/null || true)"
  [ "$status" = "healthy" ] && break
  echo -n "."
  sleep 3
done
echo
if [ "$status" != "healthy" ]; then
  echo "Erro: MySQL não ficou saudável. Veja: docker compose logs db" >&2
  exit 1
fi

existing="$(mysql_root -N -e "SELECT COUNT(*) FROM \`$DB\`.Usuario" 2>/dev/null || echo 0)"
if [ "$existing" != "0" ] && [ "$FORCE" -ne 1 ]; then
  echo "Erro: o banco '$DB' já tem $existing usuário(s)." >&2
  echo "Use --force para APAGAR o banco e importar o dump mesmo assim." >&2
  exit 1
fi

echo "==> Recriando o banco '$DB'..."
mysql_root -e "DROP DATABASE IF EXISTS \`$DB\`;
  CREATE DATABASE \`$DB\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
  GRANT ALL PRIVILEGES ON \`$DB\`.* TO '$DB_USER'@'%';"

echo "==> Importando $(basename "$DUMP")..."
sed -e '/^\/\*M!999999/d' \
    -e '/^CREATE DATABASE /d' \
    -e '/^USE `/d' \
    "$DUMP" | mysql_root "$DB"

echo "==> Linhas por tabela:"
mysql_root -e "SELECT table_name AS tabela, table_rows AS linhas_aprox
  FROM information_schema.tables WHERE table_schema = '$DB' ORDER BY table_name;"

echo
echo "Importação concluída. Inicie o restante com: docker compose up -d"
