import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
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
