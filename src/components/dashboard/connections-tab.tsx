"use client";

import { panel } from "@/components/dashboard/theme";
import type { SessionStore } from "@/lib/view-types";
import { Check, Copy, ExternalLink } from "lucide-react";
import { useState, useSyncExternalStore, type ReactNode } from "react";

function subscribeOrigin() {
  return () => {};
}

export function ConnectionsTab({ store }: { store: SessionStore }) {
  const origin = useSyncExternalStore(subscribeOrigin, () => window.location.origin, () => "");

  const ready = origin.length > 0;
  const snippet = `<script src="${origin}/api/snippet/${store.apiKey}" defer></script>`;
  const webhook = `${origin}/api/webhook/order-complete`;
  const orderLink = `${origin}/order/${store.slug}`;

  return (
    <div className="grid gap-4">
      <HubCard
        step="১"
        title="ওয়েবসাইট ১-লাইন JS স্নিপেট"
        body="WooCommerce, Shopify বা কাস্টম সাইটের এক লাইনে এই স্ক্রিপ্ট বসান। ফোন নম্বর পেলে অসম্পূর্ণ লিড সেভ হবে।"
      >
        <CopyBlock caption="snippet.js" value={snippet} ready={ready} />
      </HubCard>
      <HubCard
        step="২"
        title="Facebook ১-পেজ অর্ডার লিংক"
        body="পেজ বা ইনবক্সে এই এক পাতার অর্ডার লিংক দিন। আলাদা ওয়েবসাইট লাগে না।"
      >
        <CopyBlock caption="order-link" value={orderLink} ready={ready} />
        <a
          className={`glow-btn mt-3 ${ready ? "" : "pointer-events-none opacity-50"}`}
          href={ready ? orderLink : undefined}
          target="_blank"
          rel="noreferrer"
          aria-disabled={!ready}
        >
          <ExternalLink className="h-4 w-4" aria-hidden="true" />
          প্রিভিউ খুলুন
        </a>
      </HubCard>
      <HubCard
        step="৩"
        title="অর্ডার কমপ্লিট Webhook URL ও API কী"
        body="অর্ডার সম্পন্ন হলে এই ঠিকানায় POST করুন। বডিতে apiKey, phone এবং চাইলে externalOrderId পাঠান। এই কী স্নিপেট ও ওয়েবহুকের জন্য — ড্যাশবোর্ড লগইন নয়।"
      >
        <div className="grid gap-3">
          <CopyBlock caption="webhook" value={webhook} ready={ready} />
          <CopyBlock caption="api-key" value={store.apiKey} ready />
        </div>
      </HubCard>
    </div>
  );
}

function HubCard({ step, title, body, children }: { step: string; title: string; body: string; children: ReactNode }) {
  return (
    <section className={`${panel} p-5 sm:p-6`}>
      <p className="font-numeric text-xs font-semibold tracking-wide text-[#34D399]">ধাপ {step}</p>
      <h2 className="mt-1 text-lg font-semibold text-white">{title}</h2>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-[#94A3B8]">{body}</p>
      <div className="mt-4">{children}</div>
    </section>
  );
}

function CopyBlock({ caption, value, ready }: { caption: string; value: string; ready: boolean }) {
  const [copied, setCopied] = useState(false);
  const [failed, setFailed] = useState(false);

  return (
    <div className="overflow-hidden rounded-2xl border border-white/[0.08] bg-[#080C0B]">
      <div className="flex items-center justify-between gap-2 border-b border-white/10 px-3 py-2">
        <span className="font-numeric text-[11px] text-ivory/50">{caption}</span>
        <button
          type="button"
          className="inline-flex min-h-8 items-center gap-1.5 rounded-full bg-white/10 px-3 text-xs font-semibold text-[#34D399] disabled:opacity-50"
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
          {copied ? "কপি হয়েছে ✓" : "কপি করুন"}
        </button>
      </div>
      <pre className="overflow-x-auto p-3 font-numeric text-xs leading-6 break-all whitespace-pre-wrap text-ivory">
        {ready ? value : "ঠিকানা লোড হচ্ছে…"}
      </pre>
      {failed ? <p className="px-3 pb-3 text-xs text-[#FCA5A5]">কপি করা যায়নি। টেক্সটটি নিজে সিলেক্ট করুন।</p> : null}
    </div>
  );
}
