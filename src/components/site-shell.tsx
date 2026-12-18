"use client";

import { DemoRequestProvider } from "@/components/demo-request";
import { applySiteTheme, useSiteLocale } from "@/lib/site-prefs";
import { useEffect, useLayoutEffect, type ReactNode } from "react";

/**
 * Wraps a public page. Re-applies the saved theme on client navigation
 * (the boot script runs only on a full load) and keeps <html lang> in step.
 */
export function SiteShell({ children }: { children: ReactNode }) {
  const locale = useSiteLocale();

  useLayoutEffect(() => {
    applySiteTheme();
  }, []);

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  return (
    <div className="sr-site min-h-screen">
      <DemoRequestProvider>{children}</DemoRequestProvider>
    </div>
  );
}
