"use client";

import { AddressHelp } from "@/components/address-help";
import { bnNum, discountPercent, imageUrl, qtyDiscount, taka, type LandingContent } from "@/lib/landing/content";
import { normalizeBdPhone } from "@/lib/phone";
import { CheckCircle2, Lock, Minus, Phone, Plus, ShieldCheck } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { adClickForOrder, rememberAdClick } from "@/lib/ad-click";

type Pick = { qty: number; option: string; on: boolean };
type Risk = {
  ok?: boolean;
  code?: string;
  message?: string;
  needsTrx?: boolean;
  advanceRequired?: number;
  fullPrepay?: boolean;
  bkashNumber?: string | null;
  nagadNumber?: string | null;
  payMode?: "send_money" | "payment";
  leadId?: string;
};

declare global {
  interface Window {
    fbq?: (...args: unknown[]) => void;
  }
}

const t = (bn: string) => bn;

function track(event: string, data?: Record<string, unknown>) {
  try {
    // With delivered-only Purchase on (Conversions API), the browser reports the order as a Lead.
    const capi = (window as { __srCapi?: boolean }).__srCapi;
    window.fbq?.("track", event === "Purchase" && capi ? "Lead" : event, data);
  } catch {
    // pixel is optional
  }
}

/**
 * The order form at the bottom of every landing page. It looks at each design through CSS variables
 * (--lp-p, --lp-a, --lp-ink, --lp-card, --lp-line, --lp-muted, --lp-field), so one form fits all designs.
 */
export function OrderBox({
  pageId,
  design,
  content,
  stock,
  preview,
}: {
  pageId: string;
  design: string;
  content: LandingContent;
  stock: Record<string, number>;
  preview: boolean;
}) {
  const products = content.products.filter((p) => p.price > 0);
  const [picks, setPicks] = useState<Record<string, Pick>>(() =>
    Object.fromEntries(products.map((p, i) => [p.id, { qty: 1, option: p.options.length === 1 ? p.options[0] : "", on: i === 0 }])),
  );
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [note, setNote] = useState("");
  const [area, setArea] = useState<"inside" | "outside">("inside");
  const [risk, setRisk] = useState<Risk | null>(null);
  const [trx, setTrx] = useState("");
  const [otpNote, setOtpNote] = useState("");
  const [otp, setOtp] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [done, setDone] = useState<{ total: number } | null>(null);
  const leadId = useRef("");
  const finished = useRef(false);
  const started = useRef(false);

  // Product buttons elsewhere on the page ("এটা নেব") pick a product here.
  useEffect(() => rememberAdClick(), []);
  useEffect(() => {
    const onPick = (event: Event) => {
      const id = (event as CustomEvent<string>).detail;
      setPicks((prev) => {
        if (!prev[id]) return prev;
        const next: Record<string, Pick> = {};
        for (const [key, value] of Object.entries(prev)) {
          next[key] = content.pick === "one" ? { ...value, on: key === id } : key === id ? { ...value, on: true } : value;
        }
        return next;
      });
    };
    window.addEventListener("lp-pick", onPick);
    return () => window.removeEventListener("lp-pick", onPick);
  }, [content.pick]);

  useEffect(() => {
    const left = (event: Event) => {
      if (event.type === "visibilitychange" && document.visibilityState !== "hidden") return;
      if (!leadId.current || finished.current) return;
      const data = new Blob([JSON.stringify({ leadId: leadId.current })], { type: "application/json" });
      navigator.sendBeacon?.(`/api/public/landing/${pageId}/left`, data);
    };
    document.addEventListener("visibilitychange", left);
    window.addEventListener("pagehide", left);
    return () => {
      document.removeEventListener("visibilitychange", left);
      window.removeEventListener("pagehide", left);
    };
  }, [pageId]);

  const items = useMemo(
    () =>
      products
        .filter((p) => picks[p.id]?.on)
        .map((p) => ({ id: p.id, qty: picks[p.id].qty, option: picks[p.id].option, price: p.price, name: p.name })),
    [products, picks],
  );
  const subtotal = items.reduce((s, i) => s + i.price * i.qty, 0);
  const pieces = items.reduce((n, i) => n + i.qty, 0);
  const discount = qtyDiscount(content, pieces, subtotal);
  const nextOffer = (content.qtyOffers ?? []).find((o) => o.qty > pieces && o.off > discount);
  const free = content.freeDeliveryFrom > 0 && subtotal - discount >= content.freeDeliveryFrom;
  const delivery = free ? 0 : area === "inside" ? content.deliveryInside : content.deliveryOutside;
  const total = subtotal - discount + delivery;

  function setPick(id: string, patch: Partial<Pick>) {
    setPicks((prev) => {
      const next = { ...prev };
      if (content.pick === "one" && patch.on) for (const key of Object.keys(next)) next[key] = { ...next[key], on: false };
      next[id] = { ...next[id], ...patch };
      return next;
    });
  }

  function body(extra: Record<string, unknown> = {}) {
    return JSON.stringify({ name, phone, address, note, area, design, items: items.map(({ id, qty, option }) => ({ id, qty, option })), ad: adClickForOrder(), ...extra });
  }

  async function checkPhone(value: string) {
    if (preview || !normalizeBdPhone(value).ok) return;
    try {
      const response = await fetch(`/api/public/landing/${pageId}/check`, { method: "POST", headers: { "Content-Type": "application/json" }, body: body({ phone: value }) });
      const data = (await response.json().catch(() => null)) as Risk | null;
      if (!data) return;
      if (data.leadId) leadId.current = data.leadId;
      setRisk(data);
    } catch {
      // the order itself checks again
    }
  }

  function onStart() {
    if (started.current) return;
    started.current = true;
    track("InitiateCheckout", { value: total, currency: "BDT" });
  }

  async function submit(event?: FormEvent) {
    event?.preventDefault();
    setError("");
    if (preview) {
      setError("এটা প্রিভিউ। পেজ চালু করলে ক্রেতারা অর্ডার করতে পারবেন।");
      return;
    }
    if (!items.length) return setError("একটা পণ্য বেছে নিন।");
    const missing = items.find((i) => products.find((p) => p.id === i.id)?.options.length && !i.option);
    if (missing) return setError(`${missing.name}: সাইজ/রং বেছে নিন।`);
    setPending(true);
    try {
      const response = await fetch(`/api/public/landing/${pageId}/order`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: body({ trxId: trx || undefined, otpCode: otpNote ? otp : undefined }),
      });
      const data = (await response.json().catch(() => null)) as (Risk & { error?: string; total?: number; sent?: boolean }) | null;
      if (response.status === 422 && data?.code === "otp_required") {
        setOtpNote(data.message ?? "");
        return;
      }
      if (response.status === 422 && data?.code === "advance_required") {
        setRisk(data);
        setError("অর্ডার কনফার্ম করতে নিচে অগ্রিম টাকা পাঠিয়ে TrxID দিন।");
        return;
      }
      if (!response.ok || !data?.ok) throw new Error(data?.error || data?.message || "অর্ডার নেওয়া যায়নি। আবার চেষ্টা করুন।");
      finished.current = true;
      track("Purchase", { value: data.total ?? total, currency: "BDT", content_type: "product", num_items: items.length });
      setDone({ total: data.total ?? total });
      setTimeout(() => document.getElementById("order")?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "অর্ডার নেওয়া যায়নি।");
    } finally {
      setPending(false);
    }
  }

  const field =
    "w-full rounded-[var(--lp-radius,10px)] border border-[var(--lp-line)] bg-[var(--lp-field)] px-3.5 py-3 text-[16px] text-[var(--lp-ink)] outline-none placeholder:text-[var(--lp-muted)] focus:border-[var(--lp-p)] focus:ring-2 focus:ring-[color-mix(in_srgb,var(--lp-p)_25%,transparent)]";

  if (done) {
    return (
      <div className="rounded-[var(--lp-radius,14px)] border border-[var(--lp-line)] bg-[var(--lp-card)] p-6 text-center text-[var(--lp-ink)]">
        <CheckCircle2 className="mx-auto h-14 w-14 text-[#16A34A]" aria-hidden />
        <h3 className="mt-3 text-2xl font-bold">{t("ধন্যবাদ! আপনার অর্ডার হয়েছে")}</h3>
        <p className="mt-2 text-[var(--lp-muted)]">{t("শীঘ্রই আমরা ফোন করে অর্ডার কনফার্ম করব। ফোনটা কাছে রাখুন।")}</p>
        <div className="mx-auto mt-5 max-w-sm space-y-1.5 rounded-lg bg-[var(--lp-field)] p-4 text-left text-[15px]">
          {items.map((i) => (
            <div key={i.id} className="flex justify-between gap-3">
              <span>
                {i.name}
                {i.option ? ` (${i.option})` : ""} × {i.qty}
              </span>
              <span>{taka(i.price * i.qty)}</span>
            </div>
          ))}
          <div className="flex justify-between border-t border-[var(--lp-line)] pt-1.5 font-bold">
            <span>{t("হাতে পেয়ে দেবেন")}</span>
            <span>{taka(done.total)}</span>
          </div>
        </div>
        {content.phone ? (
          <a href={`tel:${content.phone}`} className="mt-4 inline-flex items-center gap-2 text-[15px] font-semibold text-[var(--lp-p)]">
            <Phone className="h-4 w-4" aria-hidden /> {t("কোনো প্রশ্ন থাকলে কল করুন")} {content.phone}
          </a>
        ) : null}
      </div>
    );
  }

  const showAdvance = risk?.needsTrx || risk?.code === "advance_required";

  return (
    <form onSubmit={submit} onFocusCapture={onStart} className="grid gap-5 text-[var(--lp-ink)] md:grid-cols-2 md:gap-x-8">
      <fieldset className="space-y-2.5 md:col-span-2">
          <legend className="mb-2 text-[17px] font-bold">{products.length > 1 ? (content.pick === "many" ? t("পণ্য বেছে নিন (একাধিক নেওয়া যাবে)") : t("পণ্য বেছে নিন")) : t("পণ্য")}</legend>
          {products.map((p) => {
            const pick = picks[p.id];
            const left = stock[p.id];
            const out = left !== undefined && left <= 0;
            const off = discountPercent(p.price, p.oldPrice);
            return (
              <div
                key={p.id}
                className={`rounded-[var(--lp-radius,10px)] border p-3 transition ${pick?.on && !out ? "border-[var(--lp-p)] bg-[color-mix(in_srgb,var(--lp-p)_6%,var(--lp-card))]" : "border-[var(--lp-line)] bg-[var(--lp-card)]"} ${out ? "opacity-55" : ""}`}
              >
                <label className="flex cursor-pointer items-center gap-3">
                  <input
                    type={content.pick === "one" ? "radio" : "checkbox"}
                    name="product"
                    checked={Boolean(pick?.on) && !out}
                    disabled={out}
                    onChange={(e) => setPick(p.id, { on: content.pick === "one" ? true : e.target.checked })}
                    className="h-5 w-5 shrink-0 accent-[var(--lp-p)]"
                  />
                  {p.image ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={imageUrl(p.image)} alt="" className="h-14 w-14 shrink-0 rounded-md object-cover" />
                  ) : null}
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold leading-snug">{p.name}</span>
                    <span className="mt-0.5 flex flex-wrap items-baseline gap-x-2 text-[15px]">
                      <b className="text-[var(--lp-p)]">{taka(p.price)}</b>
                      {p.oldPrice > p.price ? <s className="text-[var(--lp-muted)]">{taka(p.oldPrice)}</s> : null}
                      {off ? <span className="text-xs font-semibold text-[#DC2626]">{bnNum(off)}% ছাড়</span> : null}
                      {out ? <span className="text-xs font-semibold text-[#DC2626]">{t("স্টক শেষ")}</span> : left !== undefined && left <= 5 ? <span className="text-xs font-semibold text-[#B45309]">মাত্র {bnNum(left)}টা বাকি</span> : null}
                    </span>
                  </span>
                </label>
                {pick?.on && !out ? (
                  <div className="mt-3 flex flex-wrap items-center gap-2 pl-8">
                    {p.options.length > 1
                      ? p.options.map((o) => (
                          <button
                            type="button"
                            key={o}
                            onClick={() => setPick(p.id, { option: o })}
                            className={`min-w-11 rounded-md border px-3 py-1.5 text-sm font-semibold ${pick.option === o ? "border-[var(--lp-p)] bg-[var(--lp-p)] text-[var(--lp-on-p,#fff)]" : "border-[var(--lp-line)] bg-[var(--lp-field)]"}`}
                          >
                            {o}
                          </button>
                        ))
                      : null}
                    <span className="ml-auto inline-flex items-center rounded-md border border-[var(--lp-line)] bg-[var(--lp-field)]">
                      <button type="button" aria-label="কম" className="p-2" onClick={() => setPick(p.id, { qty: Math.max(1, pick.qty - 1) })}>
                        <Minus className="h-4 w-4" />
                      </button>
                      <span className="w-8 text-center font-semibold">{bnNum(pick.qty)}</span>
                      <button type="button" aria-label="বেশি" className="p-2" onClick={() => setPick(p.id, { qty: Math.min(left ?? 20, 20, pick.qty + 1) })}>
                        <Plus className="h-4 w-4" />
                      </button>
                    </span>
                  </div>
                ) : null}
              </div>
            );
          })}
      </fieldset>

      <div className="space-y-3">
        <p className="text-[17px] font-bold">{t("আপনার তথ্য দিন")}</p>
        <label className="block">
          <span className="mb-1 block text-sm font-semibold">{t("আপনার নাম")}</span>
          <input className={field} value={name} onChange={(e) => setName(e.target.value)} required autoComplete="name" placeholder="যেমন: রাকিব হাসান" />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm font-semibold">{t("মোবাইল নম্বর")}</span>
          <input
            className={field}
            value={phone}
            inputMode="tel"
            autoComplete="tel"
            required
            placeholder="০১XXXXXXXXX"
            onChange={(e) => {
              setPhone(e.target.value);
              if (normalizeBdPhone(e.target.value).ok) void checkPhone(e.target.value);
            }}
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm font-semibold">{t("পুরো ঠিকানা")}</span>
          <textarea
            className={`${field} min-h-[84px]`}
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            required
            placeholder="বাসা/রোড, এলাকা, থানা, জেলা"
          />
          <AddressHelp address={address} onPick={setAddress} onDistrict={(d) => setArea(d === "Dhaka" ? "inside" : "outside")} t={(bn) => bn} />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm font-semibold">
            {t("নোট")} <span className="font-normal text-[var(--lp-muted)]">{t("(না দিলেও চলবে)")}</span>
          </span>
          <input className={field} value={note} onChange={(e) => setNote(e.target.value)} placeholder="যেমন: বিকেলে ডেলিভারি দিলে ভালো হয়" />
        </label>

      </div>

      <div className="space-y-3 md:self-start">
        <p className="text-[17px] font-bold">{t("আপনার অর্ডার")}</p>
        <div className="rounded-[var(--lp-radius,10px)] border border-[var(--lp-line)] bg-[var(--lp-card)] p-4 text-[15px]">
          <p className="mb-2 font-bold">{t("ডেলিভারি এলাকা")}</p>
          <div className="grid grid-cols-2 gap-2">
            {(["inside", "outside"] as const).map((a) => (
              <label
                key={a}
                className={`flex cursor-pointer items-center gap-2 rounded-md border px-3 py-2.5 ${area === a ? "border-[var(--lp-p)] bg-[color-mix(in_srgb,var(--lp-p)_6%,var(--lp-card))]" : "border-[var(--lp-line)]"}`}
              >
                <input type="radio" name="area" checked={area === a} onChange={() => setArea(a)} className="accent-[var(--lp-p)]" />
                <span className="leading-tight">
                  {a === "inside" ? t("ঢাকার ভেতরে") : t("ঢাকার বাইরে")}
                  <span className="block text-xs text-[var(--lp-muted)]">{free ? t("ফ্রি ডেলিভারি") : taka(a === "inside" ? content.deliveryInside : content.deliveryOutside)}</span>
                </span>
              </label>
            ))}
          </div>
          <dl className="mt-4 space-y-1.5">
            <div className="flex justify-between">
              <dt className="text-[var(--lp-muted)]">{t("পণ্যের দাম")}</dt>
              <dd>{taka(subtotal)}</dd>
            </div>
            {discount ? (
              <div className="flex justify-between text-[#047857]">
                <dt>{t("অফারে ছাড়")}</dt>
                <dd>−{taka(discount)}</dd>
              </div>
            ) : null}
            <div className="flex justify-between">
              <dt className="text-[var(--lp-muted)]">{t("ডেলিভারি চার্জ")}</dt>
              <dd>{free ? t("ফ্রি") : taka(delivery)}</dd>
            </div>
            <div className="flex justify-between border-t border-[var(--lp-line)] pt-2 text-lg font-bold">
              <dt>{t("মোট")}</dt>
              <dd className="text-[var(--lp-p)]">{taka(total)}</dd>
            </div>
          </dl>
          {nextOffer ? (
            <p className="mt-2 rounded-md bg-[#ECFDF5] px-2.5 py-1.5 text-xs font-semibold text-[#047857]">
              {t("অফার:")} {bnNum(nextOffer.qty)}টা নিলে {taka(nextOffer.off)} ছাড়
            </p>
          ) : null}
          {content.freeDeliveryFrom > 0 && !free ? (
            <p className="mt-2 text-xs text-[var(--lp-muted)]">{taka(content.freeDeliveryFrom)} বা বেশি কিনলে ডেলিভারি ফ্রি</p>
          ) : null}
        </div>
        {risk?.code === "blocked" ? <p className="rounded-md bg-[#FEE2E2] p-3 text-sm text-[#991B1B]">{risk.message}</p> : null}

        {showAdvance ? (
          <div className="rounded-md border border-[#F59E0B] bg-[#FFFBEB] p-3 text-sm text-[#78350F]">
            <p className="font-semibold">
              {risk?.fullPrepay ? `অর্ডার কনফার্ম করতে পুরো ${taka(risk?.advanceRequired ?? 0)} অগ্রিম দিন` : `অর্ডার কনফার্ম করতে ডেলিভারি চার্জ ${taka(risk?.advanceRequired ?? 0)} অগ্রিম দিন`}
            </p>
            <p className="mt-1">
              {risk?.fullPrepay
                ? "এই নম্বরে আগের অনেক পার্সেল ডেলিভারি নেওয়া হয়নি, তাই পুরো টাকা অগ্রিম নিচ্ছি।"
                : "এই নম্বরে আগের কিছু পার্সেল ডেলিভারি নেওয়া হয়নি, তাই ডেলিভারি চার্জ অগ্রিম নিচ্ছি। এই টাকা মোট দাম থেকে বাদ যাবে, বাকিটা পণ্য হাতে পেয়ে দেবেন।"}
            </p>
            <p className="mt-1">
              {risk?.bkashNumber ? `বিকাশ (${risk?.payMode === "payment" ? "Payment" : "Send Money"}): ${risk.bkashNumber}` : ""}
              {risk?.bkashNumber && risk?.nagadNumber ? " · " : ""}
              {risk?.nagadNumber ? `নগদ (${risk?.payMode === "payment" ? "Payment" : "Send Money"}): ${risk.nagadNumber}` : ""}
            </p>
            <input className={`${field} mt-2 bg-white`} value={trx} onChange={(e) => setTrx(e.target.value)} placeholder="টাকা পাঠানোর পর TrxID লিখুন" />
          </div>
        ) : null}

        {otpNote ? (
          <div className="rounded-md border border-[var(--lp-line)] bg-[var(--lp-field)] p-3 text-sm">
            <p>{otpNote}</p>
            <input className={`${field} mt-2 tracking-[0.3em]`} value={otp} onChange={(e) => setOtp(e.target.value)} inputMode="numeric" maxLength={6} placeholder="৬ সংখ্যার কোড" />
          </div>
        ) : null}

        {error ? <p className="rounded-md bg-[#FEE2E2] p-3 text-sm text-[#991B1B]">{error}</p> : null}

        <button
          type="submit"
          disabled={pending || risk?.code === "blocked"}
          className="flex w-full items-center justify-center gap-2 rounded-[var(--lp-radius,10px)] bg-[var(--lp-btn,var(--lp-p))] px-5 py-4 text-lg font-bold text-[var(--lp-on-btn,#fff)] shadow-[0_6px_0_-1px_color-mix(in_srgb,var(--lp-btn,var(--lp-p))_55%,#000)] transition active:translate-y-0.5 disabled:opacity-60"
        >
          <Lock className="h-5 w-5" aria-hidden />
          {pending ? t("অর্ডার হচ্ছে…") : otpNote ? t("কোড দিয়ে অর্ডার করুন") : `${t("অর্ডার কনফার্ম করুন")} ${taka(total)}`}
        </button>
        {!showAdvance ? (
          <p className="flex items-center justify-center gap-1.5 text-center text-sm text-[var(--lp-muted)]">
            <ShieldCheck className="h-4 w-4" aria-hidden /> {t("কোনো অগ্রিম টাকা লাগবে না — পণ্য হাতে পেয়ে দাম দিন")}
          </p>
        ) : null}
      </div>
    </form>
  );
}
