#!/bin/bash
# Run on Ubuntu VPS as a user with sudo (not root).
# Usage:
#   cd /var/www/motohub
#   bash deploy/install-ubuntu.sh
#
# Prereqs: DNS A record motohub.macike.space -> this server's IP
#          git clone git@github.com:macikecreations/macike-motohub.git /var/www/macike-motohub

set -euo pipefail

DOMAIN="${DOMAIN:-motohub.macike.space}"
APP_ROOT="${REPO_DIR:-/var/www/macike-motohub}"
SITE_URL="https://${DOMAIN}"

echo "==> Macike Motohub install"
echo "    Domain: ${DOMAIN}"
echo "    Path:   ${APP_ROOT}"

if [[ ! -f "${APP_ROOT}/backend/manage.py" ]]; then
  echo "ERROR: ${APP_ROOT}/backend/manage.py not found. Clone the repo first."
  exit 1
fi

echo "==> System packages (nginx, certbot, python venv)..."
sudo apt-get update -qq
sudo apt-get install -y nginx certbot python3-certbot-nginx \
  python3 python3-venv python3-pip curl

if ! command -v node >/dev/null 2>&1 || [[ "$(node -v | cut -d. -f1 | tr -d v)" -lt 18 ]]; then
  echo "==> Installing Node.js 20 (NodeSource)..."
  curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
  sudo apt-get install -y nodejs
fi

echo "==> Backend venv + dependencies..."
cd "${APP_ROOT}/backend"
python3 -m venv venv
./venv/bin/pip install -q --upgrade pip
./venv/bin/pip install -q -r requirements.txt

if [[ ! -f .env ]]; then
  SECRET=$(./venv/bin/python -c "from django.core.management.utils import get_random_secret_key; print(get_random_secret_key())")
  cat > .env <<EOF
DJANGO_SECRET_KEY=${SECRET}
DJANGO_DEBUG=False
DJANGO_ALLOWED_HOSTS=${DOMAIN}
CORS_ALLOWED_ORIGINS=${SITE_URL}
CSRF_TRUSTED_ORIGINS=${SITE_URL}
EOF
  grep -q DJANGO_TIME_ZONE .env 2>/dev/null || echo "DJANGO_TIME_ZONE=Africa/Nairobi" >> .env
  echo "==> Created backend/.env (review if needed)"
else
  echo "==> backend/.env already exists — not overwriting"
fi

./venv/bin/python manage.py migrate --noinput
echo "==> (Optional) create admin: cd ${APP_ROOT}/backend && ./venv/bin/python manage.py createsuperuser"

echo "==> Web build..."
cd "${APP_ROOT}/web"
npm ci
npm run build

echo "==> Permissions (SQLite)..."
sudo chown -R www-data:www-data "${APP_ROOT}/backend"
sudo chmod 775 "${APP_ROOT}/backend" 2>/dev/null || true

echo "==> systemd service..."
sudo tee /etc/systemd/system/motohub-api.service >/dev/null <<EOF
[Unit]
Description=Macike Motohub Django API
After=network.target

[Service]
User=www-data
Group=www-data
WorkingDirectory=${APP_ROOT}/backend
EnvironmentFile=${APP_ROOT}/backend/.env
ExecStart=${APP_ROOT}/backend/venv/bin/gunicorn config.wsgi:application \\
    --bind 127.0.0.1:8001 \\
    --workers 2 \\
    --timeout 120
Restart=on-failure

[Install]
WantedBy=multi-user.target
EOF

sudo systemctl daemon-reload
sudo systemctl enable motohub-api
sudo systemctl restart motohub-api

echo "==> Nginx site..."
sudo tee /etc/nginx/sites-available/motohub >/dev/null <<EOF
server {
    listen 80;
    server_name ${DOMAIN};
    root ${APP_ROOT}/web/dist;
    index index.html;

    location / {
        try_files \$uri \$uri/ /index.html;
    }

    location /api/ {
        proxy_pass http://127.0.0.1:8001;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
    }

    location /admin/ {
        proxy_pass http://127.0.0.1:8001;
        proxy_set_header Host \$host;
        proxy_set_header X-Forwarded-Proto \$scheme;
    }
}
EOF

sudo ln -sf /etc/nginx/sites-available/motohub /etc/nginx/sites-enabled/motohub
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t
sudo systemctl reload nginx

echo "==> HTTPS (certbot)..."
if sudo certbot --nginx -d "${DOMAIN}" --non-interactive --agree-tos -m "admin@${DOMAIN}" 2>/dev/null; then
  echo "==> SSL certificate installed."
else
  echo "==> Certbot failed (DNS not ready or email). Run manually:"
  echo "    sudo certbot --nginx -d ${DOMAIN}"
fi

echo ""
echo "Done. Open: ${SITE_URL}"
echo "API health: curl -sI ${SITE_URL}/api/auth/me/ | head -1"
echo "Update app: git pull && bash deploy/install-ubuntu.sh"
