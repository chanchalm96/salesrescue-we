"use client";

import { Bell, BellOff, BellRing, Download, Volume2, VolumeX, X } from "lucide-react";
import Image from "next/image";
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
  createdAt?: string;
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

const PUSH_KEY = "sr-dashboard-push:v1";

function pushIsOn(): boolean {
  try {
    return window.localStorage.getItem(PUSH_KEY) === "on";
  } catch {
    return false;
  }
}

function rememberPush(on: boolean) {
  try {
    if (on) window.localStorage.setItem(PUSH_KEY, "on");
    else window.localStorage.removeItem(PUSH_KEY);
  } catch {
    // Private mode: nothing to remember.
  }
}

export function notifyNewLeads(leads: LiveLead[], text: (lead: LiveLead) => { title: string; body: string }) {
  if (readSound()) chime();
  // With push on, the service worker already shows the notification for hidden tabs.
  if (pushIsOn() || typeof Notification === "undefined" || Notification.permission !== "granted" || !document.hidden) return;
  try {
    const lead = leads[0];
    const { title, body } = text(lead);
    const note = new Notification(title, { body, tag: "salesrescue-lead", icon: "/icons/icon-192.png" });
    note.onclick = () => {
      window.focus();
      note.close();
    };
  } catch {
    // Some mobile browsers only allow notifications from a service worker.
  }
}

function pushSupported(): boolean {
  return typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window && typeof Notification !== "undefined";
}

function base64ToBytes(value: string): Uint8Array<ArrayBuffer> {
  const padded = (value + "=".repeat((4 - (value.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  const raw = window.atob(padded);
  const bytes = new Uint8Array(new ArrayBuffer(raw.length));
  for (let index = 0; index < raw.length; index += 1) bytes[index] = raw.charCodeAt(index);
  return bytes;
}

/** Rejects with "timeout" when a browser promise never settles (seen in the Android app 1.0.0). */
function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = window.setTimeout(() => reject(new Error("timeout")), ms);
    promise.then(
      (value) => {
        window.clearTimeout(timer);
        resolve(value);
      },
      (error: unknown) => {
        window.clearTimeout(timer);
        reject(error instanceof Error ? error : new Error(String(error)));
      },
    );
  });
}

async function registration(): Promise<ServiceWorkerRegistration> {
  const existing = await navigator.serviceWorker.getRegistration("/");
  if (!existing) await navigator.serviceWorker.register("/sw.js", { scope: "/" });
  return navigator.serviceWorker.ready;
}

type PushState = "unsupported" | "denied" | "off" | "on" | "working";

/** Phone/desktop notifications that arrive even when the app or browser is closed. */
export function usePush() {
  const [state, setState] = useState<PushState>("off");
  const [error, setError] = useState("");

  useEffect(() => {
    let alive = true;
    async function check() {
      if (!pushSupported()) return setState("unsupported");
      if (Notification.permission === "denied") return setState("denied");
      try {
        const reg = await navigator.serviceWorker.getRegistration("/");
        const sub = reg ? await reg.pushManager.getSubscription() : null;
        if (!sub) {
          rememberPush(false);
          if (alive) setState("off");
          return;
        }
        const response = await fetch(`/api/dashboard/push?endpoint=${encodeURIComponent(sub.endpoint)}`, { cache: "no-store" });
        const body = (await response.json().catch(() => ({}))) as { subscribed?: boolean };
        rememberPush(Boolean(body.subscribed));
        if (alive) setState(body.subscribed ? "on" : "off");
      } catch {
        if (alive) setState("off");
      }
    }
    void check();
    return () => {
      alive = false;
    };
  }, []);

  async function enable(bn: boolean) {
    setError("");
    if (!pushSupported()) return setState("unsupported");
    setState("working");
    try {
      let permission: NotificationPermission;
      try {
        permission = await withTimeout(Notification.requestPermission(), 20000);
      } catch {
        // No answer at all: the Android app 1.0.0 could not show the permission dialog.
        const inApp = document.documentElement.hasAttribute("data-in-app");
        setError(
          inApp
            ? bn
              ? "অনুমতির জানালা খোলা যায়নি। salesrescue.com/app থেকে অ্যাপের নতুন ভার্সন (১.০.১) ইনস্টল করে আবার চেষ্টা করুন।"
              : "The permission dialog didn't open. Install the new app version (1.0.1) from salesrescue.com/app and try again."
            : bn
              ? "অনুমতির জানালা খোলা যায়নি। পেজটা রিফ্রেশ করে আবার চেষ্টা করুন।"
              : "The permission dialog didn't open. Refresh the page and try again.",
        );
        setState("off");
        return;
      }
      if (permission !== "granted") {
        setState(permission === "denied" ? "denied" : "off");
        return;
      }
      const reg = await withTimeout(registration(), 15000);
      const keyResponse = await fetch("/api/dashboard/push", { cache: "no-store" });
      const { publicKey } = (await keyResponse.json()) as { publicKey?: string };
      if (!publicKey) throw new Error("key");
      let sub = await reg.pushManager.getSubscription();
      sub ??= await withTimeout(reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: base64ToBytes(publicKey) }), 20000);
      const saved = await fetch("/api/dashboard/push", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subscription: sub.toJSON(), test: true }),
      });
      if (!saved.ok) throw new Error("save");
      rememberPush(true);
      setState("on");
    } catch {
      setError(bn ? "চালু করা যায়নি। একটু পরে আবার চেষ্টা করুন।" : "Could not turn it on. Please try again shortly.");
      setState("off");
    }
  }

  async function disable() {
    setError("");
    setState("working");
    try {
      const reg = await navigator.serviceWorker.getRegistration("/");
      const sub = reg ? await reg.pushManager.getSubscription() : null;
      if (sub) {
        await fetch("/api/dashboard/push", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ endpoint: sub.endpoint }),
        });
        await sub.unsubscribe();
      }
    } catch {
      // Turning off should always look done to the owner.
    }
    rememberPush(false);
    setState("off");
  }

  return { state, error, enable, disable };
}

/** True on Android phones outside our own installed app. */
function wantsApk(): boolean {
  if (!/Android/i.test(navigator.userAgent)) return false;
  // Set by installCaptureScript when the page runs inside our Android app.
  if (document.documentElement.hasAttribute("data-in-app")) return false;
  return !standalone();
}

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

function standalone(): boolean {
  return window.matchMedia("(display-mode: standalone)").matches || (navigator as unknown as { standalone?: boolean }).standalone === true;
}

/** Chrome's "install this app" offer, if the browser made one. */
export function useInstall() {
  const [ready, setReady] = useState(false);
  const [installed, setInstalled] = useState(false);
  const [apk, setApk] = useState(false);
  useEffect(() => {
    const sync = () => {
      setApk(wantsApk());
      setInstalled(standalone());
      setReady(Boolean((window as unknown as { __srInstall?: InstallEvent | null }).__srInstall));
    };
    sync();
    window.addEventListener("sr-install-ready", sync);
    return () => window.removeEventListener("sr-install-ready", sync);
  }, []);

  async function install() {
    const event = (window as unknown as { __srInstall?: InstallEvent | null }).__srInstall;
    if (!event) return;
    await event.prompt();
    await event.userChoice.catch(() => undefined);
    (window as unknown as { __srInstall?: InstallEvent | null }).__srInstall = null;
    setReady(false);
  }

  return { ready: ready && !installed && !apk, installed, install, apk };
}

/** Bell button: chime, phone/desktop notifications and "install app". */
export function AlertBell() {
  const { locale } = useI18n();
  const bn = locale === "bn";
  const [open, setOpen] = useState(false);
  const [sound, setSound] = useState(true);
  const push = usePush();
  const app = useInstall();
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- browser-only value, read after mount
    setSound(readSound());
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

  const Icon = push.state === "on" ? BellRing : sound ? Bell : BellOff;
  const label = bn ? "নতুন অর্ডারের নোটিফিকেশন" : "New order alerts";
  const on = push.state === "on";

  return (
    <div ref={box} className="relative">
      <button
        type="button"
        className="relative inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-white/5 text-[#34D399] hover:bg-white/10"
        onClick={() => setOpen((value) => !value)}
        aria-label={label}
        aria-expanded={open}
        title={label}
      >
        <Icon className="h-4 w-4" aria-hidden="true" />
        {push.state === "off" ? <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-[#F97316]" aria-hidden="true" /> : null}
      </button>
      {open ? (
        <div className="fixed top-16 right-4 left-4 z-50 rounded-2xl border border-white/10 bg-[#101614] p-4 text-sm shadow-2xl sm:absolute sm:top-auto sm:right-0 sm:left-auto sm:mt-2 sm:w-80">
          <p className="font-semibold text-white">{label}</p>
          <p className="mt-1 text-xs leading-5 text-[#94A3B8]">
            {bn ? "নতুন লিড এলে রিফ্রেশ ছাড়াই জানিয়ে দেবে।" : "New leads show up without a refresh."}
          </p>

          <div className="mt-3 rounded-xl border border-white/10 px-3 py-2.5">
            <div className="flex items-center gap-3">
              <BellRing className={`h-4 w-4 ${on ? "text-[#34D399]" : "text-[#94A3B8]"}`} aria-hidden="true" />
              <span className="flex-1 text-white">{bn ? "ফোন ও কম্পিউটারে নোটিফিকেশন" : "Phone & computer notifications"}</span>
              {on ? <span className="rounded-full bg-[#10B981]/15 px-2 py-0.5 text-[11px] font-semibold text-[#34D399]">{bn ? "চালু" : "On"}</span> : null}
            </div>
            <p className="mt-1.5 text-[11px] leading-4 text-[#94A3B8]">
              {push.state === "denied"
                ? bn
                  ? "ব্রাউজারে বন্ধ করা আছে। ঠিকানার বারের তালার আইকন থেকে Notifications চালু করে আবার চেষ্টা করুন।"
                  : "Blocked in the browser. Allow Notifications from the lock icon in the address bar, then try again."
                : push.state === "unsupported"
                  ? bn
                    ? "এই ব্রাউজারে চলে না। ফোনে Chrome দিয়ে খুলুন।"
                    : "Not supported in this browser. Open it in Chrome on your phone."
                  : bn
                    ? "প্যানেল বা অ্যাপ বন্ধ থাকলেও, ফোন লক থাকলেও নতুন অর্ডারের খবর আসবে।"
                    : "Arrives even when the panel is closed or the phone is locked."}
            </p>
            {push.state === "off" || push.state === "working" ? (
              <button
                type="button"
                className="mt-2 w-full rounded-full bg-[#10B981] px-3 py-2 text-xs font-semibold text-[#041510] hover:bg-[#34D399] disabled:opacity-60"
                onClick={() => void push.enable(bn)}
                disabled={push.state === "working"}
              >
                {push.state === "working" ? (bn ? "চালু হচ্ছে…" : "Turning on…") : bn ? "চালু করুন" : "Turn on"}
              </button>
            ) : null}
            {on ? (
              <button type="button" className="mt-2 text-[11px] font-semibold text-[#94A3B8] underline-offset-2 hover:text-white hover:underline" onClick={() => void push.disable()}>
                {bn ? "এই ডিভাইসে বন্ধ করুন" : "Turn off on this device"}
              </button>
            ) : null}
            {push.error ? <p className="mt-1.5 text-[11px] text-[#FCA5A5]">{push.error}</p> : null}
          </div>

          <button
            type="button"
            className="mt-2 flex w-full items-center gap-3 rounded-xl border border-white/10 px-3 py-2.5 text-left hover:bg-white/5"
            onClick={toggleSound}
            aria-pressed={sound}
          >
            {sound ? <Volume2 className="h-4 w-4 text-[#34D399]" aria-hidden="true" /> : <VolumeX className="h-4 w-4 text-[#94A3B8]" aria-hidden="true" />}
            <span className="flex-1 text-white">{bn ? "শব্দ (প্যানেল খোলা থাকলে)" : "Sound (while the panel is open)"}</span>
            <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${sound ? "bg-[#10B981]/15 text-[#34D399]" : "bg-white/10 text-[#94A3B8]"}`}>
              {sound ? (bn ? "চালু" : "On") : bn ? "বন্ধ" : "Off"}
            </span>
          </button>

          {app.apk ? (
            <a
              href="/app"
              className="mt-2 flex w-full items-center gap-3 rounded-xl border border-[#10B981]/40 bg-[#10B981]/10 px-3 py-2.5 text-left hover:bg-[#10B981]/20"
            >
              <Download className="h-4 w-4 text-[#34D399]" aria-hidden="true" />
              <span className="flex-1 font-semibold text-white">{bn ? "Android অ্যাপ ডাউনলোড করুন" : "Download the Android app"}</span>
            </a>
          ) : null}
          {app.ready ? (
            <button
              type="button"
              className="mt-2 flex w-full items-center gap-3 rounded-xl border border-[#10B981]/40 bg-[#10B981]/10 px-3 py-2.5 text-left hover:bg-[#10B981]/20"
              onClick={() => void app.install()}
            >
              <Download className="h-4 w-4 text-[#34D399]" aria-hidden="true" />
              <span className="flex-1 font-semibold text-white">{bn ? "অ্যাপ হিসেবে ইনস্টল করুন" : "Install as an app"}</span>
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

/** One-time card on phones: install the app and turn on notifications. */
export function AppPromo() {
  const { locale } = useI18n();
  const bn = locale === "bn";
  const app = useInstall();
  const push = usePush();
  const [hidden, setHidden] = useState(true);
  useEffect(() => {
    let dismissed = false;
    try {
      dismissed = window.localStorage.getItem("sr-dashboard-app-promo:v1") === "x";
    } catch {
      dismissed = false;
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect -- browser-only value, read after mount
    setHidden(dismissed);
  }, []);
  const wantApk = app.apk;
  const wantInstall = app.ready;
  const wantPush = !wantApk && push.state === "off" && (app.installed || !app.ready);
  if (hidden || (!wantApk && !wantInstall && !wantPush)) return null;
  function dismiss() {
    setHidden(true);
    try {
      window.localStorage.setItem("sr-dashboard-app-promo:v1", "x");
    } catch {
      // Private mode: it shows again next time.
    }
  }
  return (
    <div className="notice-pop mb-4 flex items-start gap-3 rounded-2xl border border-[#10B981]/35 bg-[#10B981]/10 p-4 lg:hidden">
      <Image src="/icons/icon-192.png" alt="" width={44} height={44} className="h-11 w-11 shrink-0 rounded-xl" />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-white">
          {wantApk || wantInstall ? (bn ? "SalesRescue অ্যাপ ইনস্টল করুন" : "Install the SalesRescue app") : bn ? "নতুন অর্ডারের নোটিফিকেশন চালু করুন" : "Turn on new order notifications"}
        </p>
        <p className="mt-0.5 text-xs leading-5 text-[#94A3B8]">
          {wantApk
            ? bn
              ? "Android অ্যাপে অ্যাপ বন্ধ থাকলেও নতুন অর্ডারের খবর পাবেন।"
              : "With the Android app you hear about new orders even when it is closed."
            : wantInstall
            ? bn
              ? "হোম স্ক্রিন থেকে এক চাপে খুলবে, অ্যাপের মতো চলবে।"
              : "Opens from your home screen in one tap, like any app."
            : bn
              ? "অ্যাপ বন্ধ থাকলেও নতুন অর্ডার এলে ফোনে জানিয়ে দেবে।"
              : "Get told on your phone even when the app is closed."}
        </p>
        {wantApk ? (
          <a href="/app" className="mt-2 inline-flex rounded-full bg-[#10B981] px-4 py-1.5 text-xs font-semibold text-[#041510] hover:bg-[#34D399]">
            {bn ? "অ্যাপ ডাউনলোড করুন" : "Download the app"}
          </a>
        ) : (
        <button
          type="button"
          className="mt-2 rounded-full bg-[#10B981] px-4 py-1.5 text-xs font-semibold text-[#041510] hover:bg-[#34D399] disabled:opacity-60"
          onClick={() => void (wantInstall ? app.install() : push.enable(bn))}
          disabled={push.state === "working"}
        >
          {wantInstall ? (bn ? "ইনস্টল করুন" : "Install") : bn ? "চালু করুন" : "Turn on"}
        </button>
        )}
        {push.error ? <p className="mt-1.5 text-[11px] text-[#FCA5A5]">{push.error}</p> : null}
      </div>
      <button type="button" className="rounded-full p-1 text-[#94A3B8] hover:bg-white/10 hover:text-white" onClick={dismiss} aria-label={bn ? "বন্ধ করুন" : "Close"}>
        <X className="h-4 w-4" aria-hidden="true" />
      </button>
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
    <div className="pointer-events-none fixed right-4 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] left-4 z-[60] lg:bottom-4 flex flex-col items-end gap-2 sm:left-auto sm:w-96" aria-live="polite">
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
