#!/usr/bin/env bash
# Reproduces the manual upgrade path documented in
# docs/upgrade-from-pre-auth.md against a fresh pre-auth database and
# asserts that the legacy Opportunity row is backfilled to
# 'legacy-migrated-user' and the init migration is baselined.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

MYSQL_HOST="${MYSQL_HOST:-127.0.0.1}"
MYSQL_PORT="${MYSQL_PORT:-3306}"
MYSQL_USER="${MYSQL_USER:-root}"
MYSQL_PASSWORD="${MYSQL_PASSWORD:-}"
MYSQL_DB="${MYSQL_DB:-opportunityos_upgrade}"

MYSQL=(mysql -h"$MYSQL_HOST" -P"$MYSQL_PORT" -u"$MYSQL_USER")
if [ -n "$MYSQL_PASSWORD" ]; then MYSQL+=(-p"$MYSQL_PASSWORD"); fi

export DATABASE_URL="mysql://${MYSQL_USER}:${MYSQL_PASSWORD}@${MYSQL_HOST}:${MYSQL_PORT}/${MYSQL_DB}"

echo "==> Creating fresh database $MYSQL_DB"
"${MYSQL[@]}" -e "DROP DATABASE IF EXISTS \`$MYSQL_DB\`; CREATE DATABASE \`$MYSQL_DB\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"

echo "==> Creating pre-auth schema"
"${MYSQL[@]}" "$MYSQL_DB" < "$ROOT/scripts/pre-auth-schema.sql"

echo "==> Inserting legacy row"
"${MYSQL[@]}" "$MYSQL_DB" -e "INSERT INTO \`Opportunity\` (\`id\`,\`updatedAt\`,\`title\`,\`organization\`,\`category\`,\`requiredDocuments\`) VALUES ('preauth-row-1', NOW(3), 'Test Internship', 'Test Org', 'INTERNSHIP', '[]');"

echo "==> Applying documented upgrade SQL"
UPGRADE_SQL="$(mktemp)"
trap 'rm -f "$UPGRADE_SQL"' EXIT
awk '/^```sql$/{f=1;next} /^```$/{f=0} f' "$ROOT/docs/upgrade-from-pre-auth.md" > "$UPGRADE_SQL"
"${MYSQL[@]}" "$MYSQL_DB" < "$UPGRADE_SQL"

echo "==> Baseline init migration"
npx prisma migrate resolve --applied 20261212155012_init

echo "==> Run migrate deploy"
npx prisma migrate deploy

echo "==> Assert legacy row is backfilled"
COUNT="$("${MYSQL[@]}" "$MYSQL_DB" -N -e "SELECT COUNT(*) FROM \`Opportunity\` WHERE \`id\`='preauth-row-1' AND \`userId\`='legacy-migrated-user';")"
if [ "$COUNT" != "1" ]; then
  echo "FAIL: legacy row not backfilled (count=$COUNT)" >&2
  exit 1
fi

MIG="$("${MYSQL[@]}" "$MYSQL_DB" -N -e "SELECT COUNT(*) FROM \`_prisma_migrations\` WHERE \`migration_name\`='20261212155012_init' AND \`rolled_back_at\` IS NULL;")"
if [ "$MIG" != "1" ]; then
  echo "FAIL: init migration not recorded (count=$MIG)" >&2
  exit 1
fi

echo "==> Upgrade path OK: legacy row backfilled and migration baselined."
