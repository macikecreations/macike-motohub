#!/bin/bash
# Run on Ubuntu VPS as a user with sudo (not root).
#
# Safe on a server that ALREADY runs nginx with other sites:
# - Adds only server block for motohub.macike.space (subdomain)
# - Does NOT remove your other sites-enabled configs
#
# Usage:
#   cd /var/www/macike-motohub
#   bash deploy/preflight.sh    # optional checks
#   bash deploy/install-ubuntu.sh
#
# Optional env:
#   DOMAIN=motohub.macike.space
#   REPO_DIR=/var/www/macike-motohub
#   GUNICORN_PORT=8001          # change if 8001 is taken
#   CERTBOT_EMAIL=you@email.com # for Let's Encrypt
#   SKIP_CERTBOT=1              # only HTTP / you will run certbot yourself

set -euo pipefail

DOMAIN="${DOMAIN:-motohub.macike.space}"
APP_ROOT="${REPO_DIR:-/var/www/macike-motohub}"
SITE_URL="https://${DOMAIN}"
GUNICORN_PORT="${GUNICORN_PORT:-8001}"
CERTBOT_EMAIL="${CERTBOT_EMAIL:-}"

echo "==> Macike Motohub install"
echo "    Domain:   ${DOMAIN}"
echo "    Path:     ${APP_ROOT}"
echo "    Gunicorn: 127.0.0.1:${GUNICORN_PORT}"
echo "    Mode:     subdomain (other nginx sites left untouched)"

if [[ ! -f "${APP_ROOT}/backend/manage.py" ]]; then
  echo "ERROR: ${APP_ROOT}/backend/manage.py not found. Clone the repo first."
  exit 1
fi

if ss -tln 2>/dev/null | grep -q ":${GUNICORN_PORT} "; then
  if ! systemctl is-active motohub-api >/dev/null 2>&1; then
    echo "ERROR: Port ${GUNICORN_PORT} is in use by another process. Set GUNICORN_PORT=8002 or free the port."
    exit 1
  fi
  echo "==> Port ${GUNICORN_PORT} in use by motohub-api (upgrade run — OK)"
fi

echo "==> System packages..."
sudo apt-get update -qq
sudo apt-get install -y python3 python3-venv python3-pip curl
# nginx/certbot only if missing
if ! command -v nginx >/dev/null 2>&1; then
  sudo apt-get install -y nginx
fi
if ! command -v certbot >/dev/null 2>&1; then
  sudo apt-get install -y certbot python3-certbot-nginx
fi

if ! command -v node >/dev/null 2>&1 || [[ "$(node -v | sed 's/v//' | cut -d. -f1)" -lt 18 ]]; then
  echo "==> Installing Node.js 20..."
  curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
  sudo apt-get install -y nodejs
fi

echo "==> Backend..."
cd "${APP_ROOT}/backend"
if [[ ! -d venv ]]; then
  python3 -m venv venv
fi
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
DJANGO_TIME_ZONE=Africa/Nairobi
EOF
  echo "==> Created backend/.env"
else
  echo "==> backend/.env exists — not overwriting"
fi

./venv/bin/python manage.py migrate --noinput

echo "==> Web build..."
cd "${APP_ROOT}/web"
npm ci
npm run build

echo "==> Permissions (SQLite)..."
sudo chown -R www-data:www-data "${APP_ROOT}/backend"

echo "==> systemd motohub-api..."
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
    --bind 127.0.0.1:${GUNICORN_PORT} \\
    --workers 2 \\
    --timeout 120
Restart=on-failure

[Install]
WantedBy=multi-user.target
EOF

sudo systemctl daemon-reload
sudo systemctl enable motohub-api
sudo systemctl restart motohub-api

echo "==> Nginx site (subdomain only: ${DOMAIN})..."
sudo tee /etc/nginx/sites-available/motohub >/dev/null <<EOF
# Macike Motohub — subdomain only; does not affect other server_name blocks.
server {
    listen 80;
    listen [::]:80;
    server_name ${DOMAIN};

    root ${APP_ROOT}/web/dist;
    index index.html;

    location / {
        try_files \$uri \$uri/ /index.html;
    }

    location /api/ {
        proxy_pass http://127.0.0.1:${GUNICORN_PORT};
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
    }

    location /admin/ {
        proxy_pass http://127.0.0.1:${GUNICORN_PORT};
        proxy_set_header Host \$host;
        proxy_set_header X-Forwarded-Proto \$scheme;
    }
}
EOF

sudo ln -sf /etc/nginx/sites-available/motohub /etc/nginx/sites-enabled/motohub
# Do NOT remove default or other sites — required when this VPS hosts multiple apps.

if ! sudo nginx -t; then
  echo "ERROR: nginx config test failed. Fix conflicts above before reload."
  exit 1
fi
sudo systemctl reload nginx
echo "==> nginx reloaded (other sites unchanged)"

if [[ "${SKIP_CERTBOT:-}" != "1" ]]; then
  echo "==> HTTPS for ${DOMAIN} only..."
  CERT_ARGS=(--nginx -d "${DOMAIN}" --non-interactive --agree-tos)
  if [[ -n "${CERTBOT_EMAIL}" ]]; then
    CERT_ARGS+=(--email "${CERTBOT_EMAIL}")
  else
    CERT_ARGS+=(--register-unsafely-without-email)
  fi
  if sudo certbot "${CERT_ARGS[@]}" 2>/dev/null; then
    echo "==> SSL OK for ${DOMAIN}"
  else
    echo "==> Certbot skipped or failed. When DNS is ready:"
    echo "    sudo certbot --nginx -d ${DOMAIN}"
  fi
else
  echo "==> SKIP_CERTBOT=1 — add HTTPS manually"
fi

echo ""
echo "Done: ${SITE_URL}"
echo "Other nginx sites: still in /etc/nginx/sites-enabled/"
echo "Create user: cd ${APP_ROOT}/backend && ./venv/bin/python manage.py createsuperuser"
