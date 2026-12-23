"use client";

import { courierLabel, leadCod } from "@/components/dashboard/courier-ship";
import { useI18n } from "@/components/dashboard/prefs";
import { darkField, panel } from "@/components/dashboard/theme";
import { api } from "@/lib/api-client";
import type { LeadView } from "@/lib/view-types";
import { Link2, X } from "lucide-react";
import { useEffect, useState } from "react";

const digits = (value: string) => value.replace(/[^\d]/g, "").slice(0, 8);

/**
 * For parcels booked in the courier's own app (Steadfast pick-n-drop and the like): put the
 * consignment ID on the lead so it counts in the money tab. Also the parcel's charge and what the
 * shop paid its supplier, so the profit is right.
 */
export function ParcelMoneyDialog({ lead, provider, onClose, onDone }: { lead: LeadView; provider: string | null; onClose: () => void; onDone: (lead: LeadView) => void }) {
  const { tr, message } = useI18n();
  const linked = Boolean(lead.courierConsignmentId);
  const c = courierLabel(provider);
  const [consignmentId, setConsignmentId] = useState("");
  const [cod, setCod] = useState(String(leadCod(lead)));
  const [charge, setCharge] = useState(lead.courierCharge === null || lead.courierCharge === undefined ? "" : String(lead.courierCharge));
  const [supplier, setSupplier] = useState(lead.supplierCost === null || lead.supplierCost === undefined ? "" : String(lead.supplierCost));
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function post(body: Record<string, unknown>): Promise<LeadView> {
    const result = await api<{ lead: LeadView }>(`/api/dashboard/leads/${lead.id}/parcel`, { method: "POST", body: JSON.stringify(body) });
    return result.lead;
  }

  async function save() {
    setPending(true);
    setError("");
    try {
      let next = lead;
      if (!linked) {
        next = await post({ action: "link", consignmentId, cod: cod === "" ? undefined : Number(cod), charge: charge === "" ? null : Number(charge) });
      } else if ((charge === "" ? null : Number(charge)) !== (lead.courierCharge ?? null)) {
        next = await post({ action: "charge", charge: charge === "" ? null : Number(charge) });
      }
      if ((supplier === "" ? null : Number(supplier)) !== (lead.supplierCost ?? null)) {
        next = await post({ action: "supplier", supplierCost: supplier === "" ? null : Number(supplier) });
      }
      onDone(next);
      onClose();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "সেভ করা যায়নি।");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-3 sm:items-center" onClick={onClose}>
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby="parcel-money-title"
        className={`${panel} max-h-[92vh] w-full max-w-lg overflow-y-auto p-5`}
        onClick={(event) => event.stopPropagation()}
        onSubmit={(event) => {
          event.preventDefault();
          void save();
        }}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="parcel-money-title" className="text-lg font-semibold text-white">
              {linked ? tr("পার্সেলের খরচ", "Parcel costs") : tr(`${c}-এ নিজে বুক করা পার্সেল যুক্ত করুন`, `Add a parcel you booked in ${c}`)}
            </h2>
            <p className="mt-1 text-sm leading-6 text-[#94A3B8]">
              {linked
                ? tr("চার্জ আর সাপ্লায়ারের দাম লিখলে এই অর্ডারের লাভ ঠিকঠাক আসবে।", "With the charge and the supplier price, this order's profit comes out right.")
                : tr(
                    `${c}-এর অ্যাপ থেকে (যেমন পিক অ্যান্ড ড্রপ) বুক করে থাকলে কনসাইনমেন্ট আইডিটা বসান। তারপর ডেলিভারির খবর আর COD-এর টাকা নিজে থেকেই হিসাবে আসবে।`,
                    `Booked it in the ${c} app (e.g. pick and drop)? Enter the consignment ID. Delivery news and the COD money then come into the books by themselves.`,
                  )}
            </p>
          </div>
          <button type="button" className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/10 text-[#94A3B8]" onClick={onClose} aria-label={tr("বন্ধ করুন", "Close")}>
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-4 grid gap-3">
          {!linked ? (
            <>
              <label className="grid gap-1 text-sm font-semibold text-white">
                {tr("কনসাইনমেন্ট আইডি", "Consignment ID")}
                <input className={`${darkField} font-numeric`} value={consignmentId} maxLength={40} onChange={(event) => setConsignmentId(event.target.value.replace(/\s+/g, ""))} placeholder="131822154" autoFocus />
              </label>
              <label className="grid gap-1 text-sm font-semibold text-white">
                {tr("কাস্টমারের কাছ থেকে আদায় (COD, ৳)", "Collect from customer (COD, ৳)")}
                <input className={`${darkField} font-numeric`} inputMode="numeric" value={cod} onChange={(event) => setCod(digits(event.target.value))} />
              </label>
            </>
          ) : null}
          <label className="grid gap-1 text-sm font-semibold text-white">
            {tr("কুরিয়ার চার্জ (৳, ঐচ্ছিক)", "Courier charge (৳, optional)")}
            <input className={`${darkField} font-numeric`} inputMode="numeric" value={charge} onChange={(event) => setCharge(digits(event.target.value))} placeholder={tr("যেমন: ৯৫", "e.g. 95")} />
            <span className="text-xs font-normal leading-5 text-[#94A3B8]">
              {tr("কুরিয়ার নিজে চার্জ পাঠালে (Webhook) সেটাই বসবে। খালি রাখলে আপনার সেট করা ঢাকা/ঢাকার বাইরের চার্জ ধরা হবে।", "If the courier sends the charge itself (webhook), that is used. Left empty, your usual Dhaka/outside charge is used.")}
            </span>
          </label>
          <label className="grid gap-1 text-sm font-semibold text-white">
            {tr("সাপ্লায়ারকে কত দিলেন (৳, ঐচ্ছিক)", "Paid to supplier (৳, optional)")}
            <input className={`${darkField} font-numeric`} inputMode="numeric" value={supplier} onChange={(event) => setSupplier(digits(event.target.value))} placeholder={tr("যেমন: ৯০০", "e.g. 900")} />
            <span className="text-xs font-normal leading-5 text-[#94A3B8]">
              {tr("লিখলে লাভের হিসাবে এই অর্ডারের পণ্যের খরচ হিসেবে এটাই ধরা হবে, % নয়।", "If set, profit uses this as the order's product cost instead of the %.")}
            </span>
          </label>
        </div>

        {error ? (
          <p role="alert" className="mt-4 rounded-2xl border border-[#EF4444]/30 bg-[#EF4444]/10 px-4 py-3 text-sm leading-6 text-[#FCA5A5]">
            {message(error)}
          </p>
        ) : null}

        <div className="mt-4 grid gap-2 sm:grid-cols-2">
          <button type="submit" className="glow-btn gap-1.5" disabled={pending || (!linked && consignmentId.length < 4)}>
            {!linked ? <Link2 className="h-4 w-4" aria-hidden="true" /> : null}
            {pending ? tr("সেভ হচ্ছে…", "Saving…") : linked ? tr("সেভ করুন", "Save") : tr("পার্সেল যুক্ত করুন", "Add parcel")}
          </button>
          <button type="button" className="min-h-11 rounded-full border border-white/10 px-4 text-sm font-semibold text-white" onClick={onClose}>
            {tr("বাতিল", "Cancel")}
          </button>
        </div>
      </form>
    </div>
  );
}
