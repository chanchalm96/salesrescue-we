"use client";

import { useT } from "@/lib/site-prefs";
import Link from "next/link";

export function Footer() {
  const t = useT();
  return (
    <footer className="border-t border-line px-4 pb-36 pt-8 sm:px-6 md:pb-8">
      <nav className="mx-auto mb-4 flex max-w-6xl flex-wrap gap-x-5 gap-y-2 text-sm font-medium" aria-label={t("ফুটার", "Footer")}>
        <Link href="/blog" className="text-ink hover:text-emerald">{t("ব্লগ", "Blog")}</Link>
        <Link href="/fraud-check" className="text-ink hover:text-emerald">{t("ফ্রি ফ্রড চেকার", "Free fraud checker")}</Link>
        <Link href="/signup" className="text-ink hover:text-emerald">{t("অ্যাকাউন্ট খুলুন", "Create account")}</Link>
      </nav>
      <p className="mx-auto max-w-6xl text-sm leading-6 text-muted">
        <span className="font-numeric font-semibold text-ink">SalesRescue.com</span>
        {t(" • © 2026 • বাংলাদেশের অনলাইন ব্যবসার জন্য তৈরি", " • © 2026 • Made for Bangladeshi Online Businesses")}
      </p>
    </footer>
  );
}
