import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  // Don't tell the world which framework runs the site.
  poweredByHeader: false,
  partialPrefetching: true,
  experimental: {
    // Hostinger build fix: the live salesrescue.com build was made with this
    // setting ("Turbopack workerThreads fix for Hostinger build").
    turbopackPluginRuntimeStrategy: "workerThreads",
  },
  async headers() {
    // The service worker must always be fetched fresh so app updates reach phones.
    return [
      {
        // Basic security headers on every page. SAMEORIGIN stops other sites framing ours.
        source: "/:path*",
        headers: [
          { key: "Strict-Transport-Security", value: "max-age=31536000" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
      {
        // The Android app for direct download: always fetch the newest build.
        source: "/downloads/salesrescue.apk",
        headers: [
          { key: "Content-Type", value: "application/vnd.android.package-archive" },
          { key: "Content-Disposition", value: 'attachment; filename="SalesRescue.apk"' },
          { key: "Cache-Control", value: "no-cache" },
        ],
      },
      {
        source: "/sw.js",
        headers: [
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Service-Worker-Allowed", value: "/" },
        ],
      },
    ];
  },
  async redirects() {
    // One address for search engines: www.salesrescue.com -> salesrescue.com.
    return [
      {
        source: "/:path*",
        has: [{ type: "host", value: "www.salesrescue.com" }],
        destination: "https://salesrescue.com/:path*",
        permanent: true,
      },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
