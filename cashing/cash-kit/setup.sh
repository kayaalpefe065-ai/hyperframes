#!/usr/bin/env bash
# Fetches the exact runtime libraries the kit was built with (three r170, GSAP 3.14.2) into lib/.
# lib/ is not committed; run this once after cloning.
set -euo pipefail
cd "$(dirname "$0")"
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
mkdir -p lib
(cd "$tmp" && npm pack three@0.170.0 gsap@3.14.2 --silent >/dev/null)
rm -rf lib/three && mkdir -p lib/three
tar -xzf "$tmp"/three-0.170.0.tgz -C lib/three --strip-components=1 package/build package/examples/jsm package/package.json package/LICENSE
tar -xzf "$tmp"/gsap-3.14.2.tgz -C "$tmp" package/dist/gsap.min.js
cp "$tmp"/package/dist/gsap.min.js lib/gsap-3.14.2.min.js
echo "lib/ ready: three r170 + gsap 3.14.2"
