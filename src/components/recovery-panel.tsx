"use client";

import { SampleBadge } from "@/components/sample-badge";
import { initialLeads, leadFilters, statusTone, type Lead, type LeadFilter, type LeadSource } from "@/lib/content";
import { formatPhone, formatTaka, normalizePhone, toWaDigits } from "@/lib/format";
import { useT } from "@/lib/site-prefs";
import { primaryBtn, secondaryBtn } from "@/lib/ui";
import { MessageCircle, Phone } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

const statusClass = {
  pending: "bg-[#FBF3E4] text-[#92400E]",
  sent: "bg-[#E6F3F1] text-emerald",
  rescued: "bg-[#E7F6EF] text-[#065F46]",
} as const;

const sourceClass: Record<LeadSource, string> = {
  "Facebook Form": "bg-[#E8F1FF] text-[#1559B8]",
  WooCommerce: "bg-[#F3EEF8] text-[#5B3D86]",
  Shopify: "bg-[#F3F8E8] text-[#3F6212]",
};

const avatarClass: Record<LeadSource, string> = {
  "Facebook Form": "bg-[#1877F2]",
  WooCommerce: "bg-[#7F54B3]",
  Shopify: "bg-[#5A7A22]",
};

/** English copy for the Bangla status/filter keys the demo logic runs on. */
const labelEn: Record<string, string> = {
  সবগুলো: "All",
  পেন্ডিং: "Pending",
  "উদ্ধার হয়েছে": "Recovered",
  "SMS পাঠানো হয়েছে": "SMS sent",
};

const nameEn: Record<string, string> = {
  "lead-rafi": "Rafi Ahmed",
  "lead-kamrul": "Kamrul Hasan",
  "lead-shahriar": "Shahriar Rahman",
};

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const first = parts[0] ?? "";
  if (/^[A-Za-z]/.test(first)) {
    const second = parts[1]?.[0] ?? "";
    return `${first[0] ?? ""}${second}`.toUpperCase();
  }
  return first.slice(0, 1);
}

export function RecoveryPanel() {
  const [leads, setLeads] = useState<Lead[]>(() => initialLeads.map((lead) => ({ ...lead })));
  const [filter, setFilter] = useState<LeadFilter>("সবগুলো");
  const [recovered, setRecovered] = useState(0);
  const [notice, setNotice] = useState<string | null>(null);
  const [flashedId, setFlashedId] = useState<string | null>(null);
  const timer = useRef<number | null>(null);
  const t = useT();

  useEffect(() => {
    return () => {
      if (timer.current) window.clearTimeout(timer.current);
    };
  }, []);

  function notify(message: string) {
    if (timer.current) window.clearTimeout(timer.current);
    setNotice(message);
    timer.current = window.setTimeout(() => setNotice(null), 4200);
  }

  const visible = useMemo(
    () => leads.filter((lead) => (filter === "সবগুলো" ? true : lead.status === filter)),
    [filter, leads],
  );

  const counts = useMemo(() => {
    return {
      সবগুলো: leads.length,
      পেন্ডিং: leads.filter((lead) => lead.status === "পেন্ডিং").length,
      "উদ্ধার হয়েছে": leads.filter((lead) => lead.status === "উদ্ধার হয়েছে").length,
    };
  }, [leads]);

  function sendSms(id: string) {
    const lead = leads.find((item) => item.id === id);
    if (!lead || lead.status !== "পেন্ডিং") return;
    setLeads((current) =>
      current.map((item) => (item.id === id ? { ...item, status: "SMS পাঠানো হয়েছে" } : item)),
    );
    setRecovered((current) => current + lead.cart);
    setFlashedId(id);
    notify(
      t(
        `${lead.name}-কে ৩০-মিনিট SMS পাঠানো হয়েছে। ${formatTaka(lead.cart)} রিকভারি কাউন্টারে যোগ হয়েছে।`,
        `30-minute SMS sent to ${nameEn[lead.id] ?? lead.name}. ${formatTaka(lead.cart)} added to the recovery counter.`,
      ),
    );
  }

  return (
    <div>
      <div className="flex flex-col gap-4 border-b border-line bg-white px-4 py-4 sm:flex-row sm:items-end sm:justify-between sm:px-5">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-sm text-muted">{t("এই সেশনে রিকভারি কাউন্টার", "Recovery counter this session")}</p>
            <SampleBadge />
          </div>
          <p className="mt-1 font-numeric text-3xl font-semibold tracking-tight tabular-nums" aria-live="polite">
            {formatTaka(recovered)}
          </p>
          <p className="mt-1 text-[13px] leading-5 text-muted">{t("পেন্ডিং লিডে SMS পাঠালে কার্টের টাকা এখানে যোগ হয়।", "Send an SMS to a pending lead and its cart value is added here.")}</p>
        </div>
        <div className="flex flex-wrap gap-2" role="group" aria-label={t("লিড ফিল্টার", "Lead filter")}>
          {leadFilters.map((item) => {
            const active = filter === item;
            return (
              <button
                key={item}
                type="button"
                aria-pressed={active}
                className={`min-h-11 rounded-full px-3 text-sm font-medium ${active ? "bg-ink text-ivory" : "border border-line bg-white text-ink"}`}
                onClick={() => setFilter(item)}
              >
                {t(item, labelEn[item] ?? item)} <span className="font-numeric tabular-nums">{counts[item]}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="space-y-3 bg-white p-4 sm:p-5">
        <p className="text-sm leading-6 text-muted">
          {t(
            "অসম্পূর্ণ চেকআউট ও F-Commerce লিড। Call ও WhatsApp স্যাম্পল নম্বরে আপনার ফোনের অ্যাপ খোলে।",
            "Abandoned checkouts and F-Commerce leads. Call and WhatsApp open your phone's app with a sample number.",
          )}
        </p>
        {notice ? (
          <p role="status" className="notice-pop rounded-xl bg-ink px-4 py-3 text-sm leading-6 text-ivory">
            {notice}
          </p>
        ) : null}
        {visible.length === 0 ? (
          <p className="rounded-xl border border-dashed border-line px-4 py-8 text-center text-sm text-muted">
            {t("এই ফিল্টারে কোনো স্যাম্পল লিড নেই।", "No sample leads in this filter.")}
          </p>
        ) : (
          <ul className="space-y-3">
            {visible.map((lead) => (
              <LeadRow
                key={lead.id}
                lead={lead}
                flashed={flashedId === lead.id}
                onSms={() => sendSms(lead.id)}
                onNotify={notify}
              />
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function LeadRow({
  lead,
  flashed,
  onSms,
  onNotify,
}: {
  lead: Lead;
  flashed: boolean;
  onSms: () => void;
  onNotify: (message: string) => void;
}) {
  const t = useT();
  const name = t(lead.name, nameEn[lead.id] ?? lead.name);
  const status = t(lead.status, labelEn[lead.status] ?? lead.status);
  const digits = normalizePhone(lead.phone);
  const formatted = formatPhone(digits);
  const wa = toWaDigits(lead.phone);
  const showNormalized = lead.phone !== formatted;
  const tone = statusTone(lead.status);
  const smsLabel = lead.status === "পেন্ডিং" ? t("৩০-মিনিট SMS পাঠান", "Send 30-minute SMS") : status;
  const telHref = wa ? `tel:+${wa}` : undefined;
  const waHref = wa
    ? `https://wa.me/${wa}?text=${encodeURIComponent(
        `আসসালামু আলাইকুম ${lead.name}, আপনার ${formatTaka(lead.cart)} এর অসম্পূর্ণ অর্ডারটি এখনো বাকি আছে। শেষ করতে চাইলে রিপ্লাই দিন।`,
      )}`
    : undefined;

  return (
    <li className={`rounded-xl border border-line p-4 ${flashed ? "row-flash border-emerald" : ""}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <span
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-semibold text-white ${avatarClass[lead.source]}`}
            aria-hidden="true"
          >
            {initials(name)}
          </span>
          <div className="min-w-0">
            <h3 className="text-base font-semibold">{name}</h3>
            <p className="mt-1 font-numeric text-sm font-medium tabular-nums">{lead.phone}</p>
            {showNormalized ? (
              <p className="mt-1 text-[13px] text-muted">
                {t("নরমাল ফর্ম:", "Normalized:")} <span className="font-numeric tabular-nums text-ink">{formatted}</span>
              </p>
            ) : null}
          </div>
        </div>
        <span className={`inline-flex min-h-7 items-center rounded-full px-2.5 text-[13px] font-semibold ${statusClass[tone]}`}>
          {status}
        </span>
      </div>
      <dl className="mt-3 grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
        <div>
          <dt className="text-[13px] text-muted">{t("সোর্স", "Source")}</dt>
          <dd className="mt-1">
            <span className={`inline-flex rounded-full px-2.5 py-1 text-[13px] font-semibold ${sourceClass[lead.source]}`}>
              {lead.source}
            </span>
          </dd>
        </div>
        <div>
          <dt className="text-[13px] text-muted">{t("কার্ট", "Cart")}</dt>
          <dd className="mt-0.5 font-numeric font-semibold tabular-nums">{formatTaka(lead.cart)}</dd>
        </div>
        <div>
          <dt className="text-[13px] text-muted">{t("সময়", "Time")}</dt>
          <dd className="mt-0.5">
            <span className="font-numeric font-semibold tabular-nums">{lead.minutesAgo}</span> {t("মিনিট আগে", "min ago")}
          </dd>
        </div>
      </dl>
      <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
        <button type="button" className={`${primaryBtn} sm:min-w-44`} disabled={lead.status !== "পেন্ডিং"} onClick={onSms}>
          {smsLabel}
        </button>
        {telHref ? (
          <a
            href={telHref}
            className={`${secondaryBtn} gap-2`}
            onClick={() => onNotify(t(`কল খোলা হচ্ছে: +${wa} (স্যাম্পল নম্বর)`, `Opening call: +${wa} (sample number)`))}
          >
            <Phone className="h-4 w-4" aria-hidden="true" />
            Call
          </a>
        ) : null}
        {waHref ? (
          <a
            href={waHref}
            target="_blank"
            rel="noopener noreferrer"
            className={`${secondaryBtn} gap-2`}
            onClick={() => onNotify(t(`WhatsApp খোলা হচ্ছে: +${wa} (স্যাম্পল নম্বর)`, `Opening WhatsApp: +${wa} (sample number)`))}
          >
            <MessageCircle className="h-4 w-4" aria-hidden="true" />
            WhatsApp
          </a>
        ) : null}
      </div>
    </li>
  );
}
