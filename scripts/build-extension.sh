#!/usr/bin/env bash
# Builds public/downloads/salesrescue-chrome.zip (the Chrome extension) from extension/salesrescue-chrome.
# The zip holds the folder itself, so "Load unpacked" can pick it after extracting.
# Keep the version in manifest.json and EXTENSION_VER in connections-tab.tsx the same.
set -euo pipefail
cd "$(dirname "$0")/.."
node -e 'JSON.parse(require("fs").readFileSync("extension/salesrescue-chrome/manifest.json"))'
for f in extension/salesrescue-chrome/*.js; do node --check "$f"; done
mkdir -p public/downloads
rm -f public/downloads/salesrescue-chrome.zip
(cd extension && zip -qr -X ../public/downloads/salesrescue-chrome.zip salesrescue-chrome)
echo "built public/downloads/salesrescue-chrome.zip"
