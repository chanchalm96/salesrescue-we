# SalesRescue Android app (direct-download APK)

A Trusted Web Activity: the app opens https://salesrescue.com/dashboard full screen.
Every website change reaches the app at once; rebuild only to change the name, icon or version.

## Rebuild

1. Android SDK with `platforms;android-35` and `build-tools;35.0.0`; put `sdk.dir=...` in `local.properties`.
2. Put the signing key next to this folder's parent and a `keystore.properties`:
   ```
   storeFile=../salesrescue-release.keystore
   storePassword=...
   keyAlias=salesrescue
   keyPassword=...
   ```
   The key and passwords are never committed (see `.gitignore`). Always use the SAME key,
   or phones cannot update the installed app.
3. Raise `versionCode` and `versionName` in `app/build.gradle`.
4. `gradle assembleRelease` → `app/build/outputs/apk/release/app-release.apk`
5. Copy it to `public/downloads/salesrescue.apk` and update `src/lib/app-release.ts`.

The key's public SHA-256 fingerprint is in `src/app/.well-known/assetlinks.json/route.ts`;
it lets Android hide the browser bar.
