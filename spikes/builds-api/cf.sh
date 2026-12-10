#!/bin/bash
# Usage: cf.sh METHOD PATH [JSON_BODY]
# Calls the Cloudflare API for the personal account with CLOUDFLARE_API_TOKEN
# from the repo's gitignored .dev.vars. Never prints the token.
set -euo pipefail
ACCOUNT=a1e2cf857e6d98ea25b6a3c6c70db18b
set -a; . /Users/hughstephens/repos/homepage-kit/.dev.vars; set +a
: "${CLOUDFLARE_API_TOKEN:?CLOUDFLARE_API_TOKEN missing from .dev.vars}"
url="https://api.cloudflare.com/client/v4/accounts/$ACCOUNT$2"
if [ $# -ge 3 ]; then
  curl -sS -X "$1" "$url" -H "Authorization: Bearer $CLOUDFLARE_API_TOKEN" -H "Content-Type: application/json" --data "$3"
else
  curl -sS -X "$1" "$url" -H "Authorization: Bearer $CLOUDFLARE_API_TOKEN"
fi
