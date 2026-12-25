"use client";

import type { ConfirmView } from "@/lib/buyer-reply";
import { useT } from "@/lib/site-prefs";
import { card } from "@/lib/ui";
import { CheckCircle2, Phone, XCircle } from "lucide-react";
import { useState } from "react";

/** The buyer's confirm/cancel page from the SMS link. */
export function ConfirmCard({ token, view }: { token: string; view: ConfirmView }) {
  const t = useT();
  const [reply, setReply] = useState(view.reply);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function answer(choice: "confirmed" | "cancelled") {
    if (choice === "cancelled" && !window.confirm(t("অর্ডারটি বাতিল করবেন?", "Cancel this order?"))) return;
    setBusy(true);
    setError("");
    try {
      const res = await fetch(`/api/public/confirm/${token}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ choice }) });
      if (!res.ok) throw new Error();
      setReply(choice);
    } catch {
      setError(t("পাঠানো যায়নি। আবার চেষ্টা করুন বা দোকানে কল করুন।", "Couldn't send. Try again or call the shop."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className={`${card} grid gap-4 p-5`}>
      <div>
        <p className="text-sm text-muted">{view.firstName ? t(`${view.firstName}, আপনার অর্ডার`, `${view.firstName}, your order`) : t("আপনার অর্ডার", "Your order")}</p>
        {view.product ? <p className="mt-1 text-base font-semibold text-ink">{view.product}</p> : null}
        {view.amount > 0 ? <p className="mt-1 text-2xl font-bold text-ink">৳{view.amount.toLocaleString("en-US")}</p> : null}
      </div>
      {reply === "confirmed" ? (
        <p className="flex items-center gap-2 rounded-xl bg-[#D1FAE5] p-4 text-sm font-semibold text-[#065F46]">
          <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
          {t("ধন্যবাদ! অর্ডার নিশ্চিত হয়েছে। শীঘ্রই পার্সেল পাঠানো হবে।", "Thanks! Your order is confirmed. The parcel will be sent soon.")}
        </p>
      ) : reply === "cancelled" ? (
        <p className="flex items-center gap-2 rounded-xl bg-[#FEE2E2] p-4 text-sm font-semibold text-[#991B1B]">
          <XCircle className="h-5 w-5" aria-hidden="true" />
          {t("অর্ডার বাতিলের কথা দোকানকে জানানো হয়েছে।", "The shop has been told you cancelled.")}
        </p>
      ) : null}
      {!view.closed && reply !== "confirmed" ? (
        <div className="grid gap-2">
          <button type="button" disabled={busy} onClick={() => void answer("confirmed")} className="min-h-12 rounded-xl bg-[#0F9D8A] px-4 font-semibold text-white disabled:opacity-50">
            {t("হ্যাঁ, অর্ডার নিশ্চিত করছি", "Yes, confirm my order")}
          </button>
          {reply !== "cancelled" ? (
            <button type="button" disabled={busy} onClick={() => void answer("cancelled")} className="min-h-11 rounded-xl border border-black/10 px-4 text-sm font-semibold text-ink disabled:opacity-50">
              {t("অর্ডার বাতিল করুন", "Cancel the order")}
            </button>
          ) : null}
        </div>
      ) : null}
      {view.closed && !reply ? <p className="text-sm text-muted">{t("অর্ডারটি ইতিমধ্যে পাঠানো হয়েছে।", "This order has already been sent.")}</p> : null}
      {error ? <p className="text-sm text-[#B91C1C]">{error}</p> : null}
      {view.storePhone ? (
        <a className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-black/10 px-4 text-sm font-semibold text-ink" href={`tel:${view.storePhone}`}>
          <Phone className="h-4 w-4" aria-hidden="true" />
          {t("দোকানে কল করুন", "Call the shop")}
        </a>
      ) : null}
    </section>
  );
}
