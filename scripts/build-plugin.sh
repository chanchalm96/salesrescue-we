#!/usr/bin/env bash
# Builds public/downloads/salesrescue-for-woocommerce.zip (the WordPress.org plugin) from
# plugin/salesrescue-for-woocommerce: bundles the capture script, compiles the Bangla translation,
# and leaves out the translation source (languages/bn_BD.json).
set -euo pipefail
cd "$(dirname "$0")/.."
P=plugin/salesrescue-for-woocommerce
php -l "$P/salesrescue-for-woocommerce.php" >/dev/null
node_modules/.bin/tsx scripts/plugin-capture.ts
python3 scripts/plugin-translations.py
mkdir -p public/downloads
rm -f public/downloads/salesrescue-for-woocommerce.zip
(cd plugin && zip -qr -X ../public/downloads/salesrescue-for-woocommerce.zip salesrescue-for-woocommerce -x "salesrescue-for-woocommerce/languages/bn_BD.json")
echo "built public/downloads/salesrescue-for-woocommerce.zip"
