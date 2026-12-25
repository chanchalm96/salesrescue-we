"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { rememberAdClick } from "@/lib/ad-click";

/**
 * SalesRescue's own Facebook pixel on our marketing pages only. Shop pages (order page, landing pages,
 * tracking) and the panels are left alone: shops run their own pixel there.
 */
export const SITE_AD_KEY = "sr_site_ad";
const SKIP = ["/dashboard", "/super-admin", "/p/", "/d/", "/t/", "/c/", "/o/", "/order"];

type Fbq = ((...args: unknown[]) => void) & { callMethod?: (...a: unknown[]) => void; queue?: unknown[]; loaded?: boolean; version?: string; push?: unknown };
const win = () => window as unknown as { fbq?: Fbq; _fbq?: Fbq };

let pixelPromise: Promise<string> | null = null;

function loadPixel(): Promise<string> {
  if (!pixelPromise) {
    pixelPromise = fetch("/api/public/site-pixel")
      .then((r) => r.json() as Promise<{ pixelId?: string }>)
      .then(({ pixelId }) => {
        if (!pixelId) return "";
        const w = win();
        if (!w.fbq) {
          const q: Fbq = function (...args: unknown[]) {
            if (q.callMethod) q.callMethod(...args);
            else q.queue!.push(args);
          } as Fbq;
          q.queue = [];
          q.loaded = true;
          q.version = "2.0";
          q.push = q;
          w.fbq = q;
          w._fbq = q;
          const script = document.createElement("script");
          script.async = true;
          script.src = "https://connect.facebook.net/en_US/fbevents.js";
          document.head.appendChild(script);
        }
        w.fbq!("init", pixelId);
        return pixelId;
      })
      .catch(() => "");
  }
  return pixelPromise;
}

export function skipPixel(path: string): boolean {
  return SKIP.some((p) => (p.endsWith("/") ? path.startsWith(p) : path === p || path.startsWith(`${p}/`)));
}

/** Sends a browser event to our pixel (with the same id the server uses, so Facebook counts it once). */
export async function trackSite(name: string, eventId?: string, params: Record<string, unknown> = {}): Promise<void> {
  const id = await loadPixel();
  const fbq = win().fbq;
  if (!id || !fbq) return;
  fbq("track", name, params, eventId ? { eventID: eventId } : undefined);
}

export function SitePixel() {
  const path = usePathname() || "/";
  useEffect(() => {
    if (skipPixel(path)) return;
    rememberAdClick(SITE_AD_KEY);
    void loadPixel().then((id) => {
      const fbq = win().fbq;
      if (id && fbq) fbq("track", "PageView");
    });
  }, [path]);
  return null;
}
