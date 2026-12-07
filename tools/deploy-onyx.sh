#!/bin/sh
# Deploy Hearthstead to Gno.land Onyx testnet and seed a welcoming Genesis Hamlet.
# Usage:
#   NAMESPACE=yourname KEY=mykey ./tools/deploy-onyx.sh
set -e

NAMESPACE="${NAMESPACE:?Set NAMESPACE to your registered Gno username (e.g. NAMESPACE=alice)}"
KEY="${KEY:?Set KEY to your gnokey account name}"
REMOTE="${REMOTE:-https://rpc.onyx.testnets.gno.land:443}"
CHAINID="${CHAINID:-onyx-1}"
PKGPATH="gno.land/r/${NAMESPACE}/hearthstead"

echo "1) Verifying all unit tests pass before deploy..."
gno test ./r/hearthstead

echo "2) Updating r/hearthstead/gnomod.toml -> ${PKGPATH}"
cat > r/hearthstead/gnomod.toml <<EOF
module = "${PKGPATH}"
gno = "0.9"
EOF

echo "3) Deploying realm to ${CHAINID} (${REMOTE})..."
gnokey maketx addpkg \
  -pkgpath "${PKGPATH}" \
  -pkgdir ./r/hearthstead \
  -gas-fee 1000000ugnot \
  -gas-wanted 1000000000 \
  -broadcast \
  -chainid "${CHAINID}" \
  -remote "${REMOTE}" \
  "${KEY}"

echo "4) Seeding a welcoming Genesis villager, island crop, greeting & open House site..."
call() {
  fn="$1"
  shift
  gnokey maketx call \
    -pkgpath "${PKGPATH}" \
    -func "${fn}" \
    -gas-fee 100000ugnot \
    -gas-wanted 30000000 \
    -broadcast \
    -chainid "${CHAINID}" \
    -remote "${REMOTE}" \
    "$@" \
    "${KEY}"
}

call Join -args "Founder"
call Forage
call Forage
call Say -args "Welcome to Hearthstead! Help finish our first House!"
call Propose -args "House" -args "65" -args "64"
# Leave 10 wood needed so the very first judge/visitor can finish the first House in 1 click!
call ContributeBundle -args "1" -args "30" -args "10" -args "0" -args "0"
# Seed Founder's island with a daily chest opening, first bought plot, and a planted turnip.
call GoHome
call Walk -args "5" -args "4"
call OpenChest
call BuyPlot -args "5" -args "5"
call Plant -args "turnip" -args "5" -args "5"
call GoValley

echo "Done! Visit your live realm in gnoweb:"
echo "  https://onyx.testnets.gno.land/r/${NAMESPACE}/hearthstead"
echo "Or open the web client:"
echo "  client/?chain=onyx&realm=${PKGPATH}"
