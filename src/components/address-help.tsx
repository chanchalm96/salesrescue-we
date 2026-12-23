"use client";

import { useEffect, useState } from "react";

type Suggestion = { label: string; address: string; kind: string };
type Check = { district: string | null; found?: string | null; complete: boolean; askPart: string | null; askThana: boolean; suggestions: Suggestion[] };

/**
 * Under an address box: when the address is short ("Parla, Netrakona", "Mirpur"), offers one-tap fuller
 * addresses. Shows nothing when the address already names a thana or area.
 */
export function AddressHelp({
  address,
  onPick,
  onDistrict,
  t,
  dark = false,
}: {
  address: string;
  onPick: (address: string) => void;
  onDistrict?: (district: string) => void;
  t: (bn: string, en: string) => string;
  dark?: boolean;
}) {
  const [check, setCheck] = useState<Check | null>(null);
  const [hidden, setHidden] = useState("");

  useEffect(() => {
    const text = address.trim();
    if (text.length < 3) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      fetch(`/api/public/places?q=${encodeURIComponent(text)}`, { signal: controller.signal })
        .then((response) => (response.ok ? response.json() : null))
        .then((data: (Check & { ok: boolean }) | null) => {
          if (!data?.ok) return;
          setCheck(data);
          if (data.district) onDistrict?.(data.district);
        })
        .catch(() => undefined);
    }, 500);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
    // onDistrict is a callback from the parent; re-running on its identity would refetch on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [address]);

  if (address.trim().length < 3 || !check) return null;
  if (check.complete) {
    return check.found ? (
      <p className={`text-xs ${dark ? "text-[#94A3B8]" : "text-muted"}`}>
        <span className={`font-semibold ${dark ? "text-[#5EEAD4]" : "text-[#0F766E]"}`}>✓ {t("পাওয়া গেছে", "Found")}:</span> {check.found}
      </p>
    ) : null;
  }
  if (hidden === address) return null;
  if (!check.suggestions.length) {
    // Nothing recognisable ("parla"): a gentle hint, no buttons.
    if (check.district) return null;
    return (
      <p className={`text-xs ${dark ? "text-[#FBBF24]" : "text-[#92400E]"}`}>
        {t("থানা আর জেলার নামও লিখুন (যেমন: পারলা, নেত্রকোনা সদর, নেত্রকোনা), তাহলে পার্সেল ঠিক জায়গায় যাবে।", "Add the thana and district too (e.g. Parla, Netrakona Sadar, Netrakona) so the parcel reaches the right place.")}
      </p>
    );
  }
  const title = check.askPart
    ? t(`${check.askPart}-এর কোন এলাকা?`, `Which part of ${check.askPart}?`)
    : check.askThana
      ? t("কোন থানা/উপজেলা? বাছলে পার্সেল দ্রুত পৌঁছাবে।", "Which thana/upazila? It helps the parcel arrive faster.")
      : t("আপনার ঠিকানা কি এর মধ্যে কোনটা?", "Is your address one of these?");
  const box = dark ? "border-white/10 bg-white/[0.03]" : "border-[#E5E1D6] bg-[#FAF8F2]";
  const chip = dark
    ? "border-white/15 text-white hover:border-[#5EEAD4] hover:text-[#5EEAD4]"
    : "border-[#D9D4C7] bg-white text-ink hover:border-[#0F766E] hover:text-[#0F766E]";
  return (
    <div className={`grid gap-2 rounded-2xl border p-3 text-left ${box}`}>
      <p className={`text-xs font-semibold ${dark ? "text-white" : "text-ink"}`}>{title}</p>
      <div className="flex flex-wrap gap-1.5">
        {check.suggestions.map((suggestion) => (
          <button
            key={suggestion.label}
            type="button"
            className={`rounded-full border px-3 py-1 text-xs font-medium ${chip}`}
            onClick={() => {
              onPick(suggestion.address);
              setHidden(suggestion.address);
            }}
          >
            {suggestion.label}
          </button>
        ))}
      </div>
      <button type="button" className={`w-fit text-[11px] ${dark ? "text-[#94A3B8]" : "text-muted"} underline-offset-2 hover:underline`} onClick={() => setHidden(address)}>
        {t("কোনটাই না, যা লিখেছি সেটাই ঠিক", "None of these, mine is right")}
      </button>
    </div>
  );
}
