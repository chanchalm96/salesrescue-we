"use client";

import { Bell, BellOff, BellRing, Volume2, VolumeX, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useI18n } from "@/components/dashboard/prefs";

export type LiveLead = {
  id: string;
  customerName: string;
  phone: string;
  status: string;
  productSummary: string;
  cartValue: number;
  source: string;
};

const SOUND_KEY = "sr-dashboard-sound:v1";
const VISIBLE_MS = 20_000;
const HIDDEN_MS = 60_000;

function readSound(): boolean {
  try {
    return window.localStorage.getItem(SOUND_KEY) !== "off";
  } catch {
    return true;
  }
}

let audioCtx: AudioContext | null = null;

/** A soft two-note chime made in the browser, so there is no sound file to load. */
function chime() {
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    audioCtx ??= new Ctx();
    const ctx = audioCtx;
    if (ctx.state === "suspended") void ctx.resume();
    [880, 1318.5].forEach((freq, index) => {
      const start = ctx.currentTime + index * 0.14;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.18, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.35);
      osc.connect(gain).connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.4);
    });
  } catch {
    // Sound is a nicety; a blocked audio context must never break the panel.
  }
}

/**
 * Asks the server every 20 seconds (every minute while the tab is hidden) for leads
 * that arrived since the last check, and hands any new ones to `onNew`.
 */
export function useLiveLeads(onNew: (leads: LiveLead[], total: number) => void) {
  const since = useRef<string | null>(null);
  const handler = useRef(onNew);
  useEffect(() => {
    handler.current = onNew;
  });

  useEffect(() => {
    let timer = 0;
    let stopped = false;
    let busy = false;

    async function tick() {
      if (busy) return;
      busy = true;
      try {
        const query = since.current ? `?since=${encodeURIComponent(since.current)}` : "";
        const response = await fetch(`/api/dashboard/live${query}`, { cache: "no-store" });
        if (response.ok) {
          const body = (await response.json()) as { now?: string; leads?: LiveLead[]; total?: number };
          const hadBaseline = Boolean(since.current);
          if (body.now) since.current = body.now;
          if (hadBaseline && body.leads?.length) handler.current(body.leads, body.total ?? body.leads.length);
        }
      } catch {
        // Offline for a moment: try again on the next tick.
      } finally {
        busy = false;
      }
    }

    function schedule() {
      if (stopped) return;
      window.clearTimeout(timer);
      timer = window.setTimeout(async () => {
        await tick();
        schedule();
      }, document.hidden ? HIDDEN_MS : VISIBLE_MS);
    }

    function onVisible() {
      if (document.hidden) return;
      void tick().then(schedule);
    }

    void tick().then(schedule);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      stopped = true;
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);
}

/** Shows "(3) " in front of the tab title while new leads are unseen. */
export function useTitleCount(unseen: number) {
  useEffect(() => {
    const strip = (title: string) => title.replace(/^\(\d+\)\s/, "");
    const apply = () => {
      const base = strip(document.title);
      const next = unseen > 0 ? `(${unseen}) ${base}` : base;
      if (document.title !== next) document.title = next;
    };
    apply();
    const observer = new MutationObserver(apply);
    const head = document.querySelector("title");
    if (head) observer.observe(head, { childList: true });
    return () => {
      observer.disconnect();
      document.title = strip(document.title);
    };
  }, [unseen]);
}

export function notifyNewLeads(leads: LiveLead[], text: (lead: LiveLead) => { title: string; body: string }) {
  if (readSound()) chime();
  if (typeof Notification === "undefined" || Notification.permission !== "granted" || !document.hidden) return;
  try {
    const lead = leads[0];
    const { title, body } = text(lead);
    const note = new Notification(title, { body, tag: "salesrescue-lead", icon: "/icon.svg" });
    note.onclick = () => {
      window.focus();
      note.close();
    };
  } catch {
    // Some mobile browsers only allow notifications from a service worker.
  }
}

/** Bell button: turns the chime and desktop pop-ups on or off. */
export function AlertBell() {
  const { locale } = useI18n();
  const bn = locale === "bn";
  const [open, setOpen] = useState(false);
  const [sound, setSound] = useState(true);
  const [permission, setPermission] = useState<NotificationPermission | "unsupported">("default");
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- browser-only values, read after mount
    setSound(readSound());
    setPermission(typeof Notification === "undefined" ? "unsupported" : Notification.permission);
  }, []);

  useEffect(() => {
    if (!open) return;
    const close = (event: MouseEvent | KeyboardEvent) => {
      if (event instanceof KeyboardEvent ? event.key === "Escape" : !box.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  function toggleSound() {
    const next = !sound;
    setSound(next);
    try {
      window.localStorage.setItem(SOUND_KEY, next ? "on" : "off");
    } catch {
      // Private mode: the choice lasts until the page closes.
    }
    if (next) chime();
  }

  async function askDesktop() {
    if (typeof Notification === "undefined") return;
    const result = await Notification.requestPermission();
    setPermission(result);
  }

  const Icon = permission === "granted" ? BellRing : sound ? Bell : BellOff;
  const label = bn ? "নতুন অর্ডারের নোটিফিকেশন" : "New order alerts";

  return (
    <div ref={box} className="relative">
      <button
        type="button"
        className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-white/5 text-[#34D399] hover:bg-white/10"
        onClick={() => setOpen((value) => !value)}
        aria-label={label}
        aria-expanded={open}
        title={label}
      >
        <Icon className="h-4 w-4" aria-hidden="true" />
      </button>
      {open ? (
        <div className="fixed top-16 right-4 left-4 z-50 rounded-2xl sm:absolute sm:top-auto sm:right-0 sm:left-auto sm:mt-2 sm:w-72 border border-white/10 bg-[#101614] p-4 text-sm shadow-2xl">
          <p className="font-semibold text-white">{label}</p>
          <p className="mt-1 text-xs leading-5 text-[#94A3B8]">
            {bn
              ? "প্যানেল খোলা থাকলে নতুন লিড এলে রিফ্রেশ ছাড়াই জানিয়ে দেবে।"
              : "While the panel is open, new leads show up without a refresh."}
          </p>
          <button
            type="button"
            className="mt-3 flex w-full items-center gap-3 rounded-xl border border-white/10 px-3 py-2.5 text-left hover:bg-white/5"
            onClick={toggleSound}
            aria-pressed={sound}
          >
            {sound ? <Volume2 className="h-4 w-4 text-[#34D399]" aria-hidden="true" /> : <VolumeX className="h-4 w-4 text-[#94A3B8]" aria-hidden="true" />}
            <span className="flex-1 text-white">{bn ? "শব্দ" : "Sound"}</span>
            <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${sound ? "bg-[#10B981]/15 text-[#34D399]" : "bg-white/10 text-[#94A3B8]"}`}>
              {sound ? (bn ? "চালু" : "On") : bn ? "বন্ধ" : "Off"}
            </span>
          </button>
          <div className="mt-2 rounded-xl border border-white/10 px-3 py-2.5">
            <div className="flex items-center gap-3">
              <BellRing className={`h-4 w-4 ${permission === "granted" ? "text-[#34D399]" : "text-[#94A3B8]"}`} aria-hidden="true" />
              <span className="flex-1 text-white">{bn ? "ডেস্কটপ নোটিফিকেশন" : "Desktop pop-ups"}</span>
              {permission === "granted" ? (
                <span className="rounded-full bg-[#10B981]/15 px-2 py-0.5 text-[11px] font-semibold text-[#34D399]">{bn ? "চালু" : "On"}</span>
              ) : null}
            </div>
            {permission === "default" ? (
              <button type="button" className="mt-2 w-full rounded-full bg-[#10B981] px-3 py-1.5 text-xs font-semibold text-[#041510] hover:bg-[#34D399]" onClick={() => void askDesktop()}>
                {bn ? "চালু করুন" : "Turn on"}
              </button>
            ) : null}
            <p className="mt-1.5 text-[11px] leading-4 text-[#94A3B8]">
              {permission === "granted"
                ? bn
                  ? "অন্য ট্যাব বা সফটওয়্যারে থাকলেও স্ক্রিনের কোণায় দেখাবে।"
                  : "Shows in the corner of your screen even when you are in another tab."
                : permission === "denied"
                  ? bn
                    ? "ব্রাউজারে বন্ধ করা আছে। ঠিকানার বারের তালার আইকন থেকে Notifications চালু করুন।"
                    : "Blocked in the browser. Allow Notifications from the lock icon in the address bar."
                  : permission === "unsupported"
                    ? bn
                      ? "এই ব্রাউজারে ডেস্কটপ নোটিফিকেশন চলে না।"
                      : "This browser does not support desktop pop-ups."
                    : bn
                      ? "অন্য ট্যাবে থাকলেও স্ক্রিনের কোণায় দেখাবে।"
                      : "Shows in the corner of your screen even from another tab."}
            </p>
          </div>
        </div>
      ) : null}
    </div>
  );
}

/** Corner pop-ups for new leads; each fades after 12 seconds. */
export function LiveToasts({
  items,
  onDismiss,
  onOpen,
}: {
  items: { key: string; lead: LiveLead; more: number }[];
  onDismiss: (key: string) => void;
  onOpen: (key: string) => void;
}) {
  const { locale, taka, count } = useI18n();
  const bn = locale === "bn";

  useEffect(() => {
    if (!items.length) return;
    const timers = items.map((item) => window.setTimeout(() => onDismiss(item.key), 12_000));
    return () => timers.forEach((timer) => window.clearTimeout(timer));
  }, [items, onDismiss]);

  if (!items.length) return null;
  return (
    <div className="pointer-events-none fixed right-4 bottom-4 left-4 z-[60] flex flex-col items-end gap-2 sm:left-auto sm:w-96" aria-live="polite">
      {items.map(({ key, lead, more }) => {
        const incomplete = lead.status === "incomplete";
        const heading = incomplete
          ? bn
            ? "নতুন অসম্পূর্ণ অর্ডার"
            : "New incomplete order"
          : bn
            ? "নতুন অর্ডার"
            : "New order";
        const who = lead.customerName || lead.phone;
        return (
          <div
            key={key}
            role="status"
            className={`notice-pop pointer-events-auto w-full rounded-2xl border bg-[#101614] p-4 shadow-2xl ${incomplete ? "border-[#F97316]/40" : "border-[#10B981]/40"}`}
          >
            <div className="flex items-start gap-3">
              <span className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${incomplete ? "bg-[#F97316]/15 text-[#FDBA74]" : "bg-[#10B981]/15 text-[#34D399]"}`}>
                <BellRing className="h-4 w-4" aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1">
                <p className={`text-xs font-semibold ${incomplete ? "text-[#FDBA74]" : "text-[#34D399]"}`}>{heading}</p>
                <p className="mt-0.5 truncate text-sm font-semibold text-white">
                  {who}
                  {lead.cartValue > 0 ? <span className="font-numeric text-[#94A3B8]"> · {taka(lead.cartValue)}</span> : null}
                </p>
                {lead.productSummary ? <p className="truncate text-xs text-[#94A3B8]">{lead.productSummary}</p> : null}
                {more > 0 ? (
                  <p className="mt-1 text-xs text-[#94A3B8]">{bn ? `আরও ${count(more)}টা নতুন লিড` : `+${more} more new lead${more === 1 ? "" : "s"}`}</p>
                ) : null}
                <button
                  type="button"
                  className="mt-2 rounded-full bg-[#10B981] px-3 py-1 text-xs font-semibold text-[#041510] hover:bg-[#34D399]"
                  onClick={() => onOpen(key)}
                >
                  {bn ? "দেখুন" : "View"}
                </button>
              </div>
              <button
                type="button"
                className="rounded-full p-1 text-[#94A3B8] hover:bg-white/10 hover:text-white"
                onClick={() => onDismiss(key)}
                aria-label={bn ? "বন্ধ করুন" : "Close"}
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
