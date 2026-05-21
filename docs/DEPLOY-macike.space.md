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

## 3. Install and go live

```bash
cd /var/www/macike-motohub
bash deploy/install-ubuntu.sh
```

## 4. Create your account

```bash
cd /var/www/macike-motohub/backend
./venv/bin/python manage.py createsuperuser
```

Open: **https://motohub.macike.space**  
Admin: **https://motohub.macike.space/admin/**

## 5. HTTPS (if the script did not get a certificate)

```bash
sudo certbot --nginx -d motohub.macike.space
```

## 6. Updates after `git push`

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
