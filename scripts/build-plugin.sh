#!/usr/bin/env bash
# Builds public/downloads/salesrescue-woocommerce.zip from plugin/salesrescue-woocommerce.
set -euo pipefail
cd "$(dirname "$0")/.."
php -l plugin/salesrescue-woocommerce/salesrescue-woocommerce.php >/dev/null
mkdir -p public/downloads
rm -f public/downloads/salesrescue-woocommerce.zip
(cd plugin && zip -qr -X ../public/downloads/salesrescue-woocommerce.zip salesrescue-woocommerce)
echo "built public/downloads/salesrescue-woocommerce.zip"
