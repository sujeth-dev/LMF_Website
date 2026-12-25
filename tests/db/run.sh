#!/usr/bin/env bash
# Runs migrations, seed and access checks. Uses DATABASE_URL (an empty database)
# if set, otherwise starts a throwaway local Postgres. With --serve it then keeps
# running as the backend for the browser tests.
set -euo pipefail
cd "$(dirname "$0")/../.."
if [ -z "${DATABASE_URL:-}" ]; then
  bin=$(ls -d /usr/lib/postgresql/*/bin | tail -1); dir=$(mktemp -d); as=()
  if [ "$(id -u)" = 0 ]; then chown postgres "$dir"; as=(runuser -u postgres --); fi
  (cd / && "${as[@]}" "$bin/initdb" -D "$dir/d" -U postgres -A trust >/dev/null
   "${as[@]}" "$bin/pg_ctl" -D "$dir/d" -w -l "$dir/log" -o "-k $dir -c listen_addresses=" start >/dev/null)
  trap '(cd / && "${as[@]}" "$bin/pg_ctl" -D "$dir/d" -m immediate stop >/dev/null); rm -rf "$dir"' EXIT
  DATABASE_URL="postgresql:///postgres?host=$dir&user=postgres"
fi
run() { psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -q -o /dev/null -f "$1"; }
run tests/db/roles.sql
# One transaction per file, as the hosted service applies them.
for f in supabase/migrations/*.sql; do psql "$DATABASE_URL" -1 -v ON_ERROR_STOP=1 -q -o /dev/null -f "$f"; done
run supabase/seed.sql; run supabase/seed.sql
psql "$DATABASE_URL" -qc 'update private.settings set allow_test_payments = true'
for f in tests/db/*.test.sql; do run "$f"; echo "ok $f"; done
if [ "${1:-}" = --serve ]; then DATABASE_URL="$DATABASE_URL" node tests/e2e/backend.ts; fi
