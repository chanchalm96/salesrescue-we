import { ANDROID_APP } from "@/lib/app-release";

/** The newest Android app on the site, so the app can offer an update on its home screen. */
export function GET() {
  return Response.json(
    { version: ANDROID_APP.version, url: `https://salesrescue.com${ANDROID_APP.file}`, sizeMb: ANDROID_APP.sizeMb },
    { headers: { "Cache-Control": "public, max-age=600" } },
  );
}
