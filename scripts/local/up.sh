#!/usr/bin/env bash
# Sobe Supabase local, aplica as migrations, gera o certificado do stub Stripe,
# grava scripts/local/.env.generated e roda o seed.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
cd "$ROOT"

if ! docker info >/dev/null 2>&1; then
  echo "Docker não está acessível. Inicie o daemon antes de continuar." >&2
  exit 1
fi

# Neste ambiente o iptables legacy deixa FORWARD em DROP e os containers
# não alcançam o Postgres. O backend nft do Docker não substitui essa policy.
if command -v iptables-legacy >/dev/null; then
  sudo iptables-legacy -P FORWARD ACCEPT || true
fi

# O migrador do CLI estoura timeout de ~60s neste conjunto de migrations.
# O banco sobe vazio e os SQL são aplicados direto no Postgres, em ordem.
MIG_DIR="$ROOT/src/server/supabase/migrations"
STASH="$ROOT/scripts/local/.migrations-stash"
mkdir -p "$STASH"
shopt -s nullglob
arquivos=("$MIG_DIR"/*.sql)
restore_migrations() {
  if compgen -G "$STASH/*.sql" >/dev/null; then
    mv "$STASH"/*.sql "$MIG_DIR/"
  fi
}
trap restore_migrations EXIT
if ((${#arquivos[@]})); then
  mv "${arquivos[@]}" "$STASH/"
fi
set +e
supabase start --workdir src/server \
  --exclude studio \
  --exclude logflare \
  --exclude vector \
  --exclude edge-runtime \
  --exclude imgproxy \
  --exclude storage-api \
  --exclude realtime
start_status=$?
set -e
restore_migrations
trap - EXIT
if [[ $start_status -ne 0 ]]; then
  echo "supabase start falhou (código $start_status)." >&2
  exit "$start_status"
fi

DB_CONTAINER="$(docker ps --format '{{.Names}}' | grep '^supabase_db_' | head -1)"
if [[ -z "$DB_CONTAINER" ]]; then
  echo "Container do Postgres não encontrado." >&2
  exit 1
fi
tem_perfil="$(docker exec "$DB_CONTAINER" psql -U postgres -d postgres -tAc "select to_regclass('public.\"Perfil\"')")"
if [[ "$tem_perfil" != "Perfil" ]]; then
  docker exec -e PGPASSWORD=postgres -i "$DB_CONTAINER" psql -U supabase_admin -d postgres -v ON_ERROR_STOP=1 <<'SQL'
CREATE TABLE IF NOT EXISTS storage.buckets (
  id text PRIMARY KEY,
  name text,
  public boolean,
  file_size_limit bigint,
  allowed_mime_types text[]
);
CREATE TABLE IF NOT EXISTS storage.objects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  bucket_id text,
  name text
);
ALTER TABLE storage.buckets ENABLE ROW LEVEL SECURITY;
ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;
GRANT ALL ON storage.buckets, storage.objects TO postgres;
GRANT USAGE ON SCHEMA storage TO postgres;
SQL
  for sql in "$MIG_DIR"/*.sql; do
    versao="$(basename "$sql" | cut -d_ -f1)"
    echo "migration $versao"
    docker exec -i "$DB_CONTAINER" psql -U postgres -d postgres -v ON_ERROR_STOP=1 <"$sql"
    nome="$(basename "$sql" .sql)"
    docker exec "$DB_CONTAINER" psql -U postgres -d postgres -v ON_ERROR_STOP=1 \
      -c "insert into supabase_migrations.schema_migrations(version, name) values ('$versao', '${nome#${versao}_}') on conflict do nothing" || true
  done
  docker exec "$DB_CONTAINER" psql -U postgres -d postgres -c "NOTIFY pgrst, 'reload schema';"
fi

ENV_FILE="$ROOT/scripts/local/.env.generated"
supabase status --workdir src/server -o env >"$ENV_FILE"

# O CLI nomeia as chaves de forma instável entre versões. Normaliza as que o app lê.
python3 - "$ENV_FILE" <<'PY'
import sys
from pathlib import Path
p = Path(sys.argv[1])
raw = {}
for line in p.read_text().splitlines():
    if not line or line.startswith('#') or '=' not in line:
        continue
    k, v = line.split('=', 1)
    raw[k.strip()] = v.strip().strip('"')
def pick(*keys):
    for k in keys:
        if raw.get(k):
            return raw[k]
    return ''
url = pick('API_URL', 'SUPABASE_URL')
anon = pick('ANON_KEY', 'SUPABASE_ANON_KEY', 'PUBLISHABLE_KEY')
secret = pick('SERVICE_ROLE_KEY', 'SUPABASE_SERVICE_ROLE_KEY', 'SECRET_KEY')
lines = [
    f'SUPABASE_URL={url}',
    f'SUPABASE_PUBLISHABLE_KEY={anon}',
    f'SUPABASE_SECRET_KEY={secret}',
    f'API_URL={url}',
    f'ANON_KEY={anon}',
    f'SERVICE_ROLE_KEY={secret}',
]
p.write_text('\n'.join(lines) + '\n')
print('env', url)
PY

CERT_DIR="$ROOT/scripts/local/certs"
mkdir -p "$CERT_DIR"
if [[ ! -f "$CERT_DIR/stripe.crt" ]]; then
  openssl req -x509 -newkey rsa:2048 -keyout "$CERT_DIR/stripe.key" -out "$CERT_DIR/stripe.crt" \
    -days 30 -nodes -subj "/CN=api.stripe.com" -addext "subjectAltName=DNS:api.stripe.com"
fi

if ! grep -q '[[:space:]]api\.stripe\.com' /etc/hosts; then
  echo '127.0.0.1 api.stripe.com' | sudo tee -a /etc/hosts >/dev/null
fi

# O SDK do Stripe fala com a porta 443. Redireciona só o loopback para o stub.
if sudo iptables -t nat -C OUTPUT -p tcp -d 127.0.0.1 --dport 443 -j REDIRECT --to-ports 8443 2>/dev/null; then
  :
else
  sudo iptables -t nat -A OUTPUT -p tcp -d 127.0.0.1 --dport 443 -j REDIRECT --to-ports 8443
fi

set -a
# shellcheck disable=SC1090
source "$ENV_FILE"
set +a
export NEXT_PUBLIC_SITE_URL="${NEXT_PUBLIC_SITE_URL:-http://127.0.0.1:3000}"
export NEXT_PUBLIC_SUPABASE_URL="$SUPABASE_URL"
export PAYMENT_PROVIDER=stripe
export STRIPE_SECRET_KEY="${STRIPE_SECRET_KEY:-sk_test_local_e2e}"
export STRIPE_WEBHOOK_SECRET="${STRIPE_WEBHOOK_SECRET:-whsec_local_e2e}"
export RESEND_API_KEY="${RESEND_API_KEY:-re_local_e2e}"
export RESEND_FROM="${RESEND_FROM:-InGift <local@ingift.test>}"
export RESEND_BASE_URL="${RESEND_BASE_URL:-http://127.0.0.1:4010}"
export SUPERFRETE_API_URL="${SUPERFRETE_API_URL:-http://127.0.0.1:4010}"
export SUPERFRETE_TOKEN="${SUPERFRETE_TOKEN:-token-local}"
export SUPERFRETE_SANDBOX=true
export FRETE_PROVIDER=superfrete
export STUB_CERT="$CERT_DIR/stripe.crt"
export STUB_KEY="$CERT_DIR/stripe.key"
export NODE_EXTRA_CA_CERTS="$CERT_DIR/stripe.crt"

if ! curl -sf "http://127.0.0.1:4010/health" >/dev/null; then
  node "$ROOT/scripts/local/externos.mjs" >"$ROOT/scripts/local/externos.log" 2>&1 &
  echo $! >"$ROOT/scripts/local/externos.pid"
  for _ in 1 2 3 4 5 6 7 8 9 10; do
    curl -sf "http://127.0.0.1:4010/health" >/dev/null && break
    sleep 0.3
  done
fi

node "$ROOT/scripts/local/seed.mjs"

cat >"$ROOT/scripts/local/app.env" <<EOF
SUPABASE_URL=$SUPABASE_URL
SUPABASE_PUBLISHABLE_KEY=$SUPABASE_PUBLISHABLE_KEY
SUPABASE_SECRET_KEY=$SUPABASE_SECRET_KEY
NEXT_PUBLIC_SUPABASE_URL=$SUPABASE_URL
NEXT_PUBLIC_SITE_URL=$NEXT_PUBLIC_SITE_URL
NEXT_PUBLIC_GA_ID=
PAYMENT_PROVIDER=stripe
STRIPE_SECRET_KEY=$STRIPE_SECRET_KEY
STRIPE_WEBHOOK_SECRET=$STRIPE_WEBHOOK_SECRET
RESEND_API_KEY=$RESEND_API_KEY
RESEND_FROM="$RESEND_FROM"
RESEND_BASE_URL=$RESEND_BASE_URL
SUPERFRETE_API_URL=$SUPERFRETE_API_URL
SUPERFRETE_TOKEN=$SUPERFRETE_TOKEN
SUPERFRETE_SANDBOX=true
FRETE_PROVIDER=superfrete
NODE_EXTRA_CA_CERTS=$NODE_EXTRA_CA_CERTS
EOF

echo "Ambiente local pronto. Suba o app com: bash scripts/local/dev.sh"
