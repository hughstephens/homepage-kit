#!/bin/bash
set -euo pipefail
cd /Users/hughstephens/repos/homepage-kit
C=spikes/builds-api/cf.sh; S=/private/tmp/claude-501/s/506329737839/scratchpad
T=$(bash $C GET /builds/workers/$(cat $S/api-tag)/triggers)
BODY=$(printf '%s' "$T" | python3 -c '
import json,sys
t=json.load(sys.stdin)["result"][0]
print(json.dumps({
 "external_script_id": t["external_script_id"],
 "repo_connection_uuid": t["repo_connection"]["repo_connection_uuid"],
 "build_token_uuid": t["build_token_uuid"],
 "trigger_name": "Preview branches",
 "build_command": "npm run build",
 "deploy_command": "npx wrangler preview",
 "root_directory": "/",
 "branch_includes": ["*"],
 "branch_excludes": ["main"],
 "path_includes": ["*"],
 "path_excludes": [],
 "build_caching_enabled": True}))')
bash $C POST /builds/triggers "$BODY" | python3 -c '
import json,sys;d=json.load(sys.stdin);print(d.get("success"),d.get("errors"));r=d.get("result") or {};print(r.get("trigger_uuid"),r.get("branch_includes"),r.get("branch_excludes"),r.get("deploy_command"))'
