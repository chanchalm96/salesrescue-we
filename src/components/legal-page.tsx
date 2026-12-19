"use client";

import type { LegalDoc } from "@/lib/legal";
import { useSiteLocale, useT } from "@/lib/site-prefs";
import Link from "next/link";

const LINKS = [
  { href: "/privacy", bn: "প্রাইভেসি পলিসি", en: "Privacy Policy" },
  { href: "/terms", bn: "ব্যবহারের শর্তাবলি", en: "Terms of Service" },
  { href: "/data-deletion", bn: "তথ্য মুছে ফেলা", en: "Data Deletion" },
];

export function LegalPage({ doc }: { doc: LegalDoc }) {
  const t = useT();
  const locale = useSiteLocale();
  const updated = new Intl.DateTimeFormat(locale === "en" ? "en-GB" : "bn-BD", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Dhaka" }).format(
    new Date(`${doc.updated}T00:00:00+06:00`),
  );

  return (
    <main id="main" className="bg-ivory px-4 pb-20 pt-28 sm:px-6">
      <article className="mx-auto w-full max-w-3xl">
        <nav aria-label={t("আইনি পেজ", "Legal pages")} className="flex flex-wrap gap-2">
          {LINKS.map((link) => {
            const current = link.href === `/${doc.slug}`;
            return (
              <Link
                key={link.href}
                href={link.href}
                aria-current={current ? "page" : undefined}
                className={`rounded-full border px-3.5 py-1.5 text-sm font-semibold ${current ? "border-ink bg-ink text-ivory" : "border-line bg-white text-muted hover:text-ink"}`}
              >
                {t(link.bn, link.en)}
              </Link>
            );
          })}
        </nav>
        <h1 className="mt-8 text-3xl font-semibold tracking-tight text-ink sm:text-4xl">{t(doc.title.bn, doc.title.en)}</h1>
        <p className="mt-3 text-base leading-8 text-muted">{t(doc.summary.bn, doc.summary.en)}</p>
        <p className="mt-2 text-sm text-muted">
          {t("সর্বশেষ আপডেট", "Last updated")}: <time dateTime={doc.updated}>{updated}</time>
        </p>

        <div className="mt-10 grid gap-8">
          {doc.sections.map((section, index) => (
            <section key={section.heading.en} aria-labelledby={`legal-${index}`}>
              <h2 id={`legal-${index}`} className="text-xl font-semibold text-ink">
                {t(section.heading.bn, section.heading.en)}
              </h2>
              {section.body.map((paragraph) => (
                <p key={paragraph.en} className="mt-3 text-[15px] leading-8 text-muted">
                  {t(paragraph.bn, paragraph.en)}
                </p>
              ))}
              {section.list ? (
                <ul className="mt-3 grid list-disc gap-2 pl-5 text-[15px] leading-8 text-muted marker:text-emerald">
                  {section.list.map((item) => (
                    <li key={item.en}>{t(item.bn, item.en)}</li>
                  ))}
                </ul>
              ) : null}
            </section>
          ))}
        </div>
      </article>
    </main>
  );
}
