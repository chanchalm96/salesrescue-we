"use client";

import { SectionHeading } from "@/components/section-heading";
import { faqs } from "@/lib/content";
import { ChevronDown } from "lucide-react";
import { useState } from "react";

export function Faq() {
  const [open, setOpen] = useState<number | null>(0);

  return (
    <section id="faq" className="scroll-mt-24 px-4 pb-16 sm:px-6 sm:pb-8">
      <div className="mx-auto w-full max-w-3xl">
        <SectionHeading kicker="প্রশ্ন" title="সাধারণ প্রশ্ন" />
        <div className="mt-8 divide-y divide-line border-y border-line">
          {faqs.map((item, index) => {
            const isOpen = open === index;
            const panelId = `faq-panel-${index}`;
            const buttonId = `faq-button-${index}`;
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
                    <span>{item.q}</span>
                    <ChevronDown
                      className={`h-5 w-5 shrink-0 text-muted transition-transform ${isOpen ? "rotate-180" : ""}`}
                      aria-hidden="true"
                    />
                  </button>
                </h3>
                <div id={panelId} role="region" aria-labelledby={buttonId} className="faq-panel" data-open={isOpen}>
                  <div>
                    <p className="pb-5 text-sm leading-7 text-muted sm:text-base">{item.a}</p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
