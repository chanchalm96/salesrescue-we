"use client";

import { useT } from "@/lib/site-prefs";
import { useEffect, useState } from "react";

type Variant = "pill" | "menu" | "light";

function useAuthed() {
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

  return authed;
}

export function AccountLinks({ variant, dark = false }: { variant: Variant; dark?: boolean }) {
  const authed = useAuthed();
  const t = useT();
  const dashboard = t("ড্যাশবোর্ড", "Dashboard");
  const login = t("লগইন", "Log in");
  const signup = t("অ্যাকাউন্ট খুলুন", "Sign up");

  if (variant === "menu") {
    if (authed) {
      return (
        <li>
          <a href="/dashboard" className="sr-menu-link font-semibold text-[#10B981]">
            {dashboard}
          </a>
        </li>
      );
    }
    return (
      <>
        <li>
          <a href="/login" className="sr-menu-link">
            {login}
          </a>
        </li>
        <li>
          <a href="/signup" className="sr-menu-link font-semibold text-[#10B981]">
            {signup}
          </a>
        </li>
      </>
    );
  }

  if (variant === "pill") {
    return (
      <a href={authed ? "/dashboard" : "/login"} className={`sr-pill-link ${dark ? "is-dark" : ""}`}>
        {authed ? dashboard : login}
      </a>
    );
  }

  if (authed) {
    return (
      <a href="/dashboard" className="text-sm font-semibold text-emerald">
        {dashboard}
      </a>
    );
  }

  return (
    <span className="inline-flex flex-wrap items-center gap-4">
      <a href="/login" className="text-sm font-medium text-muted hover:text-ink">
        {login}
      </a>
      <a href="/signup" className="text-sm font-semibold text-emerald">
        {signup}
      </a>
    </span>
  );
}
