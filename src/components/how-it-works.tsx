"use client";

import { SectionHeading } from "@/components/section-heading";
import { flows, stepMarks, type FlowId } from "@/lib/content";
import { useT } from "@/lib/site-prefs";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useState } from "react";

/** The four steps, as plain cards: one column on phones, two on tablets, four on desktop. */
export function HowItWorks() {
  const [mode, setMode] = useState<FlowId>("website");
  const reduce = useReducedMotion();
  const t = useT();
  const flow = flows[mode];

  return (
    <section id="how" className="scroll-mt-24 px-4 py-12 sm:px-6 sm:py-16">
      <div className="mx-auto w-full max-w-6xl">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <SectionHeading title={t("কীভাবে কাজ করে", "How it works")}>
            <p>
              {t(
                "ওয়েবসাইট থাকলে প্লাগইন, না থাকলে শুধু Facebook পেজের অর্ডার লিংক। একই চার ধাপ।",
                "A plugin if you have a website, or just an order link for your Facebook page. The same four steps.",
              )}
            </p>
          </SectionHeading>
          <div className="inline-flex w-full rounded-full border border-line bg-white p-1 sm:w-auto" role="tablist" aria-label={t("স্টোরের ধরন", "Store type")}>
            {(Object.keys(flows) as FlowId[]).map((id) => {
              const selected = mode === id;
              return (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  className={`min-h-11 flex-1 rounded-full px-4 text-sm font-semibold sm:flex-none ${selected ? "bg-ink text-ivory" : "text-muted"}`}
                  onClick={() => setMode(id)}
                >
                  {t(flows[id].label, flows[id].labelEn)}
                </button>
              );
            })}
          </div>
        </div>

        <AnimatePresence mode="wait">
          <motion.ol
            key={mode}
            initial={reduce ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduce ? undefined : { opacity: 0, y: -6 }}
            transition={{ duration: 0.22 }}
            className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
          >
            {flow.steps.map((step, index) => (
              <li key={step.title} className="relative h-full rounded-2xl border border-line bg-white p-6">
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-safe font-numeric text-sm font-semibold text-white" style={{ color: "#ffffff" }}>
                  {t(stepMarks[index] ?? "", String(index + 1))}
                </span>
                <h3 className="mt-4 text-base font-semibold leading-7">{t(step.title, step.titleEn)}</h3>
                <p className="mt-2 text-sm leading-7 text-muted">{t(step.body, step.bodyEn)}</p>
              </li>
            ))}
          </motion.ol>
        </AnimatePresence>
      </div>
    </section>
  );
}
