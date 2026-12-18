"use client";

import { SectionHeading } from "@/components/section-heading";
import { flows, stepMarks, type FlowId } from "@/lib/content";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useState } from "react";

export function HowItWorks() {
  const [mode, setMode] = useState<FlowId>("website");
  const reduce = useReducedMotion();
  const flow = flows[mode];

  return (
    <section id="how" className="scroll-mt-24 px-4 py-16 sm:px-6 sm:py-24">
      <div className="mx-auto w-full max-w-6xl">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <SectionHeading kicker="সেটআপ" title="কীভাবে কাজ করে">
            <p>ওয়েবসাইট থাকলে প্লাগইন, না থাকলে শুধু Facebook পেজের অর্ডার লিংক। একই চার ধাপ।</p>
          </SectionHeading>
          <div className="inline-flex w-full rounded-full border border-line bg-white p-1 sm:w-auto" role="tablist" aria-label="স্টোরের ধরন">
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
                  {flows[id].label}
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
            className="mt-10 grid gap-4 lg:grid-cols-4"
          >
            {flow.steps.map((step, index) => (
              <li key={step.title} className="h-full rounded-2xl border border-line bg-white p-5">
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-ink font-numeric text-sm font-semibold text-ivory">
                  {stepMarks[index]}
                </span>
                <h3 className="mt-4 text-base font-semibold leading-7">{step.title}</h3>
                <p className="mt-2 text-sm leading-7 text-muted">{step.body}</p>
              </li>
            ))}
          </motion.ol>
        </AnimatePresence>
      </div>
    </section>
  );
}
