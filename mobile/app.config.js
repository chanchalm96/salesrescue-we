// Adds Firebase (for notifications) only when its google-services.json is present.
// The file stays off git; set SR_GOOGLE_SERVICES to its path or put it next to this file.
const fs = require("fs");
const path = require("path");

module.exports = ({ config }) => {
  const file = process.env.SR_GOOGLE_SERVICES || path.join(__dirname, "google-services.json");
  if (fs.existsSync(file)) config.android = { ...config.android, googleServicesFile: file };
  return config;
};
