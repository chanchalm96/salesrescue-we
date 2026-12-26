#!/usr/bin/env bash
# Builds public/downloads/salesrescue-for-woocommerce.zip (the WordPress.org plugin) from
# plugin/salesrescue-for-woocommerce: bundles the capture script and checks the PHP. The Bangla
# translation is built into plugin/translations (for translate.wordpress.org), not into the zip.
set -euo pipefail
cd "$(dirname "$0")/.."
P=plugin/salesrescue-for-woocommerce
php -l "$P/salesrescue-for-woocommerce.php" >/dev/null
node_modules/.bin/tsx scripts/plugin-capture.ts
python3 scripts/plugin-translations.py
mkdir -p public/downloads
rm -f public/downloads/salesrescue-for-woocommerce.zip
(cd plugin && zip -qr -X ../public/downloads/salesrescue-for-woocommerce.zip salesrescue-for-woocommerce)
echo "built public/downloads/salesrescue-for-woocommerce.zip"
