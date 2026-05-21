# Deploy motohub.macike.space (Ubuntu + sudo)

Repo: `git@github.com:macikecreations/macike-motohub.git`  
Path: `/var/www/macike-motohub`

Subdomain only — does not remove your other nginx sites.

---

## Checklist

| # | Task | Done? |
|---|------|-------|
| 1 | DNS **A** `motohub` → VPS IP | |
| 2 | `git clone` → `/var/www/macike-motohub` | ✓ |
| 3 | `bash deploy/install-ubuntu.sh` (sudo) | partial OK |
| 4 | `motohub-api` running on **127.0.0.1:8001** | |
| 5 | nginx `server_name motohub.macike.space` → **Motohub** (not sme_erp) | **← fix this** |
| 6 | `backend/.env` has `DJANGO_ALLOWED_HOSTS=motohub.macike.space` | |
| 7 | HTTPS `certbot --nginx -d motohub.macike.space` | |
| 8 | `createsuperuser` + open https://motohub.macike.space | |

---

## DisallowedHost on motohub.macike.space

If the error page shows **`/var/www/sme_erp/`** and **`dashboard.views.home`**, nginx is sending the subdomain to the **wrong Django app** (SME ERP), not Motohub.

Motohub must use:

- Static files: `/var/www/macike-motohub/web/dist`
- API proxy: `http://127.0.0.1:8001` (motohub-api)

### 1. Check Motohub API (on the server)

```bash
curl -sI -H "Host: motohub.macike.space" http://127.0.0.1:8001/api/auth/me/ | head -5
sudo systemctl status motohub-api
grep DJANGO_ALLOWED_HOSTS /var/www/macike-motohub/backend/.env
```

If `ALLOWED_HOSTS` is wrong:

```bash
cd /var/www/macike-motohub
git pull
bash deploy/install-ubuntu.sh
sudo systemctl restart motohub-api
```

### 2. Fix nginx (sudo)

See which vhost catches the host:

```bash
sudo nginx -T 2>/dev/null | grep -B2 -A15 "server_name.*motohub"
```

Install or fix the Motohub site (does **not** remove other sites):

```bash
sudo tee /etc/nginx/sites-available/motohub <<'NGINX'
server {
    listen 80;
    listen [::]:80;
    server_name motohub.macike.space;

    root /var/www/macike-motohub/web/dist;
    index index.html;

    location / {
        try_files $uri $uri/ /index.html;
    }

    location /api/ {
        proxy_pass http://127.0.0.1:8001;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    location /admin/ {
        proxy_pass http://127.0.0.1:8001;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
NGINX

sudo ln -sf /etc/nginx/sites-available/motohub /etc/nginx/sites-enabled/motohub
sudo nginx -t
sudo systemctl reload nginx
```

**Important:** If `sme_erp` uses `default_server` on port 443/80, ensure `motohub.macike.space` has its **own** `server { server_name motohub.macike.space; ... }` block so nginx matches by name first.

HTTPS:

```bash
sudo certbot --nginx -d motohub.macike.space
```

### 3. Success looks like

- Browser: Motohub login/register (React), not SME ERP dashboard  
- `curl -sI https://motohub.macike.space/` → HTML from static `index.html`  
- `curl -sI https://motohub.macike.space/api/auth/me/` → 401 JSON (not DisallowedHost)

---

## Full install (fixes wrong app / DisallowedHost)

On the VPS (after `git pull` so you have the latest `deploy/install-ubuntu.sh`):

```bash
cd /var/www/macike-motohub
git pull
bash deploy/preflight.sh
bash deploy/install-ubuntu.sh
```

With Let's Encrypt email (recommended):

```bash
cd /var/www/macike-motohub
git pull
CERTBOT_EMAIL=you@example.com bash deploy/install-ubuntu.sh
```

Then create a login:

```bash
cd /var/www/macike-motohub/backend
./venv/bin/python manage.py createsuperuser
```

The install script will:

- Set `DJANGO_ALLOWED_HOSTS` for `${DOMAIN}` in `.env`
- Run **motohub-api** on `127.0.0.1:8001` (separate from sme_erp)
- Remove `${DOMAIN}` from **other** nginx `server_name` lines (e.g. sme_erp)
- Enable a dedicated **motohub** nginx site + HTTPS when cert exists / certbot succeeds
- Verify the homepage title is **Macike Motohub**, not sme_erp

Optional: `CERTBOT_EMAIL=you@email.com bash deploy/install-ubuntu.sh`

---

## Updates

```bash
cd /var/www/macike-motohub
git pull
bash deploy/install-ubuntu.sh
```

---

## Backup

```bash
cp /var/www/macike-motohub/backend/db.sqlite3 ~/motohub-$(date +%F).sqlite3
```
