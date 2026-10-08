# Domain setup: parentvox.in + dev.parentvox.in (MVP)

| Address | Shows | Served by |
|---|---|---|
| **parentvox.in** (+ www) | Landing page only (+ privacy / terms) | `deploy/nginx/parentvox-site.conf` |
| **dev.parentvox.in** | The app: login, sign-up, family dashboard, admin | `deploy/nginx/parentvox-dev.conf` → `/opt/parentvox-dev` |
| *later* **prod.parentvox.in** | The app for real families (`main` branch) | `/opt/parentvox` |

On parentvox.in, the Log in / Sign up buttons (and any `/login`, `/signup`, `/family`, `/admin` link) take people to dev.parentvox.in. SLV keeps working exactly as before.

Run the server steps as **root**.

## 1. DNS records (at your domain provider)

| Type | Name | Value |
|---|---|---|
| A | `@` | `187.127.186.206` |
| A | `www` | `187.127.186.206` |
| A | `dev` | `187.127.186.206` |

Check from the server (may take 5–30 minutes):

```bash
for h in parentvox.in www.parentvox.in dev.parentvox.in; do echo "$h → $(getent hosts $h | awk '{print $1}')"; done
```

All three must show `187.127.186.206` before you go on.

## 2. Protect SLV (do this first)

ParentVox is about to answer on port 80 for its own names. Make sure the bare IP (`http://187.127.186.206`, which SLV's app uses) always stays with SLV:

```bash
grep -rn "listen" /etc/nginx/sites-enabled/
```

In **SLV's** site file, change its plain `listen 80;` to `listen 80 default_server;` (only if no other file already has `default_server` on port 80). Then:

```bash
nginx -t && systemctl reload nginx
curl -s -o /dev/null -w "SLV: %{http_code}\n" http://187.127.186.206/     # same answer as before
```

## 3. Turn on the domain sites

```bash
# dev.parentvox.in (the app): also answer on port 80
sed -i 's/^\s*# listen 80;.*/    listen 80;/' /etc/nginx/sites-available/parentvox-dev

# parentvox.in (landing page)
cp /opt/parentvox-dev/deploy/nginx/parentvox-site.conf /etc/nginx/sites-available/parentvox-site
ln -sf /etc/nginx/sites-available/parentvox-site /etc/nginx/sites-enabled/parentvox-site

nginx -t && systemctl reload nginx
curl -s -o /dev/null -w "SLV still: %{http_code}\n" http://187.127.186.206/
```

## 4. HTTPS (free certificates)

```bash
apt install -y certbot python3-certbot-nginx
certbot --nginx -d parentvox.in -d www.parentvox.in -d dev.parentvox.in
```

Choose **Redirect** (HTTP → HTTPS) when asked. Certificates renew automatically.

## 5. Point the app at its new address

```bash
cd /opt/parentvox-dev
sed -i -e 's#^APP_BASE_URL=.*#APP_BASE_URL=https://dev.parentvox.in#' \
       -e 's#^FRONTEND_ORIGIN=.*#FRONTEND_ORIGIN=https://dev.parentvox.in#' backend/.env
cat > frontend/.env.production.local <<'EOF'
NEXT_PUBLIC_API_URL=https://dev.parentvox.in
NEXT_PUBLIC_APP_URL=https://dev.parentvox.in
EOF
cd frontend && npm run build && chown -R www-data:www-data .next && cd ..
systemctl restart parentvox-api-dev parentvox-web-dev
```

**dev is the MVP app for real families now**, so turn the scheduler on. Otherwise no good-morning messages, medicine reminders or summaries go out:

```bash
sed -i 's/^ENABLE_SCHEDULER=.*/ENABLE_SCHEDULER=true/' /opt/parentvox-dev/backend/.env
systemctl restart parentvox-api-dev
```

## 6. Check

```bash
curl -sI https://parentvox.in | head -1                 # 200: landing page
curl -sI https://parentvox.in/login | grep -i location  # → https://dev.parentvox.in/login
curl -s  https://dev.parentvox.in/health                 # {"status": ...}
curl -s -o /dev/null -w "SLV: %{http_code}\n" http://187.127.186.206/
```

## 7. WhatsApp webhook (no more ngrok)

Meta → your app → WhatsApp → Configuration → Webhook → Edit:

- Callback URL: `https://dev.parentvox.in/webhooks/whatsapp`
- Verify token: `WHATSAPP_VERIFY_TOKEN` from `/opt/parentvox-dev/backend/.env`

Your PC's ngrok setup stops receiving messages once this changes. Only one webhook address is active at a time.

---

## Later: moving the app to prod.parentvox.in

1. DNS: add an A record `prod` → `187.127.186.206`.
2. Set up production: `bash setup_server.sh main` (folder `/opt/parentvox`, database `parentvox`).
3. In `/etc/nginx/sites-available/parentvox`, set `server_name prod.parentvox.in;` and enable `listen 80;`, then run `certbot --nginx -d prod.parentvox.in`.
4. In `/etc/nginx/sites-available/parentvox-site`, change `set $app https://dev.parentvox.in;` to `https://prod.parentvox.in`. Also change the two `proxy_pass` ports `8101` → `8100` and `3101` → `3100`, so the landing page comes from production.
5. Copy the MVP families from the dev database to production (`pg_dump parentvox_dev | psql parentvox`), then move the WhatsApp webhook to `https://prod.parentvox.in/webhooks/whatsapp`.
6. dev goes back to testing only: set `ENABLE_SCHEDULER=false` in `/opt/parentvox-dev/backend/.env`.
