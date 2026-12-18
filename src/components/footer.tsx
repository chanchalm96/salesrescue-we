"use client";

import { useT } from "@/lib/site-prefs";

export function Footer() {
  const t = useT();
  return (
    <footer className="border-t border-line px-4 pb-36 pt-8 sm:px-6 md:pb-8">
      <p className="mx-auto max-w-6xl text-sm leading-6 text-muted">
        <span className="font-numeric font-semibold text-ink">SalesRescue.com</span>
        {t(" • © 2026 • বাংলাদেশের অনলাইন ব্যবসার জন্য তৈরি", " • © 2026 • Made for Bangladeshi Online Businesses")}
      </p>
    </footer>
  );
}
