"use client";

import { LogoMark } from "@/components/logo";
import { DocTitle, PagePrefs } from "@/components/page-prefs";
import { SiteShell } from "@/components/site-shell";
import { useT } from "@/lib/site-prefs";
import { card } from "@/lib/ui";
import Link from "next/link";
import type { ReactNode } from "react";

/** Text in both languages, or a plain string (a store name) shown as is. */
export type Copy = string | readonly [bn: string, en: string];

function useCopy() {
  const t = useT();
  return (copy: Copy) => (typeof copy === "string" ? copy : t(copy[0], copy[1]));
}

export function OrderChrome({
  kicker,
  title,
  body,
  children,
}: {
  kicker?: Copy;
  title: Copy;
  body?: Copy;
  children?: ReactNode;
}) {
  const c = useCopy();
  return (
    <SiteShell>
      <DocTitle
        bn={`${typeof title === "string" ? title : "অর্ডার"} — SalesRescue.com`}
        en={`${typeof title === "string" ? title : "Order"} — SalesRescue.com`}
      />
      <main id="main" className="min-h-screen bg-[#F6F4EE]">
        <header className="hero-shell relative overflow-hidden text-ivory">
          <div className="hero-grid pointer-events-none absolute inset-0" aria-hidden="true" />
          <div className="pointer-events-none absolute -left-10 top-0 h-48 w-48 rounded-full bg-[#10B981]/25 blur-3xl" aria-hidden="true" />
          <div className="relative mx-auto w-full max-w-lg px-4 pt-5 pb-12">
            <div className="flex items-center justify-between gap-3">
              <Link href="/" className="inline-flex items-center gap-2 font-numeric text-sm font-semibold">
                <LogoMark className="h-8 w-8" tone="light" />
                SalesRescue.com
              </Link>
              <PagePrefs />
            </div>
            {kicker ? <p className="mt-6 text-sm font-medium text-[#34D399]">{c(kicker)}</p> : <div className="mt-6" />}
            <h1 className="text-3xl font-semibold tracking-tight text-white">{c(title)}</h1>
            {body ? <p className="mt-2 text-sm leading-6 text-ivory/70">{c(body)}</p> : null}
          </div>
        </header>
        {children ? (
          <div className="mx-auto w-full max-w-lg px-4 pb-12">
            <div className="-mt-6">{children}</div>
          </div>
        ) : null}
      </main>
    </SiteShell>
  );
}

export function FallbackCard({ body }: { body: Copy }) {
  const c = useCopy();
  return (
    <section className={`${card} p-5`}>
      <p className="text-base leading-7 text-muted">{c(body)}</p>
      <Link className="mt-5 inline-flex font-semibold text-emerald" href="/">
        SalesRescue.com
      </Link>
    </section>
  );
}

export function OrderNotFound() {
  return (
    <OrderChrome title={["এই অর্ডার পেজটি পাওয়া যায়নি", "This order page was not found"]}>
      <FallbackCard body={["লিংকটি চেক করুন, অথবা স্টোরের সাথে যোগাযোগ করুন।", "Check the link, or contact the store."]} />
    </OrderChrome>
  );
}
