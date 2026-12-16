#!/bin/sh
# Dumps the database and uploads it to R2.
#   sh /backup.sh        one backup now
#   sh /backup.sh loop   one backup now, then one every 24 hours
set -eu

export AWS_DEFAULT_REGION=auto
export AWS_REQUEST_CHECKSUM_CALCULATION=when_required
export AWS_RESPONSE_CHECKSUM_VALIDATION=when_required
ENDPOINT="https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com"

command -v aws >/dev/null 2>&1 || apk add --no-cache aws-cli >/dev/null

backup() {
  name="${PGDATABASE}-$(date -u +%Y-%m-%dT%H-%M-%SZ).sql.gz"
  file="/tmp/${name}"
  pg_dump --no-owner --no-privileges | gzip -9 > "${file}"
  aws s3 cp "${file}" "s3://${BACKUP_BUCKET}/postgres/${name}" --endpoint-url "${ENDPOINT}" --only-show-errors
  rm -f "${file}"
  echo "[backup] uploaded postgres/${name}"
}

if [ "${1:-}" = "loop" ]; then
  until pg_isready -q; do sleep 5; done
  while true; do
    backup || echo "[backup] FAILED, will retry in 24h"
    sleep 86400
  done
else
  backup
fi
