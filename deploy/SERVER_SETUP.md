# ParentVox server setup (one time)

Same server as SLV (`187.127.186.206`). SLV is not touched: ParentVox uses its own folders, services, ports and databases.

| | `main` → production | `dev` |
|---|---|---|
| Folder | `/opt/parentvox` | `/opt/parentvox-dev` |
| API (gunicorn, 1 worker) | `127.0.0.1:8100` · `parentvox-api` | `127.0.0.1:8101` · `parentvox-api-dev` |
| Website (Next.js) | `127.0.0.1:3100` · `parentvox-web` | `127.0.0.1:3101` · `parentvox-web-dev` |
| Database | `parentvox` | `parentvox_dev` |
| Public (nginx) | `http://187.127.186.206:8200` → later `parentvox.in` | `http://187.127.186.206:8201` → later `dev.parentvox.in` |

After this setup, every `git push` to `main` or `dev` deploys automatically (`.github/workflows/deploy.yml`).

Run everything below as **root** on the server. Do steps 2–5 twice: once for `main` (production), once for `dev`.

## 0. Safety check first (SLV keeps running)

Nothing here changes SLV, but check that the shared pieces are free before you start:

```bash
ss -ltnp | grep -E ':(8100|8101|3100|3101|8200|8201)' || echo "ports free"   # must print "ports free"
node -v 2>/dev/null || echo "no node yet"   # if SLV already uses Node, keep its version: skip the Node install in step 1
ls /etc/nginx/sites-enabled/                  # note SLV's site file name
```

## 1. Packages (skip what SLV already installed)

```bash
apt update
apt install -y python3-venv python3-pip postgresql nginx ffmpeg git curl
# Node 20 for the Next.js website
curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
apt install -y nodejs
```

## 2. Databases

```bash
sudo -u postgres psql <<'SQL'
CREATE ROLE parentvox LOGIN PASSWORD 'CHANGE-ME-strong-password';
CREATE DATABASE parentvox OWNER parentvox;
CREATE DATABASE parentvox_dev OWNER parentvox;
SQL
```

## 3. Code

The repo is private, so give the server read access once with a **deploy key**:

```bash
ssh-keygen -t ed25519 -f ~/.ssh/parentvox_deploy -N ""
cat ~/.ssh/parentvox_deploy.pub   # GitHub → repo → Settings → Deploy keys → Add (read-only)
cat >> ~/.ssh/config <<'EOF'
Host github-parentvox
  HostName github.com
  IdentityFile ~/.ssh/parentvox_deploy
EOF

git clone -b main git@github-parentvox:JaiPrakashRjp/carefree.git /opt/parentvox
git clone -b dev  git@github-parentvox:JaiPrakashRjp/carefree.git /opt/parentvox-dev
```

## 4. Settings (not in git, created once per environment)

```bash
cd /opt/parentvox            # or /opt/parentvox-dev
python3 -m venv venv
venv/bin/pip install -r backend/requirements.txt

cp backend/.env.example backend/.env
nano backend/.env
```

In `backend/.env` set at least:

| Setting | production (`/opt/parentvox`) | dev (`/opt/parentvox-dev`) |
|---|---|---|
| `APP_ENV` | `production` | `development` |
| `APP_BASE_URL` / `FRONTEND_ORIGIN` | `https://parentvox.in` | `https://dev.parentvox.in` |
| `DATABASE_URL` | `postgresql+psycopg://parentvox:…@localhost:5432/parentvox` | `…/parentvox_dev` |
| `FFMPEG_PATH` | `ffmpeg` | `ffmpeg` |
| `ENABLE_SCHEDULER` | `true` | `false` (see the note below) |
| `JWT_SECRET` | a long random string | a *different* long random string |

Copy the Gemini and WhatsApp keys and the template names from your working local `.env`.

Website settings (`frontend/.env.production.local`, read when the site is built):

```bash
echo "NEXT_PUBLIC_API_URL=https://parentvox.in" > frontend/.env.production.local      # dev: https://dev.parentvox.in
```

Before the domain is ready, use the IP instead: `http://187.127.186.206:8200` (dev `:8201`) in both files.

Then create the tables and the first team login:

```bash
cd backend && ../venv/bin/alembic upgrade head && ../venv/bin/python -m app.create_superadmin && cd ..
cd frontend && npm ci && npm run build && chown -R www-data:www-data .next && cd ..
```

## 5. Services

```bash
cp /opt/parentvox/deploy/systemd/parentvox-*.service /etc/systemd/system/
systemctl daemon-reload
systemctl enable --now parentvox-api parentvox-web            # production
systemctl enable --now parentvox-api-dev parentvox-web-dev    # dev
curl http://127.0.0.1:8100/health && curl http://127.0.0.1:8101/health
```

## 6. nginx

```bash
cp /opt/parentvox/deploy/nginx/parentvox.conf     /etc/nginx/sites-available/parentvox
cp /opt/parentvox/deploy/nginx/parentvox-dev.conf /etc/nginx/sites-available/parentvox-dev
ln -s /etc/nginx/sites-available/parentvox     /etc/nginx/sites-enabled/
ln -s /etc/nginx/sites-available/parentvox-dev /etc/nginx/sites-enabled/
nginx -t && systemctl reload nginx   # only reloads if the config test passes; SLV keeps serving either way
ufw allow 8200 && ufw allow 8201     # only if ufw is on; open them in the cloud firewall too
curl -I http://187.127.186.206/      # SLV must still answer exactly as before
```

ParentVox listens **only** on ports 8200/8201 here. It does not touch port 80, which SLV's app uses.

## 7. Domain + HTTPS (needed for the WhatsApp webhook)

Meta only accepts an **https** webhook URL, so production needs the domain:

1. At your domain registrar, add **A records**: `parentvox.in`, `www.parentvox.in` and `dev.parentvox.in` → `187.127.186.206`.
2. **Protect SLV first:** in SLV's nginx site file, change its `listen 80;` to `listen 80 default_server;`, so traffic to the bare IP always stays with SLV. Then uncomment `listen 80;` in both ParentVox configs and run `nginx -t && systemctl reload nginx`.
3. Free certificates:
   ```bash
   apt install -y certbot python3-certbot-nginx
   certbot --nginx -d parentvox.in -d www.parentvox.in -d dev.parentvox.in
   ```
4. Meta → WhatsApp → Configuration → Webhook: `https://parentvox.in/webhooks/whatsapp` (no more ngrok).

## 8. GitHub secrets

GitHub → `JaiPrakashRjp/carefree` → Settings → Secrets and variables → Actions. Use the **same values as the SLV repo**:

- `SERVER_HOST` = `187.127.186.206`
- `SERVER_USER` = the SSH user (e.g. `root`)
- `SERVER_SSH_KEY` = the private key GitHub Actions uses to log in

## Notes

- **One gunicorn worker on purpose.** The scheduler runs inside the worker, so more workers would send every message several times.
- **dev and WhatsApp.** One Meta app has one webhook URL, and it points at production. So dev can *send* messages but never receives replies. Keep `ENABLE_SCHEDULER=false` in dev so it doesn't message real people, and test replies locally with ngrok.
- **Logs:** `journalctl -u parentvox-api -f` (or `-web`, `-api-dev`, `-web-dev`).
- **Manual redeploy:** GitHub → Actions → "Check & Deploy ParentVox" → Run workflow.
