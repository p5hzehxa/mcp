#!/usr/bin/env bash
set -e
: "${CLOUDFLARE_API_TOKEN:?Set CLOUDFLARE_API_TOKEN}"
: "${CLOUDFLARE_ACCOUNT_ID:?Set CLOUDFLARE_ACCOUNT_ID}"

WORKER_NAME="${1:-mcp-worker}"
ENTRY_FILE="${2:-src/server.ts}"
MAIN_MODULE="$(basename "$ENTRY_FILE")"

METADATA_JSON="$(node -e '
console.log(JSON.stringify({
  main_module: process.argv[1],
  compatibility_date: "2026-01-01",
  compatibility_flags: ["nodejs_compat"]
}));
' "$MAIN_MODULE")"

curl -s -X PUT \
  "https://api.cloudflare.com/client/v4/accounts/${CLOUDFLARE_ACCOUNT_ID}/workers/scripts/${WORKER_NAME}" \
  -H "Authorization: Bearer ${CLOUDFLARE_API_TOKEN}" \
  -F "metadata=${METADATA_JSON};type=application/json" \
  -F "${MAIN_MODULE}=@${ENTRY_FILE};type=application/javascript+module" | jq .
