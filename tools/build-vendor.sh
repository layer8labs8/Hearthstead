#!/usr/bin/env sh
# Rebuilds client/vendor/gno.js: the Gno JS client bundled for the browser.
# Needs Node.js and npm. Works in a throwaway directory.
set -e
ROOT=$(cd "$(dirname "$0")/.." && pwd)
WORK=$(mktemp -d)
cd "$WORK"
npm init -y >/dev/null
npm install --no-audit --no-fund @gnolang/gno-js-client@4.0.0 @gnolang/tm2-js-client buffer esbuild >/dev/null
cat > entry.mjs <<'EOF'
import { GnoWallet, GnoJSONRPCProvider, MsgCall, MsgSend, decodeTxMessages } from "@gnolang/gno-js-client";
import { TransactionEndpoint } from "@gnolang/tm2-js-client";
window.GnoLib = { GnoWallet, GnoJSONRPCProvider, MsgCall, MsgSend, decodeTxMessages, TransactionEndpoint };
EOF
mkdir shim
echo 'export default { randomFillSync: (a) => globalThis.crypto.getRandomValues(a) };' > shim/crypto.js
echo 'export { Buffer } from "buffer";' > shim/buffer.js
npx esbuild entry.mjs --bundle --format=iife --platform=browser --minify --legal-comments=none \
  --external:@cosmjs/ledger-amino --alias:crypto=./shim/crypto.js --inject:./shim/buffer.js \
  --define:process.env.NODE_ENV='"production"' --outfile=gno.js --log-level=warning
mkdir -p "$ROOT/client/vendor"
{
  echo '/* @gnolang/gno-js-client 4.0.0 with @gnolang/tm2-js-client and their dependencies, bundled for the browser. Apache-2.0 and MIT licensed; see each package for its license. Rebuild: tools/build-vendor.sh */'
  cat gno.js
} > "$ROOT/client/vendor/gno.js"
rm -rf "$WORK"
echo "wrote client/vendor/gno.js"
