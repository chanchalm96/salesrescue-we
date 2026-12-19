import { connection } from "next/server";

/**
 * Digital Asset Links: tells Android that the Play Store app may open salesrescue.com
 * full screen (no browser bar). Set ANDROID_CERT_SHA256 on the server to the signing
 * certificate fingerprint(s) Google Play shows, comma separated.
 */
export async function GET() {
  await connection();
  const packageName = process.env.ANDROID_PACKAGE_NAME || "com.salesrescue.app";
  const fingerprints = (process.env.ANDROID_CERT_SHA256 || "")
    .split(",")
    .map((value) => value.trim().toUpperCase())
    .filter((value) => /^([0-9A-F]{2}:){31}[0-9A-F]{2}$/.test(value));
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
