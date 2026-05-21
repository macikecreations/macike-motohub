# Deploy to motohub.macike.space (Ubuntu)

Repo: `git@github.com:macikecreations/macike-motohub.git`  
Server path: `/var/www/macike-motohub`

## 1. DNS

- **A** record: `motohub` → your VPS IP (for `motohub.macike.space`)

## 2. Clone (you did this)

```bash
cd /var/www
git clone git@github.com:macikecreations/macike-motohub.git
```

## 3. Sanity check (existing nginx / other sites on same VPS)

This app is a **subdomain** only (`motohub.macike.space`). It does **not** replace your main site.

```bash
cd /var/www/macike-motohub
bash deploy/preflight.sh
```

**What the install script does / does not do:**

| Action | Safe for shared VPS? |
|--------|----------------------|
| New file `/etc/nginx/sites-available/motohub` with `server_name motohub.macike.space` | Yes |
| Enable only `sites-enabled/motohub` | Yes |
| Remove `sites-enabled/default` or other sites | **No — removed from script** |
| Gunicorn on `127.0.0.1:8001` only | Yes (change port if busy) |
| `certbot --nginx -d motohub.macike.space` | Yes (cert for subdomain only) |

**You need:**

- DNS **A** `motohub` → same VPS IP as your other site (OK)
- Port **8001** free (or `GUNICORN_PORT=8002 bash deploy/install-ubuntu.sh`)
- Nothing else required from us — no API keys for Motohub

## 4. Install and go live

```bash
cd /var/www/macike-motohub
# optional: CERTBOT_EMAIL=your@email.com bash deploy/install-ubuntu.sh
bash deploy/install-ubuntu.sh
```

## 5. Create your account

```bash
cd /var/www/macike-motohub/backend
./venv/bin/python manage.py createsuperuser
```

Open: **https://motohub.macike.space**  
Admin: **https://motohub.macike.space/admin/**

## 6. HTTPS (if the script did not get a certificate)

```bash
sudo certbot --nginx -d motohub.macike.space
```

## 7. Updates after `git push`

```bash
cd /var/www/macike-motohub
git pull
bash deploy/install-ubuntu.sh
```

## Troubleshooting

```bash
sudo systemctl status motohub-api
sudo journalctl -u motohub-api -n 40 --no-pager
sudo nginx -t
curl -sI https://motohub.macike.space/ | head -5
```

Backup:

```bash
cp /var/www/macike-motohub/backend/db.sqlite3 ~/motohub-$(date +%F).sqlite3
```
