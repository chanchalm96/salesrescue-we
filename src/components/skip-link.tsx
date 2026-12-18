"use client";

import { useT } from "@/lib/site-prefs";

export function SkipLink() {
  const t = useT();
  return (
    <a className="skip-link" href="#main">
      {t("মূল অংশে যান", "Skip to content")}
    </a>
  );
}
