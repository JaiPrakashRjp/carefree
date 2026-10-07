#!/usr/bin/env bash
# One-time ParentVox setup on the server (same server as SLV; SLV is not touched).
#
#   sudo bash setup_server.sh dev     # /opt/parentvox-dev  · port 8201 · database parentvox_dev
#   sudo bash setup_server.sh main    # /opt/parentvox      · port 8200 · database parentvox
#
# Safe to run again: steps that are already done are skipped.
set -euo pipefail
trap 'echo; echo "❌ Stopped at line $LINENO: $BASH_COMMAND"; echo "Fix it, then run the same command again (finished steps are skipped)."' ERR

ENV="${1:-}"
[[ "$ENV" == "dev" || "$ENV" == "main" ]] || { echo "Usage: sudo bash $0 dev|main"; exit 1; }
[[ $EUID -eq 0 ]] || { echo "Run as root (sudo)."; exit 1; }

SERVER_IP="187.127.186.206"
REPO="git@github-parentvox:JaiPrakashRjp/carefree.git"
if [[ "$ENV" == "main" ]]; then
  DIR=/opt/parentvox;     DB=parentvox;     API_PORT=8100; WEB_PORT=3100; PUBLIC_PORT=8200; SFX="";     BRANCH=main; SCHEDULER=true
else
  DIR=/opt/parentvox-dev; DB=parentvox_dev; API_PORT=8101; WEB_PORT=3101; PUBLIC_PORT=8201; SFX="-dev"; BRANCH=dev;  SCHEDULER=false
fi
PUBLIC_URL="http://${SERVER_IP}:${PUBLIC_PORT}"
step() { echo; echo "━━ $* ━━"; }

# ── 0. Safety: never take a port something else (e.g. SLV) already uses ──
step "0/9 Safety check"
if [[ ! -d "$DIR" ]]; then
  if ss -ltn | grep -qE ":(${API_PORT}|${WEB_PORT}|${PUBLIC_PORT})\b"; then
    echo "A port ParentVox needs is already in use:"; ss -ltnp | grep -E ":(${API_PORT}|${WEB_PORT}|${PUBLIC_PORT})\b"
    echo "Stopping so nothing else (e.g. SLV) is affected."; exit 1
  fi
fi
echo "Ports ${API_PORT}, ${WEB_PORT}, ${PUBLIC_PORT} are free (or already ParentVox's)."

# ── 1. Packages (already-installed ones are left as they are) ──
step "1/9 Packages"
apt-get update -qq
apt-get install -y -qq python3-venv python3-pip postgresql nginx ffmpeg git curl openssl >/dev/null
if ! command -v node >/dev/null; then
  curl -fsSL https://deb.nodesource.com/setup_20.x | bash - >/dev/null
  apt-get install -y -qq nodejs >/dev/null
fi
echo "node $(node -v) · npm $(npm -v) · $(python3 --version)"

# ── 2. Database ──
step "2/9 Database ${DB}"
PW_FILE=/root/.parentvox_db_password
if ! sudo -u postgres psql -tAc "SELECT 1 FROM pg_roles WHERE rolname='parentvox'" | grep -q 1; then
  openssl rand -hex 24 > "$PW_FILE"; chmod 600 "$PW_FILE"
  sudo -u postgres psql -qc "CREATE ROLE parentvox LOGIN PASSWORD '$(cat "$PW_FILE")'"
  echo "Created database user 'parentvox' (password saved in $PW_FILE)."
fi
[[ -f "$PW_FILE" ]] || { echo "Database user exists but $PW_FILE is missing; put its password in that file and re-run."; exit 1; }
if ! sudo -u postgres psql -tAc "SELECT 1 FROM pg_database WHERE datname='${DB}'" | grep -q 1; then
  sudo -u postgres psql -qc "CREATE DATABASE ${DB} OWNER parentvox"
  echo "Created database ${DB}."
else
  echo "Database ${DB} already exists."
fi

# ── 3. Code (private repo → read-only deploy key) ──
step "3/9 Code"
KEY=/root/.ssh/parentvox_deploy
mkdir -p /root/.ssh && chmod 700 /root/.ssh
if [[ ! -f "$KEY" ]]; then
  ssh-keygen -t ed25519 -f "$KEY" -N "" -C "parentvox-server-deploy" -q
fi
if ! grep -q "Host github-parentvox" /root/.ssh/config 2>/dev/null; then
  printf '\nHost github-parentvox\n  HostName github.com\n  User git\n  IdentityFile %s\n  IdentitiesOnly yes\n' "$KEY" >> /root/.ssh/config
  chmod 600 /root/.ssh/config
fi
grep -q "^github.com " /root/.ssh/known_hosts 2>/dev/null || ssh-keyscan -t ed25519,rsa github.com >> /root/.ssh/known_hosts 2>/dev/null || true
export GIT_SSH_COMMAND="ssh -o StrictHostKeyChecking=accept-new -o BatchMode=yes"  # never hang on a prompt
if [[ ! -d "$DIR/.git" ]]; then
  until git ls-remote "$REPO" >/dev/null 2>&1; do
    echo
    echo "Give the server read access to the repo (one time):"
    echo "  GitHub → JaiPrakashRjp/carefree → Settings → Deploy keys → Add deploy key"
    echo "  Title: parentvox-server   ·   leave 'Allow write access' OFF   ·   Key:"
    echo
    cat "${KEY}.pub"
    echo
    read -rp "Press Enter after adding it… "
  done
  git clone -q -b "$BRANCH" "$REPO" "$DIR"
fi
echo "Code at $DIR (branch $(git -C "$DIR" rev-parse --abbrev-ref HEAD))."

# ── 4. Backend settings (.env, never in git) ──
step "4/9 Backend settings"
cd "$DIR"
[[ -d venv ]] || python3 -m venv venv
venv/bin/pip install -q --upgrade pip
venv/bin/pip install -q -r backend/requirements.txt
ENV_FILE=backend/.env
if [[ ! -f "$ENV_FILE" ]]; then
  cp backend/.env.example "$ENV_FILE"
  echo "Enter your keys (copy them from your working local backend/.env). Leave blank to fill in later."
  read -rp  "  GEMINI_API_KEY: " GEMINI_API_KEY
  read -rp  "  WHATSAPP_TOKEN: " WHATSAPP_TOKEN
  read -rp  "  WHATSAPP_PHONE_NUMBER_ID: " WHATSAPP_PHONE_NUMBER_ID
  read -rp  "  WHATSAPP_BUSINESS_ACCOUNT_ID: " WHATSAPP_BUSINESS_ACCOUNT_ID
  read -rp  "  WHATSAPP_VERIFY_TOKEN: " WHATSAPP_VERIFY_TOKEN
  read -rp  "  WHATSAPP_APP_SECRET: " WHATSAPP_APP_SECRET
  read -rp  "  ADMIN_WHATSAPP (e.g. +9198…): " ADMIN_WHATSAPP
  export GEMINI_API_KEY WHATSAPP_TOKEN WHATSAPP_PHONE_NUMBER_ID WHATSAPP_BUSINESS_ACCOUNT_ID WHATSAPP_VERIFY_TOKEN \
         WHATSAPP_APP_SECRET ADMIN_WHATSAPP
  export APP_ENV=$([[ "$ENV" == "main" ]] && echo production || echo development)
  export APP_BASE_URL="$PUBLIC_URL" FRONTEND_ORIGIN="$PUBLIC_URL" FFMPEG_PATH=ffmpeg ENABLE_SCHEDULER="$SCHEDULER"
  export DATABASE_URL="postgresql+psycopg://parentvox:$(cat "$PW_FILE")@localhost:5432/${DB}"
  export JWT_SECRET="$(openssl rand -hex 32)"
  # Values are written by Python (not sed), so special characters in keys are safe.
  venv/bin/python - "$ENV_FILE" <<'PY'
import os, sys
path = sys.argv[1]
keys = ["APP_ENV", "APP_BASE_URL", "FRONTEND_ORIGIN", "DATABASE_URL", "GEMINI_API_KEY", "WHATSAPP_TOKEN",
        "WHATSAPP_PHONE_NUMBER_ID", "WHATSAPP_BUSINESS_ACCOUNT_ID", "WHATSAPP_VERIFY_TOKEN", "WHATSAPP_APP_SECRET",
        "ADMIN_WHATSAPP", "JWT_SECRET", "FFMPEG_PATH", "ENABLE_SCHEDULER"]
lines = open(path, encoding="utf-8").read().splitlines()
done = set()
for i, line in enumerate(lines):
    k = line.split("=", 1)[0].strip()
    if k in keys and os.environ.get(k):
        lines[i] = f"{k}={os.environ[k]}"; done.add(k)
for k in keys:
    if k not in done and os.environ.get(k):
        lines.append(f"{k}={os.environ[k]}")
open(path, "w", encoding="utf-8").write("\n".join(lines) + "\n")
PY
  echo "Wrote $DIR/$ENV_FILE (edit later with: nano $DIR/$ENV_FILE)."
else
  echo "$ENV_FILE already exists - left unchanged."
fi
chgrp www-data "$ENV_FILE" && chmod 640 "$ENV_FILE"

# ── 5. Website settings ──
step "5/9 Website settings"
WEB_ENV=frontend/.env.production.local
[[ -f "$WEB_ENV" ]] || echo "NEXT_PUBLIC_API_URL=${PUBLIC_URL}" > "$WEB_ENV"
cat "$WEB_ENV"

# ── 6. Database tables + first team login ──
step "6/9 Database tables"
(cd backend && ../venv/bin/alembic upgrade head)
read -rp "Create a team (admin) login now? [y/N] " MK
if [[ "${MK,,}" == "y" ]]; then
  read -rp "  Admin email: " ADMIN_EMAIL
  read -rp "  Admin name: " ADMIN_NAME
  (cd backend && ../venv/bin/python -m app.create_superadmin --email "$ADMIN_EMAIL" --name "${ADMIN_NAME:-Admin}")
fi

# ── 7. Build the website ──
step "7/9 Build website (takes a few minutes)"
(cd frontend && npm ci --no-audit --no-fund && npm run build && chown -R www-data:www-data .next)

# ── 8. Services ──
step "8/9 Services"
cp "deploy/systemd/parentvox-api${SFX}.service" "deploy/systemd/parentvox-web${SFX}.service" /etc/systemd/system/
systemctl daemon-reload
systemctl enable -q --now "parentvox-api${SFX}" "parentvox-web${SFX}"
systemctl restart "parentvox-api${SFX}" "parentvox-web${SFX}"
for i in $(seq 1 20); do curl -fsS "http://127.0.0.1:${API_PORT}/health" >/dev/null && break; sleep 2; done
curl -fsS "http://127.0.0.1:${API_PORT}/health" >/dev/null \
  && echo "API is up on ${API_PORT}." \
  || { echo "API did not start - see: journalctl -u parentvox-api${SFX} -n 80"; exit 1; }

# ── 9. nginx (own port only; port 80 stays with SLV) ──
step "9/9 nginx"
SITE="parentvox${SFX}"
# Keep an existing file: certbot adds the HTTPS settings to it, and re-running must not erase them.
[[ -f "/etc/nginx/sites-available/${SITE}" ]] || cp "deploy/nginx/${SITE}.conf" "/etc/nginx/sites-available/${SITE}"
ln -sf "/etc/nginx/sites-available/${SITE}" "/etc/nginx/sites-enabled/${SITE}"
if nginx -t 2>/dev/null; then
  systemctl reload nginx
else
  rm -f "/etc/nginx/sites-enabled/${SITE}"; nginx -t; echo "nginx config problem - ParentVox site disabled, SLV unaffected."; exit 1
fi
if command -v ufw >/dev/null && ufw status | grep -q "Status: active"; then ufw allow "${PUBLIC_PORT}/tcp" >/dev/null; fi

echo
echo "✅ ParentVox ${ENV} is running: ${PUBLIC_URL}"
echo "   SLV check (should look exactly as before): $(curl -s -o /dev/null -w '%{http_code}' "http://${SERVER_IP}/") from http://${SERVER_IP}/"
echo "   Logs: journalctl -u parentvox-api${SFX} -f"
echo "   From now on, every push to '${BRANCH}' deploys automatically."
echo "   If the page doesn't open from your PC, open port ${PUBLIC_PORT} in your hosting provider's firewall."
