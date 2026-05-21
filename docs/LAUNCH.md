# Launch Macike Motohub (VPS + domain)

**Recommended order:** put the **web app** live first. The `mobile/` folder is an Expo **starter only** — not connected to your API yet.

---

## What to launch

| Piece | Status | Launch? |
|-------|--------|---------|
| **Web** (`web/`) | Full app | **Yes — now** |
| **API** (`backend/`) | Full API | **Yes — on same VPS** |
| **Mobile** (`mobile/`) | Expo template tabs | **Later** (see below) |

On your phone you can use the **website** in Chrome and **Add to Home screen** — works like an app without Play Store.

---

## VPS layout (one server)

Example: `motohub.macike.space` — repo `macike-motohub`

```
/var/www/macike-motohub/
├── backend/          # Django + db.sqlite3
│   ├── .env          # production secrets
│   └── venv/
└── web/dist/         # npm run build output
```

Nginx:

- `https://motohub.yourdomain.com/` → static files from `web/dist`
- `https://motohub.yourdomain.com/api/` → Gunicorn on `127.0.0.1:8001`

The web app already calls `/api` (same origin), so no extra API URL config when you use this layout.

---

## Step-by-step (Ubuntu VPS)

### 1. Server packages

```bash
sudo apt update
sudo apt install -y python3 python3-venv python3-pip nginx certbot python3-certbot-nginx git
```

Install Node 20+ (via [NodeSource](https://github.com/nodesource/distributions) or `nvm`) for the build step.

### 2. Upload code

On your PC (or `git clone` on the server):

```bash
# Example: clone to /var/www/motohub
sudo mkdir -p /var/www/motohub
sudo chown $USER:$USER /var/www/motohub
git clone YOUR_REPO_URL /var/www/motohub
# or rsync/scp the project folder
```

### 3. Backend

```bash
cd /var/www/motohub/backend
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
cp .env.production.example .env
nano .env   # set SECRET_KEY, DEBUG=False, YOUR domain in ALLOWED_HOSTS and CORS
python manage.py migrate
python manage.py createsuperuser   # optional admin
```

Generate a secret key:

```bash
python -c "from django.core.management.utils import get_random_secret_key; print(get_random_secret_key())"
```

### 4. Web build (on server or on PC)

```bash
cd /var/www/motohub/web
npm ci
npm run build
# creates web/dist/
```

### 5. Gunicorn service

```bash
sudo cp /var/www/motohub/deploy/motohub-api.service.example /etc/systemd/system/motohub-api.service
# Edit paths if your folder is not /var/www/motohub
sudo systemctl daemon-reload
sudo systemctl enable --now motohub-api
sudo systemctl status motohub-api
```

### 6. Nginx + HTTPS

Point DNS **A record** for `@` and `www` to your VPS IP.

```bash
sudo cp /var/www/motohub/deploy/nginx-motohub.conf.example /etc/nginx/sites-available/motohub
sudo nano /etc/nginx/sites-available/motohub   # YOUR_DOMAIN, paths
sudo ln -s /etc/nginx/sites-available/motohub /etc/nginx/sites-enabled/
sudo nginx -t
sudo certbot --nginx -d YOUR_DOMAIN -d www.YOUR_DOMAIN
sudo systemctl reload nginx
```

### 7. Permissions

```bash
sudo chown -R www-data:www-data /var/www/motohub/backend/db.sqlite3 /var/www/motohub/backend
# if using sqlite — ensure www-data can write the DB file directory
```

### 8. Smoke test

1. Open `https://YOUR_DOMAIN/`
2. Register / login
3. Add a bike, log a trip
4. Dashboard loads

---

## Updates after code changes

```bash
cd /var/www/motohub
git pull
source backend/venv/bin/activate
pip install -r backend/requirements.txt
python backend/manage.py migrate
cd web && npm ci && npm run build
sudo systemctl restart motohub-api
```

---

## Backups

If you use SQLite:

```bash
cp /var/www/motohub/backend/db.sqlite3 ~/backups/motohub-$(date +%F).sqlite3
```

Copy backups off the VPS (cron + scp or cloud storage).

---

## Mobile app — realistic options

### Option A — Use the website on your phone (do this first)

1. Deploy as above.
2. On Android Chrome: open your URL → menu → **Add to Home screen**.
3. You get an icon; full logging works.

**Effort:** zero extra code. **Time:** same day as VPS.

---

### Option B — Real Expo app (Motohub mobile)

Current `mobile/` is the default Expo Router demo (`(tabs)/index.tsx`), **not** wired to JWT, bikes, or trips.

To make a real app you need roughly:

1. Copy/share `web/src/api` patterns (auth, trips, expenses).
2. Screens: login, dashboard, log trip (simplified), bikes.
3. `EXPO_PUBLIC_API_URL=https://YOUR_DOMAIN/api` in `mobile/.env`.
4. Add your domain to backend `CORS_ALLOWED_ORIGINS` (and Expo dev port if testing locally).
5. **EAS Build** (Expo Application Services) for `.apk` / Play Store:

```bash
cd mobile
npm install
npx expo install expo-secure-store   # store JWT safely
eas login
eas build:configure
eas build -p android --profile preview   # APK for testing
eas build -p android --profile production  # Play Store AAB
```

**Effort:** days–weeks of development. **Not required to go live.**

---

### Option C — Play Store later

After Option B works:

- Google Play Developer account (~$25 one-time).
- Privacy policy URL (can be a page on your domain).
- `eas submit -p android`.

---

## What we recommend

1. **This week:** VPS + domain + **web** + phone home-screen shortcut.  
2. **Skip** nGage log integration.  
3. **Next project** (if you want native app): small Expo app = login + log Savitok outing + fuel expense only.  
4. Ask for help when DNS and VPS OS (Ubuntu/Debian) are set — we can tune `.env` lines for your exact domain.

---

## Checklist

- [ ] Domain DNS → VPS IP  
- [ ] `git clone` → `/var/www/macike-motohub`  
- [ ] `bash deploy/install-ubuntu.sh` (creates `.env`, nginx `motohub`, `motohub-api` on port **8001**)  
- [ ] nginx `server_name motohub.macike.space` → Motohub (not another app like `sme_erp`)  
- [ ] `DJANGO_ALLOWED_HOSTS=motohub.macike.space` in `backend/.env`  
- [ ] HTTPS (`certbot`) + `createsuperuser`  
- [ ] Backup plan for `db.sqlite3`  
- [ ] Phone: Add to Home screen  

**DisallowedHost** showing `/var/www/sme_erp/` in the traceback? That is the wrong Django app — see [DEPLOY-macike.space.md](./DEPLOY-macike.space.md#disallowedhost-on-motohubmacikespace).

- [ ] Mobile native app: only if you still need it after using web for 1–2 weeks  
