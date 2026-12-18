"use client";

import { useEffect, useState } from "react";

type Variant = "bar" | "menu" | "light";

export function AccountLinks({ variant, dark = false }: { variant: Variant; dark?: boolean }) {
  const [authed, setAuthed] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/auth/me", { signal: controller.signal })
      .then((response) => (response.ok ? response.json() : null))
      .then((data: { store?: unknown } | null) => {
        setAuthed(Boolean(data?.store));
      })
      .catch(() => {
        setAuthed(false);
      });
    return () => controller.abort();
  }, []);

  if (variant === "menu") {
    if (authed) {
      return (
        <li>
          <a href="/dashboard" className="flex min-h-12 items-center text-base font-semibold text-emerald">
            ড্যাশবোর্ড
          </a>
        </li>
      );
    }
    return (
      <>
        <li>
          <a href="/login" className="flex min-h-12 items-center text-base font-medium">
            লগইন
          </a>
        </li>
        <li>
          <a href="/signup" className="flex min-h-12 items-center text-base font-semibold text-emerald">
            অ্যাকাউন্ট খুলুন
          </a>
        </li>
      </>
    );
  }

  if (authed) {
    return (
      <a href="/dashboard" className={variant === "bar" ? "glow-btn min-h-10 px-4 text-sm" : "text-sm font-semibold text-emerald"}>
        ড্যাশবোর্ড
      </a>
    );
  }

  if (variant === "light") {
    return (
      <span className="inline-flex flex-wrap items-center gap-4">
        <a href="/login" className="text-sm font-medium text-muted hover:text-ink">
          লগইন
        </a>
        <a href="/signup" className="text-sm font-semibold text-emerald">
          অ্যাকাউন্ট খুলুন
        </a>
      </span>
    );
  }

  const loginClass = dark ? "text-sm font-medium text-ivory/75 hover:text-white" : "text-sm font-medium text-muted hover:text-ink";
  const signupClass = dark ? "text-sm font-semibold text-[#34D399]" : "text-sm font-semibold text-emerald";

  return (
    <span className="inline-flex items-center gap-4">
      <a href="/login" className={loginClass}>
        লগইন
      </a>
      <a href="/signup" className={signupClass}>
        অ্যাকাউন্ট খুলুন
      </a>
    </span>
  );
}
