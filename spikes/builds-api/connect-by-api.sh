#!/bin/bash
set -euo pipefail
cd /Users/hughstephens/repos/homepage-kit
C=spikes/builds-api/cf.sh
S=/private/tmp/claude-501/s/506329737839/scratchpad
SITE_TAG=$(cat $S/site-tag); API_TAG=$(cat $S/api-tag)
BT=$(bash $C GET /builds/workers/$SITE_TAG/triggers | python3 -c 'import json,sys;print(json.load(sys.stdin)["result"][0]["build_token_uuid"])')
BODY=$(python3 - "$API_TAG" "$BT" <<'PY'
import json,sys
tag,bt=sys.argv[1],sys.argv[2]
print(json.dumps({
 "script_tag": tag,
 "git_repository": {"provider_type":"cloudflare_artifacts","provider_account_id":"default","provider_account_name":"default","repo_id":"9wk066j0xgcgq56c","repo_name":"spike-build-api","branch":"main"},
 "production_settings": {"build_command":"npm run build","deploy_command":"npx wrangler deploy","build_token_uuid":bt},
 "previews_enabled": True,
 "previews_base_config": {"build_command":"npm run build","deploy_command":"npx wrangler preview","build_token_uuid":bt}
}))
PY
)
bash $C POST /builds/workers "$BODY" | python3 -c '
import json,sys;d=json.load(sys.stdin);print(d["success"],d["errors"])
r=d.get("result")
if r: print(json.dumps(r)[:1200].replace(sys.argv[0],""))' | sed -E 's/"build_token_uuid": ?"[^"]+"/"build_token_uuid":"<redacted>"/g'
