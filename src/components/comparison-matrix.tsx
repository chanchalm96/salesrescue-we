"use client";

import { SectionHeading } from "@/components/section-heading";
import { useT } from "@/lib/site-prefs";
import { Check, Minus, X } from "lucide-react";

const columns = [
  {
    id: "fraud",
    title: ["শুধু Fraud Checker (স্থানীয়)", "Fraud checker only (local)"],
    summary: ["শুধু রেশিও দেখায়। অসম্পূর্ণ অর্ডার রিকভার করে না, স্মার্ট আংশিক COD নেয় না।", "Shows a ratio only. Doesn't recover abandoned orders or take smart partial COD."],
  },
  {
    id: "foreign",
    title: ["বিদেশি Cart Recovery (USD/EUR)", "Foreign cart recovery (USD/EUR)"],
    summary: ["ডলারে দাম ও কার্ড লাগে। বাংলাদেশি ৫ কুরিয়ার বা bKash/Nagad আংশিক COD সাপোর্ট নেই।", "Priced in dollars and needs a card. No support for the 5 Bangladeshi couriers or bKash/Nagad partial COD."],
  },
  {
    id: "sr",
    title: ["SalesRescue.com (সব একসাথে)", "SalesRescue.com (all in one)"],
    summary: ["রিকভারি, রেশিও গার্ড ও আংশিক COD — এক ড্যাশবোর্ডে, বাংলাদেশি টাকায়।", "Recovery, ratio guard and partial COD in one dashboard, billed in taka."],
  },
] as const;

type ColumnId = (typeof columns)[number]["id"];
type Mark = "yes" | "no" | "partial";

type L = readonly [string, string];

const rows: { feature: L; cells: Record<ColumnId, { mark: Mark; text: L }> }[] = [
  {
    feature: ["অসম্পূর্ণ চেকআউট রিকভারি", "Abandoned checkout recovery"],
    cells: {
      fraud: { mark: "no", text: ["করে না", "No"] },
      foreign: { mark: "partial", text: ["আছে, বাংলা SMS নয়", "Yes, but no Bangla SMS"] },
      sr: { mark: "yes", text: ["৩০-মিনিট বাংলা SMS + ১-ট্যাপ কল/WhatsApp", "30-minute Bangla SMS + 1-tap call/WhatsApp"] },
    },
  },
  {
    feature: ["৫-কুরিয়ার রেশিও গার্ড", "5-courier ratio guard"],
    cells: {
      fraud: { mark: "partial", text: ["শুধু রেশিও দেখায়", "Shows the ratio only"] },
      foreign: { mark: "no", text: ["বাংলাদেশি ৫ কুরিয়ার নেই", "No Bangladeshi couriers"] },
      sr: { mark: "yes", text: ["Steadfast, Pathao, RedX, Paperfly, Carrybee", "Steadfast, Pathao, RedX, Paperfly, Carrybee"] },
    },
  },
  {
    feature: ["স্মার্ট আংশিক COD", "Smart partial COD"],
    cells: {
      fraud: { mark: "no", text: ["নেই", "None"] },
      foreign: { mark: "no", text: ["bKash/Nagad আংশিক COD নেই", "No bKash/Nagad partial COD"] },
      sr: { mark: "yes", text: ["ঝুঁকিপূর্ণ অর্ডারে ৳৭০/৳১৩০ bKash/Nagad", "৳70/৳130 bKash/Nagad on risky orders"] },
    },
  },
  {
    feature: ["স্টোর ও পেজ", "Stores & pages"],
    cells: {
      fraud: { mark: "no", text: ["রিকভারি চ্যানেল নয়", "Not a recovery channel"] },
      foreign: { mark: "partial", text: ["মূলত বিদেশি কার্ড চেকআউট", "Mostly foreign card checkouts"] },
      sr: { mark: "yes", text: ["WooCommerce, Shopify, Custom Site, Facebook Page", "WooCommerce, Shopify, Custom Site, Facebook Page"] },
    },
  },
  {
    feature: ["সাপ্তাহিক হিসাব", "Weekly report"],
    cells: {
      fraud: { mark: "no", text: ["নেই", "None"] },
      foreign: { mark: "no", text: ["Telegram ROI নেই", "No Telegram ROI"] },
      sr: { mark: "yes", text: ["সাপ্তাহিক Telegram ROI রিপোর্ট", "Weekly Telegram ROI report"] },
    },
  },
  {
    feature: ["বিল", "Billing"],
    cells: {
      fraud: { mark: "partial", text: ["আলাদা টুল, আলাদা খরচ", "Separate tool, separate cost"] },
      foreign: { mark: "no", text: ["USD/EUR, কার্ড লাগে", "USD/EUR, card required"] },
      sr: { mark: "yes", text: ["বাংলাদেশি টাকা, এক ড্যাশবোর্ড", "Bangladeshi taka, one dashboard"] },
    },
  },
];

function MarkIcon({ mark }: { mark: Mark }) {
  if (mark === "yes") {
    return (
      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#E7F6EF] text-[#065F46]">
        <Check className="h-3.5 w-3.5" aria-hidden="true" />
      </span>
    );
  }
  if (mark === "partial") {
    return (
      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#FBF3E4] text-[#92400E]">
        <Minus className="h-3.5 w-3.5" aria-hidden="true" />
      </span>
    );
  }
  return (
    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#FDECEC] text-danger">
      <X className="h-3.5 w-3.5" aria-hidden="true" />
    </span>
  );
}



export function ComparisonMatrix() {
  const t = useT();
  return (
    <section id="why-one" className="scroll-mt-24 px-4 py-16 sm:px-6 sm:py-24" aria-labelledby="why-one-title">
      <div className="mx-auto w-full max-w-6xl">
        <SectionHeading
          titleId="why-one-title"
          title={
            <>
              {t("আলাদা ৩–৪টা টুলের বদলে কেন একটাই", "Why one")} <span className="font-numeric">SalesRescue.com</span>
              {t("?", " instead of 3–4 separate tools?")}
            </>
          }
        >
          <p>
            {t(
              "রিকভারি, কুরিয়ার গার্ড ও আংশিক COD আলাদা আলাদা কিনতে হয় না। এক ড্যাশবোর্ডেই তিনটা কাজ।",
              "No need to buy recovery, courier guard and partial COD separately. One dashboard does all three.",
            )}
          </p>
        </SectionHeading>

        <div className="mt-8 hidden overflow-hidden rounded-[1.4rem] border border-[#0B2A20] bg-[#041510] text-ivory shadow-[0_24px_60px_rgba(4,21,16,0.18)] lg:block">
          <table className="w-full table-fixed border-collapse text-left text-sm">
            <caption className="sr-only">
              {t("SalesRescue.com বনাম শুধু ফ্রড চেকার ও বিদেশি কার্ট রিকভারি", "SalesRescue.com vs. a fraud checker alone and foreign cart recovery")}
            </caption>
            <thead>
              <tr>
                <th scope="col" className="w-[18%] px-4 py-4 text-[13px] font-semibold text-ivory/55">
                  {t("বিষয়", "Feature")}
                </th>
                {columns.map((column) => (
                  <th
                    key={column.id}
                    scope="col"
                    className={`px-4 py-4 align-bottom font-semibold leading-6 ${column.id === "sr" ? "w-[34%] bg-[#0B2A20] text-white" : "w-[24%] text-ivory/80"}`}
                  >
                    {column.id === "sr" ? (
                      <span className="mb-2 inline-flex rounded-full bg-[#10B981]/15 px-2 py-0.5 text-xs font-semibold text-[#34D399]">
                        {t("একটাই দরকার", "All you need")}
                      </span>
                    ) : null}
                    <span className={`block ${column.id === "sr" ? "font-numeric" : ""}`}>{t(column.title[0], column.title[1])}</span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.feature[0]} className="border-t border-white/10">
                  <th scope="row" className="px-4 py-4 align-top font-semibold leading-6 text-white">
                    {t(...row.feature)}
                  </th>
                  {columns.map((column) => {
                    const cell = row.cells[column.id];
                    return (
                      <td
                        key={column.id}
                        className={`px-4 py-4 align-top leading-6 ${column.id === "sr" ? "bg-[#0B2A20] text-ivory" : "text-ivory/75"}`}
                      >
                        <span className="flex items-start gap-2">
                          <MarkIcon mark={cell.mark} />
                          <span>{t(...cell.text)}</span>
                        </span>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mt-8 grid gap-4 lg:hidden">
          {columns.map((column) => (
            <article
              key={column.id}
              className={
                column.id === "sr"
                  ? "order-first rounded-2xl border-2 border-emerald bg-white p-4 shadow-[0_0_0_1px_rgba(16,185,129,0.35),0_18px_40px_rgba(15,118,110,0.16)]"
                  : "rounded-2xl border border-line bg-white p-4"
              }
            >
              {column.id === "sr" ? (
                <p className="text-xs font-semibold text-emerald">{t("একটাই দরকার", "All you need")}</p>
              ) : null}
              <h3 className={`text-base font-semibold leading-7 ${column.id === "sr" ? "font-numeric" : ""}`}>{t(column.title[0], column.title[1])}</h3>
              <p className="mt-2 text-sm leading-6 text-muted">{t(column.summary[0], column.summary[1])}</p>
              <ul className="mt-4 space-y-3">
                {rows.map((row) => {
                  const cell = row.cells[column.id];
                  return (
                    <li key={row.feature[0]} className="flex items-start gap-2 text-sm leading-6">
                      <MarkIcon mark={cell.mark} />
                      <span>
                        <span className="block text-[13px] text-muted">{t(...row.feature)}</span>
                        {t(...cell.text)}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </article>
          ))}
        </div>

        <p className="mt-4 text-sm leading-6 text-muted">
          {t(
            "টুলের ধরন অনুযায়ী তুলনা — কোনো নির্দিষ্ট ব্র্যান্ডের লোগো, পার্টনারশিপ বা যাচাই না করা সংখ্যা নয়।",
            "Compared by type of tool. No specific brand logos, partnerships or unverified numbers.",
          )}
        </p>
      </div>
    </section>
  );
}
