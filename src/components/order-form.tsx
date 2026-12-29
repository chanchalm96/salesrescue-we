"use client";

import { AddressHelp } from "@/components/address-help";
import { localizeCourierLabel, translateMessage } from "@/components/dashboard/copy";
import { api } from "@/lib/api-client";
import { useSiteLocale } from "@/lib/site-prefs";
import { formatTaka } from "@/lib/format";
import { normalizeBdPhone } from "@/lib/phone";
import { card, textField } from "@/lib/ui";
import type { CustomerRisk, PublicStore } from "@/lib/view-types";
import { Check } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { adClickForOrder, rememberAdClick } from "@/lib/ad-click";

type Phase = "form" | "success";

type T = (bn: string, en: string) => string;

function trustPill(risk: CustomerRisk | null, checking: boolean, t: T): { label: string; className: string } | null {
  if (checking) return { label: t("যাচাই হচ্ছে…", "Checking…"), className: "bg-[#F3F1EA] text-muted" };
  if (!risk) return null;
  if (risk.code === "blocked") return { label: t("ব্লকড", "Blocked"), className: "bg-[#FDECEC] text-danger" };
  const source = risk.courier?.source;
  const ratio = risk.courier?.successRatio;
  if (source === "bdcourier" && typeof ratio === "number") {
    const tone = ratio >= 80 ? "bg-[#E7F6EF] text-[#065F46]" : ratio >= 50 ? "bg-[#FBF3E4] text-[#92400E]" : "bg-[#FDECEC] text-danger";
    return { label: t(`ট্রাস্ট ${ratio}%`, `Trust ${ratio}%`), className: tone };
  }
  if (source === "store_history" && typeof ratio === "number") {
    return { label: t(`স্টোর হিস্ট্রি ${ratio}%`, `Store history ${ratio}%`), className: "bg-[#F3F1EA] text-ink" };
  }
  return { label: t("আনভেরিফায়েড", "Unverified"), className: "bg-[#F3F1EA] text-muted" };
}

export function OrderForm({ store }: { store: PublicStore }) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [isDhaka, setIsDhaka] = useState(true);
  const [address, setAddress] = useState("");
  const [product, setProduct] = useState("");
  const [price, setPrice] = useState("");
  const [trxId, setTrxId] = useState("");
  const [risk, setRisk] = useState<CustomerRisk | null>(null);
  const [error, setError] = useState("");
  const [checking, setChecking] = useState(false);
  const [pending, setPending] = useState(false);
  const [phase, setPhase] = useState<Phase>("form");
  const [otpNote, setOtpNote] = useState("");
  const [otpCode, setOtpCode] = useState("");
  // The draft saved by the phone check; if the buyer leaves without finishing, the shop gets an alert.
  const draftLeadId = useRef("");
  const done = useRef(false);

  useEffect(() => rememberAdClick(), []);
  useEffect(() => {
    const left = (event: Event) => {
      if (event.type === "visibilitychange" && document.visibilityState !== "hidden") return;
      if (!draftLeadId.current || done.current) return;
      const data = new Blob([JSON.stringify({ leadId: draftLeadId.current })], { type: "application/json" });
      navigator.sendBeacon?.(`/api/public/order/${store.slug}/left`, data);
    };
    document.addEventListener("visibilitychange", left);
    window.addEventListener("pagehide", left);
    return () => {
      document.removeEventListener("visibilitychange", left);
      window.removeEventListener("pagehide", left);
    };
  }, [store.slug]);
  const locale = useSiteLocale();
  const t: T = (bn, en) => (locale === "en" ? en : bn);

  const advance = isDhaka ? store.dhakaAdvance : store.outsideDhakaAdvance;
  const showAdvance = risk?.codDecision === "partial_cod" || risk?.code === "advance_required";
  const pill = trustPill(risk, checking, t);

  async function checkRisk(nextPhone = phone) {
    const normalized = normalizeBdPhone(nextPhone);
    if (!normalized.ok) {
      setRisk(null);
      return;
    }
    setChecking(true);
    setError("");
    try {
      const result = await api<CustomerRisk>(`/api/public/risk-check/${store.slug}`, {
        method: "POST",
        body: JSON.stringify({
          phone: nextPhone,
          customerName: name,
          address,
          isDhaka,
          productSummary: product,
          cartValue: price,
        }),
      });
      setRisk(result);
      const id = (result as { leadId?: unknown }).leadId;
      if (typeof id === "string") draftLeadId.current = id;
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : "রিস্ক চেক করা যায়নি।";
      if (message.includes("অর্ডার নেওয়া যাচ্ছে না")) {
        setRisk({ ok: false, code: "blocked", message });
      } else {
        setError(message);
      }
    } finally {
      setChecking(false);
    }
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await submit(false);
  }

  async function submit(resend: boolean) {
    setError("");
    setPending(true);
    try {
      const response = await fetch(`/api/public/order/${store.slug}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          phone,
          isDhaka,
          address,
          product,
          price,
          trxId,
          otpCode: otpNote && !resend ? otpCode : undefined,
          ad: adClickForOrder(),
        }),
      });
      const data = (await response.json().catch(() => null)) as { code?: string; error?: string; message?: string } | null;
      if (response.status === 422 && data?.code === "otp_required") {
        setOtpNote(data.message ?? "");
        if (resend) setOtpCode("");
        return;
      }
      if (!response.ok || !data) throw new Error(data?.error || data?.message || "অর্ডার সেভ করা যায়নি।");
      done.current = true;
      try {
        const w = window as { fbq?: (...a: unknown[]) => void; __srCapi?: boolean };
        w.fbq?.("track", w.__srCapi ? "Lead" : "Purchase", { value: Number(price) || 0, currency: "BDT" });
      } catch {
        // pixel is optional
      }
      setPhase("success");
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : "অর্ডার সেভ করা যায়নি।";
      setError(message);
      if (message.includes("অগ্রিম") || message.includes("TrxID")) {
        setRisk((current) => ({
          ...current,
          ok: true,
          codDecision: "partial_cod",
          advanceRequired: Number(/৳(\d+)/.exec(message)?.[1]) || advance,
          fullPrepay: message.includes("পুরো"),
          needsTrx: Boolean(store.bkashNumber || store.nagadNumber),
          bkashNumber: store.bkashNumber,
          nagadNumber: store.nagadNumber,
          message,
        }));
      }
    } finally {
      setPending(false);
    }
  }

  if (phase === "success") {
    return (
      <section className={`${card} p-6 text-center`}>
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#E7F6EF] text-[#047857]">
          <Check className="h-6 w-6" aria-hidden="true" />
        </span>
        <h2 className="mt-4 text-2xl font-semibold text-ink">{t("অর্ডার সেভ হয়েছে", "Order saved")}</h2>
        <p className="mt-3 text-base leading-7 text-muted">{store.name} {t("শীঘ্রই আপনার সাথে যোগাযোগ করবে। এই পেজে কোনো নমুনা ডেটা দেখানো হয় না।", "will contact you soon. This page never shows sample data.")}</p>
      </section>
    );
  }

  return (
    <form className={`${card} grid gap-4 p-5 sm:p-6`} onSubmit={onSubmit}>
      <label className="grid gap-1.5 text-sm font-medium text-ink">
        {t("নাম", "Name")}
        <input className={textField} required value={name} onChange={(event) => setName(event.target.value)} />
      </label>
      <div>
        <label className="grid gap-1.5 text-sm font-medium text-ink" htmlFor="order-phone">
          {t("ফোন", "Phone")}
        </label>
        <input
          id="order-phone"
          className={`${textField} mt-1.5`}
          required
          inputMode="tel"
          placeholder={t("০১৭… বা 017…", "017…")}
          value={phone}
          onChange={(event) => {
            setPhone(event.target.value);
            setOtpNote("");
            setOtpCode("");
          }}
          onBlur={() => void checkRisk()}
        />
        {pill ? (
          <p className="mt-2" aria-live="polite">
            <span className={`inline-flex min-h-7 items-center rounded-full px-2.5 text-xs font-semibold ${pill.className}`}>{pill.label}</span>
          </p>
        ) : (
          <p className="mt-2 text-xs leading-5 text-muted">{t("ফোন লিখে বাইরে চাপুন — যাচাই স্ট্যাটাস এখানে আসবে।", "Enter the phone and tap outside — the check status appears here.")}</p>
        )}
      </div>
      <div>
        <p className="text-sm font-medium text-ink">{t("এলাকা", "Area")}</p>
        <div className="mt-1.5 grid grid-cols-2 gap-1 rounded-2xl bg-[#F3F1EA] p-1" role="group" aria-label={t("এলাকা", "Area")}>
          {(
            [
              [true, t("ঢাকার ভেতরে", "Inside Dhaka")],
              [false, t("ঢাকার বাইরে", "Outside Dhaka")],
            ] as [boolean, string][]
          ).map(([value, label]) => {
            const selected = isDhaka === value;
            return (
              <button
                key={String(value)}
                type="button"
                aria-pressed={selected}
                className={`min-h-12 rounded-xl text-sm font-semibold ${selected ? "bg-white text-ink shadow-[0_1px_2px_rgba(7,30,23,0.08)]" : "text-muted"}`}
                onClick={() => setIsDhaka(value)}
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>
      <label className="grid gap-1.5 text-sm font-medium text-ink">
        {t("ঠিকানা", "Address")}
        <textarea className={`${textField} min-h-24 py-3`} required value={address} onChange={(event) => setAddress(event.target.value)} />
      </label>
      <AddressHelp address={address} onPick={setAddress} onDistrict={(district) => setIsDhaka(district === "Dhaka")} t={t} />
      <label className="grid gap-1.5 text-sm font-medium text-ink">
        {t("পণ্য", "Product")}
        <input className={textField} required value={product} onChange={(event) => setProduct(event.target.value)} />
      </label>
      <label className="grid gap-1.5 text-sm font-medium text-ink">
        {t("দাম (৳)", "Price (৳)")}
        <input className={textField} required inputMode="numeric" value={price} onChange={(event) => setPrice(event.target.value)} />
      </label>

      {risk?.code === "blocked" ? <p className="rounded-2xl border border-[#F0C9C9] bg-[#FDECEC] px-3 py-2 text-sm leading-6 text-danger">{translateMessage(risk.message ?? "", locale)}</p> : null}
      {risk && risk.code !== "blocked" && risk.courier ? (
        <p className="rounded-xl bg-ivory px-3 py-2 text-sm leading-6 text-ink">
          {localizeCourierLabel(risk.courier.label, locale)}
          {risk.courier.successRatio === null ? t(" — এখনো যাচাই করা রেশিও নেই।", " — no verified ratio yet.") : ` — ${risk.courier.successRatio}%`}
        </p>
      ) : null}
      {risk?.duplicateWarning ? <p className="text-sm leading-6 text-amber">{t("এই নম্বর থেকে কিছুক্ষণ আগে আরেকটি লিড এসেছে।", "Another lead came from this number a short while ago.")}</p> : null}
      {showAdvance ? (
        <div className="overflow-hidden rounded-2xl bg-gradient-to-br from-[#E2136E] to-[#F6921E] p-4 text-white shadow-[0_16px_40px_rgba(226,19,110,0.28)]">
          <p className="text-xs font-semibold tracking-wide text-white/80">{t("আংশিক COD", "Partial COD")}</p>
          <p className="mt-1 text-sm font-medium">{risk?.fullPrepay ? t("পুরো টাকা অগ্রিম", "Full amount in advance") : t("ডেলিভারি অগ্রিম", "Delivery advance")}</p>
          <p className="mt-1 font-numeric text-4xl font-semibold tabular-nums">{formatTaka(risk?.advanceRequired || advance)}</p>
          <p className="mt-2 text-sm leading-6 text-white/90">
            {risk?.fullPrepay
              ? t("এই নম্বরে আগের অনেক পার্সেল ডেলিভারি নেওয়া হয়নি, তাই অর্ডারটি নিশ্চিত করতে পুরো টাকা অগ্রিম নিচ্ছি।", "Several earlier parcels to this number were not received, so we take the full amount in advance to confirm the order.")
              : t("এই নম্বরে আগের কিছু পার্সেল ডেলিভারি নেওয়া হয়নি, তাই ডেলিভারি চার্জ অগ্রিম নিচ্ছি। এই টাকা মোট দাম থেকে বাদ যাবে, বাকিটা পণ্য হাতে পেয়ে দেবেন।", "Some earlier parcels to this number were not received, so we take the delivery charge in advance. It is taken off the total; pay the rest when you get the product.")}{" "}
            {store.payMode === "payment"
              ? t("bKash বা Nagad অ্যাপের Payment অপশন দিয়ে পাঠিয়ে TrxID দিন।", "Send it with the Payment option in the bKash or Nagad app, then enter the TrxID.")
              : t("bKash বা Nagad অ্যাপের Send Money অপশন দিয়ে পাঠিয়ে TrxID দিন।", "Send it with the Send Money option in the bKash or Nagad app, then enter the TrxID.")}
          </p>
          <div className="mt-3 grid gap-2">
            {store.bkashNumber ? (
              <div className="rounded-xl bg-white px-3 py-2 text-[#9D0C4A]">
                <p className="text-[11px] font-semibold">bKash</p>
                <p className="font-numeric text-lg font-semibold tabular-nums">{store.bkashNumber}</p>
              </div>
            ) : null}
            {store.nagadNumber ? (
              <div className="rounded-xl bg-[#FFF6EB] px-3 py-2 text-[#8A4B08]">
                <p className="text-[11px] font-semibold">Nagad</p>
                <p className="font-numeric text-lg font-semibold tabular-nums">{store.nagadNumber}</p>
              </div>
            ) : null}
          </div>
          {!store.bkashNumber && !store.nagadNumber ? (
            <p className="mt-3 rounded-xl bg-black/15 px-3 py-2 text-sm leading-6">{t("স্টোর এখনো bKash/Nagad নম্বর যোগ করেনি।", "The store hasn't added a bKash/Nagad number yet.")}</p>
          ) : (
            <label className="mt-3 grid gap-1.5 text-sm font-medium">
              TrxID
              <input className={textField} value={trxId} onChange={(event) => setTrxId(event.target.value)} />
            </label>
          )}
        </div>
      ) : null}
      {risk?.codDecision === "full_cod" ? (
        <p className="rounded-xl border border-safe/30 bg-[#E7F6EF] px-3 py-2 text-sm leading-6 text-[#065F46]">
          {t("এই নম্বরে সম্পূর্ণ ক্যাশ অন ডেলিভারি (COD) প্রযোজ্য।", "Full cash on delivery (COD) applies to this number.")}
        </p>
      ) : null}
      {otpNote ? (
        <div className="rounded-2xl border border-[#0B3B2E]/20 bg-[#E7F6EF] p-4">
          <p className="text-sm font-semibold leading-6 text-[#065F46]">{translateMessage(otpNote, locale)}</p>
          <label className="mt-3 grid gap-1.5 text-sm font-medium text-ink">
            {t("SMS-এ আসা কোড", "Code from the SMS")}
            <input
              className={`${textField} font-numeric text-center text-xl tracking-[0.4em]`}
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              required
              value={otpCode}
              onChange={(event) => setOtpCode(event.target.value.replace(/\D/g, "").slice(0, 6))}
            />
          </label>
          <button type="button" className="mt-2 text-xs font-semibold text-[#065F46] underline underline-offset-2 disabled:opacity-50" disabled={pending} onClick={() => void submit(true)}>
            {t("কোড আসেনি? আবার পাঠান", "No code? Send again")}
          </button>
        </div>
      ) : null}
      {error ? <p className="text-sm leading-6 text-danger">{translateMessage(error, locale)}</p> : null}
      <button className="glow-btn w-full disabled:opacity-50" type="submit" disabled={pending || risk?.code === "blocked" || (Boolean(otpNote) && otpCode.length !== 6)}>
        {pending ? t("সেভ হচ্ছে…", "Saving…") : otpNote ? t("কোড দিয়ে অর্ডার নিশ্চিত করুন", "Confirm order with the code") : t("অর্ডার নিশ্চিত করুন", "Confirm order")}
      </button>
    </form>
  );
}
