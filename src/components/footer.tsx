"use client";

import { ApkBadge } from "@/components/apk-badge";
import { LogoMark } from "@/components/logo";
import { useSiteTheme, useT } from "@/lib/site-prefs";
import { businessInfo, supportContacts } from "@/lib/support";
import Link from "next/link";

export function Footer() {
  const t = useT();
  const dark = useSiteTheme() === "dark";
  const columns = [
    {
      title: t("প্রোডাক্ট", "Product"),
      links: [
        { href: "/#how", label: t("কীভাবে কাজ করে", "How it works") },
        { href: "/#features", label: t("ফিচার", "Features") },
        { href: "/#pricing", label: t("প্রাইসিং", "Pricing") },
        { href: "/#calculator", label: t("লস ক্যালকুলেটর", "Loss calculator") },
      ],
    },
    {
      title: t("ফ্রি টুল ও লেখা", "Free tools"),
      links: [
        { href: "/fraud-check", label: t("কুরিয়ার ফ্রড চেকার", "Courier fraud checker") },
        { href: "/delivery-charge", label: t("ডেলিভারি চার্জ ক্যালকুলেটর", "Delivery charge calculator") },
        { href: "/tutorials", label: t("ভিডিও টিউটোরিয়াল", "Video tutorials") },
        { href: "/blog", label: t("ব্লগ", "Blog") },
        { href: "/#faq", label: t("সাধারণ প্রশ্ন", "FAQ") },
      ],
    },
    {
      title: t("অ্যাকাউন্ট", "Account"),
      links: [
        { href: "/signup", label: t("অ্যাকাউন্ট খুলুন", "Create account") },
        { href: "/login", label: t("লগইন", "Log in") },
        { href: "/app", label: t("Android অ্যাপ", "Android app") },
      ],
    },
    {
      title: t("আইনি", "Legal"),
      links: [
        { href: "/privacy", label: t("প্রাইভেসি পলিসি", "Privacy Policy") },
        { href: "/terms", label: t("ব্যবহারের শর্তাবলি", "Terms of Service") },
        { href: "/data-deletion", label: t("তথ্য মুছে ফেলা", "Data Deletion") },
      ],
    },
  ];

  return (
    <footer className="border-t border-line bg-ivory px-4 pb-28 pt-14 sm:px-6 md:pb-10">
      <div className="mx-auto grid max-w-6xl gap-10 sm:grid-cols-2 md:grid-cols-[1.4fr_repeat(4,1fr)]">
        <div>
          <Link href="/" className="inline-flex items-center gap-2">
            <LogoMark className="h-8 w-8" tone={dark ? "light" : "ink"} />
            <span className="font-numeric text-[17px] tracking-tight text-ink">
              <span className="font-bold">sales</span>
              <span className="font-normal">rescue</span>
            </span>
          </Link>
          <p className="mt-4 max-w-xs text-[15px] leading-7 text-muted">
            {t(
              "বাংলাদেশের অনলাইন স্টোরের জন্য অর্ডার রিকভারি আর COD রিটার্ন সুরক্ষা।",
              "Order recovery and COD return protection for Bangladeshi online stores.",
            )}
          </p>
          <p className="mt-4 text-[15px] leading-7 text-muted">
            <a href={supportContacts.whatsappHref} className="font-numeric font-semibold text-ink hover:text-emerald" target="_blank" rel="noopener noreferrer">
              {supportContacts.whatsappDisplay}
            </a>
            <br />
            <a href={supportContacts.emailHref} className="font-numeric hover:text-emerald">
              {supportContacts.email}
            </a>
          </p>
          <ApkBadge className="mt-5" />
        </div>
        {columns.map((column) => (
          <nav key={column.title} aria-label={column.title}>
            <p className="text-sm font-semibold text-ink">{column.title}</p>
            <ul className="mt-4 space-y-3 text-[15px]">
              {column.links.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className="text-muted hover:text-emerald">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      <p className="mx-auto mt-12 max-w-6xl border-t border-line pt-6 text-sm text-muted">
        © 2026 <span className="font-numeric">SalesRescue.com</span>
        {t(" · বাংলাদেশের অনলাইন ব্যবসার জন্য তৈরি", " · Made for Bangladeshi online businesses")}
        <span className="mt-2 block text-xs leading-6">
          {t(
            `পরিচালনায় ${businessInfo.legalNameBn} (${businessInfo.legalNameEn}), ${businessInfo.addressBn} · ট্রেড লাইসেন্স নং `,
            `Operated by ${businessInfo.legalNameEn} (${businessInfo.legalNameBn}), ${businessInfo.addressEn} · Trade License No. `,
          )}
          <span className="font-numeric">{businessInfo.tradeLicense}</span>
          {t(` (${businessInfo.issuerBn})`, ` (${businessInfo.issuerEn})`)}
        </span>
      </p>
    </footer>
  );
}
