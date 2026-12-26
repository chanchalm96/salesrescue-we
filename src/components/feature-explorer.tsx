"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight, ChevronDown } from "lucide-react";
import { FEATURES, FEATURE_CATS, type FeatureCat } from "@/lib/feature-list";
import { useT } from "@/lib/site-prefs";
import { card } from "@/lib/ui";

/**
 * "Also in the dashboard": the features sorted into a few groups. A tab picks the group, a card picks
 * the feature, and its full text shows beside the cards (under the card on phones).
 */
export function FeatureExplorer() {
  const t = useT();
  const [cat, setCat] = useState<FeatureCat>(FEATURE_CATS[0].id);
  const items = FEATURES.filter((f) => f.cat === cat);
  const [picked, setPicked] = useState<string>(items[0].en);
  const active = items.find((f) => f.en === picked) ?? items[0];

  function chooseCat(id: FeatureCat) {
    setCat(id);
    setPicked(FEATURES.find((f) => f.cat === id)!.en);
  }

  const Icon = active.icon;

  return (
    <div className={`${card} mt-4 p-5 sm:p-7`}>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h3 className="text-lg font-semibold leading-7">{t("ড্যাশবোর্ডে আরও যা পাবেন", "Also in the dashboard")}</h3>
          <p className="mt-1 text-sm leading-6 text-muted">
            {t(`মোট ${FEATURES.length.toLocaleString("bn-BD")}টা সুবিধা। বিষয় বেছে নিন, তারপর যেকোনোটায় চাপুন।`, `${FEATURES.length} more tools. Pick a topic, then tap any one.`)}
          </p>
        </div>
      </div>

      <div className="-mx-1 mt-5 flex gap-2 overflow-x-auto px-1 pb-1" role="tablist" aria-label={t("সুবিধার বিষয়", "Feature topics")}>
        {FEATURE_CATS.map((c) => {
          const on = c.id === cat;
          const count = FEATURES.filter((f) => f.cat === c.id).length;
          return (
            <button
              key={c.id}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => chooseCat(c.id)}
              className={`shrink-0 rounded-full border px-4 py-2 text-sm font-semibold transition ${
                on ? "border-emerald bg-emerald text-white" : "border-line bg-white text-ink hover:border-emerald/50"
              }`}
            >
              {t(c.bn, c.en)}
              <span className={`ml-1.5 font-numeric text-xs ${on ? "text-white/80" : "text-muted"}`}>
                {t(count.toLocaleString("bn-BD"), String(count))}
              </span>
            </button>
          );
        })}
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)]">
        <ul className="grid content-start gap-3 self-start sm:grid-cols-2">
          {items.map((f) => {
            const on = f.en === active.en;
            const ItemIcon = f.icon;
            return (
              <li key={f.en}>
                <button
                  type="button"
                  onClick={() => setPicked(f.en)}
                  aria-expanded={on}
                  className={`flex h-full w-full items-start gap-3 rounded-xl border p-3.5 text-left transition ${
                    on ? "border-emerald bg-emerald/[0.06]" : "border-line bg-white hover:border-emerald/40"
                  }`}
                >
                  <span
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${
                      on ? "bg-emerald text-white" : "bg-emerald/10 text-emerald"
                    }`}
                    aria-hidden="true"
                  >
                    <ItemIcon size={20} strokeWidth={2} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold leading-6">{t(f.bn, f.en)}</span>
                    <span className="mt-0.5 block text-sm leading-5 text-muted">{t(f.bnShort, f.enShort)}</span>
                  </span>
                  <ChevronDown
                    size={18}
                    className={`mt-1 shrink-0 text-muted transition lg:hidden ${on ? "rotate-180" : ""}`}
                    aria-hidden="true"
                  />
                </button>
                {on ? (
                  <p className="px-1 pt-2 text-sm leading-6 text-ink lg:hidden">{t(f.bnText, f.enText)}</p>
                ) : null}
              </li>
            );
          })}
        </ul>

        <aside className="hidden self-start rounded-2xl border border-line bg-white p-6 ring-1 ring-emerald/15 lg:sticky lg:top-24 lg:block">
          <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald text-white" aria-hidden="true">
            <Icon size={24} strokeWidth={2} />
          </span>
          <p className="mt-4 text-xs font-semibold uppercase tracking-wide text-emerald">
            {t(FEATURE_CATS.find((c) => c.id === active.cat)!.bn, FEATURE_CATS.find((c) => c.id === active.cat)!.en)}
          </p>
          <h4 className="mt-1 text-xl font-semibold leading-8">{t(active.bn, active.en)}</h4>
          <p className="mt-3 leading-7 text-ink">{t(active.bnText, active.enText)}</p>
          <Link
            href="/signup"
            className="mt-6 inline-flex items-center gap-2 rounded-full bg-emerald px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-hover"
          >
            {t("১৪ দিন ফ্রি চালিয়ে দেখুন", "Try it free for 14 days")}
            <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </aside>
      </div>
    </div>
  );
}
