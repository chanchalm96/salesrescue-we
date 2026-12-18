"use client";

import { DocTitle } from "@/components/page-prefs";
import { Navbar } from "@/components/navbar";
import { SiteShell } from "@/components/site-shell";
import { useT } from "@/lib/site-prefs";
import { primaryBtn } from "@/lib/ui";
import Link from "next/link";

export function NotFoundBody() {
  const t = useT();
  return (
    <SiteShell>
      <DocTitle bn="পেজ পাওয়া যায়নি — SalesRescue.com" en="Page not found — SalesRescue.com" />
      <Navbar />
      <main id="main" className="mx-auto flex min-h-screen w-full max-w-xl flex-col items-center justify-center px-5 text-center">
        <p className="font-numeric text-6xl font-bold text-emerald">404</p>
        <h1 className="mt-4 text-3xl font-semibold tracking-tight text-ink">{t("পেজটি পাওয়া যায়নি", "Page not found")}</h1>
        <p className="mt-3 text-base leading-7 text-muted">
          {t("লিংকটি ভুল হতে পারে, অথবা পেজটি সরিয়ে ফেলা হয়েছে।", "The link may be wrong, or the page has moved.")}
        </p>
        <Link href="/" className={`${primaryBtn} mt-8`}>
          {t("হোমপেজে যান", "Go to the homepage")}
        </Link>
      </main>
    </SiteShell>
  );
}
