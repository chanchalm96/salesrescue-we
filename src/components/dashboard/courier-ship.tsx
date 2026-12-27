"use client";

import { useI18n } from "@/components/dashboard/prefs";
import { darkField, panel } from "@/components/dashboard/theme";
import { AddressHelp } from "@/components/address-help";
import { api } from "@/lib/api-client";
import type { LeadView } from "@/lib/view-types";
import { Check, ExternalLink, Link2, Printer, Truck, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";

export const STEADFAST_COLOR = "#0F9D8A";
export const PATHAO_COLOR = "#E3194F";
/** Carrybee's yellow, darkened so white text on it stays readable. */
export const CARRYBEE_COLOR = "#A16207";

export function courierLabel(provider: string | null | undefined): string {
  return provider === "pathao" ? "Pathao" : provider === "carrybee" ? "Carrybee" : "Steadfast";
}

export function courierColor(provider: string | null | undefined): string {
  return provider === "pathao" ? PATHAO_COLOR : provider === "carrybee" ? CARRYBEE_COLOR : STEADFAST_COLOR;
}

type Tr = (bn: string, en: string) => string;

const GREEN = "bg-[#10B981]/15 text-[#34D399]";
const RED = "bg-[#EF4444]/15 text-[#FCA5A5]";
const AMBER = "bg-[#F59E0B]/15 text-[#FBBF24]";
const TEAL = "bg-[#0F9D8A]/20 text-[#5EEAD4]";

/** The chip on a lead for its parcel's courier status. */
export function courierStatusBadge(
  status: string | null | undefined,
  tr: Tr,
  provider?: string | null,
  returnStatus?: string | null,
): { label: string; className: string } {
  const c = courierLabel(provider);
  const label = (bn: string, en: string) => tr(bn.replace(/^Steadfast/, c), en.replace(/Steadfast/, c));
  // Steadfast tells how far a returned parcel has got; the end matters most: is it back with the shop?
  if (status === "cancelled" || status === "partial_delivered") {
    const partly = status === "partial_delivered";
    if (returnStatus?.endsWith("_return_received")) {
      return {
        label: partly ? label("Steadfast: আংশিক ডেলিভারি, বাকিটা ফেরত পেয়েছেন", "Steadfast: partly delivered, rest is back") : label("Steadfast: পার্সেল ফেরত পৌঁছেছে", "Steadfast: parcel is back"),
        className: partly ? AMBER : RED,
      };
    }
    if (partly && returnStatus?.includes("_return_")) {
      return { label: label("Steadfast: আংশিক ডেলিভারি, বাকিটা ফেরত আসছে", "Steadfast: partly delivered, rest coming back"), className: AMBER };
    }
    if (returnStatus?.endsWith("_return_rider_assigned")) {
      return { label: label("Steadfast: রাইডার ফেরত আনছে", "Steadfast: rider bringing it back"), className: RED };
    }
    if (returnStatus?.endsWith("_return_proccessing") || returnStatus?.endsWith("_return_processing")) {
      return { label: label("Steadfast: ফেরতের জন্য তৈরি হচ্ছে", "Steadfast: being readied for return"), className: RED };
    }
  }
  switch (status ?? "") {
    case "booking":
      return { label: tr("কুরিয়ারে যাচ্ছে…", "Booking…"), className: TEAL };
    case "sent_elsewhere":
      return { label: tr("আগেই কুরিয়ারে পাঠানো", "Already sent to courier"), className: TEAL };
    case "in_review":
      return { label: label("Steadfast: রিভিউতে", "Steadfast: in review"), className: TEAL };
    case "pending":
      return { label: label("Steadfast: পথে আছে", "Steadfast: on the way"), className: TEAL };
    case "hold":
      return { label: label("Steadfast: হোল্ডে", "Steadfast: on hold"), className: AMBER };
    case "delivered_approval_pending":
    case "delivered":
      return { label: label("Steadfast: ডেলিভারি হয়েছে", "Steadfast: delivered"), className: GREEN };
    case "partial_delivered_approval_pending":
    case "partial_delivered":
      return { label: label("Steadfast: আংশিক ডেলিভারি", "Steadfast: partly delivered"), className: AMBER };
    case "unknown_approval_pending":
    case "unknown":
      return { label: label("Steadfast: ডেলিভারি হয়নি, কল করুন", "Steadfast: not delivered, call"), className: AMBER };
    case "cancelled_approval_pending":
      return { label: label("Steadfast: ফেরত আসছে, কল করুন", "Steadfast: returning, call"), className: RED };
    case "cancelled":
      return { label: label("Steadfast: ফেরত/বাতিল", "Steadfast: returned"), className: RED };
    case "exceptional":
      return { label: label("Steadfast: হারিয়েছে বা নষ্ট, সাপোর্টে কথা বলুন", "Steadfast: lost or damaged, contact support"), className: RED };
    default:
      return { label: label("Steadfast-এ পাঠানো", "Sent to Steadfast"), className: TEAL };
  }
}

export function trackingUrl(code: string, provider?: string | null): string {
  if (provider === "pathao") return `https://merchant.pathao.com/tracking?consignment_id=${encodeURIComponent(code)}`;
  if (provider === "carrybee") return `https://carrybee.com/track?id=${encodeURIComponent(code)}`;
  return `https://steadfast.com.bd/t/${encodeURIComponent(code)}`;
}

type Place = { id: number; name: string };

/** Pathao only, optional: pick the city and zone yourself if Pathao can't read them from the address. */
function PathaoPlacePicker({
  cityId,
  zoneId,
  onChange,
  courier = "Pathao",
}: {
  cityId: number | null;
  zoneId: number | null;
  onChange: (city: number | null, zone: number | null) => void;
  courier?: string;
}) {
  const { tr, message } = useI18n();
  const [open, setOpen] = useState(false);
  const [cities, setCities] = useState<Place[] | null>(null);
  const [zoneList, setZoneList] = useState<{ city: number; places: Place[] } | null>(null);
  const zones = zoneList && zoneList.city === cityId ? zoneList.places : null;
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open || cities) return;
    api<{ places: Place[] }>("/api/dashboard/courier?places=1")
      .then((data) => setCities(data.places))
      .catch((caught) => setError(caught instanceof Error ? caught.message : "তালিকা আনা যায়নি।"));
  }, [open, cities]);

  useEffect(() => {
    if (!cityId) return;
    api<{ places: Place[] }>(`/api/dashboard/courier?places=1&city=${cityId}`)
      .then((data) => setZoneList({ city: cityId, places: data.places }))
      .catch((caught) => setError(caught instanceof Error ? caught.message : "তালিকা আনা যায়নি।"));
  }, [cityId]);

  if (!open) {
    return (
      <button type="button" className="w-fit text-left text-xs font-semibold text-[#5EEAD4] underline-offset-2 hover:underline" onClick={() => setOpen(true)}>
        {tr("শহর আর এলাকা নিজে বাছাই করুন (ঐচ্ছিক)", "Pick the city and zone yourself (optional)")}
      </button>
    );
  }
  return (
    <div className="grid gap-2 rounded-2xl border border-white/10 p-3">
      <p className="text-xs leading-5 text-[#94A3B8]">
        {tr(`না বাছলে ${courier} ঠিকানা দেখে নিজেই শহর-এলাকা ধরে নেয়। ভুল ধরলে এখানে বাছাই করুন।`, `If left empty, ${courier} reads the city and zone from the address. Pick them here if it gets them wrong.`)}
      </p>
      <label className="grid gap-1 text-sm font-semibold text-white">
        {tr("শহর/জেলা", "City/district")}
        <select className={darkField} value={cityId ?? ""} onChange={(event) => onChange(event.target.value ? Number(event.target.value) : null, null)}>
          <option value="">{cities ? tr("— ঠিকানা থেকে ধরে নিক —", "— read from the address —") : tr("আনা হচ্ছে…", "Loading…")}</option>
          {(cities ?? []).map((place) => (
            <option key={place.id} value={place.id}>
              {place.name}
            </option>
          ))}
        </select>
      </label>
      {cityId ? (
        <label className="grid gap-1 text-sm font-semibold text-white">
          {tr("এলাকা/থানা", "Zone/thana")}
          <select className={darkField} value={zoneId ?? ""} onChange={(event) => onChange(cityId, event.target.value ? Number(event.target.value) : null)}>
            <option value="">{zones ? tr("— বাছাই করুন —", "— choose —") : tr("আনা হচ্ছে…", "Loading…")}</option>
            {(zones ?? []).map((place) => (
              <option key={place.id} value={place.id}>
                {place.name}
              </option>
            ))}
          </select>
        </label>
      ) : null}
      {error ? <p className="text-xs text-[#FBBF24]">{message(error)}</p> : null}
    </div>
  );
}

/** What the rider collects: products + delivery − advance already paid. */
export function leadCod(lead: LeadView): number {
  const items = lead.cartItems ?? [];
  const itemsTotal = items.reduce((sum, item) => sum + item.price * item.qty, 0);
  const total = itemsTotal > 0 ? itemsTotal + (lead.shippingCost ?? 0) : lead.cartValue;
  const advance = lead.advanceTrxId && lead.advanceRequired > 0 ? lead.advanceRequired : 0;
  return Math.max(0, Math.round(total - advance));
}

/** "Send to courier": shows what the courier will get, lets the owner fix it, then books. */
export function CourierBookDialog({
  lead,
  provider,
  onClose,
  onDone,
}: {
  lead: LeadView;
  provider?: string | null;
  onClose: () => void;
  onDone: (lead: LeadView | null) => void;
}) {
  const c = courierLabel(provider);
  const [cityId, setCityId] = useState<number | null>(null);
  const [zoneId, setZoneId] = useState<number | null>(null);
  const { tr, taka, message } = useI18n();
  const [name, setName] = useState(lead.customerName ?? "");
  const [phone, setPhone] = useState(lead.phoneNormalized ?? lead.phoneRaw ?? "");
  const [address, setAddress] = useState(lead.address ?? "");
  const [cod, setCod] = useState(String(leadCod(lead)));
  const [note, setNote] = useState("");
  const [altPhone, setAltPhone] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(lead.courierError ?? "");
  const [booked, setBooked] = useState<LeadView | null>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const district = lead.district ?? "";
  const [areaStats, setAreaStats] = useState<{ provider: string; parcels: number; rate: number }[]>([]);

  useEffect(() => {
    if (!district) return;
    api<{ stats: { provider: string; parcels: number; rate: number }[] }>(`/api/dashboard/courier?district=${encodeURIComponent(district)}`)
      .then((data) => setAreaStats(data.stats))
      .catch(() => undefined);
  }, [district]);
  const mine = areaStats.find((s) => s.provider === (provider ?? "steadfast"));
  const better = areaStats.find((s) => s.provider !== (provider ?? "steadfast") && s.rate >= (mine?.rate ?? 0) + 10);
  const advance = lead.advanceTrxId && lead.advanceRequired > 0 ? lead.advanceRequired : 0;

  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  const addressShort = address.trim().length < 8;
  const placeCourier = provider === "pathao" || provider === "carrybee";
  const [found, setFound] = useState<{ city: Place; zone: Place | null; options?: Place[] } | null>(null);
  const [picked, setPicked] = useState(false);

  // Read the city and zone from the address (like the courier's own form), unless the owner picked them.
  useEffect(() => {
    if (!placeCourier || picked || address.trim().length < 4) return;
    const timer = setTimeout(() => {
      api<{ match: { city: Place; zone: Place | null; options?: Place[] } | null }>(`/api/dashboard/courier?match=1&address=${encodeURIComponent(address)}`)
        .then((data) => {
          setFound(data.match);
          setCityId(data.match?.zone ? data.match.city.id : null);
          setZoneId(data.match?.zone ? data.match.zone.id : null);
        })
        .catch(() => setFound(null));
    }, 600);
    return () => clearTimeout(timer);
  }, [address, picked, placeCourier]);

  async function book() {
    setPending(true);
    setError("");
    try {
      const body = await api<{ lead: LeadView | null }>(`/api/dashboard/leads/${lead.id}/courier`, {
        method: "POST",
        body: JSON.stringify({ name, phone, address, cod: cod === "" ? undefined : Number(cod), note, altPhone: provider === "steadfast" ? altPhone : undefined, cityId, zoneId }),
      });
      setBooked(body.lead);
      onDone(body.lead);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "কুরিয়ারে পাঠানো যায়নি।");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-3 sm:items-center" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="courier-book-title"
        className={`${panel} max-h-[92vh] w-full max-w-lg overflow-y-auto p-5`}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="courier-book-title" className="text-lg font-semibold text-white">
              {tr(`${c}-এ পার্সেল বুক করুন`, `Book the parcel with ${c}`)}
            </h2>
            <p className="mt-1 text-sm text-[#94A3B8]">
              {tr("তথ্যগুলো একবার মিলিয়ে নিন। দরকার হলে এখানেই ঠিক করুন।", "Check the details once and fix anything here.")}
            </p>
          </div>
          <button ref={closeRef} type="button" className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/10 text-[#94A3B8]" onClick={onClose} aria-label={tr("বন্ধ করুন", "Close")}>
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {booked ? (
          <div role="status" className="mt-4 rounded-2xl border border-[#10B981]/30 bg-[#10B981]/10 p-4 text-sm leading-6 text-[#34D399]">
            <p className="font-semibold">{tr("পার্সেল বুক হয়েছে ✓", "Parcel booked ✓")}</p>
            <p className="mt-1 text-white">
              {tr("Consignment ID", "Consignment ID")}: <span className="font-numeric">{booked.courierConsignmentId}</span>
            </p>
            {booked.courierTrackingCode ? (
              <a className="mt-2 inline-flex items-center gap-1.5 font-semibold underline" href={trackingUrl(booked.courierTrackingCode, booked.courierProvider ?? provider)} target="_blank" rel="noreferrer">
                {tr("ট্র্যাকিং দেখুন", "Track the parcel")} <span className="font-numeric">{booked.courierTrackingCode}</span>
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            ) : null}
            <p className="mt-2 text-[#94A3B8]">
              {tr("ডেলিভারি বা ফেরত হলে এখানে নিজে থেকে আপডেট হবে।", "Delivery or return will update here on its own.")}
            </p>
          </div>
        ) : (
          <div className="mt-4 grid gap-3">
            {mine || better ? (
              <p className={`rounded-xl px-3 py-2 text-xs leading-5 ${better ? "bg-[#F59E0B]/10 text-[#FBBF24]" : "bg-white/5 text-[#94A3B8]"}`}>
                {mine
                  ? tr(
                      `${district}-এ আপনার ${c} পার্সেল: ${mine.rate}% ডেলিভারি হয়েছে (${mine.parcels}টার মধ্যে)।`,
                      `Your ${c} parcels to ${district}: ${mine.rate}% delivered (of ${mine.parcels}).`,
                    )
                  : ""}
                {better
                  ? tr(
                      ` এই জেলায় ${courierLabel(better.provider)}-এ আপনার ${better.rate}% ডেলিভারি হয়েছে (${better.parcels}টা), ওটা ভালো হতে পারে।`,
                      ` To this district ${courierLabel(better.provider)} delivered ${better.rate}% of yours (${better.parcels}), which may do better.`,
                    )
                  : ""}
              </p>
            ) : null}
            <label className="grid gap-1 text-sm font-semibold text-white">
              {tr("কাস্টমারের নাম", "Customer name")}
              <input className={darkField} value={name} maxLength={100} onChange={(event) => setName(event.target.value)} />
            </label>
            <label className="grid gap-1 text-sm font-semibold text-white">
              {tr("মোবাইল নম্বর", "Mobile number")}
              <input className={`${darkField} font-numeric`} inputMode="tel" value={phone} maxLength={20} onChange={(event) => setPhone(event.target.value)} />
            </label>
            <label className="grid gap-1 text-sm font-semibold text-white">
              {tr("পুরো ঠিকানা", "Full address")}
              <textarea className={`${darkField} min-h-20`} value={address} maxLength={250} onChange={(event) => setAddress(event.target.value)} placeholder={tr("বাসা/রোড, এলাকা, থানা, জেলা", "House/road, area, thana, district")} />
              {addressShort ? (
                <span className="text-xs font-normal text-[#FBBF24]">{tr("ঠিকানা অসম্পূর্ণ। এলাকা, থানা আর জেলা লিখুন, নইলে পার্সেল ফেরত আসতে পারে।", "The address looks incomplete. Add area, thana and district, or the parcel may come back.")}</span>
              ) : null}
            </label>
            {!placeCourier || !found ? <AddressHelp address={address} onPick={setAddress} t={tr} dark /> : null}
            {placeCourier && found && !found.zone && found.options?.length ? (
              <div className="grid gap-2 rounded-2xl border border-[#5EEAD4]/30 p-3">
                <p className="text-xs font-semibold text-white">
                  {tr("ঠিকানায় বড় এলাকা লেখা আছে। কোনটা? বাছলে পার্সেল ঠিক ব্রাঞ্চে যাবে।", "The address names a big area. Which part? Picking it sends the parcel to the right branch.")}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {found.options.map((option) => (
                    <button
                      key={option.id}
                      type="button"
                      className="rounded-full border border-white/15 px-3 py-1 text-xs font-semibold text-white hover:border-[#5EEAD4] hover:text-[#5EEAD4]"
                      onClick={() => {
                        setPicked(true);
                        setCityId(found.city.id);
                        setZoneId(option.id);
                        setFound({ city: found.city, zone: option, options: [] });
                      }}
                    >
                      {option.name}
                    </button>
                  ))}
                </div>
                <p className="text-[11px] text-[#94A3B8]">{tr("না জানলে কাস্টমারকে ফোনে জিজ্ঞেস করুন, অথবা এভাবেই পাঠান।", "Not sure? Ask the customer on the call, or send as it is.")}</p>
              </div>
            ) : placeCourier && found ? (
              <p className="text-xs leading-5 text-[#94A3B8]">
                {found.zone ? (
                  <span className="font-semibold text-[#5EEAD4]">
                    ✓ {tr("পাওয়া গেছে", "Found")}: {found.zone.name} · {found.city.name}
                  </span>
                ) : (
                  <>
                    <span className="font-semibold text-[#5EEAD4]">✓ {found.city.name}</span>{" "}
                    {tr("— থানা/এলাকার নাম লিখলে আরো দ্রুত পৌঁছাবে।", "— add the thana or area for faster delivery.")}
                  </>
                )}
              </p>
            ) : null}
            {placeCourier ? (
              <PathaoPlacePicker
                courier={c}
                cityId={cityId}
                zoneId={zoneId}
                onChange={(city, zone) => {
                  setPicked(true);
                  setCityId(city);
                  setZoneId(zone);
                }}
              />
            ) : null}
            <label className="grid gap-1 text-sm font-semibold text-white">
              {tr("কাস্টমারের কাছ থেকে আদায় (COD, ৳)", "Collect from customer (COD, ৳)")}
              <input className={`${darkField} font-numeric`} inputMode="numeric" value={cod} onChange={(event) => setCod(event.target.value.replace(/[^\d]/g, ""))} />
              <span className="text-xs font-normal text-[#94A3B8]">
                {advance > 0
                  ? tr(`অগ্রিম ${taka(advance)} বাদ দিয়ে হিসাব করা হয়েছে।`, `The ${taka(advance)} advance is already taken off.`)
                  : tr("পুরো টাকা আগে নিয়ে থাকলে 0 দিন।", "Put 0 if the customer already paid in full.")}
              </span>
            </label>
            {provider === "steadfast" ? (
              <label className="grid gap-1 text-sm font-semibold text-white">
                {tr("বিকল্প নম্বর (ঐচ্ছিক)", "Second number (optional)")}
                <input className={`${darkField} font-numeric`} inputMode="tel" value={altPhone} maxLength={14} onChange={(event) => setAltPhone(event.target.value.replace(/[^\d+]/g, ""))} placeholder="01XXXXXXXXX" />
                <span className="text-xs font-normal text-[#94A3B8]">{tr("প্রথম নম্বরে না পেলে রাইডার এই নম্বরে কল দেবে।", "The rider calls this if the first number doesn't answer.")}</span>
              </label>
            ) : null}
            <label className="grid gap-1 text-sm font-semibold text-white">
              {tr("রাইডারের জন্য নোট (ঐচ্ছিক)", "Note for the rider (optional)")}
              <input className={darkField} value={note} maxLength={250} onChange={(event) => setNote(event.target.value)} placeholder={tr("যেমন: বিকেলে ডেলিভারি দিন", "e.g. deliver in the afternoon")} />
            </label>
          </div>
        )}

        {error && !booked ? (
          <p role="alert" className="mt-4 rounded-2xl border border-[#EF4444]/30 bg-[#EF4444]/10 px-4 py-3 text-sm leading-6 text-[#FCA5A5]">
            {message(error)}
          </p>
        ) : null}

        <div className="mt-4 grid gap-2 sm:grid-cols-2">
          {booked ? (
            <button type="button" className="glow-btn sm:col-span-2" onClick={onClose}>
              {tr("ঠিক আছে", "Done")}
            </button>
          ) : (
            <>
              <button type="button" className="glow-btn gap-1.5" disabled={pending || !phone.trim() || addressShort} onClick={() => void book()}>
                <Truck className="h-4 w-4" aria-hidden="true" />
                {pending ? tr("বুক করা হচ্ছে…", "Booking…") : tr(`${c}-এ বুক করুন`, `Book with ${c}`)}
              </button>
              <button type="button" className="min-h-11 rounded-full border border-white/10 px-4 text-sm font-semibold text-white" onClick={onClose}>
                {tr("বাতিল", "Cancel")}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

type BulkResult = { id: string; ok: boolean; error?: string };

/** Above the leads list: "N confirmed leads are waiting — send them all". */
export function CourierBulkBar({ refreshKey, onBooked }: { refreshKey: number; onBooked: () => void }) {
  const { tr, count, message } = useI18n();
  const [waiting, setWaiting] = useState(0);
  const [provider, setProvider] = useState<string | null>(null);
  const [unprinted, setUnprinted] = useState(0);
  const [confirming, setConfirming] = useState(false);
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<{ booked: number; failed: BulkResult[]; remaining: number } | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    api<{ connected: boolean; waiting: number; provider: string | null }>("/api/dashboard/courier", { signal: controller.signal })
      .then((data) => {
        setWaiting(data.connected ? data.waiting : 0);
        setProvider(data.provider);
      })
      .catch(() => undefined);
    api<{ unprinted: number }>("/api/dashboard/labels", { signal: controller.signal })
      .then((data) => setUnprinted(data.unprinted))
      .catch(() => undefined);
    return () => controller.abort();
  }, [refreshKey]);

  async function sendAll() {
    setPending(true);
    setError("");
    try {
      const body = await api<{ booked: number; results: BulkResult[]; remaining: number }>("/api/dashboard/courier/bulk", { method: "POST", body: "{}" });
      setResult({ booked: body.booked, failed: body.results.filter((item) => !item.ok), remaining: body.remaining });
      setConfirming(false);
      onBooked();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "পাঠানো যায়নি।");
    } finally {
      setPending(false);
    }
  }

  const labelsLink =
    unprinted > 0 ? (
      <a
        href="/dashboard/labels"
        target="_blank"
        rel="noreferrer"
        className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full border border-white/15 px-4 text-sm font-semibold text-white hover:bg-white/5"
      >
        <Printer className="h-4 w-4" aria-hidden="true" />
        {tr(`${count(unprinted)}টা লেবেল প্রিন্ট বাকি`, `Print ${unprinted} ${unprinted === 1 ? "label" : "labels"}`)}
      </a>
    ) : null;
  if (!waiting && !result) {
    if (!labelsLink) return null;
    return (
      <section className={`${panel} flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between`}>
        <p className="flex items-center gap-2 text-sm font-semibold text-white">
          <Printer className="h-4 w-4 shrink-0 text-[#5EEAD4]" aria-hidden="true" />
          {tr("বুক করা পার্সেলের লেবেল প্রিন্ট করে প্যাকেটে লাগান", "Print labels for booked parcels and stick them on")}
        </p>
        {labelsLink}
      </section>
    );
  }
  return (
    <section className={`${panel} p-4`} style={{ borderColor: `${courierColor(provider)}66` }}>
      {waiting > 0 ? (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="flex items-center gap-2 text-sm font-semibold text-white">
            <Truck className="h-4 w-4 shrink-0 text-[#5EEAD4]" aria-hidden="true" />
            {tr(`${count(waiting)}টা কনফার্ম লিড কুরিয়ারে পাঠানো বাকি`, `${waiting} confirmed ${waiting === 1 ? "lead is" : "leads are"} waiting for the courier`)}
          </p>
          {confirming ? (
            <div className="flex flex-wrap gap-2">
              <button type="button" className="inline-flex min-h-11 items-center justify-center rounded-full px-4 text-sm font-semibold text-white disabled:opacity-60" style={{ background: courierColor(provider) }} disabled={pending} onClick={() => void sendAll()}>
                {pending ? tr("পাঠানো হচ্ছে…", "Sending…") : tr(`হ্যাঁ, ${count(Math.min(waiting, 30))}টা পাঠান`, `Yes, send ${Math.min(waiting, 30)}`)}
              </button>
              <button type="button" className="min-h-11 rounded-full border border-white/10 px-4 text-sm font-semibold text-white" disabled={pending} onClick={() => setConfirming(false)}>
                {tr("না", "No")}
              </button>
            </div>
          ) : (
            <div className="flex flex-wrap gap-2">
              {labelsLink}
              <button type="button" className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full px-4 text-sm font-semibold text-white" style={{ background: courierColor(provider) }} onClick={() => setConfirming(true)}>
                <Truck className="h-4 w-4" aria-hidden="true" />
                {tr(`সব ${courierLabel(provider)}-এ পাঠান`, `Send all to ${courierLabel(provider)}`)}
              </button>
            </div>
          )}
        </div>
      ) : null}
      {confirming ? (
        <p className="mt-2 text-xs leading-5 text-[#94A3B8]">
          {tr("লিডে যে নাম, নম্বর, ঠিকানা আর টাকা আছে সেটাই যাবে। ঠিকানা অসম্পূর্ণ লিডগুলো বাদ থাকবে।", "Each lead goes with the name, number, address and amount it has. Leads with an incomplete address are skipped.")}
        </p>
      ) : null}
      {result ? (
        <div role="status" className="mt-3 rounded-2xl border border-white/10 p-3 text-sm leading-6">
          <p className="font-semibold text-[#34D399]">{tr(`${count(result.booked)}টা পার্সেল বুক হয়েছে।`, `${result.booked} parcels booked.`)}</p>
          {result.failed.length ? (
            <p className="text-[#FBBF24]">
              {tr(`${count(result.failed.length)}টা যায়নি: `, `${result.failed.length} not sent: `)}
              {message(result.failed[0]?.error ?? "")}
              {result.failed.length > 1 ? tr(" (বাকিগুলোর কারণ লিডে দেখুন)", " (see each lead for the reason)") : ""}
            </p>
          ) : null}
          {result.remaining > 0 ? <p className="text-[#94A3B8]">{tr("আরও লিড বাকি আছে, আবার চাপুন।", "More are waiting; press again.")}</p> : null}
          {!waiting && labelsLink ? <div className="mt-2">{labelsLink}</div> : null}
        </div>
      ) : null}
      {error ? (
        <p role="alert" className="mt-3 text-sm text-[#FCA5A5]">
          {message(error)}
        </p>
      ) : null}
    </section>
  );
}

/** Copies the buyer-facing tracking link (salesrescue.com/t/...) to send on WhatsApp or Messenger. */
function TrackLinkButton({ token }: { token: string }) {
  const { tr } = useI18n();
  const [copied, setCopied] = useState(false);
  async function copy() {
    const link = `${window.location.origin}/t/${token}`;
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      window.prompt(tr("লিংকটি কপি করুন", "Copy the link"), link);
    }
  }
  return (
    <button
      type="button"
      className="inline-flex min-h-7 items-center gap-1 rounded-full border border-white/10 bg-white/5 px-2.5 text-xs font-semibold text-white/80 hover:bg-white/10"
      onClick={() => void copy()}
      title={tr("কাস্টমারকে পাঠানোর ট্র্যাকিং লিংক", "Tracking link for the customer")}
    >
      {copied ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <Link2 className="h-3.5 w-3.5" aria-hidden="true" />}
      {copied ? tr("কপি হয়েছে", "Copied") : tr("ট্র্যাকিং লিংক", "Tracking link")}
    </button>
  );
}

export function CourierChip({ lead }: { lead: LeadView }) {
  const { tr } = useI18n();
  const chip = <CourierChipInner lead={lead} />;
  if (!lead.courierConsignmentId) return chip;
  return (
    <>
      {chip}
      {lead.trackToken ? <TrackLinkButton token={lead.trackToken} /> : null}
      <a
        className="inline-flex min-h-7 items-center gap-1 rounded-full border border-white/10 bg-white/5 px-2.5 text-xs font-semibold text-white/80 hover:bg-white/10"
        href={`/dashboard/labels?ids=${lead.id}`}
        target="_blank"
        rel="noreferrer"
        title={tr("পার্সেলে লাগানোর লেবেল প্রিন্ট করুন", "Print the parcel label")}
      >
        <Printer className="h-3.5 w-3.5" aria-hidden="true" />
        {tr("লেবেল", "Label")}
      </a>
      <a
        className="inline-flex min-h-7 items-center gap-1 rounded-full border border-white/10 bg-white/5 px-2.5 text-xs font-semibold text-white/80 hover:bg-white/10"
        href={`/dashboard/labels?ids=${lead.id}&size=invoice`}
        target="_blank"
        rel="noreferrer"
        title={tr("পার্সেলের ভেতরে দেওয়ার ইনভয়েস প্রিন্ট করুন", "Print the invoice to put inside the parcel")}
      >
        {tr("ইনভয়েস", "Invoice")}
      </a>
    </>
  );
}

function CourierChipInner({ lead }: { lead: LeadView }) {
  const { tr } = useI18n();
  if (lead.courierConsignmentId || lead.courierStatus === "booking" || lead.courierStatus === "sent_elsewhere") {
    const badge = courierStatusBadge(lead.courierStatus, tr, lead.courierProvider, lead.courierReturnStatus);
    const inner = (
      <>
        <Truck className="h-3.5 w-3.5" aria-hidden="true" />
        {badge.label}
      </>
    );
    return lead.courierTrackingCode ? (
      <a
        className={`inline-flex min-h-7 items-center gap-1 rounded-full px-2.5 text-xs font-semibold underline-offset-2 hover:underline ${badge.className}`}
        href={trackingUrl(lead.courierTrackingCode, lead.courierProvider)}
        target="_blank"
        rel="noreferrer"
        title={tr(`ট্র্যাকিং: ${lead.courierTrackingCode}`, `Tracking: ${lead.courierTrackingCode}`)}
      >
        {inner}
      </a>
    ) : (
      <span className={`inline-flex min-h-7 items-center gap-1 rounded-full px-2.5 text-xs font-semibold ${badge.className}`}>{inner}</span>
    );
  }
  if (lead.courierError) {
    return (
      <span className={`inline-flex min-h-7 items-center gap-1 rounded-full px-2.5 text-xs font-semibold ${RED}`} title={lead.courierError}>
        <Truck className="h-3.5 w-3.5" aria-hidden="true" />
        {tr("কুরিয়ারে যায়নি", "Courier booking failed")}
      </span>
    );
  }
  return null;
}
