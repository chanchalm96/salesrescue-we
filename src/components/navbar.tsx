"use client";

import { AccountLinks } from "@/components/account-links";
import { LogoMark } from "@/components/logo";
import { navLinks } from "@/lib/content";
import { setSiteLocale, setSiteTheme, useSiteLocale, useSiteTheme, useT } from "@/lib/site-prefs";
import { Menu, Moon, Sun, X } from "lucide-react";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

export function Navbar() {
  const pathname = usePathname();
  const onHome = pathname === "/";
  const t = useT();
  const theme = useSiteTheme();
  const [menuOpen, setMenuOpen] = useState(false);
  const [overHero, setOverHero] = useState(true);
  const dark = theme === "dark" || overHero || menuOpen;

  function go(href: string) {
    if (href.startsWith("#")) return onHome ? href : `/${href}`;
    return href;
  }

  useEffect(() => {
    const nodes = document.querySelectorAll("#top, #fraud-check");
    if (nodes.length === 0) return;
    const visible = new Set<Element>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) visible.add(entry.target);
          else visible.delete(entry.target);
        }
        setOverHero(visible.size > 0);
      },
      { rootMargin: "-72px 0px 0px 0px", threshold: 0 },
    );
    nodes.forEach((node) => observer.observe(node));
    return () => observer.disconnect();
  }, [pathname]);

  const cta = t("ফ্রি ডেমো", "Free demo");

  return (
    <header className="fixed inset-x-0 top-0 z-40 px-3 pt-3 sm:px-5">
      <div className={`sr-pill mx-auto w-full max-w-6xl ${dark ? "is-dark" : ""} ${menuOpen ? "is-open" : ""}`}>
        <div className="flex h-14 items-center gap-2 pl-4 pr-2 sm:h-16 sm:pl-5">
          <a
            href={onHome ? "#top" : "/"}
            className="flex min-w-0 shrink-0 items-center gap-2"
            onClick={() => setMenuOpen(false)}
          >
            <LogoMark className="h-7 w-7 shrink-0 sm:h-8 sm:w-8" tone={dark ? "light" : "ink"} />
            <span className="truncate font-numeric text-[17px] tracking-tight">
              <span className="font-bold">sales</span>
              <span className="font-normal">rescue</span>
            </span>
          </a>

          <nav className="mx-auto hidden items-center xl:flex" aria-label={t("প্রধান", "Main")}>
            {navLinks.map((link) => (
              <a key={link.href} href={go(link.href)} className={`sr-pill-link ${dark ? "is-dark" : ""}`}>
                {t(link.label, link.en)}
              </a>
            ))}
          </nav>

          <div className="ml-auto flex items-center gap-2 xl:ml-0">
            <div className="hidden items-center gap-2 md:flex">
              <PrefToggles dark={dark} />
            </div>
            <QuickToggles dark={dark} />
            <div className="hidden xl:block">
              <AccountLinks variant="pill" dark={dark} />
            </div>
            <a href={go("#demo")} className="sr-pill-cta hidden md:inline-flex">
              {cta}
            </a>
            <button
              type="button"
              className={`sr-icon-btn xl:hidden ${dark ? "is-dark" : ""}`}
              aria-expanded={menuOpen}
              aria-controls="mobile-nav"
              onClick={() => setMenuOpen((open) => !open)}
            >
              {menuOpen ? <X className="h-5 w-5" aria-hidden="true" /> : <Menu className="h-5 w-5" aria-hidden="true" />}
              <span className="sr-only">{menuOpen ? t("মেনু বন্ধ করুন", "Close menu") : t("মেনু খুলুন", "Open menu")}</span>
            </button>
          </div>
        </div>

        {menuOpen ? (
          <nav id="mobile-nav" className="border-t border-white/10 px-3 pb-4 pt-2 xl:hidden" aria-label={t("মোবাইল", "Mobile")}>
            <MenuPrefs />
            <ul className="flex flex-col">
              {navLinks.map((link) => (
                <li key={link.href}>
                  <a href={go(link.href)} className="sr-menu-link" onClick={() => setMenuOpen(false)}>
                    {t(link.label, link.en)}
                  </a>
                </li>
              ))}
              <AccountLinks variant="menu" />
            </ul>
            <a href={go("#demo")} className="sr-pill-cta mt-3 w-full" onClick={() => setMenuOpen(false)}>
              {t("ফ্রি ডেমো দেখুন", "See the free demo")}
            </a>
          </nav>
        ) : null}
      </div>
    </header>
  );
}

/** Phones: one tap flips the theme, one tap flips the language. */
function QuickToggles({ dark }: { dark: boolean }) {
  const t = useT();
  const theme = useSiteTheme();
  const locale = useSiteLocale();
  const nextTheme = theme === "dark" ? "light" : "dark";

  return (
    <div className="flex items-center gap-1.5 md:hidden">
      <button
        type="button"
        className={`sr-icon-btn ${dark ? "is-dark" : ""}`}
        onClick={() => setSiteTheme(nextTheme)}
        aria-label={nextTheme === "dark" ? t("ডার্ক মোড চালু করুন", "Switch to dark mode") : t("লাইট মোড চালু করুন", "Switch to light mode")}
      >
        {theme === "dark" ? <Sun className="h-4 w-4" aria-hidden="true" /> : <Moon className="h-4 w-4" aria-hidden="true" />}
      </button>
      <button
        type="button"
        className={`sr-icon-btn text-[13px] font-bold ${dark ? "is-dark" : ""}`}
        onClick={() => setSiteLocale(locale === "en" ? "bn" : "en")}
        aria-label={locale === "en" ? "বাংলায় দেখুন" : "View in English"}
        lang={locale === "en" ? "bn" : "en"}
      >
        {locale === "en" ? "বাং" : <span className="font-numeric">EN</span>}
      </button>
    </div>
  );
}

/** Labelled theme and language choices at the top of the open menu. */
function MenuPrefs() {
  const t = useT();
  const theme = useSiteTheme();
  const locale = useSiteLocale();

  return (
    <div className="grid gap-2 border-b border-white/10 px-2 pb-3 pt-1">
      <div className="flex items-center justify-between gap-3">
        <span className="text-sm text-white/60">{t("থিম", "Theme")}</span>
        <div role="group" aria-label={t("থিম", "Theme")} className="sr-toggle is-dark">
          <button type="button" aria-pressed={theme === "light"} onClick={() => setSiteTheme("light")}>
            <Sun className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
            {t("লাইট", "Light")}
          </button>
          <button type="button" aria-pressed={theme === "dark"} onClick={() => setSiteTheme("dark")}>
            <Moon className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
            {t("ডার্ক", "Dark")}
          </button>
        </div>
      </div>
      <div className="flex items-center justify-between gap-3">
        <span className="text-sm text-white/60">{t("ভাষা", "Language")}</span>
        <div role="group" aria-label={t("ভাষা", "Language")} className="sr-toggle is-dark">
          <button type="button" aria-pressed={locale === "bn"} onClick={() => setSiteLocale("bn")} lang="bn">
            বাংলা
          </button>
          <button type="button" aria-pressed={locale === "en"} onClick={() => setSiteLocale("en")} lang="en">
            English
          </button>
        </div>
      </div>
    </div>
  );
}

function PrefToggles({ dark }: { dark: boolean }) {
  const t = useT();
  const theme = useSiteTheme();
  const locale = useSiteLocale();

  return (
    <>
      <div role="group" aria-label={t("থিম", "Theme")} className={`sr-toggle ${dark ? "is-dark" : ""}`}>
        <button type="button" aria-pressed={theme === "light"} onClick={() => setSiteTheme("light")} title={t("লাইট", "Light")}>
          <Sun className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="sr-only">{t("লাইট", "Light")}</span>
        </button>
        <button type="button" aria-pressed={theme === "dark"} onClick={() => setSiteTheme("dark")} title={t("ডার্ক", "Dark")}>
          <Moon className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="sr-only">{t("ডার্ক", "Dark")}</span>
        </button>
      </div>
      <div role="group" aria-label={t("ভাষা", "Language")} className={`sr-toggle ${dark ? "is-dark" : ""}`}>
        <button type="button" aria-pressed={locale === "bn"} onClick={() => setSiteLocale("bn")} lang="bn">
          বাং
        </button>
        <button type="button" aria-pressed={locale === "en"} onClick={() => setSiteLocale("en")} lang="en" className="font-numeric">
          EN
        </button>
      </div>
    </>
  );
}
