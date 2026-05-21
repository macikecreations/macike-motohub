#!/bin/bash
# Quick checks before install (subdomain on existing nginx host).
# Usage: bash deploy/preflight.sh

set -euo pipefail

DOMAIN="${DOMAIN:-motohub.macike.space}"
APP_ROOT="${REPO_DIR:-/var/www/macike-motohub}"
GUNICORN_PORT="${GUNICORN_PORT:-8001}"

echo "=== Motohub preflight ==="
echo "Domain:     ${DOMAIN}"
echo "App path:   ${APP_ROOT}"
echo "Gunicorn:   127.0.0.1:${GUNICORN_PORT}"
echo ""

ok=true

if [[ ! -f "${APP_ROOT}/backend/manage.py" ]]; then
  echo "[FAIL] Repo not found at ${APP_ROOT}"
  ok=false
else
  echo "[OK]   Repo at ${APP_ROOT}"
fi

if command -v nginx >/dev/null 2>&1; then
  echo "[OK]   nginx installed: $(nginx -v 2>&1)"
else
  echo "[WARN] nginx not installed (install script will add it)"
fi

if ss -tln 2>/dev/null | grep -q ":${GUNICORN_PORT} "; then
  echo "[WARN] Port ${GUNICORN_PORT} already in use:"
  ss -tlpn 2>/dev/null | grep ":${GUNICORN_PORT} " || true
  echo "       Set GUNICORN_PORT=8002 (or stop the other service) before install."
else
  echo "[OK]   Port ${GUNICORN_PORT} is free"
fi

if [[ -L /etc/nginx/sites-enabled/motohub ]] || [[ -f /etc/nginx/sites-enabled/motohub ]]; then
  echo "[OK]   nginx site 'motohub' already enabled (re-run install is OK)"
elif ls /etc/nginx/sites-enabled/ 1>/dev/null 2>&1; then
  echo "[OK]   Other nginx sites present (subdomain install will NOT remove them):"
  ls -1 /etc/nginx/sites-enabled/ | sed 's/^/         /'
else
  echo "[INFO] No sites in sites-enabled yet"
fi

if getent ahosts "${DOMAIN}" >/dev/null 2>&1; then
  ip=$(getent ahosts "${DOMAIN}" | awk '/STREAM/ {print $1; exit}')
  echo "[OK]   DNS ${DOMAIN} -> ${ip}"
else
  echo "[WARN] DNS for ${DOMAIN} not resolved from this server yet"
fi

if [[ -f /etc/letsencrypt/live/${DOMAIN}/fullchain.pem ]]; then
  echo "[OK]   SSL cert already exists for ${DOMAIN}"
fi

if [[ -f "${APP_ROOT}/backend/.env" ]]; then
  if grep -q "^DJANGO_ALLOWED_HOSTS=.*${DOMAIN}" "${APP_ROOT}/backend/.env" 2>/dev/null; then
    echo "[OK]   DJANGO_ALLOWED_HOSTS includes ${DOMAIN}"
  else
    echo "[WARN] backend/.env missing ${DOMAIN} in DJANGO_ALLOWED_HOSTS (install script will fix)"
  fi
fi

if ss -tln 2>/dev/null | grep -q ":${GUNICORN_PORT} "; then
  code=$(curl -s -o /dev/null -w "%{http_code}" -H "Host: ${DOMAIN}" "http://127.0.0.1:${GUNICORN_PORT}/api/auth/me/" 2>/dev/null || echo "000")
  if [[ "${code}" == "401" || "${code}" == "403" ]]; then
    echo "[OK]   Motohub API on :${GUNICORN_PORT} responds for Host: ${DOMAIN} (HTTP ${code})"
  elif [[ "${code}" == "400" ]]; then
    echo "[FAIL] Motohub API returns 400 — add ${DOMAIN} to DJANGO_ALLOWED_HOSTS and restart motohub-api"
    ok=false
  else
    echo "[WARN] Motohub API on :${GUNICORN_PORT} returned HTTP ${code} (expected 401 if running)"
  fi
fi

echo ""
if $ok; then
  echo "Preflight passed. Run: cd ${APP_ROOT} && bash deploy/install-ubuntu.sh"
else
  echo "Fix failures above before install."
  exit 1
fi
