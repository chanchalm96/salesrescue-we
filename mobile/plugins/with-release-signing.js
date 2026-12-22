/**
 * Signs release builds with the same key as the old SalesRescue app, so the new app installs as
 * an update over it. The key never lives in the repo: SR_KEY_PROPS points to a keystore.properties
 * file (storeFile, storePassword, keyAlias, keyPassword) kept outside it. Without that file the
 * build falls back to the debug key.
 */
const { withAppBuildGradle } = require("expo/config-plugins");

const MARK = "// sr-release-signing";

module.exports = function withReleaseSigning(config) {
  return withAppBuildGradle(config, (cfg) => {
    let gradle = cfg.modResults.contents;
    if (gradle.includes(MARK)) return cfg;
    const loader = `${MARK}
def srKeyProps = new Properties()
def srKeyFile = file(System.getenv("SR_KEY_PROPS") ?: "/nonexistent")
if (srKeyFile.exists()) srKeyFile.withInputStream { srKeyProps.load(it) }
`;
    gradle = gradle.replace(/^android \{/m, `${loader}\nandroid {`);
    gradle = gradle.replace(
      /signingConfigs \{\s*debug \{/,
      `signingConfigs {
        release {
            if (srKeyProps['storeFile']) {
                storeFile file(srKeyProps['storeFile'])
                storePassword srKeyProps['storePassword']
                keyAlias srKeyProps['keyAlias']
                keyPassword srKeyProps['keyPassword']
            }
        }
        debug {`,
    );
    gradle = gradle.replace(
      /(release \{[^{}]*?)signingConfig signingConfigs\.debug/,
      `$1signingConfig srKeyProps['storeFile'] ? signingConfigs.release : signingConfigs.debug`,
    );
    cfg.modResults.contents = gradle;
    return cfg;
  });
};
