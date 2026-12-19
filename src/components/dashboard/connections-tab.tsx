"use client";

import { MessengerCard } from "@/components/dashboard/messenger-card";
import { useI18n } from "@/components/dashboard/prefs";
import { panel } from "@/components/dashboard/theme";
import { api } from "@/lib/api-client";
import { maskApiKey, maskSecret } from "@/lib/api-key-mask";
import { TEST_LEAD_PHONE } from "@/lib/test-lead";
import type { SessionStore } from "@/lib/view-types";
import { formatLeadWhen } from "@/lib/locale-format";
import { Check, CheckCircle2, Copy, Download, ExternalLink, Eye, EyeOff, RefreshCw, Send, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";

function subscribeOrigin() {
  return () => {};
}

function webhookBody(apiKey: string): string {
  return `{"apiKey":"${apiKey}","phone":"01XXXXXXXXX"}`;
}

export function ConnectionsTab({
  store,
  onApiKey,
  onOpenLeads,
  onActivity,
  messengerNotice,
}: {
  store: SessionStore;
  messengerNotice?: string | null;
  onApiKey?: (apiKey: string) => void;
  onOpenLeads?: () => void;
  onActivity?: () => void;
}) {
  const { locale, t, digits, message } = useI18n();
  const router = useRouter();
  const origin = useSyncExternalStore(subscribeOrigin, () => window.location.origin, () => "");
  const copy = t.connections;
  const confirmRef = useRef<HTMLButtonElement>(null);

  const [revealed, setRevealed] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [rotating, setRotating] = useState(false);
  const [rotateError, setRotateError] = useState("");
  const [rotateNotice, setRotateNotice] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testError, setTestError] = useState("");
  const [testNotice, setTestNotice] = useState<"" | "pass" | "blocked" | "deleted">("");
  const [testLeadId, setTestLeadId] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [seenKey, setSeenKey] = useState(store.apiKey);
  if (seenKey !== store.apiKey) {
    setSeenKey(store.apiKey);
    setRevealed(false);
    setConfirming(false);
  }

  const ready = origin.length > 0;
  const apiKey = store.apiKey;
  const testMessage =
    testNotice === "pass" ? copy.testPass : testNotice === "blocked" ? copy.testBlocked : testNotice === "deleted" ? copy.deleted : "";
  const shownKey = revealed ? apiKey : maskApiKey(apiKey);
  const snippet = `<script src="${origin}/api/snippet/${apiKey}" defer></script>`;
  const webhook = `${origin}/api/webhook/order-complete`;
  const orderLink = `${origin}/order/${store.slug}`;
  const previewBody = webhookBody(apiKey);
  const wooUrl = `${webhook}?key=${apiKey}`;
  const en = locale === "en";
  const wooSteps = en
    ? [
        "WordPress → WooCommerce → Settings → Advanced → Webhooks → Add webhook",
        "Name: SalesRescue · Status: Active · Topic: Order created",
        "Delivery URL: paste the link below · API version: WP REST API Integration v3",
        "Save. Every new order now shows up here, and a lead that was saved before turns into a recovered order.",
      ]
    : [
        "WordPress → WooCommerce → Settings → Advanced → Webhooks → Add webhook",
        "Name: SalesRescue · Status: Active · Topic: Order created",
        "Delivery URL: নিচের লিংকটা বসান · API version: WP REST API Integration v3",
        "Save করুন। এখন থেকে প্রতিটা নতুন অর্ডার এখানে আসবে, আর আগে সেভ হওয়া লিড উদ্ধার হওয়া অর্ডার হয়ে যাবে।",
      ];

  useEffect(() => {
    if (!confirming) return;
    confirmRef.current?.focus();
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setConfirming(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [confirming]);

  async function regenerate() {
    setRotating(true);
    setRotateError("");
    setRotateNotice(false);
    try {
      const result = await api<{ apiKey: string }>("/api/dashboard/regenerate-key", { method: "POST" });
      if (!result.apiKey) throw new Error("নতুন API কী তৈরি করা যায়নি।");
      onApiKey?.(result.apiKey);
      setRotateNotice(true);
      router.refresh();
    } catch (caught) {
      setRotateError(caught instanceof Error ? caught.message : "নতুন API কী তৈরি করা যায়নি।");
    } finally {
      setRotating(false);
    }
  }

  async function sendTest() {
    setTesting(true);
    setTestError("");
    setTestNotice("");
    try {
      const result = await api<{ leadId: string; status: string }>("/api/dashboard/test-lead", {
        method: "POST",
        body: JSON.stringify({ locale }),
      });
      setTestLeadId(result.leadId);
      setTestNotice(result.status === "blocked" ? "blocked" : "pass");
      onActivity?.();
    } catch (caught) {
      setTestError(caught instanceof Error ? caught.message : "টেস্ট লিড পাঠানো যায়নি।");
    } finally {
      setTesting(false);
    }
  }

  async function deleteTest() {
    if (!testLeadId) return;
    setDeleting(true);
    setTestError("");
    try {
      await api(`/api/dashboard/leads/${testLeadId}`, { method: "DELETE" });
      setTestLeadId("");
      setTestNotice("deleted");
      onActivity?.();
    } catch (caught) {
      setTestError(caught instanceof Error ? caught.message : "টেস্ট লিড মুছা যায়নি।");
    } finally {
      setDeleting(false);
    }
  }

  const revealButton = (
    <button
      type="button"
      className="inline-flex min-h-8 items-center gap-1.5 rounded-full bg-white/10 px-3 text-xs font-semibold text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#34D399]"
      aria-pressed={revealed}
      onClick={() => setRevealed((value) => !value)}
    >
      {revealed ? <EyeOff className="h-3.5 w-3.5" aria-hidden="true" /> : <Eye className="h-3.5 w-3.5" aria-hidden="true" />}
      {revealed ? copy.hide : copy.show}
    </button>
  );

  return (
    <div className="grid gap-4">
      <section className={`${panel} p-5 ring-1 ring-[#10B981]/45 sm:p-6`}>
        <p className="font-numeric text-xs font-semibold tracking-wide text-[#34D399]">{copy.testTitle}</p>
        <h2 className="mt-1 text-lg font-semibold text-white">{copy.testAction}</h2>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-[#94A3B8]">{copy.testBody(TEST_LEAD_PHONE)}</p>
        <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
          <button type="button" className="glow-btn gap-1.5" onClick={() => void sendTest()} disabled={testing || deleting}>
            <Send className="h-4 w-4" aria-hidden="true" />
            {testing ? copy.testing : copy.testAction}
          </button>
          {testLeadId ? (
            <button type="button" className="inline-flex min-h-12 items-center justify-center rounded-full border border-white/10 bg-white/5 px-4 text-sm font-semibold text-white" onClick={() => onOpenLeads?.()}>
              {copy.viewLeads}
            </button>
          ) : null}
          {testLeadId ? (
            <button
              type="button"
              className="inline-flex min-h-12 items-center justify-center gap-1.5 rounded-full border border-[#EF4444]/40 bg-[#EF4444]/10 px-4 text-sm font-semibold text-[#FCA5A5] disabled:opacity-50"
              onClick={() => void deleteTest()}
              disabled={deleting || testing}
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              {deleting ? t.leads.deleting : copy.deleteTest}
            </button>
          ) : null}
        </div>
        {testMessage ? (
          <p role="status" className="notice-pop mt-4 rounded-2xl border border-[#10B981]/30 bg-[#10B981]/10 px-4 py-3 text-sm leading-6 text-[#34D399]">
            {testMessage}
          </p>
        ) : null}
        {testError ? (
          <p role="alert" className="mt-4 rounded-2xl border border-[#EF4444]/30 bg-[#EF4444]/10 px-4 py-3 text-sm leading-6 text-[#FCA5A5]">
            {message(testError)}
          </p>
        ) : null}
      </section>

      {store.platform === "facebook" ? <MessengerCard notice={messengerNotice} /> : null}
      {store.platform === "woocommerce" || !store.platform ? <PluginCard autoWcOrder={Boolean(store.autoWcOrder)} keyBlock={<CopyBlock caption={copy.keyCaption} value={apiKey} display={shownKey} ready actions={revealButton} />} /> : null}

      {store.platform !== "facebook" ? <MessengerCard notice={messengerNotice} /> : null}

      <HubCard step={copy.step(digits("1"))} title={copy.snippetTitle} body={copy.snippetBody}>
        <CopyBlock caption="snippet.js" value={snippet} display={revealed ? undefined : maskSecret(snippet, apiKey)} ready={ready} />
      </HubCard>
      <HubCard step={copy.step(digits("2"))} title={copy.orderTitle} body={copy.orderBody}>
        <CopyBlock caption="order-link" value={orderLink} ready={ready} />
        <a
          className={`glow-btn mt-3 ${ready ? "" : "pointer-events-none opacity-50"}`}
          href={ready ? orderLink : undefined}
          target="_blank"
          rel="noreferrer"
          aria-disabled={!ready}
        >
          <ExternalLink className="h-4 w-4" aria-hidden="true" />
          {copy.preview}
        </a>
      </HubCard>
      <HubCard step={copy.step(digits("3"))} title={copy.hookTitle} body={copy.hookBody}>
        <div className="grid gap-3">
          {store.platform === "woocommerce" || !store.platform ? (
            <div className="rounded-2xl border border-[#7F54B3]/40 bg-[#7F54B3]/10 p-4">
              <p className="text-sm font-semibold text-white">
                {en ? "WooCommerce: no plugin needed" : "WooCommerce: কোনো plugin লাগবে না"}
              </p>
              <ol className="mt-2 grid list-decimal gap-1.5 pl-5 text-sm leading-6 text-[#CBD5E1]">
                {wooSteps.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ol>
              <div className="mt-3">
                <CopyBlock caption="woocommerce-delivery-url" value={wooUrl} display={revealed ? undefined : maskSecret(wooUrl, apiKey)} ready={ready} />
              </div>
            </div>
          ) : null}
          <CopyBlock caption="webhook" value={webhook} ready={ready} />
          <CopyBlock caption="webhook-body" value={previewBody} display={revealed ? undefined : maskSecret(previewBody, apiKey)} ready />
          <CopyBlock caption={copy.keyCaption} value={apiKey} display={shownKey} ready actions={revealButton} />
          <p className="text-xs leading-5 text-[#94A3B8]">{copy.copyHint}</p>
          {confirming ? (
            <div className="rounded-2xl border border-[#F59E0B]/40 bg-[#F59E0B]/10 p-4">
              <p id="rotate-warn" className="text-sm leading-6 text-[#FBBF24]">
                {copy.rotateWarn}
              </p>
              <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                <button
                  ref={confirmRef}
                  type="button"
                  className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full bg-[#F59E0B] px-4 text-sm font-semibold text-[#041510] disabled:opacity-50"
                  aria-describedby="rotate-warn"
                  onClick={() => void regenerate()}
                  disabled={rotating}
                >
                  <RefreshCw className="h-4 w-4" aria-hidden="true" />
                  {rotating ? copy.rotating : copy.rotateConfirm}
                </button>
                <button
                  type="button"
                  className="inline-flex min-h-11 items-center justify-center rounded-full border border-white/10 bg-white/5 px-4 text-sm font-semibold text-white disabled:opacity-50"
                  onClick={() => setConfirming(false)}
                  disabled={rotating}
                >
                  {copy.rotateCancel}
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              className="inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-4 text-sm font-semibold text-white sm:w-auto"
              onClick={() => {
                setRotateError("");
                setRotateNotice(false);
                setConfirming(true);
              }}
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              {copy.regenerate}
            </button>
          )}
          {rotateNotice ? (
            <p role="status" className="notice-pop rounded-2xl border border-[#10B981]/30 bg-[#10B981]/10 px-4 py-3 text-sm leading-6 text-[#34D399]">
              {copy.rotated}
            </p>
          ) : null}
          {rotateError ? (
            <p role="alert" className="rounded-2xl border border-[#EF4444]/30 bg-[#EF4444]/10 px-4 py-3 text-sm leading-6 text-[#FCA5A5]">
              {message(rotateError)}
            </p>
          ) : null}
        </div>
      </HubCard>
    </div>
  );
}

function HubCard({ step, title, body, children }: { step: string; title: string; body: string; children: ReactNode }) {
  return (
    <section className={`${panel} p-5 sm:p-6`}>
      <p className="font-numeric text-xs font-semibold tracking-wide text-[#34D399]">{step}</p>
      <h2 className="mt-1 text-lg font-semibold text-white">{title}</h2>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-[#94A3B8]">{body}</p>
      <div className="mt-4">{children}</div>
    </section>
  );
}

function CopyBlock({
  caption,
  value,
  display,
  ready,
  actions,
}: {
  caption: string;
  value: string;
  display?: string;
  ready: boolean;
  actions?: ReactNode;
}) {
  const { t } = useI18n();
  const [copied, setCopied] = useState(false);
  const [failed, setFailed] = useState(false);
  const shown = display ?? value;

  return (
    <div className="sr-code overflow-hidden rounded-2xl border border-white/[0.08] bg-[#080C0B]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 px-3 py-2">
        <span className="font-numeric text-[11px] text-ivory/50">{caption}</span>
        <div className="flex flex-wrap items-center justify-end gap-2">
          {actions}
          <button
            type="button"
            className="inline-flex min-h-8 items-center gap-1.5 rounded-full bg-white/10 px-3 text-xs font-semibold text-[#34D399] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#34D399] disabled:opacity-50"
            disabled={!ready}
            onClick={() => {
              void navigator.clipboard.writeText(value).then(
                () => {
                  setFailed(false);
                  setCopied(true);
                  window.setTimeout(() => setCopied(false), 1600);
                },
                () => {
                  setCopied(false);
                  setFailed(true);
                },
              );
            }}
          >
            {copied ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <Copy className="h-3.5 w-3.5" aria-hidden="true" />}
            {copied ? t.connections.copied : t.connections.copy}
          </button>
        </div>
      </div>
      <pre className="overflow-x-auto p-3 font-numeric text-xs leading-6 break-all whitespace-pre-wrap text-ivory">
        {ready ? shown : t.connections.loading}
      </pre>
      {failed ? <p className="px-3 pb-3 text-xs text-[#FCA5A5]">{t.connections.copyFail}</p> : null}
    </div>
  );
}

type PluginStatus = { latest: string; download: string; version: string | null; seenAt: string | null };

/** The easy path for WooCommerce shops: one plugin does the snippet, risk check and order sync. */
function PluginCard({ keyBlock, autoWcOrder }: { keyBlock: ReactNode; autoWcOrder: boolean }) {
  const { locale, tr } = useI18n();
  const [status, setStatus] = useState<PluginStatus | null>(null);
  const [auto, setAuto] = useState(autoWcOrder);
  const [autoSaving, setAutoSaving] = useState(false);
  async function toggleAuto(next: boolean) {
    setAuto(next);
    setAutoSaving(true);
    try {
      await api("/api/dashboard/settings", { method: "PATCH", body: JSON.stringify({ autoWcOrder: next }) });
    } catch {
      setAuto(!next);
    } finally {
      setAutoSaving(false);
    }
  }
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/dashboard/plugin", { signal: controller.signal, cache: "no-store" })
      .then((response) => (response.ok ? response.json() : null))
      .then((body: (PluginStatus & { ok?: boolean }) | null) => {
        if (body?.ok) setStatus(body);
      })
      .catch(() => undefined);
    return () => controller.abort();
  }, []);
  const connected = Boolean(status?.seenAt);
  const outdated = Boolean(status?.version && status.latest && status.version !== status.latest);
  const steps = [
    tr("নিচের বোতাম চেপে plugin ডাউনলোড করুন (zip ফাইল, খুলবেন না)।", "Download the plugin below (a zip file; don't unzip it)."),
    tr("WordPress → Plugins → Add New → Upload Plugin → zip বেছে Install → Activate।", "WordPress → Plugins → Add New → Upload Plugin → pick the zip → Install → Activate."),
    tr("WordPress-এ WooCommerce → SalesRescue মেনুতে যান। নিচের আপনার API key-র পাশে \"কপি\" চেপে সেখানে পেস্ট করুন, তারপর Save চাপুন। সংযোগ নিজে থেকেই পরীক্ষা হবে।", "In WordPress go to WooCommerce → SalesRescue. Click \"Copy\" next to your API key below, paste it there and click Save. The connection is checked automatically."),
  ];
  return (
    <section className={`${panel} border-[#7F54B3]/40 p-5 sm:p-6`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold text-[#C4B5FD]">{tr("WooCommerce-এর জন্য সবচেয়ে সহজ", "Easiest for WooCommerce")}</p>
          <h2 className="mt-1 text-lg font-semibold text-white">{tr("SalesRescue WordPress plugin", "SalesRescue WordPress plugin")}</h2>
          <p className="mt-1 max-w-2xl text-sm leading-6 text-[#94A3B8]">
            {tr(
              "একটা plugin-এই সব: অসম্পূর্ণ অর্ডার ধরা, অর্ডারের আগে কুরিয়ার রিস্ক চেক, ব্লকলিস্ট, ঝুঁকির নম্বরে অগ্রিম TrxID, আর প্রতিটা অর্ডার সিঙ্ক। নিচের ধাপ ১ ও ৩ আলাদা করে করতে হবে না।",
              "One plugin does it all: abandoned checkout capture, courier risk check before the order, block list, advance TrxID for risky numbers, and order sync. You can skip steps 1 and 3 below.",
            )}
          </p>
        </div>
        {status ? (
          connected ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#10B981]/15 px-3 py-1.5 text-xs font-semibold text-[#34D399]">
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              {tr("যুক্ত আছে", "Connected")} · v{status.version} · {formatLeadWhen(status.seenAt as string, locale)}
            </span>
          ) : (
            <span className="rounded-full bg-white/10 px-3 py-1.5 text-xs font-semibold text-[#94A3B8]">{tr("এখনো যুক্ত হয়নি", "Not connected yet")}</span>
          )
        ) : null}
      </div>
      {outdated ? (
        <p className="mt-3 rounded-xl border border-[#F59E0B]/40 bg-[#F59E0B]/10 px-3 py-2 text-sm text-[#FBBF24]">
          {tr(`নতুন ভার্সন ${status?.latest} এসেছে। ডাউনলোড করে একই ভাবে Upload করলে আপডেট হয়ে যাবে।`, `Version ${status?.latest} is out. Download and upload it the same way to update.`)}
        </p>
      ) : null}
      <ol className="mt-4 grid list-decimal gap-1.5 pl-5 text-sm leading-6 text-[#CBD5E1]">
        {steps.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ol>
      <div className="mt-4">{keyBlock}</div>
      <div className="mt-4 rounded-2xl border border-white/10 p-4">
        <p className="text-sm font-semibold text-white">{tr("কলে কনফার্ম হলে WooCommerce অর্ডার", "WooCommerce order after a confirm call")}</p>
        <p className="mt-1 text-sm leading-6 text-[#94A3B8]">
          {tr(
            "অসম্পূর্ণ লিডের কাস্টমার ফোনে রাজি হলে লিডের \"Woo-তে অর্ডার বানান\" বোতাম চাপুন, পণ্যসহ অর্ডার আপনার সাইটে তৈরি হবে (plugin 1.3 লাগবে)।",
            "When an abandoned-checkout customer agrees on the phone, click \"Create Woo order\" on the lead and the order is made on your site with its products (needs plugin 1.3).",
          )}
        </p>
        <label className="mt-3 flex items-start gap-2 text-sm text-white">
          <input type="checkbox" className="mt-0.5 h-4 w-4 accent-[#7F54B3]" checked={auto} disabled={autoSaving} onChange={(event) => void toggleAuto(event.target.checked)} />
          <span>
            {tr("\"Confirmed\" চাপলেই নিজে থেকে অর্ডার বানাও", "Create it automatically when I mark a call \"Confirmed\"")}
            <span className="block text-xs text-[#94A3B8]">{tr("ভুল করে Confirmed চাপলেও অর্ডার হয়ে যাবে, তাই সাবধানে চালু করুন।", "A mistaken \"Confirmed\" also creates the order, so turn this on with care.")}</span>
          </span>
        </label>
      </div>
      <a
        className="mt-4 inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-[#7F54B3] px-5 text-sm font-semibold text-white hover:bg-[#8F64C3]"
        href={status?.download ?? "/downloads/salesrescue-woocommerce.zip"}
        download
      >
        <Download className="h-4 w-4" aria-hidden="true" />
        {tr("Plugin ডাউনলোড করুন", "Download plugin")}
        {status?.latest ? <span className="font-normal opacity-80">v{status.latest}</span> : null}
      </a>
    </section>
  );
}
