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
  echo "==> backend/.env exists — ensuring ALLOWED_HOSTS includes ${DOMAIN}"
  if ! grep -q "^DJANGO_ALLOWED_HOSTS=.*${DOMAIN}" .env 2>/dev/null; then
    if grep -q "^DJANGO_ALLOWED_HOSTS=" .env; then
      sed -i "s/^DJANGO_ALLOWED_HOSTS=.*/DJANGO_ALLOWED_HOSTS=${DOMAIN}/" .env
    else
      echo "DJANGO_ALLOWED_HOSTS=${DOMAIN}" >> .env
    fi
  fi
  if ! grep -q "^CORS_ALLOWED_ORIGINS=.*${SITE_URL}" .env 2>/dev/null; then
    grep -q "^CORS_ALLOWED_ORIGINS=" .env && sed -i "s|^CORS_ALLOWED_ORIGINS=.*|CORS_ALLOWED_ORIGINS=${SITE_URL}|" .env || echo "CORS_ALLOWED_ORIGINS=${SITE_URL}" >> .env
  fi
  if ! grep -q "^CSRF_TRUSTED_ORIGINS=.*${SITE_URL}" .env 2>/dev/null; then
    grep -q "^CSRF_TRUSTED_ORIGINS=" .env && sed -i "s|^CSRF_TRUSTED_ORIGINS=.*|CSRF_TRUSTED_ORIGINS=${SITE_URL}|" .env || echo "CSRF_TRUSTED_ORIGINS=${SITE_URL}" >> .env
  fi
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

# Wait for gunicorn (avoids nginx pointing at a dead upstream during verify)
for _ in 1 2 3 4 5; do
  if curl -sf -o /dev/null -H "Host: ${DOMAIN}" "http://127.0.0.1:${GUNICORN_PORT}/api/auth/me/" 2>/dev/null; then
    break
  fi
  sleep 1
done

echo "==> Nginx: stop other sites from claiming ${DOMAIN}..."
DOMAIN_RE="${DOMAIN//./\\.}"
while IFS= read -r -d '' site; do
  [[ "$(basename "${site}")" == "motohub" ]] && continue
  if ! sudo grep -q "${DOMAIN}" "${site}" 2>/dev/null; then
    continue
  fi
  base=$(basename "${site}")
    echo "    Removing ${DOMAIN} from sites-enabled/${base} (was sending traffic to wrong app)"
    sudo cp -a "${site}" "/etc/nginx/sites-available/${base}.bak-motohub-$(date +%Y%m%d%H%M%S)" 2>/dev/null \
      || sudo cp -a "${site}" "${site}.bak-motohub-$(date +%Y%m%d%H%M%S)"
    sudo sed -i -E "/server_name/ s/(^|[[:space:]])${DOMAIN_RE}([[:space:]]|;)/\2/g" "${site}"
    sudo sed -i -E "/server_name/ s/[[:space:]]+/ /g" "${site}"
    sudo sed -i -E "/server_name/ s/server_name[[:space:]]*;/server_name _;/" "${site}"
done < <(sudo find /etc/nginx \( -path '*/sites-enabled/*' -o -path '*/sites-available/*' -o -path '*/conf.d/*' \) -type f -print0 2>/dev/null)

write_nginx_motohub() {
  local use_ssl="${1:-0}"
  local ssl_include=""
  if [[ -f /etc/letsencrypt/options-ssl-nginx.conf ]]; then
    ssl_include="    include /etc/letsencrypt/options-ssl-nginx.conf;
    include /etc/letsencrypt/ssl-dhparams.pem;"
  fi

  if [[ "${use_ssl}" == "1" && -f "/etc/letsencrypt/live/${DOMAIN}/fullchain.pem" ]]; then
    sudo tee /etc/nginx/sites-available/motohub >/dev/null <<EOF
# Macike Motohub — ${DOMAIN} only (not sme_erp / other apps).
server {
    listen 80;
    listen [::]:80;
    server_name ${DOMAIN};

    location /.well-known/acme-challenge/ {
        root /var/www/html;
    }

    location / {
        return 301 https://\$host\$request_uri;
    }
}

server {
    listen 443 ssl http2;
    listen [::]:443 ssl http2;
    server_name ${DOMAIN};

    ssl_certificate     /etc/letsencrypt/live/${DOMAIN}/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/${DOMAIN}/privkey.pem;
${ssl_include}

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
  else
    sudo tee /etc/nginx/sites-available/motohub >/dev/null <<EOF
# Macike Motohub — ${DOMAIN} only (not sme_erp / other apps).
server {
    listen 80;
    listen [::]:80;
    server_name ${DOMAIN};

    root ${APP_ROOT}/web/dist;
    index index.html;

    location /.well-known/acme-challenge/ {
        root /var/www/html;
    }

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
  fi
}

HAS_SSL=0
if [[ -f "/etc/letsencrypt/live/${DOMAIN}/fullchain.pem" ]]; then
  HAS_SSL=1
  echo "==> SSL cert found for ${DOMAIN}"
fi

echo "==> Nginx site (subdomain only: ${DOMAIN})..."
write_nginx_motohub "${HAS_SSL}"

sudo ln -sf /etc/nginx/sites-available/motohub /etc/nginx/sites-enabled/motohub
# Do NOT remove default or other sites — only remove ${DOMAIN} from their server_name.

if ! sudo nginx -t; then
  echo "ERROR: nginx config test failed. Fix conflicts above before reload."
  exit 1
fi
sudo systemctl reload nginx
echo "==> nginx reloaded"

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
    HAS_SSL=1
  else
    echo "==> Certbot skipped or failed. When DNS is ready:"
    echo "    sudo certbot --nginx -d ${DOMAIN}"
    echo "    Then re-run: bash deploy/install-ubuntu.sh"
    if [[ "${HAS_SSL}" != "1" ]]; then
      echo "WARN: https://${DOMAIN}/ may hit another site's default_server until SSL is on the motohub block."
    fi
  fi
else
  echo "==> SKIP_CERTBOT=1 — add HTTPS manually"
fi

if [[ "${HAS_SSL}" == "1" ]]; then
  echo "==> Rewriting nginx with HTTPS block for ${DOMAIN}..."
  write_nginx_motohub 1
  sudo nginx -t
  sudo systemctl reload nginx
fi

echo "==> Verify nginx routes ${DOMAIN} to Motohub (not sme_erp)..."
verify_failed=false
body=$(curl -sf "http://127.0.0.1/" -H "Host: ${DOMAIN}" 2>/dev/null | head -c 8000 || true)
if echo "${body}" | grep -qi "Macike Motohub"; then
  echo "    [OK] HTTP serves Motohub static app"
elif echo "${body}" | grep -qi "DisallowedHost\|sme_erp\|dashboard"; then
  echo "    [FAIL] HTTP still hits another Django app (e.g. sme_erp). Check: sudo nginx -T | grep -A20 ${DOMAIN}"
  verify_failed=true
else
  echo "    [WARN] HTTP response unclear — open http://${DOMAIN}/ in a browser"
fi

api_code=$(curl -s -o /dev/null -w "%{http_code}" -H "Host: ${DOMAIN}" "http://127.0.0.1/api/auth/me/" 2>/dev/null || echo "000")
if [[ "${api_code}" == "401" || "${api_code}" == "403" ]]; then
  echo "    [OK] /api/ via nginx -> Motohub (HTTP ${api_code})"
elif [[ "${api_code}" == "400" ]]; then
  echo "    [FAIL] /api/ returns 400 DisallowedHost — check backend/.env DJANGO_ALLOWED_HOSTS"
  verify_failed=true
else
  echo "    [WARN] /api/ returned HTTP ${api_code}"
fi

if [[ "${HAS_SSL}" == "1" ]]; then
  body_ssl=$(curl -sfk "https://127.0.0.1/" -H "Host: ${DOMAIN}" 2>/dev/null | head -c 8000 || true)
  if echo "${body_ssl}" | grep -qi "Macike Motohub"; then
    echo "    [OK] HTTPS serves Motohub static app"
  elif echo "${body_ssl}" | grep -qi "DisallowedHost\|sme_erp\|dashboard"; then
    echo "    [FAIL] HTTPS still hits another Django app — re-run certbot or fix default_server on port 443"
    verify_failed=true
  fi
fi

if $verify_failed; then
  echo ""
  echo "Install finished but routing check failed. Other sites are unchanged except ${DOMAIN} removed from their server_name."
  exit 1
fi

echo ""
echo "Done: ${SITE_URL}"
echo "Other nginx sites: still enabled (without ${DOMAIN} in server_name)"
echo "Create user: cd ${APP_ROOT}/backend && ./venv/bin/python manage.py createsuperuser"
