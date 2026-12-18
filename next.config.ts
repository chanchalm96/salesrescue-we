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
