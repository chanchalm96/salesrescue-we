"use client";

import { useI18n } from "@/components/dashboard/prefs";
import { darkField, panel } from "@/components/dashboard/theme";
import { api } from "@/lib/api-client";
import { formatLeadWhen } from "@/lib/locale-format";
import { CheckCircle2, MessageCircle } from "lucide-react";
import { useEffect, useState } from "react";

type Page = {
  pageId: string;
  pageName: string;
  active: boolean;
  autoReply: boolean;
  autoReplyText: string | null;
  leadsCount: number;
  lastMessageAt: string | null;
  lastError: string | null;
};

type Status = { configured: boolean; pages: Page[]; defaultReply: string };

const MESSENGER_BLUE = "#0A7CFF";

/** Connections hub card: connect a Facebook page so Messenger chats with a phone number become leads. */
export function MessengerCard({ notice }: { notice?: string | null }) {
  const { locale, tr, count, message } = useI18n();
  const [status, setStatus] = useState<Status | null>(null);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    api<Status>("/api/dashboard/messenger", { signal: controller.signal })
      .then(setStatus)
      .catch(() => undefined);
    if (notice) window.history.replaceState(null, "", "/dashboard");
    return () => controller.abort();
  }, [notice]);

  async function act(pageId: string, action: string, extra?: Record<string, unknown>) {
    setBusy(`${action}:${pageId}`);
    setError("");
    try {
      const body = await api<{ pages: Page[] }>("/api/dashboard/messenger", {
        method: "POST",
        body: JSON.stringify({ action, pageId, ...extra }),
      });
      setStatus((current) => (current ? { ...current, pages: body.pages } : current));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "কাজটি হয়নি।");
    } finally {
      setBusy("");
    }
  }

  const notices: Record<string, { ok: boolean; text: string }> = {
    connected: { ok: true, text: tr("Facebook পেজ যুক্ত হয়েছে। এখন থেকে Messenger-এ নম্বর দিলেই লিড চলে আসবে।", "Your Facebook page is connected. Messenger chats with a phone number now become leads.") },
    choose: { ok: true, text: tr("আপনার পেজগুলো পাওয়া গেছে। নিচে যেটায় অর্ডার আসে সেটা চালু করুন।", "We found your pages. Turn on the one your orders come to.") },
    cancelled: { ok: false, text: tr("Facebook-এ অনুমতি দেওয়া হয়নি। আবার চেষ্টা করুন, সব অপশনে \"Allow\" দিন।", "Facebook permission wasn't given. Try again and allow all options.") },
    expired: { ok: false, text: tr("সময় শেষ হয়ে গেছে। আবার \"Facebook পেজ যুক্ত করুন\" চাপুন।", "That took too long. Click \"Connect Facebook page\" again.") },
    nopages: { ok: false, text: tr("এই Facebook অ্যাকাউন্টে কোনো পেজ পাওয়া যায়নি। যে অ্যাকাউন্ট পেজের অ্যাডমিন, সেটা দিয়ে লগইন করুন।", "No pages found on that Facebook account. Log in with an account that is an admin of your page.") },
    taken: { ok: false, text: tr("এই পেজ অন্য একটা দোকানে চালু আছে।", "This page is already on in another shop.") },
    unconfigured: { ok: false, text: tr("Messenger সংযোগ এখনো চালু হয়নি। শিগগিরই আসছে।", "Messenger isn't switched on yet. Coming soon.") },
    error: { ok: false, text: tr("Facebook-এর সাথে যোগাযোগে সমস্যা হয়েছে। একটু পরে আবার চেষ্টা করুন।", "Couldn't reach Facebook. Please try again in a bit.") },
  };
  const shownNotice = notice ? notices[notice] : null;
  const pages = status?.pages ?? [];
  const activePage = status?.configured ? pages.find((page) => page.active) : undefined;

  return (
    <section className={`${panel} p-5 sm:p-6`} style={{ borderColor: `${MESSENGER_BLUE}55` }} id="messenger">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold" style={{ color: "#60A5FA" }}>
            {tr("শুধু Facebook পেজ থাকলেও চলবে", "Works with just a Facebook page")}
          </p>
          <h2 className="mt-1 flex items-center gap-2 text-lg font-semibold text-white">
            <MessageCircle className="h-5 w-5" style={{ color: "#60A5FA" }} aria-hidden="true" />
            {tr("Messenger থেকে অটো লিড", "Auto leads from Messenger")}
          </h2>
          <p className="mt-1 max-w-2xl text-sm leading-6 text-[#94A3B8]">
            {tr(
              "কাস্টমার পেজের ইনবক্সে ফোন নম্বর দিলেই সেটা নিজে থেকে লিড হয়ে এখানে আসবে, সাথে কুরিয়ার রিস্ক চেক। নাম, ঠিকানা, জেলা আর পণ্যও মেসেজ থেকে তুলে নেওয়া হয়। চাইলে কাস্টমার একটা অটো-রিপ্লাই পাবে।",
              "When a customer sends a phone number to your page inbox it becomes a lead here on its own, with a courier risk check. Name, address, district and product are picked up from the chat too. Customers can get an auto-reply.",
            )}
          </p>
        </div>
        {activePage ? (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#10B981]/15 px-3 py-1.5 text-xs font-semibold text-[#34D399]">
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
            {tr("চালু আছে", "On")} · {activePage.pageName}
          </span>
        ) : status?.configured ? (
          <span className="rounded-full bg-white/10 px-3 py-1.5 text-xs font-semibold text-[#94A3B8]">{tr("এখনো যুক্ত হয়নি", "Not connected yet")}</span>
        ) : null}
      </div>

      {shownNotice ? (
        <p
          role="status"
          className={`mt-4 rounded-2xl border px-4 py-3 text-sm leading-6 ${shownNotice.ok ? "border-[#10B981]/30 bg-[#10B981]/10 text-[#34D399]" : "border-[#F59E0B]/40 bg-[#F59E0B]/10 text-[#FBBF24]"}`}
        >
          {shownNotice.text}
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="mt-4 rounded-2xl border border-[#EF4444]/30 bg-[#EF4444]/10 px-4 py-3 text-sm leading-6 text-[#FCA5A5]">
          {message(error)}
        </p>
      ) : null}

      {status && !status.configured ? (
        <p className="mt-4 rounded-2xl border border-white/10 px-4 py-3 text-sm text-[#94A3B8]">
          {tr("এই সুবিধা শিগগিরই চালু হচ্ছে। ততদিন \"নতুন লিড\"-এ মেসেজ পেস্ট করে একই কাজ করতে পারেন।", "This is coming soon. Until then, paste the chat into \"New lead\" to do the same.")}
        </p>
      ) : null}

      {status?.configured ? (
        <>
          {pages.length === 0 ? (
            <ol className="mt-4 grid list-decimal gap-1.5 pl-5 text-sm leading-6 text-[#CBD5E1]">
              <li>{tr("নিচের বোতাম চাপুন, Facebook খুলবে।", "Click the button below; Facebook opens.")}</li>
              <li>{tr("যে অ্যাকাউন্ট পেজের অ্যাডমিন সেটা দিয়ে লগইন করে পেজটা বেছে নিন, সব অপশনে \"Allow\" দিন।", "Log in with an account that's an admin of the page, pick the page and allow all options.")}</li>
              <li>{tr("ফিরে এলেই চালু। পেজে নিজে একটা নম্বর মেসেজ করে দেখে নিতে পারেন।", "That's it. Message your page a phone number to see it work.")}</li>
            </ol>
          ) : null}

          {pages.length > 0 ? (
            <ul className="mt-4 grid gap-3">
              {pages.map((page) => (
                <li key={page.pageId} className="rounded-2xl border border-white/10 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-semibold text-white">{page.pageName || page.pageId}</p>
                      <p className="mt-0.5 text-xs text-[#94A3B8]">
                        {page.active ? tr("চালু", "On") : tr("বন্ধ", "Off")}
                        {" · "}
                        {tr(`${count(page.leadsCount)}টা লিড এসেছে`, `${page.leadsCount} leads so far`)}
                        {page.lastMessageAt ? ` · ${tr("শেষ মেসেজ", "last message")} ${formatLeadWhen(page.lastMessageAt, locale)}` : ""}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {page.active ? (
                        <button type="button" disabled={Boolean(busy)} onClick={() => act(page.pageId, "deactivate")} className="min-h-10 rounded-full border border-white/10 px-4 text-sm font-semibold text-white">
                          {busy === `deactivate:${page.pageId}` ? tr("বন্ধ হচ্ছে…", "Turning off…") : tr("বন্ধ করুন", "Turn off")}
                        </button>
                      ) : (
                        <>
                          <button type="button" disabled={Boolean(busy)} onClick={() => act(page.pageId, "activate")} className="glow-btn min-h-10">
                            {busy === `activate:${page.pageId}` ? tr("চালু হচ্ছে…", "Turning on…") : tr("চালু করুন", "Turn on")}
                          </button>
                          <button type="button" disabled={Boolean(busy)} onClick={() => act(page.pageId, "remove")} className="min-h-10 rounded-full px-3 text-sm font-semibold text-[#94A3B8] hover:text-white">
                            {tr("সরান", "Remove")}
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                  {page.lastError && page.active ? (
                    <p className="mt-3 text-xs text-[#FBBF24]">
                      {tr("শেষবার একটা মেসেজে সমস্যা হয়েছিল। বারবার হলে আবার Facebook দিয়ে যুক্ত করুন।", "The last message had a problem. If it keeps happening, connect with Facebook again.")}
                    </p>
                  ) : null}
                  {page.active ? <AutoReply page={page} fallback={status.defaultReply} busy={busy === `settings:${page.pageId}`} onSave={(on, text) => act(page.pageId, "settings", { autoReply: on, autoReplyText: text })} /> : null}
                </li>
              ))}
            </ul>
          ) : null}

          <a
            href="/api/dashboard/messenger/connect"
            className="mt-4 inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-5 text-sm font-semibold text-white"
            style={{ background: MESSENGER_BLUE, color: "#ffffff" }}
          >
            <MessageCircle className="h-4 w-4" aria-hidden="true" />
            {pages.length ? tr("অন্য পেজ যুক্ত করুন / আবার যুক্ত করুন", "Add another page / reconnect") : tr("Facebook পেজ যুক্ত করুন", "Connect Facebook page")}
          </a>
        </>
      ) : null}
    </section>
  );
}

function AutoReply({ page, fallback, busy, onSave }: { page: Page; fallback: string; busy: boolean; onSave: (on: boolean, text: string) => void }) {
  const { tr } = useI18n();
  const [on, setOn] = useState(page.autoReply);
  const [text, setText] = useState(page.autoReplyText ?? fallback);
  const changed = on !== page.autoReply || text !== (page.autoReplyText ?? fallback);
  return (
    <div className="mt-4 border-t border-white/10 pt-4">
      <label className="flex items-center gap-2 text-sm font-medium text-white">
        <input type="checkbox" className="h-4 w-4 accent-[#10B981]" checked={on} onChange={(event) => setOn(event.target.checked)} />
        {tr("নম্বর পেলে কাস্টমারকে অটো-রিপ্লাই পাঠান", "Auto-reply when a number comes in")}
      </label>
      {on ? (
        <textarea className={`${darkField} mt-2 min-h-20 w-full py-2.5 text-sm leading-6`} maxLength={640} value={text} onChange={(event) => setText(event.target.value)} />
      ) : null}
      <p className="mt-1 text-xs text-[#94A3B8]">{tr("প্রতিটা কাস্টমার একবারই পাবে। ব্লকলিস্টের নম্বরে যাবে না।", "Each customer gets it once. Never sent to block-listed numbers.")}</p>
      {changed ? (
        <button type="button" className="glow-btn mt-3 min-h-10" disabled={busy} onClick={() => onSave(on, text)}>
          {busy ? tr("সেভ হচ্ছে…", "Saving…") : tr("সেভ করুন", "Save")}
        </button>
      ) : null}
    </div>
  );
}
