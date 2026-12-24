"use client";

import { useI18n } from "@/components/dashboard/prefs";
import { darkField, panel } from "@/components/dashboard/theme";
import { api } from "@/lib/api-client";
import { formatLeadWhen } from "@/lib/locale-format";
import { CheckCircle2, MessageSquareText } from "lucide-react";
import { useEffect, useRef, useState } from "react";

type WaNumber = {
  phoneNumberId: string;
  displayPhone: string;
  verifiedName: string;
  active: boolean;
  autoReply: boolean;
  autoReplyText: string | null;
  leadsCount: number;
  lastMessageAt: string | null;
  lastError: string | null;
};

type Status = { signup: { appId: string; configId: string } | null; numbers: WaNumber[]; defaultReply: string };

type FbSdk = {
  init: (options: Record<string, unknown>) => void;
  login: (callback: (response: { authResponse?: { code?: string } | null }) => void, options: Record<string, unknown>) => void;
};

const WA_GREEN = "#25D366";
const GRAPH_VERSION = "v24.0";

/** Loads Meta's JavaScript SDK once (needed for Embedded Signup). */
function loadFacebookSdk(appId: string): Promise<FbSdk> {
  const w = window as unknown as { FB?: FbSdk; fbAsyncInit?: () => void };
  if (w.FB) return Promise.resolve(w.FB);
  return new Promise((resolve, reject) => {
    w.fbAsyncInit = () => {
      w.FB!.init({ appId, autoLogAppEvents: true, xfbml: false, version: GRAPH_VERSION });
      resolve(w.FB!);
    };
    const script = document.createElement("script");
    script.src = "https://connect.facebook.net/en_US/sdk.js";
    script.async = true;
    script.crossOrigin = "anonymous";
    script.onerror = () => reject(new Error("sdk"));
    document.body.appendChild(script);
  });
}

/** Connections hub card: connect a WhatsApp Business number so chats with an order become leads. */
export function WhatsappCard() {
  const { locale, tr, count, message } = useI18n();
  const [status, setStatus] = useState<Status | null>(null);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const session = useRef<{ wabaId?: string; phoneNumberId?: string }>({});

  useEffect(() => {
    const controller = new AbortController();
    api<Status>("/api/dashboard/whatsapp", { signal: controller.signal })
      .then(setStatus)
      .catch(() => undefined);
    // Embedded Signup sends the chosen number back as a window message from facebook.com.
    function onMessage(event: MessageEvent) {
      if (!/^https:\/\/([a-z0-9-]+\.)?facebook\.com$/.test(event.origin) || typeof event.data !== "string") return;
      try {
        const data = JSON.parse(event.data) as { type?: string; event?: string; data?: { phone_number_id?: string; waba_id?: string } };
        if (data.type === "WA_EMBEDDED_SIGNUP" && data.data?.waba_id) {
          session.current = { wabaId: data.data.waba_id, phoneNumberId: data.data.phone_number_id };
        }
      } catch {
        /* other Facebook messages */
      }
    }
    window.addEventListener("message", onMessage);
    return () => {
      controller.abort();
      window.removeEventListener("message", onMessage);
    };
  }, []);

  async function post(body: Record<string, unknown>, key: string) {
    setBusy(key);
    setError("");
    try {
      const result = await api<{ numbers: WaNumber[] }>("/api/dashboard/whatsapp", { method: "POST", body: JSON.stringify(body) });
      setStatus((current) => (current ? { ...current, numbers: result.numbers } : current));
      return true;
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "কাজটি হয়নি।");
      return false;
    } finally {
      setBusy("");
    }
  }

  async function connect() {
    if (!status?.signup) return;
    setError("");
    setDone(false);
    session.current = {};
    let fb: FbSdk;
    try {
      fb = await loadFacebookSdk(status.signup.appId);
    } catch {
      setError(tr("Facebook খোলা গেল না। ইন্টারনেট দেখে আবার চেষ্টা করুন।", "Couldn't open Facebook. Check the internet and try again."));
      return;
    }
    setBusy("connect");
    fb.login(
      (response) => {
        const code = response.authResponse?.code;
        // The window message with the number usually arrives just before this callback.
        window.setTimeout(async () => {
          const { wabaId, phoneNumberId } = session.current;
          if (!code || !wabaId || !phoneNumberId) {
            setBusy("");
            setError(tr("WhatsApp যুক্ত করা শেষ হয়নি। আবার চেষ্টা করুন, শেষ ধাপ পর্যন্ত যান।", "WhatsApp setup didn't finish. Try again and go to the last step."));
            return;
          }
          if (await post({ action: "connect", code, wabaId, phoneNumberId }, "connect")) setDone(true);
        }, 800);
      },
      { config_id: status.signup.configId, response_type: "code", override_default_response_type: true, extras: { setup: {}, sessionInfoVersion: "3" } },
    );
  }

  const numbers = status?.numbers ?? [];
  const active = numbers.find((n) => n.active);

  return (
    <section className={`${panel} p-5 sm:p-6`} style={{ borderColor: `${WA_GREEN}55` }} id="whatsapp">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold" style={{ color: WA_GREEN }}>
            {tr("WhatsApp Business নম্বর লাগবে", "Needs a WhatsApp Business number")}
          </p>
          <h2 className="mt-1 flex items-center gap-2 text-lg font-semibold text-white">
            <MessageSquareText className="h-5 w-5" style={{ color: WA_GREEN }} aria-hidden="true" />
            {tr("WhatsApp থেকে অটো লিড", "Auto leads from WhatsApp")}
          </h2>
          <p className="mt-1 max-w-2xl text-sm leading-6 text-[#94A3B8]">
            {tr(
              "কাস্টমার WhatsApp-এ ঠিকানা বা নম্বর দিলেই সেটা নিজে থেকে লিড হয়ে এখানে আসবে, সাথে কুরিয়ার রিস্ক চেক। আলাদা নম্বর না দিলে কাস্টমারের WhatsApp নম্বরই ধরা হয়।",
              "When a customer sends an address or number on WhatsApp it becomes a lead here on its own, with a courier risk check. If they send no number, their WhatsApp number is used.",
            )}
          </p>
        </div>
        {active ? (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#10B981]/15 px-3 py-1.5 text-xs font-semibold text-[#34D399]">
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
            {tr("চালু আছে", "On")} · {active.displayPhone || active.verifiedName}
          </span>
        ) : status?.signup ? (
          <span className="rounded-full bg-white/10 px-3 py-1.5 text-xs font-semibold text-[#94A3B8]">{tr("এখনো যুক্ত হয়নি", "Not connected yet")}</span>
        ) : null}
      </div>

      {done ? (
        <p role="status" className="mt-4 rounded-2xl border border-[#10B981]/30 bg-[#10B981]/10 px-4 py-3 text-sm leading-6 text-[#34D399]">
          {tr("WhatsApp নম্বর যুক্ত হয়েছে। এখন থেকে অর্ডারের মেসেজ নিজে থেকে লিড হবে।", "Your WhatsApp number is connected. Order messages now become leads.")}
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="mt-4 rounded-2xl border border-[#EF4444]/30 bg-[#EF4444]/10 px-4 py-3 text-sm leading-6 text-[#FCA5A5]">
          {message(error)}
        </p>
      ) : null}

      {status && !status.signup ? (
        <p className="mt-4 rounded-2xl border border-white/10 px-4 py-3 text-sm text-[#94A3B8]">
          {tr("এই সুবিধা শিগগিরই চালু হচ্ছে। ততদিন \"নতুন লিড\"-এ WhatsApp-এর মেসেজ পেস্ট করে একই কাজ করতে পারেন।", "This is coming soon. Until then, paste the WhatsApp chat into \"New lead\" to do the same.")}
        </p>
      ) : null}

      {status?.signup ? (
        <>
          {numbers.length > 0 ? (
            <ul className="mt-4 grid gap-3">
              {numbers.map((n) => (
                <li key={n.phoneNumberId} className="rounded-2xl border border-white/10 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-semibold text-white">{n.displayPhone || n.phoneNumberId}{n.verifiedName ? ` · ${n.verifiedName}` : ""}</p>
                      <p className="mt-0.5 text-xs text-[#94A3B8]">
                        {n.active ? tr("চালু", "On") : tr("বন্ধ", "Off")}
                        {" · "}
                        {tr(`${count(n.leadsCount)}টা লিড এসেছে`, `${n.leadsCount} leads so far`)}
                        {n.lastMessageAt ? ` · ${tr("শেষ মেসেজ", "last message")} ${formatLeadWhen(n.lastMessageAt, locale)}` : ""}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {n.active ? (
                        <button type="button" disabled={Boolean(busy)} onClick={() => post({ action: "deactivate", phoneNumberId: n.phoneNumberId }, `deactivate:${n.phoneNumberId}`)} className="min-h-10 rounded-full border border-white/10 px-4 text-sm font-semibold text-white">
                          {busy === `deactivate:${n.phoneNumberId}` ? tr("বন্ধ হচ্ছে…", "Turning off…") : tr("বন্ধ করুন", "Turn off")}
                        </button>
                      ) : (
                        <>
                          <button type="button" disabled={Boolean(busy)} onClick={() => post({ action: "activate", phoneNumberId: n.phoneNumberId }, `activate:${n.phoneNumberId}`)} className="glow-btn min-h-10">
                            {busy === `activate:${n.phoneNumberId}` ? tr("চালু হচ্ছে…", "Turning on…") : tr("চালু করুন", "Turn on")}
                          </button>
                          <button type="button" disabled={Boolean(busy)} onClick={() => post({ action: "remove", phoneNumberId: n.phoneNumberId }, `remove:${n.phoneNumberId}`)} className="min-h-10 rounded-full px-3 text-sm font-semibold text-[#94A3B8] hover:text-white">
                            {tr("সরান", "Remove")}
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                  {n.lastError && n.active ? (
                    <p className="mt-3 text-xs text-[#FBBF24]">
                      {tr("শেষবার একটা মেসেজে সমস্যা হয়েছিল। বারবার হলে আবার যুক্ত করুন।", "The last message had a problem. If it keeps happening, connect again.")}
                    </p>
                  ) : null}
                  {n.active ? (
                    <WaAutoReply number={n} fallback={status.defaultReply} busy={busy === `settings:${n.phoneNumberId}`} onSave={(on, text) => post({ action: "settings", phoneNumberId: n.phoneNumberId, autoReply: on, autoReplyText: text }, `settings:${n.phoneNumberId}`)} />
                  ) : null}
                </li>
              ))}
            </ul>
          ) : (
            <ol className="mt-4 grid list-decimal gap-1.5 pl-5 text-sm leading-6 text-[#CBD5E1]">
              <li>{tr("নিচের বোতাম চাপুন, Facebook-এর একটা ছোট উইন্ডো খুলবে।", "Click the button below; a small Facebook window opens.")}</li>
              <li>{tr("ব্যবসার নাম আর WhatsApp নম্বর বেছে নিন, নম্বরে আসা কোড দিন।", "Pick your business and WhatsApp number, and enter the code sent to it.")}</li>
              <li>{tr("শেষ হলেই চালু। নিজে একটা অর্ডারের মেসেজ পাঠিয়ে দেখে নিন।", "That's it. Send yourself an order message to see it work.")}</li>
            </ol>
          )}

          <button
            type="button"
            disabled={Boolean(busy)}
            onClick={connect}
            className="mt-4 inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-5 text-sm font-semibold"
            style={{ background: WA_GREEN, color: "#052e16" }}
          >
            <MessageSquareText className="h-4 w-4" aria-hidden="true" />
            {busy === "connect" ? tr("যুক্ত হচ্ছে…", "Connecting…") : numbers.length ? tr("অন্য নম্বর যুক্ত করুন", "Add another number") : tr("WhatsApp যুক্ত করুন", "Connect WhatsApp")}
          </button>
        </>
      ) : null}
    </section>
  );
}

function WaAutoReply({ number, fallback, busy, onSave }: { number: WaNumber; fallback: string; busy: boolean; onSave: (on: boolean, text: string) => void }) {
  const { tr } = useI18n();
  const [on, setOn] = useState(number.autoReply);
  const [text, setText] = useState(number.autoReplyText ?? fallback);
  const changed = on !== number.autoReply || text !== (number.autoReplyText ?? fallback);
  return (
    <div className="mt-4 border-t border-white/10 pt-4">
      <label className="flex items-center gap-2 text-sm font-medium text-white">
        <input type="checkbox" className="h-4 w-4 accent-[#10B981]" checked={on} onChange={(event) => setOn(event.target.checked)} />
        {tr("অর্ডার পেলে কাস্টমারকে অটো-রিপ্লাই পাঠান", "Auto-reply when an order comes in")}
      </label>
      {on ? <textarea className={`${darkField} mt-2 min-h-20 w-full py-2.5 text-sm leading-6`} maxLength={1000} value={text} onChange={(event) => setText(event.target.value)} /> : null}
      <p className="mt-1 text-xs text-[#94A3B8]">{tr("প্রতিটা কাস্টমার একবারই পাবে। ব্লকলিস্টের নম্বরে যাবে না।", "Each customer gets it once. Never sent to block-listed numbers.")}</p>
      {changed ? (
        <button type="button" className="glow-btn mt-3 min-h-10" disabled={busy} onClick={() => onSave(on, text)}>
          {busy ? tr("সেভ হচ্ছে…", "Saving…") : tr("সেভ করুন", "Save")}
        </button>
      ) : null}
    </div>
  );
}
