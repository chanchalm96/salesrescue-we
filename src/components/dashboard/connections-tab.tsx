"use client";

import { card, secondaryBtn } from "@/lib/ui";
import type { SessionStore } from "@/lib/view-types";
import { useState } from "react";

export function ConnectionsTab({ store }: { store: SessionStore }) {
  const origin = typeof window === "undefined" ? "" : window.location.origin;
  const snippet = `<script src="${origin}/api/snippet/${store.apiKey}" defer></script>`;
  const webhook = `${origin}/api/webhook/order-complete`;
  const orderLink = `${origin}/order/${store.slug}`;

  return (
    <div className="grid gap-4">
      <Block
        title="চেকআউট স্নিপেট"
        body="WooCommerce, Shopify বা কাস্টম সাইটের এক লাইনে এই স্ক্রিপ্ট বসান। ফোন নম্বর পেলে অসম্পূর্ণ লিড সেভ হবে।"
        value={snippet}
      />
      <Block
        title="ওয়েবহুক"
        body="অর্ডার সম্পন্ন হলে এই ঠিকানায় POST করুন। বডিতে apiKey, phone এবং চাইলে externalOrderId পাঠান।"
        value={webhook}
      />
      <Block title="API কী" body="স্নিপেট ও ওয়েবহুক এই কী দিয়ে স্টোর চিনবে। এটি ড্যাশবোর্ড লগইন নয়।" value={store.apiKey} />
      <Block title="ফেসবুক অর্ডার লিংক" body="পেজ বা ইনবক্সে এই এক পাতার অর্ডার লিংক দিন।" value={orderLink} href={orderLink} />
    </div>
  );
}

function Block({ title, body, value, href }: { title: string; body: string; value: string; href?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <section className={`${card} p-5`}>
      <h2 className="text-lg font-semibold text-ink">{title}</h2>
      <p className="mt-2 text-sm leading-6 text-muted">{body}</p>
      <pre className="mt-3 overflow-x-auto rounded-xl bg-[#041510] p-3 font-numeric text-xs leading-6 text-ivory">{value}</pre>
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          className={secondaryBtn}
          onClick={() => {
            void navigator.clipboard.writeText(value).then(() => {
              setCopied(true);
              window.setTimeout(() => setCopied(false), 1500);
            });
          }}
        >
          {copied ? "কপি হয়েছে" : "কপি করুন"}
        </button>
        {href ? (
          <a className={secondaryBtn} href={href} target="_blank" rel="noreferrer">
            লিংক খুলুন
          </a>
        ) : null}
      </div>
    </section>
  );
}
