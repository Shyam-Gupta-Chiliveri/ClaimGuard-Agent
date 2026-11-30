#!/bin/sh
# Puts the ClaimGuard architecture view on the n8n workflows page, then starts n8n.
set -e
UI=$(find /usr/local/lib/node_modules/n8n -path '*/n8n-editor-ui/dist/index.html' | head -1)
if [ -n "$UI" ] && [ -f /claimguard/claimguard-connect.js ]; then
  STATIC=$(dirname "$UI")/static
  cp /claimguard/claimguard-connect.js "$STATIC/claimguard-connect.js"
  chmod 644 "$STATIC/claimguard-connect.js"
  if grep -q 'claimguard-connect.js' "$UI"; then
    sed -i 's#claimguard-connect\.js[^"]*#claimguard-connect.js?v=17#' "$UI"
  else
    sed -i 's#</body>#<script src="/{{BASE_PATH}}/static/claimguard-connect.js?v=17" nonce="{{CSP_NONCE}}"></script></body>#' "$UI"
  fi
fi
ENGINE=$(find /usr/local/lib/node_modules/n8n -path '*/execution-engine/workflow-execute.js' | head -1)
if [ -n "$ENGINE" ] && ! grep -q PLANT_SLOW "$ENGINE"; then
  ENGINE="$ENGINE" node <<'JS'
const fs = require("fs");
const file = process.env.ENGINE;
const source = fs.readFileSync(file, "utf8");
const needle = "await hooks.runHook('nodeExecuteBefore', [executionNode.name, taskStartedData]);";
if (!source.includes(needle)) {
  console.error("pace hook not found");
  process.exit(1);
}
const insert = needle + "\n                    if (workflow.id === \"R7fSNgQ3B5dU5mWd\") { await new Promise((resolve) => setTimeout(resolve, 1400)); } /* PLANT_SLOW */";
fs.writeFileSync(file, source.replace(needle, insert));
JS
fi
if [ -n "$ENGINE" ] && grep -q PLANT_SLOW "$ENGINE"; then
  ENGINE="$ENGINE" node <<'JS'
const fs = require("fs");
const file = process.env.ENGINE;
const source = fs.readFileSync(file, "utf8");
const next = source.replace(
  /if \(workflow\.id === "R7fSNgQ3B5dU5mWd"\) \{ await new Promise\(\(resolve\) => setTimeout\(resolve, \d+\)\); \} \/\* PLANT_SLOW \*\//,
  'if (workflow.id === "R7fSNgQ3B5dU5mWd") { await new Promise((resolve) => setTimeout(resolve, 1400)); } /* PLANT_SLOW */'
);
if (next !== source) fs.writeFileSync(file, next);
JS
fi
if [ "$(id -u)" = "0" ]; then
  exec su -s /bin/sh node -c 'exec tini -- /docker-entrypoint.sh'
fi
exec tini -- /docker-entrypoint.sh
