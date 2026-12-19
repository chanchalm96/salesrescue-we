import type { MetadataRoute } from "next";
import { SITE_DESCRIPTION, SITE_NAME } from "@/lib/seo";

/** Makes SalesRescue installable as an app; the Play Store build wraps this same manifest. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/dashboard",
    name: SITE_NAME,
    short_name: "SalesRescue",
    description: SITE_DESCRIPTION,
    start_url: "/dashboard?source=app",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#080C0B",
    theme_color: "#080C0B",
    lang: "bn",
    dir: "ltr",
    categories: ["business", "productivity", "shopping"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml" },
    ],
    shortcuts: [
      { name: "লিড ও অর্ডার", short_name: "লিড", url: "/dashboard?tab=leads&source=app", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "রিস্ক গার্ড", short_name: "ঝুঁকি", url: "/dashboard?tab=risk&source=app", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
    ],
  };
}
