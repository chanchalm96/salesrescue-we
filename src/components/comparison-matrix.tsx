import { SectionHeading } from "@/components/section-heading";
import { Check, Minus, X } from "lucide-react";

const columns = [
  {
    id: "fraud",
    title: "শুধু Fraud Checker (স্থানীয়)",
    summary: "শুধু রেশিও দেখায়। অসম্পূর্ণ অর্ডার রিকভার করে না, স্মার্ট আংশিক COD নেয় না।",
  },
  {
    id: "foreign",
    title: "বিদেশি Cart Recovery (USD/EUR)",
    summary: "ডলারে দাম ও কার্ড লাগে। বাংলাদেশি ৫ কুরিয়ার বা bKash/Nagad আংশিক COD সাপোর্ট নেই।",
  },
  {
    id: "sr",
    title: "SalesRescue.com (সব একসাথে)",
    summary: "রিকভারি, রেশিও গার্ড ও আংশিক COD — এক ড্যাশবোর্ডে, বাংলাদেশি টাকায়।",
  },
] as const;

type ColumnId = (typeof columns)[number]["id"];
type Mark = "yes" | "no" | "partial";

const rows: { feature: string; cells: Record<ColumnId, { mark: Mark; text: string }> }[] = [
  {
    feature: "অসম্পূর্ণ চেকআউট রিকভারি",
    cells: {
      fraud: { mark: "no", text: "করে না" },
      foreign: { mark: "partial", text: "আছে, বাংলা SMS নয়" },
      sr: { mark: "yes", text: "৩০-মিনিট বাংলা SMS + ১-ট্যাপ কল/WhatsApp" },
    },
  },
  {
    feature: "৫-কুরিয়ার রেশিও গার্ড",
    cells: {
      fraud: { mark: "partial", text: "শুধু রেশিও দেখায়" },
      foreign: { mark: "no", text: "বাংলাদেশি ৫ কুরিয়ার নেই" },
      sr: { mark: "yes", text: "Steadfast, Pathao, RedX, Paperfly, Carrybee" },
    },
  },
  {
    feature: "স্মার্ট আংশিক COD",
    cells: {
      fraud: { mark: "no", text: "নেই" },
      foreign: { mark: "no", text: "bKash/Nagad আংশিক COD নেই" },
      sr: { mark: "yes", text: "ঝুঁকিপূর্ণ অর্ডারে ৳৭০/৳১৩০ bKash/Nagad" },
    },
  },
  {
    feature: "স্টোর ও পেজ",
    cells: {
      fraud: { mark: "no", text: "রিকভারি চ্যানেল নয়" },
      foreign: { mark: "partial", text: "মূলত বিদেশি কার্ড চেকআউট" },
      sr: { mark: "yes", text: "WooCommerce, Shopify, Custom Site, Facebook Page" },
    },
  },
  {
    feature: "সাপ্তাহিক হিসাব",
    cells: {
      fraud: { mark: "no", text: "নেই" },
      foreign: { mark: "no", text: "Telegram ROI নেই" },
      sr: { mark: "yes", text: "সাপ্তাহিক Telegram ROI রিপোর্ট" },
    },
  },
  {
    feature: "বিল",
    cells: {
      fraud: { mark: "partial", text: "আলাদা টুল, আলাদা খরচ" },
      foreign: { mark: "no", text: "USD/EUR, কার্ড লাগে" },
      sr: { mark: "yes", text: "বাংলাদেশি টাকা, এক ড্যাশবোর্ড" },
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

const fragmented = ["স্থানীয় ফ্রড চেকার (শুধু রেশিও)", "বিদেশি কার্ট টুল (USD কার্ড বিল)", "ম্যানুয়াল শিট ও কল লগ"];

const hubNodes = ["৫ কুরিয়ার রেশিও", "bKash/Nagad আংশিক COD", "৩০-মি. বাংলা SMS + WhatsApp", "সাপ্তাহিক Telegram ROI"];

function ToolStack() {
  return (
    <div className="mt-8 grid gap-4 lg:grid-cols-2">
      <article className="rounded-2xl border border-[#E7C4C4] bg-[#F7F3F3] p-4 sm:p-5">
        <h3 className="text-base font-semibold leading-7">আগের ঝামেলা: ৩–৪টা আলাদা টুল</h3>
        <div className="mt-4">
          {fragmented.map((item, index) => (
            <div key={item}>
              <p className="rounded-xl border border-[#E7C4C4] bg-white px-3 py-3 text-sm font-semibold leading-6">{item}</p>
              {index < fragmented.length - 1 ? (
                <div className="flex flex-col items-center py-1" aria-hidden="true">
                  <span className="block h-2 w-px border-l border-dashed border-[#DC2626]" />
                  <span className="text-[11px] leading-none font-semibold text-[#DC2626]">×</span>
                  <span className="block h-2 w-px border-l border-dashed border-[#DC2626]" />
                </div>
              ) : null}
            </div>
          ))}
        </div>
        <p className="mt-4 rounded-full bg-[#FDECEC] px-3 py-2 text-center text-sm font-semibold text-danger">
          ডেটা বিচ্ছিন্ন • বাড়তি খরচ • সময় নষ্ট
        </p>
      </article>

      <article className="overflow-hidden rounded-2xl bg-[#071E17] p-4 text-ivory shadow-[0_0_0_1px_rgba(16,185,129,0.35),0_20px_50px_rgba(16,185,129,0.12)] sm:p-5">
        <h3 className="text-base font-semibold leading-7">
          একটাই <span className="font-numeric">SalesRescue.com</span> হাব
        </h3>
        <div className="relative mt-4">
          <svg viewBox="0 0 100 100" className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true" preserveAspectRatio="none">
            <line className="hub-spoke" x1="50" y1="50" x2="22" y2="18" stroke="#10B981" strokeWidth="0.6" />
            <line className="hub-spoke" x1="50" y1="50" x2="78" y2="18" stroke="#10B981" strokeWidth="0.6" />
            <line className="hub-spoke" x1="50" y1="50" x2="22" y2="82" stroke="#10B981" strokeWidth="0.6" />
            <line className="hub-spoke" x1="50" y1="50" x2="78" y2="82" stroke="#10B981" strokeWidth="0.6" />
          </svg>
          <div className="relative grid min-w-0 grid-cols-2 gap-3">
            {hubNodes.slice(0, 2).map((node) => (
              <p key={node} className="relative z-10 min-w-0 rounded-2xl border border-[#10B981]/60 bg-[#0B2A20] px-2 py-2 text-center text-[11px] font-semibold leading-4 sm:text-xs">
                {node}
              </p>
            ))}
            <div className="relative z-10 col-span-2 flex justify-center py-2">
              <p className="rounded-full bg-[#0F766E] px-4 py-2 text-center font-numeric text-sm font-semibold text-white shadow-[0_0_24px_rgba(16,185,129,0.55)]">
                SalesRescue.com
              </p>
            </div>
            {hubNodes.slice(2).map((node) => (
              <p key={node} className="relative z-10 min-w-0 rounded-2xl border border-[#10B981]/60 bg-[#0B2A20] px-2 py-2 text-center text-[11px] font-semibold leading-4 sm:text-xs">
                {node}
              </p>
            ))}
          </div>
        </div>
        <p className="relative z-10 mt-4 rounded-full bg-[#0B2A20] px-3 py-2 text-center text-sm font-semibold text-[#34D399]">
          সব এক ড্যাশবোর্ডে • বাংলাদেশি টাকায়
        </p>
      </article>
    </div>
  );
}

export function ComparisonMatrix() {
  return (
    <section id="why-one" className="scroll-mt-24 px-4 py-16 sm:px-6 sm:py-24" aria-labelledby="why-one-title">
      <div className="mx-auto w-full max-w-6xl">
        <SectionHeading
          titleId="why-one-title"
          kicker="তুলনা"
          title={
            <>
              আলাদা ৩–৪টা টুলের বদলে কেন একটাই <span className="font-numeric">SalesRescue.com</span>?
            </>
          }
        >
          <p>রিকভারি, কুরিয়ার গার্ড ও আংশিক COD আলাদা আলাদা কিনতে হয় না। এক ড্যাশবোর্ডেই তিনটা কাজ।</p>
        </SectionHeading>

        <ToolStack />

        <div className="mt-8 hidden overflow-hidden rounded-[1.4rem] border border-[#0B2A20] bg-[#041510] text-ivory shadow-[0_24px_60px_rgba(4,21,16,0.18)] lg:block">
          <table className="w-full table-fixed border-collapse text-left text-sm">
            <caption className="sr-only">SalesRescue.com বনাম শুধু ফ্রড চেকার ও বিদেশি কার্ট রিকভারি</caption>
            <thead>
              <tr>
                <th scope="col" className="w-[18%] px-4 py-4 text-xs font-semibold text-ivory/55">
                  বিষয়
                </th>
                {columns.map((column) => (
                  <th
                    key={column.id}
                    scope="col"
                    className={`px-4 py-4 align-bottom font-semibold leading-6 ${column.id === "sr" ? "w-[34%] bg-[#0B2A20] text-white" : "w-[24%] text-ivory/80"}`}
                  >
                    {column.id === "sr" ? (
                      <span className="mb-2 inline-flex rounded-full bg-[#10B981]/15 px-2 py-0.5 text-[11px] font-semibold text-[#34D399]">
                        একটাই দরকার
                      </span>
                    ) : null}
                    <span className={`block ${column.id === "sr" ? "font-numeric" : ""}`}>{column.title}</span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.feature} className="border-t border-white/10">
                  <th scope="row" className="px-4 py-4 align-top font-semibold leading-6 text-white">
                    {row.feature}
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
                          <span>{cell.text}</span>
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
                <p className="text-[11px] font-semibold text-emerald">একটাই দরকার</p>
              ) : null}
              <h3 className={`text-base font-semibold leading-7 ${column.id === "sr" ? "font-numeric" : ""}`}>{column.title}</h3>
              <p className="mt-2 text-sm leading-6 text-muted">{column.summary}</p>
              <ul className="mt-4 space-y-3">
                {rows.map((row) => {
                  const cell = row.cells[column.id];
                  return (
                    <li key={row.feature} className="flex items-start gap-2 text-sm leading-6">
                      <MarkIcon mark={cell.mark} />
                      <span>
                        <span className="block text-xs text-muted">{row.feature}</span>
                        {cell.text}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </article>
          ))}
        </div>

        <p className="mt-4 text-sm leading-6 text-muted">
          টুলের ধরন অনুযায়ী তুলনা — কোনো নির্দিষ্ট ব্র্যান্ডের লোগো, পার্টনারশিপ বা যাচাই না করা সংখ্যা নয়।
        </p>
      </div>
    </section>
  );
}
