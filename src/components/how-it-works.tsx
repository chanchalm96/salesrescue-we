"use client";

import { SectionHeading } from "@/components/section-heading";
import { flows, stepMarks, type FlowId } from "@/lib/content";
import { useT } from "@/lib/site-prefs";
import { AnimatePresence, motion, useMotionValueEvent, useReducedMotion, useScroll, useTransform } from "framer-motion";
import { useEffect, useRef, useState } from "react";

function useWideScreen() {
  const [wide, setWide] = useState(false);
  useEffect(() => {
    const query = window.matchMedia("(min-width: 1024px)");
    const update = () => setWide(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  return wide;
}

export function HowItWorks() {
  const [mode, setMode] = useState<FlowId>("website");
  const reduce = useReducedMotion();
  const t = useT();
  const flow = flows[mode];
  const wide = useWideScreen();
  const pinned = wide && !reduce;

  const sectionRef = useRef<HTMLElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLOListElement>(null);
  const [distance, setDistance] = useState(0);
  const [active, setActive] = useState(0);

  useEffect(() => {
    if (!pinned) return;
    const measure = () => {
      const track = trackRef.current;
      const viewport = viewportRef.current;
      if (track && viewport) setDistance(Math.max(0, track.scrollWidth - viewport.clientWidth));
    };
    measure();
    const observer = new ResizeObserver(measure);
    if (trackRef.current) observer.observe(trackRef.current);
    if (viewportRef.current) observer.observe(viewportRef.current);
    return () => observer.disconnect();
  }, [pinned, mode]);

  const { scrollYProgress } = useScroll({ target: sectionRef, offset: ["start start", "end end"] });
  const x = useTransform(scrollYProgress, [0.08, 0.92], [0, -distance], { clamp: true });
  const progress = useTransform(scrollYProgress, [0.08, 0.92], [0, 1], { clamp: true });
  useMotionValueEvent(progress, "change", (value) => {
    const count = flow.steps.length;
    setActive(Math.min(count - 1, Math.floor(value * count * 0.999)));
  });

  const card = (step: (typeof flow.steps)[number], index: number, highlight: boolean) => (
    <li
      key={step.title}
      className={`h-full rounded-2xl border bg-white p-5 transition-[border-color,box-shadow,opacity] duration-300 ${
        pinned ? "w-[min(26rem,40vw)] shrink-0 p-7" : ""
      } ${highlight ? "border-safe/60 shadow-[0_18px_44px_rgba(16,185,129,0.14)]" : "border-line"} ${pinned && !highlight ? "opacity-60" : ""}`}
    >
      <span
        className={`flex h-10 w-10 items-center justify-center rounded-full font-numeric text-sm font-semibold transition-colors duration-300 ${
          highlight ? "bg-safe text-white" : "bg-ink text-ivory"
        }`}
        style={highlight ? { color: "#ffffff" } : undefined}
      >
        {t(stepMarks[index] ?? "", String(index + 1))}
      </span>
      <h3 className={`mt-4 font-semibold ${pinned ? "text-xl leading-8" : "text-base leading-7"}`}>{t(step.title, step.titleEn)}</h3>
      <p className={`mt-2 text-muted ${pinned ? "text-[15px] leading-8" : "text-sm leading-7"}`}>{t(step.body, step.bodyEn)}</p>
    </li>
  );

  return (
    <section
      ref={sectionRef}
      id="how"
      className={`scroll-mt-24 px-4 sm:px-6 ${pinned ? "relative h-[260vh]" : "py-16 sm:py-24"}`}
    >
      <div className={pinned ? "sticky top-0 flex h-screen flex-col justify-center overflow-hidden" : ""}>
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

        {pinned ? (
          <>
            <div ref={viewportRef} className="mt-10 overflow-visible">
              <motion.ol ref={trackRef} style={{ x }} className="flex gap-5 pr-[10vw]">
                {flow.steps.map((step, index) => card(step, index, index === active))}
              </motion.ol>
            </div>
            <div className="mt-8 flex items-center gap-4" aria-hidden="true">
              <div className="h-1 flex-1 overflow-hidden rounded-full bg-line">
                <motion.div className="h-full origin-left rounded-full bg-safe" style={{ scaleX: progress }} />
              </div>
              <span className="font-numeric text-sm font-semibold text-muted">
                {t(stepMarks[active] ?? "", String(active + 1))} / {t(stepMarks[flow.steps.length - 1] ?? "", String(flow.steps.length))}
              </span>
            </div>
          </>
        ) : (
          <AnimatePresence mode="wait">
            <motion.ol
              key={mode}
              initial={reduce ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduce ? undefined : { opacity: 0, y: -6 }}
              transition={{ duration: 0.22 }}
              className="mt-10 grid gap-4 lg:grid-cols-4"
            >
              {flow.steps.map((step, index) => card(step, index, false))}
            </motion.ol>
          </AnimatePresence>
        )}
      </div>
      </div>
    </section>
  );
}
