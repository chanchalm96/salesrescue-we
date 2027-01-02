"use client";

import { SiteStockConnect } from "@/components/dashboard/stock-tab";
import { CourierCard } from "@/components/dashboard/courier-card";
import { CapiCard } from "@/components/dashboard/capi-card";
import { SheetLinkCard } from "@/components/dashboard/sheet-link-card";
import { MessengerCard } from "@/components/dashboard/messenger-card";
import { WhatsappCard } from "@/components/dashboard/whatsapp-card";
import { useI18n } from "@/components/dashboard/prefs";
import { panel } from "@/components/dashboard/theme";
import { api } from "@/lib/api-client";
import { maskApiKey, maskSecret } from "@/lib/api-key-mask";
import { TEST_LEAD_PHONE } from "@/lib/test-lead";
import type { SessionStore } from "@/lib/view-types";
import { formatLeadWhen } from "@/lib/locale-format";
import { INTEGRATIONS } from "@/lib/integrations";
import { Check, CheckCircle2, ChevronDown, ClipboardPaste, Code2, Copy, Download, ExternalLink, Eye, EyeOff, Mail, MessageCircle, Puzzle, RefreshCw, Send, Share2, Trash2, UserCog } from "lucide-react";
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
  const { locale, t, tr, digits, message } = useI18n();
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
  const [platforms, setPlatforms] = useState<Platform[]>(() => initialPlatforms(store));
  const platform: Platform = platforms.find((p) => p !== "facebook") ?? "facebook";
  const has = (p: Platform) => platforms.includes(p);
  const [prefSaving, setPrefSaving] = useState(false);
  const [prefError, setPrefError] = useState("");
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

  async function savePlatforms(next: Platform[]) {
    if (!next.length) return;
    const before = platforms;
    setPlatforms(next);
    setPrefSaving(true);
    setPrefError("");
    try {
      await api("/api/dashboard/settings", { method: "PATCH", body: JSON.stringify({ platforms: next }) });
      router.refresh();
    } catch (caught) {
      setPlatforms(before);
      setPrefError(caught instanceof Error ? caught.message : "সেভ করা যায়নি।");
    } finally {
      setPrefSaving(false);
    }
  }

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

  const keyBlock = <CopyBlock caption={copy.keyCaption} value={apiKey} display={shownKey} ready actions={revealButton} />;
  const snippetBlock = <CopyBlock caption="snippet.js" value={snippet} display={revealed ? undefined : maskSecret(snippet, apiKey)} ready={ready} />;
  const rotateTools = (
    <>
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
    </>
  );
  const keyTools = (
    <div className="grid gap-3">
      <CopyBlock caption="webhook" value={webhook} ready={ready} />
      <CopyBlock caption="webhook-body" value={previewBody} display={revealed ? undefined : maskSecret(previewBody, apiKey)} ready />
      {keyBlock}
      <p className="text-xs leading-5 text-[#94A3B8]">{copy.copyHint}</p>
      {rotateTools}
    </div>
  );
  const devText = developerMessage({ platform, en, storeName: store.name, snippet, webhook, hookUrl: wooUrl, apiKey });
  const shopifyThemeSteps = en
    ? ["Shopify admin → Online Store → Themes → ⋯ → Edit code", "Open layout/theme.liquid", "Paste the line below just above </head>, then Save"]
    : ["Shopify admin → Online Store → Themes → ⋯ → Edit code", "layout/theme.liquid ফাইলটা খুলুন", "নিচের লাইনটা </head>-এর ঠিক উপরে বসিয়ে Save করুন"];
  const shopifyHookSteps = en
    ? [
        "Shopify admin → Settings → Notifications → Webhooks → Create webhook",
        "Event: Order creation · Format: JSON · URL: the link below · Save",
        "Create two more with the same link: Checkout creation and Checkout update",
      ]
    : [
        "Shopify admin → Settings → Notifications → Webhooks → Create webhook",
        "Event: Order creation · Format: JSON · URL: নিচের লিংক · Save",
        "একই লিংক দিয়ে আরও দুটো বানান: Checkout creation আর Checkout update",
      ];

  return (
    <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-4">
      <PlatformPicker
        platforms={platforms}
        saving={prefSaving}
        error={prefError ? message(prefError) : ""}
        onChange={(next) => void savePlatforms(next)}
      />
      <SiteStockConnect key={platforms.join(",")} />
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

      <CourierCard onOpenLeads={onOpenLeads} />

      <ExtensionCard keyBlock={keyBlock} />
      <CapiCard />
      <SheetLinkCard />

      {has("woocommerce") ? (
        <>
          <PluginCard autoWcOrder={Boolean(store.autoWcOrder)} onSave={Boolean(store.wcOrderOnSave)} keyBlock={keyBlock} />
          <details className={`${panel} group p-5 sm:p-6`}>
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-semibold text-white">
              {tr("প্লাগইন ছাড়া সংযোগ (ডেভেলপারদের জন্য)", "Connect without the plugin (for developers)")}
              <ChevronDown className="h-4 w-4 shrink-0 text-[#94A3B8] transition group-open:rotate-180" aria-hidden="true" />
            </summary>
            <p className="mt-2 text-sm leading-6 text-[#94A3B8]">
              {tr("প্লাগইন চালু থাকলে এগুলো লাগবে না। প্লাগইন বসাতে না পারলে এই পথে সংযোগ দিন।", "Not needed while the plugin is active. Use this only if you can't install the plugin.")}
            </p>
            <div className="mt-4 grid gap-3">
              <DevShare text={devText} storeName={store.name} ready={ready} inline />
              {snippetBlock}
              <div className="rounded-2xl border border-[#7F54B3]/40 bg-[#7F54B3]/10 p-4">
                <p className="text-sm font-semibold text-white">{tr("WooCommerce Webhook", "WooCommerce webhook")}</p>
                <Steps lines={wooSteps} />
                <div className="mt-3">
                  <CopyBlock caption="woocommerce-delivery-url" value={wooUrl} display={revealed ? undefined : maskSecret(wooUrl, apiKey)} ready={ready} />
                </div>
              </div>
              {keyTools}
            </div>
          </details>
        </>
      ) : null}

      {has("shopify") ? (
        <>
          <DevShare text={devText} storeName={store.name} ready={ready} />
          <HubCard step={copy.step(digits("1"))} title={tr("Shopify থিমে স্ক্রিপ্ট বসান", "Add the script to your Shopify theme")} body={tr("প্রোডাক্ট পেজের COD অর্ডার ফর্মে নম্বর দিলেই অসম্পূর্ণ লিড সেভ হবে।", "A number typed into a COD order form on your product page is saved as an incomplete lead.")}>
            <Steps lines={shopifyThemeSteps} />
            <div className="mt-3">{snippetBlock}</div>
          </HubCard>
          <HubCard step={copy.step(digits("2"))} title={tr("Shopify Webhook (অর্ডার ও অসম্পূর্ণ চেকআউট)", "Shopify webhooks (orders and abandoned checkouts)")} body={tr("Shopify চেকআউট পেজে বাইরের স্ক্রিপ্ট চলতে দেয় না। তাই চেকআউটে নম্বর দিয়ে কেনা না করলে সেটা এই Webhook দিয়ে আসবে, আর অর্ডার হলে লিড নিজে থেকে উদ্ধার হওয়া দেখাবে।", "Shopify doesn't run outside scripts on its checkout page, so abandoned checkouts arrive through these webhooks, and placed orders mark the lead as recovered.")}>
            <Steps lines={shopifyHookSteps} />
            <div className="mt-3 grid gap-3">
              <CopyBlock caption="shopify-webhook-url" value={wooUrl} display={revealed ? undefined : maskSecret(wooUrl, apiKey)} ready={ready} />
              {keyBlock}
              {rotateTools}
            </div>
          </HubCard>
        </>
      ) : null}

      {has("custom") ? (
        <>
          <DevShare text={devText} storeName={store.name} ready={ready} />
          <HubCard step={copy.step(digits("1"))} title={copy.snippetTitle} body={copy.snippetBody}>
            {snippetBlock}
          </HubCard>
          <HubCard step={copy.step(digits("2"))} title={copy.hookTitle} body={copy.hookBody}>
            {keyTools}
          </HubCard>
        </>
      ) : null}

      {has("facebook") ? (
        <>
          <MessengerCard notice={messengerNotice} />
          <WhatsappCard />
          <HubCard step={tr("Facebook পেজ", "Facebook page")} title={copy.orderTitle} body={copy.orderBody}>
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
          <HubCard step={tr("Facebook পেজ", "Facebook page")} title={tr("ইনবক্সের মেসেজ থেকে লিড", "Leads from inbox messages")} body={tr("কাস্টমার ইনবক্সে নাম, নম্বর, ঠিকানা লিখলে মেসেজটা কপি করুন। তারপর \"লিড\" ট্যাবে \"নতুন লিড যোগ করুন\" চেপে \"কাস্টমারের মেসেজ\" ঘরে পেস্ট করুন। নম্বর আর জেলা নিজে থেকে বের হবে, সাথে ঝুঁকিও চেক হবে।", "When a buyer sends their name, number and address in the inbox, copy the message, then on the Leads tab tap \"Add a lead\" and paste it into \"Customer's message\". The number and district are read for you and the risk is checked.")}>
            <button type="button" className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-4 text-sm font-semibold text-white" onClick={() => onOpenLeads?.()}>
              <ClipboardPaste className="h-4 w-4" aria-hidden="true" />
              {tr("লিড ট্যাবে যান", "Open the Leads tab")}
            </button>
          </HubCard>
        </>
      ) : null}
    </div>
  );
}

/** Chrome extension: a "চেক" button next to every number in Facebook, Messenger and Business Suite. */
function ExtensionCard({ keyBlock }: { keyBlock: ReactNode }) {
  const { tr } = useI18n();
  const steps = [
    tr("নিচের বোতাম চেপে zip ফাইল নামান, তারপর আনজিপ (Extract) করুন।", "Download the zip below and extract it."),
    tr("Chrome-এ chrome://extensions খুলুন, উপরে ডানে \"Developer mode\" চালু করুন।", "Open chrome://extensions in Chrome and turn on \"Developer mode\" (top right)."),
    tr("\"Load unpacked\" চেপে আনজিপ করা salesrescue-chrome ফোল্ডারটা বাছুন।", "Click \"Load unpacked\" and pick the extracted salesrescue-chrome folder."),
    tr("উপরের SalesRescue আইকনে চেপে নিচের API কী বসান। এরপর Facebook-এ যেকোনো নম্বরের পাশে সবুজ \"চেক\" বোতাম দেখবেন।", "Click the SalesRescue icon and paste the API key below. Then every number on Facebook gets a green \"Check\" button."),
  ];
  return (
    <section className={`${panel} p-5 sm:p-6`}>
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#10B981]/15 text-[#34D399]">
          <Puzzle className="h-5 w-5" aria-hidden="true" />
        </span>
        <div>
          <h2 className="text-lg font-semibold text-white">{tr("ক্রোম এক্সটেনশন: ইনবক্সেই কাস্টমার চেক", "Chrome extension: check buyers right in the inbox")}</h2>
          <p className="mt-1 max-w-2xl text-sm leading-6 text-[#94A3B8]">
            {tr(
              "কম্পিউটারে Facebook, Messenger বা Business Suite-এ কাস্টমার নম্বর দিলে তার পাশে একটা \"চেক\" বোতাম আসবে। চাপলেই কুরিয়ার রেশিও আর SalesRescue নেটওয়ার্কের রেকর্ড দেখাবে, আর এক চাপে লিড সেভ করা যাবে। Meta-র অনুমোদন লাগে না।",
              "On a computer, a \"Check\" button appears next to any buyer number in Facebook, Messenger or Business Suite. It shows the courier ratio and SalesRescue network record, and saves the lead in one tap. No Meta approval needed.",
            )}
          </p>
        </div>
      </div>
      <Steps lines={steps} />
      <div className="mt-4 grid gap-3">
        <a className="glow-btn w-fit gap-1.5" href={`${EXTENSION_ZIP}?v=${EXTENSION_VER}`} download>
          <Download className="h-4 w-4" aria-hidden="true" />
          {tr("এক্সটেনশন নামান", "Download the extension")}
        </a>
        {keyBlock}
      </div>
    </section>
  );
}

const EXTENSION_ZIP = "/downloads/salesrescue-chrome.zip";
const EXTENSION_VER = "1.0.0";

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

const PLUGIN_WPORG_URL = "https://wordpress.org/plugins/salesrescue-for-woocommerce/";

/** True when version a is older than b (2.2.1 < 2.3.0). */
function olderVersion(a: string, b: string) {
  const x = a.split(".").map(Number), y = b.split(".").map(Number);
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    const d = (x[i] || 0) - (y[i] || 0);
    if (d) return d < 0;
  }
  return false;
}

type PluginStatus = { latest: string; download: string; version: string | null; seenAt: string | null };

/** The easy path for WooCommerce shops: one plugin does the snippet, risk check and order sync. */
function PluginCard({ keyBlock, autoWcOrder, onSave }: { keyBlock: ReactNode; autoWcOrder: boolean; onSave: boolean }) {
  const { locale, tr } = useI18n();
  const [status, setStatus] = useState<PluginStatus | null>(null);
  const [auto, setAuto] = useState(autoWcOrder);
  const [autoSaving, setAutoSaving] = useState(false);
  const [saveOrder, setSaveOrder] = useState(onSave);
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
  async function toggleSaveOrder(next: boolean) {
    setSaveOrder(next);
    setAutoSaving(true);
    try {
      await api("/api/dashboard/settings", { method: "PATCH", body: JSON.stringify({ wcOrderOnSave: next }) });
    } catch {
      setSaveOrder(!next);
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
  const outdated = Boolean(status?.version && status.latest && olderVersion(status.version, status.latest));
  const steps = [
    tr("WordPress → Plugins → Add New-এ গিয়ে খোঁজার ঘরে \"SalesRescue\" লিখুন। \"SalesRescue for WooCommerce\" এলে Install Now → Activate চাপুন।", "In WordPress go to Plugins → Add New and search \"SalesRescue\". On \"SalesRescue for WooCommerce\" click Install Now → Activate."),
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
              "একটা plugin-এই সব: অসম্পূর্ণ অর্ডার ধরা, অর্ডারের আগে কুরিয়ার রিস্ক চেক, ব্লকলিস্ট, ঝুঁকির নম্বরে অগ্রিম TrxID, আর প্রতিটা অর্ডার সিঙ্ক।",
              "One plugin does it all: abandoned checkout capture, courier risk check before the order, block list, advance TrxID for risky numbers, and order sync.",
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
          {tr(`নতুন ভার্সন ${status?.latest} এসেছে। WordPress → Plugins পাতায় SalesRescue-এর নিচে "update now" চাপুন। API key আর সব সেটিং থেকে যাবে।`, `Version ${status?.latest} is out. In WordPress → Plugins, click "update now" under SalesRescue. Your API key and settings stay.`)}
        </p>
      ) : null}
      <ol className="mt-4 grid list-decimal gap-1.5 pl-5 text-sm leading-6 text-[#CBD5E1]">
        {steps.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ol>
      <div className="mt-4">{keyBlock}</div>
      <div className="mt-4 rounded-2xl border border-white/10 p-4">
        <p className="text-sm font-semibold text-white">{tr("লিড থেকে WooCommerce অর্ডার", "WooCommerce orders from leads")}</p>
        <p className="mt-1 text-sm leading-6 text-[#94A3B8]">
          {tr(
            "অসম্পূর্ণ লিডের কাস্টমার ফোনে রাজি হলে লিডের \"Woo-তে অর্ডার বানান\" বোতাম চাপুন, পণ্যসহ অর্ডার আপনার সাইটে তৈরি হবে (plugin 2.0 বা নতুন লাগবে)।",
            "When an abandoned-checkout customer agrees on the phone, click \"Create Woo order\" on the lead and the order is made on your site with its products (needs plugin 2.0 or newer).",
          )}
        </p>
        <label className="mt-3 flex items-start gap-2 text-sm text-white">
          <input type="checkbox" className="mt-0.5 h-4 w-4 accent-[#7F54B3]" checked={auto} disabled={autoSaving} onChange={(event) => void toggleAuto(event.target.checked)} />
          <span>
            {tr("\"Confirmed\" চাপলেই নিজে থেকে অর্ডার বানাও", "Create it automatically when I mark a call \"Confirmed\"")}
            <span className="block text-xs text-[#94A3B8]">{tr("ভুল করে Confirmed চাপলেও অর্ডার হয়ে যাবে, তাই সাবধানে চালু করুন।", "A mistaken \"Confirmed\" also creates the order, so turn this on with care.")}</span>
          </span>
        </label>
        <label className="mt-3 flex items-start gap-2 text-sm text-white">
          <input type="checkbox" className="mt-0.5 h-4 w-4 accent-[#7F54B3]" checked={saveOrder} disabled={autoSaving} onChange={(event) => void toggleSaveOrder(event.target.checked)} />
          <span>
            {tr("\"নতুন লিড যোগ করুন\"-এ অর্ডার সেভ করলেই অর্ডার বানাও", "Create it as soon as I save an order in \"Add a new lead\"")}
            <span className="block text-xs text-[#94A3B8]">{tr("শুধু তালিকা থেকে সাইটের পণ্য বাছলে হবে। ঝুঁকি বেশি বা ব্লক করা নম্বরে হবে না, সেগুলো কল করে কনফার্ম করলে হবে।", "Only when a site product is picked from the list. Not for high-risk or blocked numbers: those need a confirm call.")}</span>
          </span>
        </label>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
        <a
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-[#7F54B3] px-5 text-sm font-semibold text-white hover:bg-[#8F64C3]"
          href={PLUGIN_WPORG_URL}
          target="_blank"
          rel="noopener"
        >
          {tr("wordpress.org-এ plugin দেখুন ↗", "See the plugin on wordpress.org ↗")}
          {status?.latest ? <span className="font-normal opacity-80">v{status.latest}</span> : null}
        </a>
        <a className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-[#C4B5FD] underline-offset-4 hover:underline" href={status?.download ?? "/downloads/salesrescue-for-woocommerce.zip"} download>
          <Download className="h-4 w-4" aria-hidden="true" />
          {tr("অথবা zip ডাউনলোড করুন", "Or download the zip")}
        </a>
      </div>
    </section>
  );
}

const PLATFORM_LIST = ["facebook", "woocommerce", "shopify", "custom"] as const;
type Platform = (typeof PLATFORM_LIST)[number];

function normalPlatform(value: string | null | undefined): Platform {
  return (PLATFORM_LIST as readonly string[]).includes(value ?? "") ? (value as Platform) : "woocommerce";
}

function initialPlatforms(store: { platform?: string | null; platforms?: string[]; alsoFacebook?: boolean }): Platform[] {
  const saved = (store.platforms ?? []).filter((p): p is Platform => (PLATFORM_LIST as readonly string[]).includes(p));
  if (saved.length) return saved;
  const main = normalPlatform(store.platform);
  return main !== "facebook" && store.alsoFacebook ? [main, "facebook"] : [main];
}

function PlatformMark({ platform }: { platform: Platform }) {
  if (platform === "custom") {
    return (
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#0EA5E9]/15 text-[#38BDF8]">
        <Code2 className="h-5 w-5" aria-hidden="true" />
      </span>
    );
  }
  const name = platform === "facebook" ? "Facebook Page" : platform === "shopify" ? "Shopify" : "WooCommerce";
  const mark = INTEGRATIONS.find((item) => item.name === name);
  if (!mark) return null;
  return (
    <span className="sr-on-fill flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white" style={{ backgroundColor: mark.color }}>
      {mark.path ? (
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor" aria-hidden="true">
          <path d={mark.path} />
        </svg>
      ) : (
        <span className="font-numeric text-base font-bold">{mark.initials}</span>
      )}
    </span>
  );
}

/** "Where do you sell?" — the setup below follows the answer. */
function PlatformPicker({
  platforms,
  saving,
  error,
  onChange,
}: {
  platforms: Platform[];
  saving: boolean;
  error: string;
  onChange: (next: Platform[]) => void;
}) {
  const { tr } = useI18n();
  const labels: Record<Platform, [string, string, string, string]> = {
    facebook: ["Facebook পেজ", "Facebook page", "পেজ আর ইনবক্সে বিক্রি", "Selling on the page and inbox"],
    woocommerce: ["WordPress / WooCommerce", "WordPress / WooCommerce", "একটা প্লাগইনেই সব", "One plugin does it all"],
    shopify: ["Shopify", "Shopify", "থিমে স্ক্রিপ্ট আর Webhook", "Theme script and webhooks"],
    custom: ["কাস্টম ওয়েবসাইট", "Custom website", "স্ক্রিপ্ট, Webhook আর API", "Script, webhook and API"],
  };
  return (
    <section className={`${panel} p-5 sm:p-6`} aria-labelledby="platform-pick">
      <h2 id="platform-pick" className="text-lg font-semibold text-white">
        {tr("আপনি কোথায় বিক্রি করেন?", "Where do you sell?")}
      </h2>
      <p className="mt-1 text-sm leading-6 text-[#94A3B8]">
        {tr("যেগুলোতে বিক্রি করেন সবগুলোতে টিক দিন। নিচে শুধু সেগুলোর সেটআপ দেখাবে।", "Tick every place you sell. Only their setup is shown below.")}
      </p>
      <div className="mt-4 grid gap-2 sm:grid-cols-2" role="group" aria-labelledby="platform-pick">
        {PLATFORM_LIST.map((value) => {
          const active = platforms.includes(value);
          const only = active && platforms.length === 1;
          const [bn, en, hintBn, hintEn] = labels[value];
          return (
            <button
              key={value}
              type="button"
              role="checkbox"
              aria-checked={active}
              disabled={saving || only}
              title={only ? tr("অন্তত একটা বাছাই থাকতে হবে", "At least one must stay ticked") : undefined}
              onClick={() => onChange(active ? platforms.filter((p) => p !== value) : PLATFORM_LIST.filter((p) => p === value || platforms.includes(p)))}
              className={`flex items-center gap-3 rounded-2xl border p-3 text-left transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#34D399] disabled:cursor-default disabled:opacity-90 ${
                active ? "border-[#10B981]/60 bg-[#10B981]/10" : "border-white/10 bg-white/[0.03] hover:border-white/20"
              }`}
            >
              <PlatformMark platform={value} />
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold text-white">{tr(bn, en)}</span>
                <span className="block text-xs leading-5 text-[#94A3B8]">{tr(hintBn, hintEn)}</span>
              </span>
              {active ? <CheckCircle2 className="h-5 w-5 shrink-0 text-[#34D399]" aria-hidden="true" /> : null}
            </button>
          );
        })}
      </div>
      {error ? (
        <p role="alert" className="mt-3 rounded-2xl border border-[#EF4444]/30 bg-[#EF4444]/10 px-4 py-3 text-sm leading-6 text-[#FCA5A5]">
          {error}
        </p>
      ) : null}
    </section>
  );
}

function Steps({ lines }: { lines: string[] }) {
  return (
    <ol className="mt-2 grid list-decimal gap-1.5 pl-5 text-sm leading-6 text-[#CBD5E1]">
      {lines.map((line) => (
        <li key={line}>{line}</li>
      ))}
    </ol>
  );
}

/** Everything a shop's web developer needs, as one plain-text message. */
function developerMessage({
  platform,
  en,
  storeName,
  snippet,
  webhook,
  hookUrl,
  apiKey,
}: {
  platform: Platform;
  en: boolean;
  storeName: string;
  snippet: string;
  webhook: string;
  hookUrl: string;
  apiKey: string;
}): string {
  const body = `{"apiKey":"${apiKey}","phone":"01XXXXXXXXX","externalOrderId":"1042","cartValue":2500,"customerName":"..."}`;
  if (platform === "shopify") {
    return en
      ? [
          `SalesRescue setup for ${storeName} (Shopify)`,
          "",
          "1) Theme script: Online Store → Themes → ⋯ → Edit code → layout/theme.liquid, paste just above </head>, Save:",
          snippet,
          "",
          "2) Webhooks: Settings → Notifications → Webhooks → Create webhook. Format JSON, this URL, three times with the events Order creation, Checkout creation and Checkout update:",
          hookUrl,
          "",
          "The key inside these lines belongs to this shop only. Please don't share it further.",
        ].join("\n")
      : [
          `${storeName} — SalesRescue সেটআপ (Shopify)`,
          "",
          "১) থিম স্ক্রিপ্ট: Online Store → Themes → ⋯ → Edit code → layout/theme.liquid খুলে </head>-এর ঠিক উপরে বসিয়ে Save করুন:",
          snippet,
          "",
          "২) Webhook: Settings → Notifications → Webhooks → Create webhook। Format JSON, নিচের URL দিয়ে তিনটা বানান — Order creation, Checkout creation আর Checkout update:",
          hookUrl,
          "",
          "এই লাইনগুলোর ভেতরের কী শুধু এই দোকানের। অন্য কাউকে দেবেন না।",
        ].join("\n");
  }
  return en
    ? [
        `SalesRescue setup for ${storeName}`,
        "",
        "1) Script — add once to every page (just above </body>), including the checkout page. It saves the buyer's number from the checkout form as an incomplete order:",
        snippet,
        "",
        "2) When an order is placed, POST JSON to:",
        webhook,
        "Body (phone is required, the rest optional):",
        body,
        `Or send the same fields to ${hookUrl} without apiKey in the body.`,
        "The reply is {\"ok\":true,...}. A wrong key gives 401.",
        "",
        "Test: type an 11-digit number in the checkout form and leave. It shows in the SalesRescue panel under Leads.",
        "The key belongs to this shop only. Please don't share it further.",
      ].join("\n")
    : [
        `${storeName} — SalesRescue সেটআপ`,
        "",
        "১) স্ক্রিপ্ট — সাইটের সব পেজে একবার বসান (</body>-এর ঠিক উপরে), চেকআউট পেজসহ। চেকআউট ফর্মে কাস্টমার নম্বর দিলে অসম্পূর্ণ অর্ডার হিসেবে সেভ হবে:",
        snippet,
        "",
        "২) অর্ডার সম্পন্ন হলে এই ঠিকানায় JSON POST করুন:",
        webhook,
        "বডি (phone লাগবেই, বাকিগুলো ঐচ্ছিক):",
        body,
        `চাইলে বডিতে apiKey না দিয়ে ${hookUrl} ঠিকানায় একই ফিল্ড পাঠাতে পারেন।`,
        "উত্তর আসবে {\"ok\":true,...}। কী ভুল হলে 401।",
        "",
        "টেস্ট: চেকআউট ফর্মে ১১ সংখ্যার নম্বর লিখে চলে যান। SalesRescue প্যানেলের লিড ট্যাবে দেখাবে।",
        "এই কী শুধু এই দোকানের। অন্য কাউকে দেবেন না।",
      ].join("\n");
}

/** "Send to my developer": WhatsApp, email, the phone's share sheet, or copy. */
function DevShare({ text, storeName, ready, inline }: { text: string; storeName: string; ready: boolean; inline?: boolean }) {
  const { tr } = useI18n();
  const [copied, setCopied] = useState(false);
  const canShare = useSyncExternalStore(subscribeOrigin, () => typeof navigator.share === "function", () => false);
  const subject = tr(`${storeName} — SalesRescue সেটআপ`, `SalesRescue setup for ${storeName}`);
  const base =
    "inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full px-4 text-sm font-semibold disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#34D399]";
  const btn = `${base} border border-white/10 bg-white/5 text-white`;
  const disabled = !ready;
  const buttons = (
    <div className="mt-4 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
      <a
        className={`${base} bg-[#25D366] text-[#052e16] ${disabled ? "pointer-events-none opacity-50" : ""}`}
        href={ready ? `https://wa.me/?text=${encodeURIComponent(text)}` : undefined}
        target="_blank"
        rel="noreferrer"
      >
        <MessageCircle className="h-4 w-4" aria-hidden="true" />
        WhatsApp
      </a>
      <a
        className={`${btn} ${disabled ? "pointer-events-none opacity-50" : ""}`}
        href={ready ? `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(text)}` : undefined}
      >
        <Mail className="h-4 w-4" aria-hidden="true" />
        {tr("ইমেইল", "Email")}
      </a>
      {canShare ? (
        <button type="button" className={btn} disabled={disabled} onClick={() => void navigator.share({ title: subject, text }).catch(() => {})}>
          <Share2 className="h-4 w-4" aria-hidden="true" />
          {tr("অন্য অ্যাপে", "Other apps")}
        </button>
      ) : null}
      <button
        type="button"
        className={btn}
        disabled={disabled}
        onClick={() => {
          void navigator.clipboard.writeText(text).then(() => {
            setCopied(true);
            window.setTimeout(() => setCopied(false), 1600);
          });
        }}
      >
        {copied ? <Check className="h-4 w-4" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
        {copied ? tr("কপি হয়েছে", "Copied") : tr("সব কপি করুন", "Copy all")}
      </button>
    </div>
  );
  const intro = (
    <>
      <div className="flex items-center gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#10B981]/15 text-[#34D399]">
          <UserCog className="h-5 w-5" aria-hidden="true" />
        </span>
        <div>
          <h2 className="text-base font-semibold text-white">{tr("ডেভেলপারকে পাঠান", "Send to your developer")}</h2>
          <p className="text-sm leading-6 text-[#94A3B8]">
            {tr("কোড না বুঝলেও চলবে। এক চাপে সব কোড আর নির্দেশনা আপনার ডেভেলপারের কাছে চলে যাবে।", "No need to understand the code. One tap sends every line and instruction to whoever built your site.")}
          </p>
        </div>
      </div>
      {buttons}
      <p className="mt-3 text-xs leading-5 text-[#94A3B8]">
        {tr("মেসেজে আপনার API কী থাকে, তাই শুধু বিশ্বস্ত ডেভেলপারকে পাঠান। কাজ শেষে চাইলে নিচে \"নতুন কী তৈরি\" দিয়ে কী বদলে নিতে পারেন (তখন সাইটেও নতুন কী বসাতে হবে)।", "The message contains your API key, so send it only to a developer you trust. You can make a new key below afterwards (the site then needs the new key too).")}
      </p>
    </>
  );
  if (inline) return <div className="rounded-2xl border border-[#10B981]/30 bg-[#10B981]/[0.06] p-4">{intro}</div>;
  return <section className={`${panel} p-5 ring-1 ring-[#10B981]/30 sm:p-6`}>{intro}</section>;
}
