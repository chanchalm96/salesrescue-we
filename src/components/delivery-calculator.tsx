"use client";

import { quote, RATES_CHECKED, type Area } from "@/lib/courier-rates";
import { useT } from "@/lib/site-prefs";
import Link from "next/link";
import { useMemo, useState } from "react";

const field = "h-12 w-full rounded-xl border border-white/15 bg-white/5 px-3 text-base text-white outline-none focus:border-[#34D399]";
const digits = (v: string) => v.replace(/[০-৯]/g, (d) => String("০১২৩৪৫৬৭৮৯".indexOf(d))).replace(/[^\d.]/g, "");

export function DeliveryCalcIntro() {
  const t = useT();
  return (
    <>
      <p className="text-sm font-semibold text-[#34D399]">{t("ফ্রি ডেলিভারি চার্জ ক্যালকুলেটর", "Free delivery charge calculator")}</p>
      <h1 className="mt-2 text-3xl font-semibold leading-snug tracking-tight text-balance text-white sm:text-5xl">
        {t("এই পার্সেলে আপনার হাতে কত টাকা আসবে?", "How much reaches you from this parcel?")}
      </h1>
      <p className="mt-4 max-w-2xl text-base leading-8 text-ivory/75">
        {t(
          "এলাকা, ওজন আর কাস্টমার থেকে কত টাকা নেবেন দিন। কুরিয়ার চার্জ, ১% COD চার্জ বাদ দিয়ে আপনি কত পাবেন, সাথে সাথে দেখাবে। লগইন লাগে না।",
          "Enter the area, weight and the cash to collect. See the courier charge, the 1% COD charge and what reaches you, instantly. No login needed.",
        )}
      </p>
    </>
  );
}

export function DeliveryCalculator() {
  const t = useT();
  const [courier, setCourier] = useState<"steadfast" | "own">("steadfast");
  const [area, setArea] = useState<Area>("dhaka");
  const [weight, setWeight] = useState("0.5");
  const [cod, setCod] = useState("1000");
  const [cost, setCost] = useState("");
  const [ownDhaka, setOwnDhaka] = useState("60");
  const [ownOutside, setOwnOutside] = useState("120");
  const [buyerCharge, setBuyerCharge] = useState("");

  const q = useMemo(
    () =>
      quote({
        courier,
        area,
        weightKg: Number(weight) || 0.5,
        cod: Number(cod) || 0,
        own: { dhaka: Number(ownDhaka) || 0, outside: Number(ownOutside) || 0 },
      }),
    [courier, area, weight, cod, ownDhaka, ownOutside],
  );
  const taka = (n: number) => `${n < 0 ? "−" : ""}৳${Math.abs(Math.round(n)).toLocaleString("en-US")}`;
  const profit = cost ? q.receive - (Number(cost) || 0) : null;
  const areas: { key: Area; label: string }[] = [
    { key: "dhaka", label: t("ঢাকা সিটি", "Dhaka city") },
    { key: "sub", label: t("ঢাকার আশেপাশে (সাভার, গাজীপুর, নারায়ণগঞ্জ…)", "Around Dhaka (Savar, Gazipur, Narayanganj…)") },
    { key: "outside", label: t("ঢাকার বাইরে", "Outside Dhaka") },
  ];

  return (
    <div className="grid gap-5 text-white">
      <div className="grid gap-2">
        <p className="text-sm font-semibold text-ivory/80">{t("কুরিয়ার", "Courier")}</p>
        <div className="flex flex-wrap gap-2">
          {(
            [
              ["steadfast", "Steadfast"],
              ["own", t("অন্য কুরিয়ার (নিজের রেট)", "Other courier (your rates)")],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setCourier(key)}
              className={`min-h-11 rounded-full border px-4 text-sm font-semibold ${courier === key ? "border-transparent bg-[#10B981] text-[#04120D]" : "border-white/15 text-ivory/85"}`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      <div className="grid gap-2">
        <p className="text-sm font-semibold text-ivory/80">{t("কোথায় যাবে (দোকান ঢাকায় ধরে)", "Where it goes (shop in Dhaka)")}</p>
        <div className="grid gap-2 sm:grid-cols-3">
          {areas.map((a) => (
            <button
              key={a.key}
              type="button"
              onClick={() => setArea(a.key)}
              className={`min-h-12 rounded-xl border px-3 text-sm font-semibold ${area === a.key ? "border-transparent bg-[#10B981] text-[#04120D]" : "border-white/15 text-ivory/85"}`}
            >
              {a.label}
            </button>
          ))}
        </div>
      </div>
      {courier === "own" ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="grid gap-1 text-sm text-ivory/80">
            {t("ঢাকার ভেতরে চার্জ", "Charge inside Dhaka")}
            <input className={field} inputMode="numeric" value={ownDhaka} onChange={(e) => setOwnDhaka(digits(e.target.value))} />
          </label>
          <label className="grid gap-1 text-sm text-ivory/80">
            {t("ঢাকার বাইরে চার্জ", "Charge outside Dhaka")}
            <input className={field} inputMode="numeric" value={ownOutside} onChange={(e) => setOwnOutside(digits(e.target.value))} />
          </label>
        </div>
      ) : null}
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="grid gap-1 text-sm text-ivory/80">
          {t("ওজন (কেজি, প্যাকেটসহ)", "Weight (kg, with packing)")}
          <input className={field} inputMode="decimal" value={weight} onChange={(e) => setWeight(digits(e.target.value))} />
        </label>
        <label className="grid gap-1 text-sm text-ivory/80">
          {t("কাস্টমার থেকে নেবেন (COD)", "Cash to collect (COD)")}
          <input className={field} inputMode="numeric" value={cod} onChange={(e) => setCod(digits(e.target.value))} />
        </label>
        <label className="grid gap-1 text-sm text-ivory/80">
          {t("পণ্যের কেনা দাম (ঐচ্ছিক)", "Product cost (optional)")}
          <input className={field} inputMode="numeric" placeholder="600" value={cost} onChange={(e) => setCost(digits(e.target.value))} />
        </label>
        <label className="grid gap-1 text-sm text-ivory/80">
          {t("কাস্টমার থেকে ডেলিভারি চার্জ নেন (ঐচ্ছিক)", "Delivery charge you take from the buyer (optional)")}
          <input className={field} inputMode="numeric" placeholder="120" value={buyerCharge} onChange={(e) => setBuyerCharge(digits(e.target.value))} />
        </label>
      </div>

      <div className="grid gap-2 rounded-2xl border border-[#34D399]/30 bg-[#10B981]/10 p-4">
        <p className="flex justify-between text-sm text-ivory/80">
          <span>{t("কুরিয়ার চার্জ", "Courier charge")}</span>
          <span className="font-semibold text-white">{taka(q.charge)}</span>
        </p>
        <p className="flex justify-between text-sm text-ivory/80">
          <span>{t("COD চার্জ (১%)", "COD charge (1%)")}</span>
          <span className="font-semibold text-white">{taka(q.codCharge)}</span>
        </p>
        <p className="flex justify-between border-t border-white/15 pt-2 text-lg font-semibold">
          <span>{t("আপনার হাতে আসবে", "Reaches you")}</span>
          <span className="text-[#34D399]">{taka(q.receive)}</span>
        </p>
        {profit !== null ? (
          <p className="flex justify-between text-sm text-ivory/80">
            <span>{t("পণ্যের দাম বাদে লাভ", "Profit after product cost")}</span>
            <span className={`font-semibold ${profit < 0 ? "text-[#F87171]" : "text-white"}`}>{taka(profit)}</span>
          </p>
        ) : null}
        {buyerCharge && Number(buyerCharge) < q.charge ? (
          <p className="text-xs leading-5 text-[#FBBF24]">
            {t(
              `কাস্টমার থেকে ${taka(Number(buyerCharge))} নিচ্ছেন, কিন্তু কুরিয়ার নিচ্ছে ${taka(q.charge)}। প্রতি পার্সেলে ${taka(q.charge - Number(buyerCharge))} নিজের পকেট থেকে যাচ্ছে।`,
              `You take ${taka(Number(buyerCharge))} from the buyer but the courier charges ${taka(q.charge)}. ${taka(q.charge - Number(buyerCharge))} comes out of your pocket per parcel.`,
            )}
          </p>
        ) : null}
      </div>
      <p className="text-xs leading-5 text-ivory/55">
        {courier === "steadfast"
          ? t(
              `Steadfast-এর নিজের সাইটের হোম ডেলিভারি রেট (${RATES_CHECKED.bn}-এ দেখা)। কুরিয়ার রেট বদলাতে পারে, বুক করার আগে কুরিয়ারের প্যানেলে মিলিয়ে নিন।`,
              `Steadfast's own home-delivery rates (checked ${RATES_CHECKED.en}). Couriers can change rates; confirm in the courier panel before booking.`,
            )
          : t("আপনার দেওয়া রেট আর ১% COD চার্জ ধরে হিসাব।", "Worked out from your rates and a 1% COD charge.")}
      </p>
      <p className="text-sm text-ivory/75">
        {t("ফেরত পার্সেলেও কুরিয়ার চার্জ কাটে। ফেক অর্ডার আগেই আটকাতে ", "Couriers charge for returns too. To stop fake orders first, use the ")}
        <Link className="font-semibold text-[#34D399] underline" href="/fraud-check">
          {t("ফ্রি ফ্রড চেকার", "free fraud checker")}
        </Link>
        {t(" ব্যবহার করুন।", ".")}
      </p>
    </div>
  );
}
