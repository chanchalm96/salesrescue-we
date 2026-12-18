"use client";

import type { BlogPost } from "@/lib/blog";
import { OpenDemoButton } from "@/components/demo-request";
import { useT } from "@/lib/site-prefs";
import { primaryBtn } from "@/lib/ui";
import { ArrowLeft, ArrowRight, Clock } from "lucide-react";
import Link from "next/link";

export function formatBnDate(iso: string, locale: "bn" | "en") {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString(locale === "en" ? "en-GB" : "bn-BD", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

export function BlogIndexHeader() {
  const t = useT();
  return (
    <header className="max-w-2xl">
      <p className="text-sm font-semibold text-emerald">{t("ব্লগ", "Blog")}</p>
      <h1 className="mt-2 text-[2rem] font-semibold leading-tight tracking-tight text-ink sm:text-5xl">
        {t("অনলাইন ব্যবসার জন্য কাজের টিপস", "Practical tips for online sellers")}
      </h1>
      <p className="mt-4 text-base leading-8 text-muted sm:text-lg">
        {t(
          "ফেক অর্ডার, COD রিটার্ন, কুরিয়ার আর অসম্পূর্ণ অর্ডার নিয়ে বাংলাদেশের অনলাইন বিক্রেতাদের জন্য সহজ বাংলা লেখা।",
          "Plain-language articles for Bangladeshi online sellers on fake orders, COD returns, couriers and abandoned orders. Articles are written in Bangla.",
        )}
      </p>
    </header>
  );
}

export function BlogCard({ post }: { post: BlogPost }) {
  const t = useT();
  const locale = t("bn", "en") as "bn" | "en";
  return (
    <article className="group relative flex flex-col rounded-2xl border border-line bg-white p-6 shadow-[0_1px_2px_rgba(7,30,23,0.04),0_12px_32px_rgba(7,30,23,0.05)] transition-colors hover:border-emerald/50">
      <p className="flex items-center gap-2 text-sm text-muted">
        <time dateTime={post.published}>{formatBnDate(post.published, locale)}</time>
        <span aria-hidden="true">·</span>
        <span className="inline-flex items-center gap-1">
          <Clock className="h-3.5 w-3.5" aria-hidden="true" />
          {t(`${post.readMinutes.toLocaleString("bn-BD")} মিনিট`, `${post.readMinutes} min read`)}
        </span>
      </p>
      <h2 className="mt-3 text-xl font-semibold leading-snug text-ink" lang="bn">
        <Link href={`/blog/${post.slug}`} className="after:absolute after:inset-0">
          {post.title}
        </Link>
      </h2>
      {locale === "en" ? <p className="mt-1 text-sm font-medium text-emerald">{post.titleEn}</p> : null}
      <p className="mt-3 flex-1 text-[15px] leading-7 text-muted">{t(post.description, post.descriptionEn)}</p>
      <p className="mt-5 inline-flex items-center gap-1 text-sm font-semibold text-emerald">
        {t("পড়ুন", "Read (in Bangla)")}
        <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
      </p>
    </article>
  );
}

export function PostMeta({ post }: { post: BlogPost }) {
  const t = useT();
  const locale = t("bn", "en") as "bn" | "en";
  return (
    <>
      <Link href="/blog" className="inline-flex items-center gap-1 text-sm font-semibold text-emerald">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        {t("সব লেখা", "All articles")}
      </Link>
      <p className="mt-6 flex flex-wrap items-center gap-2 text-sm text-muted">
        <time dateTime={post.published}>{formatBnDate(post.published, locale)}</time>
        <span aria-hidden="true">·</span>
        <span>{t(`${post.readMinutes.toLocaleString("bn-BD")} মিনিটে পড়া`, `${post.readMinutes} min read`)}</span>
        {locale === "en" ? (
          <>
            <span aria-hidden="true">·</span>
            <span>Article in Bangla</span>
          </>
        ) : null}
      </p>
    </>
  );
}

export function PostCta() {
  const t = useT();
  return (
    <aside className="mt-12 rounded-2xl border border-emerald/25 bg-[#E7F6EF] p-6">
      <p className="text-lg font-semibold text-ink">
        {t("নম্বরের কুরিয়ার হিস্ট্রি ফ্রিতে দেখুন", "Check a number's courier history for free")}
      </p>
      <p className="mt-2 text-[15px] leading-7 text-muted">
        {t(
          "লগইন ছাড়াই দিনে ৫টি চেক। পাঁচটা কুরিয়ারের ডেলিভারি হিস্ট্রি একসাথে।",
          "Five free checks a day, no login. Five couriers' delivery history in one place.",
        )}
      </p>
      <div className="mt-5 flex flex-wrap gap-3">
        <Link href="/fraud-check" className={primaryBtn}>
          {t("ফ্রড চেকার খুলুন", "Open the fraud checker")}
        </Link>
        <OpenDemoButton className="inline-flex min-h-12 items-center px-2 font-semibold text-emerald">
          {t("ফ্রি ডেমো বুক করুন", "Book a free demo")}
        </OpenDemoButton>
      </div>
    </aside>
  );
}
