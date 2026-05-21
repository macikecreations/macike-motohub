#!/bin/bash
# Fix https://motohub.macike.space/ hitting sme_erp (DisallowedHost from /var/www/sme_erp).
# Does NOT change sme_erp Django — fixes nginx only.
#
# Usage:
#   cd /var/www/macike-motohub
#   git pull
#   bash deploy/fix-nginx-routing.sh

set -euo pipefail

DOMAIN="${DOMAIN:-motohub.macike.space}"
APP_ROOT="${REPO_DIR:-/var/www/macike-motohub}"
GUNICORN_PORT="${GUNICORN_PORT:-8001}"
DOMAIN_RE="${DOMAIN//./\\.}"

echo "=== Motohub nginx routing fix ==="
echo "Domain: ${DOMAIN}"
echo ""

echo "--- 1) Who answers HTTPS for this host? (from this server) ---"
body=$(curl -sk "https://127.0.0.1/" -H "Host: ${DOMAIN}" 2>/dev/null | head -c 2000 || true)
if echo "${body}" | grep -qi "Macike Motohub"; then
  echo "OK: HTTPS already serves Motohub static app (will still re-apply nginx config)."
elif echo "${body}" | grep -qi "DisallowedHost\|sme_erp\|dashboard"; then
  echo "PROBLEM: HTTPS goes to sme_erp on port 8000 — not Motohub. Fixing nginx…"
else
  echo "WARN: HTTPS response unclear ($(echo "${body}" | head -c 80)…)"
fi

echo ""
echo "--- 1b) nginx: who owns ${DOMAIN} on port 443? ---"
sudo grep -rn "server_name\|proxy_pass\|listen.*443" /etc/nginx/sites-enabled/ 2>/dev/null | grep -E "${DOMAIN}|8000|8001|default_server" || true

echo ""
echo "--- 2) Motohub API on :${GUNICORN_PORT} (bypass nginx) ---"
if systemctl is-active motohub-api >/dev/null 2>&1; then
  echo "OK: motohub-api is active"
else
  echo "WARN: motohub-api not running — run: bash deploy/install-ubuntu.sh"
fi
api_code=$(curl -s -o /dev/null -w "%{http_code}" -H "Host: ${DOMAIN}" "http://127.0.0.1:${GUNICORN_PORT}/api/auth/me/" 2>/dev/null || echo "000")
echo "    Direct gunicorn HTTP ${api_code} (want 401, not 400)"

echo ""
echo "--- 3) nginx configs mentioning ${DOMAIN} ---"
sudo grep -rn "${DOMAIN}" /etc/nginx/ 2>/dev/null || echo "(none)"

echo ""
echo "--- 4) Remove ${DOMAIN} from every nginx file except motohub ---"
while IFS= read -r -d '' f; do
  [[ "$(basename "$f")" == "motohub" ]] && continue
  if sudo grep -q "${DOMAIN}" "$f" 2>/dev/null; then
    echo "    Fixing: $f"
    sudo cp -a "$f" "${f}.bak-motohub-$(date +%Y%m%d%H%M%S)"
    sudo sed -i -E "/server_name/ s/(^|[[:space:]])${DOMAIN_RE}([[:space:]]|;)/\2/g" "$f"
    sudo sed -i -E "/server_name/ s/[[:space:]]+/ /g" "$f"
    sudo sed -i -E "/server_name/ s/server_name[[:space:]]*;/server_name _;/" "$f"
  fi
done < <(sudo find /etc/nginx -type f \( -path '*/sites-enabled/*' -o -path '*/sites-available/*' -o -path '*/conf.d/*' \) -print0 2>/dev/null)

echo ""
echo "--- 4b) Other sites still listing ${DOMAIN}? ---"
bad=$(sudo grep -rl "${DOMAIN}" /etc/nginx/sites-enabled/ 2>/dev/null | grep -v motohub || true)
if [[ -n "${bad}" ]]; then
  echo "    WARN: still in: ${bad}"
else
  echo "    OK: only motohub site uses ${DOMAIN}"
fi

echo ""
echo "--- 5) Write / enable motohub nginx site ---"
HAS_SSL=0
if [[ -f "/etc/letsencrypt/live/${DOMAIN}/fullchain.pem" ]]; then
  HAS_SSL=1
  echo "    Using existing SSL cert for ${DOMAIN}"
fi

SSL_EXTRA=""
if [[ -f /etc/letsencrypt/options-ssl-nginx.conf ]]; then
  SSL_EXTRA="    include /etc/letsencrypt/options-ssl-nginx.conf;
    include /etc/letsencrypt/ssl-dhparams.pem;"
fi

if [[ "${HAS_SSL}" == "1" ]]; then
  sudo tee /etc/nginx/sites-available/motohub >/dev/null <<EOF
# Macike Motohub — ${DOMAIN}
server {
    listen 80;
    listen [::]:80;
    server_name ${DOMAIN};
    location /.well-known/acme-challenge/ { root /var/www/html; }
    location / { return 301 https://\$host\$request_uri; }
}

server {
    listen 443 ssl http2;
    listen [::]:443 ssl http2;
    server_name ${DOMAIN};

    ssl_certificate     /etc/letsencrypt/live/${DOMAIN}/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/${DOMAIN}/privkey.pem;
${SSL_EXTRA}

    root ${APP_ROOT}/web/dist;
    index index.html;

    location / { try_files \$uri \$uri/ /index.html; }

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
  echo "    No SSL cert yet — writing HTTP-only site, then certbot..."
  sudo tee /etc/nginx/sites-available/motohub >/dev/null <<EOF
# Macike Motohub — ${DOMAIN}
server {
    listen 80;
    listen [::]:80;
    server_name ${DOMAIN};

    root ${APP_ROOT}/web/dist;
    index index.html;

    location /.well-known/acme-challenge/ { root /var/www/html; }
    location / { try_files \$uri \$uri/ /index.html; }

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

sudo ln -sf /etc/nginx/sites-available/motohub /etc/nginx/sites-enabled/motohub
sudo nginx -t
sudo systemctl reload nginx

if [[ "${HAS_SSL}" != "1" ]]; then
  echo ""
  echo "--- 6) HTTPS cert (required — browser uses https://) ---"
  CERT_ARGS=(--nginx -d "${DOMAIN}" --non-interactive --agree-tos --redirect)
  if [[ -n "${CERTBOT_EMAIL:-}" ]]; then
    CERT_ARGS+=(--email "${CERTBOT_EMAIL}")
  else
    CERT_ARGS+=(--register-unsafely-without-email)
  fi
  if sudo certbot "${CERT_ARGS[@]}"; then
    HAS_SSL=1
    exec /bin/bash "$0"
  else
    echo "ERROR: certbot failed. Fix DNS/firewall then:"
    echo "  sudo certbot --nginx -d ${DOMAIN}"
    echo "  bash deploy/fix-nginx-routing.sh"
    exit 1
  fi
fi

echo ""
echo "--- 7) Verify site + API ---"
body=$(curl -sk "https://127.0.0.1/" -H "Host: ${DOMAIN}" 2>/dev/null | head -c 2000 || true)
api_body=$(curl -sk -X POST "https://127.0.0.1/api/auth/token/" \
  -H "Host: ${DOMAIN}" \
  -H "Content-Type: application/json" \
  -d '{"username":"_probe_","password":"x"}' 2>/dev/null | head -c 1500 || true)
api_code=$(curl -sk -o /dev/null -w "%{http_code}" -X POST "https://127.0.0.1/api/auth/token/" \
  -H "Host: ${DOMAIN}" \
  -H "Content-Type: application/json" \
  -d '{"username":"_probe_","password":"x"}' 2>/dev/null || echo "000")

site_ok=0
api_ok=0
echo "${body}" | grep -qi "Macike Motohub" && site_ok=1
echo "${api_body}" | grep -qi "DisallowedHost\|sme_erp" && site_ok=0
[[ "${api_code}" == "401" ]] && api_ok=1
echo "    Site: $([[ ${site_ok} -eq 1 ]] && echo OK || echo FAIL)"
echo "    API POST /api/auth/token/: HTTP ${api_code} (want 401 = Motohub JWT; 400 = still sme_erp)"

if [[ "${site_ok}" -eq 1 && "${api_ok}" -eq 1 ]]; then
  echo "SUCCESS: https://${DOMAIN}/ and the mobile app API should work."
else
  echo "FAILED: routing or SSL still wrong."
  [[ "${api_ok}" -eq 0 ]] && echo "  API still hits sme_erp — re-run this script or check: sudo nginx -T | grep -A30 '${DOMAIN}'"
  exit 1
fi
