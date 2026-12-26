"use client";

import { SectionHeading } from "@/components/section-heading";
import { faqs, faqsEn } from "@/lib/content";
import { useT } from "@/lib/site-prefs";
import { ChevronDown } from "lucide-react";
import { useState } from "react";

export function Faq() {
  const [open, setOpen] = useState<number | null>(0);
  const t = useT();
  const half = Math.ceil(faqs.length / 2);

  return (
    <section id="faq" className="scroll-mt-24 px-4 pb-12 sm:px-6 sm:pb-8">
      <div className="mx-auto w-full max-w-6xl">
        <SectionHeading title={t("সাধারণ প্রশ্ন", "Frequently asked questions")} />
        <div className="mt-8 grid gap-x-12 lg:grid-cols-2">
          {[0, 1].map((col) => (
            <div key={col} className={`self-start divide-y divide-line border-b border-line ${col === 0 ? "border-t" : "lg:border-t"}`}>
              {faqs.map((item, index) => {
                if ((index < half) !== (col === 0)) return null;
                const isOpen = open === index;
                const panelId = `faq-panel-${index}`;
                const buttonId = `faq-button-${index}`;
                const en = faqsEn[index];
                return (
                  <div key={item.q}>
                    <h3>
                      <button
                        id={buttonId}
                        type="button"
                        className="flex min-h-14 w-full items-center justify-between gap-4 py-4 text-left text-base font-semibold leading-7"
                        aria-expanded={isOpen}
                        aria-controls={panelId}
                        onClick={() => setOpen(isOpen ? null : index)}
                      >
                        <span>{t(item.q, en?.q ?? item.q)}</span>
                        <ChevronDown
                          className={`h-5 w-5 shrink-0 text-muted transition-transform ${isOpen ? "rotate-180" : ""}`}
                          aria-hidden="true"
                        />
                      </button>
                    </h3>
                    <div id={panelId} role="region" aria-labelledby={buttonId} className="faq-panel" data-open={isOpen}>
                      <div>
                        <p className="pb-5 text-sm leading-7 text-muted sm:text-base">{t(item.a, en?.a ?? item.a)}</p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ))}
        </div>
        <p className="mt-6 text-sm text-muted">
          {t("আরও জানতে চান?", "Want to see more?")}{" "}
          <a href="/tutorials" className="font-semibold text-emerald underline-offset-4 hover:underline">
            {t("ভিডিওতে দেখুন কীভাবে কাজ করে →", "Watch how it works in short videos →")}
          </a>
        </p>
      </div>
    </section>
  );
}
