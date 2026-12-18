"use client";

import { api } from "@/lib/api-client";
import { normalizeBdPhone } from "@/lib/phone";
import type { CustomerRisk, PublicStore } from "@/lib/view-types";
import { card, primaryBtn, textField } from "@/lib/ui";
import { useState, type FormEvent } from "react";

type Phase = "form" | "success";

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

  const advance = isDhaka ? store.dhakaAdvance : store.outsideDhakaAdvance;
  const showAdvance = risk?.codDecision === "partial_cod" || risk?.code === "advance_required";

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
    setError("");
    setPending(true);
    try {
      await api(`/api/public/order/${store.slug}`, {
        method: "POST",
        body: JSON.stringify({
          name,
          phone,
          isDhaka,
          address,
          product,
          price,
          trxId,
        }),
      });
      setPhase("success");
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : "অর্ডার সেভ করা যায়নি।";
      setError(message);
      if (message.includes("অগ্রিম") || message.includes("TrxID")) {
        setRisk((current) => ({
          ...current,
          ok: true,
          codDecision: "partial_cod",
          advanceRequired: advance,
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
      <section className={`${card} p-5`}>
        <h2 className="text-2xl font-semibold text-ink">অর্ডার সেভ হয়েছে</h2>
        <p className="mt-3 text-base leading-7 text-muted">
          {store.name} শীঘ্রই আপনার সাথে যোগাযোগ করবে। এই পেজে কোনো নমুনা ডেটা দেখানো হয় না।
        </p>
      </section>
    );
  }

  return (
    <form className={`${card} grid gap-4 p-5`} onSubmit={onSubmit}>
      <label className="grid gap-1.5 text-sm font-medium text-ink">
        নাম
        <input className={textField} required value={name} onChange={(event) => setName(event.target.value)} />
      </label>
      <label className="grid gap-1.5 text-sm font-medium text-ink">
        ফোন
        <input
          className={textField}
          required
          inputMode="tel"
          placeholder="০১৭… বা 017…"
          value={phone}
          onChange={(event) => setPhone(event.target.value)}
          onBlur={() => void checkRisk()}
        />
      </label>
      <fieldset className="grid gap-2">
        <legend className="text-sm font-medium text-ink">এলাকা</legend>
        <label className="flex min-h-11 items-center gap-2 text-sm">
          <input type="radio" name="area" checked={isDhaka} onChange={() => setIsDhaka(true)} />
          ঢাকার ভেতরে
        </label>
        <label className="flex min-h-11 items-center gap-2 text-sm">
          <input type="radio" name="area" checked={!isDhaka} onChange={() => setIsDhaka(false)} />
          ঢাকার বাইরে
        </label>
      </fieldset>
      <label className="grid gap-1.5 text-sm font-medium text-ink">
        ঠিকানা
        <textarea className={`${textField} min-h-24 py-3`} required value={address} onChange={(event) => setAddress(event.target.value)} />
      </label>
      <label className="grid gap-1.5 text-sm font-medium text-ink">
        পণ্য
        <input className={textField} required value={product} onChange={(event) => setProduct(event.target.value)} />
      </label>
      <label className="grid gap-1.5 text-sm font-medium text-ink">
        দাম (৳)
        <input className={textField} required inputMode="numeric" value={price} onChange={(event) => setPrice(event.target.value)} />
      </label>

      {checking ? <p className="text-sm text-muted">নম্বর যাচাই হচ্ছে…</p> : null}
      {risk?.code === "blocked" ? <p className="text-sm leading-6 text-danger">{risk.message}</p> : null}
      {risk && risk.code !== "blocked" && risk.courier ? (
        <p className="rounded-xl bg-ivory px-3 py-2 text-sm leading-6 text-ink">
          {risk.courier.label}
          {risk.courier.successRatio === null ? " — এখনো যাচাই করা রেশিও নেই।" : ` — ${risk.courier.successRatio}%`}
        </p>
      ) : null}
      {risk?.duplicateWarning ? (
        <p className="text-sm leading-6 text-amber">এই নম্বর থেকে গত ৩০ মিনিটে আরেকটি লিড এসেছে।</p>
      ) : null}
      {showAdvance ? (
        <div className="rounded-2xl border border-amber/30 bg-amber/10 p-4">
          <p className="text-sm font-semibold text-ink">ডেলিভারি অগ্রিম ৳{risk?.advanceRequired || advance}</p>
          <p className="mt-1 text-sm leading-6 text-muted">bKash বা Nagad-এ পাঠিয়ে TrxID দিন।</p>
          {store.bkashNumber ? <p className="mt-2 text-sm">bKash: <span className="font-numeric font-semibold">{store.bkashNumber}</span></p> : null}
          {store.nagadNumber ? <p className="text-sm">Nagad: <span className="font-numeric font-semibold">{store.nagadNumber}</span></p> : null}
          {!store.bkashNumber && !store.nagadNumber ? (
            <p className="mt-2 text-sm leading-6 text-muted">স্টোর এখনো bKash/Nagad নম্বর যোগ করেনি।</p>
          ) : (
            <label className="mt-3 grid gap-1.5 text-sm font-medium text-ink">
              TrxID
              <input className={textField} value={trxId} onChange={(event) => setTrxId(event.target.value)} />
            </label>
          )}
        </div>
      ) : null}
      {risk?.codDecision === "full_cod" ? (
        <p className="rounded-xl border border-safe/30 bg-safe/10 px-3 py-2 text-sm leading-6 text-ink">
          এই নম্বরে সম্পূর্ণ ক্যাশ অন ডেলিভারি (COD) প্রযোজ্য।
        </p>
      ) : null}
      {error ? <p className="text-sm leading-6 text-danger">{error}</p> : null}
      <button className={primaryBtn} type="submit" disabled={pending || risk?.code === "blocked"}>
        {pending ? "সেভ হচ্ছে…" : "অর্ডার নিশ্চিত করুন"}
      </button>
    </form>
  );
}
