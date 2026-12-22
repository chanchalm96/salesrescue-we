/** Phones only: build for ARM, which keeps the APK about half the size (no x86 emulator code). */
const { withGradleProperties } = require("expo/config-plugins");

module.exports = function withArmOnly(config) {
  return withGradleProperties(config, (cfg) => {
    const props = cfg.modResults.filter((p) => !(p.type === "property" && p.key === "reactNativeArchitectures"));
    props.push({ type: "property", key: "reactNativeArchitectures", value: "armeabi-v7a,arm64-v8a" });
    cfg.modResults = props;
    return cfg;
  });
};
