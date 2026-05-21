#!/usr/bin/env bash
# Create or reset Motohub Django superuser on the VPS.
# Usage:
#   export MOTOHUB_ADMIN_PASSWORD='your-secure-password'
#   bash deploy/create-admin.sh
# Optional: MOTOHUB_ADMIN_USER=macike  MOTOHUB_ADMIN_EMAIL=you@example.com

set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
BACKEND="${ROOT}/backend"
VENV="${BACKEND}/venv/bin/python"

USER_NAME="${MOTOHUB_ADMIN_USER:-macike}"
EMAIL="${MOTOHUB_ADMIN_EMAIL:-}"

if [[ -z "${MOTOHUB_ADMIN_PASSWORD:-}" ]]; then
  echo "Set MOTOHUB_ADMIN_PASSWORD before running this script." >&2
  exit 1
fi

cd "${BACKEND}"
"${VENV}" manage.py ensure_superuser \
  --username "${USER_NAME}" \
  --email "${EMAIL}"

echo "Admin UI: https://motohub.macike.space/admin/"
