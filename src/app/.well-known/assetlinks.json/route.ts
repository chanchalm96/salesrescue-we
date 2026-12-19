import { connection } from "next/server";

/**
 * Digital Asset Links: tells Android that the Play Store app may open salesrescue.com
 * full screen (no browser bar). Set ANDROID_CERT_SHA256 on the server to the signing
 * certificate fingerprint(s) Google Play shows, comma separated; they are added to the
 * direct-download APK's fingerprint below.
 */
// Public fingerprint of the key that signs the APK offered on salesrescue.com/app.
// (A fingerprint is not a secret; the key itself is never in this repository.)
const DIRECT_APK_SHA256 = "3D:17:3F:9D:8D:A5:F4:4E:EF:E1:36:35:C1:0F:14:A3:26:F1:17:D1:86:2B:C0:8F:07:1B:B5:D8:41:AE:E4:3E";

export async function GET() {
  await connection();
  const packageName = process.env.ANDROID_PACKAGE_NAME || "com.salesrescue.app";
  const fingerprints = [DIRECT_APK_SHA256, ...(process.env.ANDROID_CERT_SHA256 || "").split(",")]
    .map((value) => value.trim().toUpperCase())
    .filter((value, index, all) => /^([0-9A-F]{2}:){31}[0-9A-F]{2}$/.test(value) && all.indexOf(value) === index);
  const body = fingerprints.length
    ? [
        {
          relation: ["delegate_permission/common.handle_all_urls"],
          target: { namespace: "android_app", package_name: packageName, sha256_cert_fingerprints: fingerprints },
        },
      ]
    : [];
  return Response.json(body, { headers: { "Cache-Control": "public, max-age=3600" } });
}
