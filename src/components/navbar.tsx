"use client";

import { AccountLinks } from "@/components/account-links";
import { LogoMark } from "@/components/logo";
import { navLinks } from "@/lib/content";
import { Menu, X } from "lucide-react";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

export function Navbar() {
  const pathname = usePathname();
  const onHome = pathname === "/";
  const [menuOpen, setMenuOpen] = useState(false);
  const [overHero, setOverHero] = useState(true);
  const dark = overHero && !menuOpen;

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
      { rootMargin: "-64px 0px 0px 0px", threshold: 0 },
    );
    nodes.forEach((node) => observer.observe(node));
    return () => observer.disconnect();
  }, [pathname]);

  return (
    <header
      className={`fixed inset-x-0 top-0 z-40 border-b backdrop-blur-md transition-colors ${
        dark ? "border-white/10 bg-[#041510]/75 text-ivory" : "border-line bg-ivory/95 text-ink"
      }`}
    >
      <div className={`h-0.5 ${dark ? "bg-[#10B981]" : "bg-emerald"}`} />
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center gap-3 px-4 sm:px-6">
        <a href={onHome ? "#top" : "/"} className="flex min-w-0 items-center gap-2" onClick={() => setMenuOpen(false)}>
          <LogoMark className="h-8 w-8 shrink-0" tone={dark ? "light" : "ink"} />
          <span className="truncate font-numeric text-[15px] font-semibold tracking-tight sm:text-base">
            SalesRescue.com
          </span>
        </a>

        <nav className="ml-auto hidden items-center gap-4 lg:flex" aria-label="প্রধান">
          {navLinks.map((link) => (
            <a
              key={link.href}
              href={go(link.href)}
              className={`text-sm font-medium ${dark ? "text-ivory/75 hover:text-white" : "text-muted hover:text-ink"}`}
            >
              {link.label}
            </a>
          ))}
          <AccountLinks variant="bar" dark={dark} />
          <a href={go("#demo")} className="glow-btn min-h-10 px-4 text-sm">
            ফ্রি ডেমো দেখুন
          </a>
        </nav>

        <div className="ml-auto flex items-center gap-2 lg:hidden">
          <a href={go("#demo")} className="glow-btn hidden min-h-10 px-3 text-sm min-[420px]:inline-flex">
            ফ্রি ডেমো দেখুন
          </a>
          <button
            type="button"
            className={`inline-flex h-11 w-11 items-center justify-center rounded-full border ${
              dark ? "border-white/20 bg-white/10 text-white" : "border-line bg-white text-ink"
            }`}
            aria-expanded={menuOpen}
            aria-controls="mobile-nav"
            onClick={() => setMenuOpen((open) => !open)}
          >
            {menuOpen ? <X className="h-5 w-5" aria-hidden="true" /> : <Menu className="h-5 w-5" aria-hidden="true" />}
            <span className="sr-only">{menuOpen ? "মেনু বন্ধ করুন" : "মেনু খুলুন"}</span>
          </button>
        </div>
      </div>

      {menuOpen ? (
        <nav id="mobile-nav" className="border-t border-line bg-ivory px-4 py-3 text-ink lg:hidden" aria-label="মোবাইল">
          <ul className="flex flex-col">
            {navLinks.map((link) => (
              <li key={link.href}>
                <a
                  href={go(link.href)}
                  className="flex min-h-12 items-center text-base font-medium"
                  onClick={() => setMenuOpen(false)}
                >
                  {link.label}
                </a>
              </li>
            ))}
            <AccountLinks variant="menu" />
          </ul>
          <a href={go("#demo")} className="glow-btn mt-2 w-full" onClick={() => setMenuOpen(false)}>
            ফ্রি ডেমো দেখুন
          </a>
        </nav>
      ) : null}
    </header>
  );
}
