"use client";

import { useI18n } from "@/components/dashboard/prefs";
import { api } from "@/lib/api-client";
import { formatLeadWhen } from "@/lib/locale-format";
import { formatPhone, toWaDigits } from "@/lib/format";
import { darkField, panel } from "@/components/dashboard/theme";
import type { LeadView } from "@/lib/view-types";
import { MessageCircle, Phone, Search, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";

type FilterId = "" | "incomplete" | "recovered" | "ordered" | "blocked";

const accent: Record<string, string> = {
  incomplete: "border-l-[#D97706]",
  recovered: "border-l-[#10B981]",
  ordered: "border-l-[#0E7490]",
  blocked: "border-l-[#DC2626]",
};

const emptyCounts: Record<FilterId, number> = { "": 0, incomplete: 0, recovered: 0, ordered: 0, blocked: 0 };

function courierSource(summary: Record<string, unknown>): string {
  return typeof summary.source === "string" ? summary.source : "";
}

function courierRatio(summary: Record<string, unknown>): number | null {
  return typeof summary.successRatio === "number" ? summary.successRatio : null;
}

function tally(leads: LeadView[]): Record<FilterId, number> {
  const counts: Record<FilterId, number> = { "": leads.length, incomplete: 0, recovered: 0, ordered: 0, blocked: 0 };
  for (const lead of leads) {
    if (lead.status === "incomplete" || lead.status === "recovered" || lead.status === "ordered" || lead.status === "blocked") {
      counts[lead.status] += 1;
    }
  }
  return counts;
}

async function fetchLeadBundle(status: string, query: string, signal?: AbortSignal) {
  const queryText = query.trim();
  const params = new URLSearchParams();
  if (status) params.set("status", status);
  if (queryText) params.set("q", queryText);
  const countParams = new URLSearchParams();
  if (queryText) countParams.set("q", queryText);
  const listPromise = api<{ leads: LeadView[] }>(`/api/dashboard/leads?${params.toString()}`, { signal });
  const countPromise = status
    ? api<{ leads: LeadView[] }>(`/api/dashboard/leads?${countParams.toString()}`, { signal })
    : Promise.resolve(null);
  const [list, all] = await Promise.all([listPromise, countPromise]);
  const counts = tally(all?.leads ?? list.leads);
  if (status === "incomplete" || status === "recovered" || status === "ordered" || status === "blocked") {
    counts[status] = Math.max(counts[status], list.leads.length);
  }
  return { leads: list.leads, counts };
}

/** Customer-facing WhatsApp text: always Bangla, prefilled so the seller only presses send. */
function recoveryWhatsAppText(storeName: string, lead: LeadView): string {
  const name = lead.customerName?.trim();
  const product = lead.productSummary?.trim();
  const price = lead.cartValue > 0 ? ` (৳${lead.cartValue.toLocaleString("en-IN")})` : "";
  const what = product ? `${product}${price}` : `অর্ডারটি${price}`;
  return [
    `আসসালামু আলাইকুম${name ? ` ${name}` : ""},`,
    `${storeName || "আমাদের স্টোর"} থেকে বলছি। আপনার ${what} অর্ডারটি শেষ হয়নি।`,
    "অর্ডারটি কনফার্ম করে দেব? এখানে রিপ্লাই দিলেই হবে।",
  ].join("\n");
}

export function LeadsTab({
  storeName = "",
  manualOpen = false,
  onManualOpenChange,
  onChanged,
}: {
  storeName?: string;
  manualOpen?: boolean;
  onManualOpenChange?: (open: boolean) => void;
  onChanged?: () => void;
}) {
  const { locale, t, count, taka, message, courier } = useI18n();
  const copy = t.leads;
  const [status, setStatus] = useState<FilterId>("");
  const [query, setQuery] = useState("");
  const [leads, setLeads] = useState<LeadView[]>([]);
  const [counts, setCounts] = useState<Record<FilterId, number>>(emptyCounts);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(true);
  const [smsPending, setSmsPending] = useState(false);
  const [deletingId, setDeletingId] = useState("");
  const closeManual = useCallback(() => {
    onManualOpenChange?.(false);
  }, [onManualOpenChange]);

  const filters = [
    { id: "" as const, label: copy.all },
    { id: "incomplete" as const, label: copy.incomplete },
    { id: "recovered" as const, label: copy.recovered },
    { id: "ordered" as const, label: copy.ordered },
    { id: "blocked" as const, label: copy.blocked },
  ];
  const statusLabel: Record<string, string> = {
    incomplete: copy.incomplete,
    recovered: copy.recovered,
    ordered: copy.ordered,
    blocked: copy.blocked,
  };
  const statusStyle: Record<string, string> = {
    incomplete: "bg-[#F97316]/15 text-[#FDBA74]",
    recovered: "bg-[#10B981]/15 text-[#34D399]",
    ordered: "bg-[#22D3EE]/15 text-[#67E8F9]",
    blocked: "bg-[#EF4444]/15 text-[#FCA5A5]",
  };

  function riskBadge(lead: LeadView): { label: string; className: string } {
    if (lead.status === "blocked" || lead.riskLevel === "blocked" || lead.codDecision === "blocked") {
      return { label: copy.blocked, className: "bg-[#EF4444]/15 text-[#FCA5A5]" };
    }
    const source = courierSource(lead.courierSummary);
    const ratio = courierRatio(lead.courierSummary);
    if (source === "unverified" || ratio === null) {
      return { label: copy.unverified, className: "bg-white/10 text-[#94A3B8]" };
    }
    const shown = count(ratio);
    if (source === "bdcourier") {
      const tone = ratio >= 80 ? "bg-[#10B981]/15 text-[#34D399]" : ratio >= 50 ? "bg-[#F59E0B]/15 text-[#FBBF24]" : "bg-[#EF4444]/15 text-[#FCA5A5]";
      return { label: copy.ratio(shown), className: tone };
    }
    return { label: copy.history(shown), className: "bg-white/10 text-white" };
  }

  async function load(nextStatus = status, nextQuery = query) {
    setLoading(true);
    setError("");
    try {
      const data = await fetchLeadBundle(nextStatus, nextQuery);
      setLeads(data.leads);
      setCounts(data.counts);
      onChanged?.();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "লিড লোড করা যায়নি।");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      fetchLeadBundle(status, query, controller.signal)
        .then((data) => {
          setLeads(data.leads);
          setCounts(data.counts);
          setError("");
        })
        .catch((caught: unknown) => {
          if (controller.signal.aborted) return;
          setError(caught instanceof Error ? caught.message : "লিড লোড করা যায়নি।");
        })
        .finally(() => {
          if (!controller.signal.aborted) setLoading(false);
        });
    }, 200);
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [status, query]);

  async function act(id: string, body: Record<string, unknown>) {
    setNotice("");
    setError("");
    try {
      await api(`/api/dashboard/leads/${id}`, { method: "PATCH", body: JSON.stringify(body) });
      await load();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "আপডেট করা যায়নি।");
    }
  }

  async function removeTest(id: string) {
    setNotice("");
    setError("");
    setDeletingId(id);
    try {
      await api(`/api/dashboard/leads/${id}`, { method: "DELETE" });
      await load();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "টেস্ট লিড মুছা যায়নি।");
    } finally {
      setDeletingId("");
    }
  }

  async function sendSms() {
    setSmsPending(true);
    setNotice("");
    setError("");
    try {
      const result = await api<{ sent: number; failed: number; skipped: number }>("/api/sms/process", { method: "POST" });
      setNotice(copy.smsResult(count(result.sent), count(result.failed), count(result.skipped)));
      await load();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "SMS পাঠানো যায়নি।");
    } finally {
      setSmsPending(false);
    }
  }

  return (
    <div className="grid min-w-0 gap-4">
      <div className="flex min-w-0 flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex min-w-0 gap-2 overflow-x-auto pb-1" role="group" aria-label={copy.filterAria}>
          {filters.map((item) => {
            const selected = status === item.id;
            return (
              <button
                key={item.id || "all"}
                type="button"
                aria-pressed={selected}
                className={`inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full px-4 text-sm font-semibold ${
                  selected ? "bg-[#10B981] text-[#041510]" : "border border-white/10 bg-white/5 text-white/80"
                }`}
                onClick={() => {
                  setLoading(true);
                  setLeads([]);
                  setStatus(item.id);
                }}
              >
                {item.label}
                <span className={`font-numeric tabular-nums ${selected ? "text-[#041510]/70" : "text-[#94A3B8]"}`}>{count(counts[item.id])}</span>
              </button>
            );
          })}
        </div>
        <button type="button" className="glow-btn shrink-0 whitespace-nowrap" onClick={() => void sendSms()} disabled={smsPending}>
          {smsPending ? copy.sending : copy.sendSms}
        </button>
      </div>

      <form
        className="relative"
        onSubmit={(event) => {
          event.preventDefault();
          void load();
        }}
      >
        <label className="sr-only" htmlFor="lead-search">
          {copy.searchLabel}
        </label>
        <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-white/35" aria-hidden="true" />
        <input
          id="lead-search"
          className={`${darkField} pr-24 pl-10`}
          placeholder={copy.searchLabel}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        <button className="absolute top-1/2 right-1.5 min-h-9 -translate-y-1/2 rounded-lg px-3 text-sm font-semibold text-emerald" type="submit">
          {copy.search}
        </button>
      </form>

      {notice ? (
        <p role="status" className="notice-pop rounded-2xl border border-[#10B981]/30 bg-[#10B981]/10 px-4 py-3 text-sm leading-6 text-[#34D399]">
          {notice}
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="rounded-2xl border border-[#EF4444]/30 bg-[#EF4444]/10 px-4 py-3 text-sm leading-6 text-[#FCA5A5]">
          {message(error)}
        </p>
      ) : null}

      {manualOpen ? (
        <ManualLead
          onClose={closeManual}
          onCreated={() => {
            closeManual();
            void load();
          }}
        />
      ) : null}

      {loading ? <p className="text-sm text-[#94A3B8]">{copy.loading}</p> : null}
      {!loading && leads.length === 0 ? (
        <section className={`${panel} p-6 text-center`}>
          <h2 className="text-lg font-semibold text-white">{copy.emptyTitle}</h2>
          <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-[#94A3B8]">{copy.emptyBody}</p>
        </section>
      ) : null}

      <ul className="grid gap-3">
        {leads.map((lead) => {
          const phone = lead.phoneNormalized;
          const wa = phone ? toWaDigits(phone) : null;
          const risk = riskBadge(lead);
          const when = formatLeadWhen(lead.createdAt, locale);
          const sourceKey = lead.source && lead.source in copy.sources ? (lead.source as keyof typeof copy.sources) : null;
          const source = sourceKey ? copy.sources[sourceKey] : lead.source || copy.unknownSource;
          const shownPhone = phone && phone.length === 11 ? formatPhone(phone) : phone || lead.phoneRaw || copy.noPhone;
          const summaryLabel = typeof lead.courierSummary.label === "string" && lead.courierSummary.label ? courier(lead.courierSummary.label) : courier("স্টোর হিস্ট্রি / আনভেরিফায়েড");
          return (
            <li key={lead.id} className={`${panel} border-l-4 p-4 sm:p-5 ${accent[lead.status] ?? "border-l-white/20"}`}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex min-w-0 items-start gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#10B981]/15 text-sm font-semibold text-[#34D399] ring-1 ring-[#10B981]/40" aria-hidden="true">
                    {(lead.customerName || "•").trim().slice(0, 1)}
                  </span>
                  <div className="min-w-0">
                    <p className="font-semibold text-white">{lead.customerName || copy.noName}</p>
                    <p className="mt-0.5 font-numeric text-sm tabular-nums text-[#94A3B8]">{shownPhone}</p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {lead.source === "test" ? (
                    <span className="inline-flex min-h-7 items-center rounded-full bg-[#F59E0B]/15 px-2.5 text-xs font-semibold text-[#FBBF24]">
                      {copy.testBadge}
                    </span>
                  ) : null}
                  <span className={`inline-flex min-h-7 items-center rounded-full px-2.5 text-xs font-semibold ${statusStyle[lead.status] ?? "bg-white/10 text-white"}`}>
                    {statusLabel[lead.status] ?? lead.status}
                  </span>
                  <span className={`inline-flex min-h-7 items-center rounded-full px-2.5 text-xs font-semibold ${risk.className}`}>
                    {risk.label}
                  </span>
                </div>
              </div>
              <p className="mt-3 text-sm text-white">
                {lead.productSummary || copy.noProduct}
                <span className="text-[#94A3B8]"> · </span>
                <span className="font-numeric font-semibold tabular-nums">{taka(lead.cartValue)}</span>
              </p>
              <p className="mt-1 text-sm leading-6 text-[#94A3B8]">{summaryLabel}</p>
              <p className="text-xs leading-5 text-[#94A3B8]">
                {lead.isDhaka ? copy.inside : copy.outside} · {source}
                {lead.advanceRequired > 0 ? (
                  <>
                    {" "}
                    · {copy.advance} <span className="font-numeric font-semibold tabular-nums text-white">{taka(lead.advanceRequired)}</span>
                  </>
                ) : null}
                {lead.smsStatus === "sent" ? ` · ${copy.smsSent}` : null}
                {when ? ` · ${when}` : null}
              </p>
              <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
                {wa ? (
                  <a className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-[#10B981] px-4 text-sm font-semibold text-[#041510]" href={`tel:+${wa}`}>
                    <Phone className="h-4 w-4" aria-hidden="true" />
                    {copy.call}
                  </a>
                ) : null}
                {wa ? (
                  <a
                    className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-[#25D366] px-4 text-sm font-semibold text-[#052e16]"
                    href={
                      lead.status === "incomplete"
                        ? `https://wa.me/${wa}?text=${encodeURIComponent(recoveryWhatsAppText(storeName, lead))}`
                        : `https://wa.me/${wa}`
                    }
                    target="_blank"
                    rel="noreferrer"
                  >
                    <MessageCircle className="h-4 w-4" aria-hidden="true" />
                    {copy.whatsapp}
                  </a>
                ) : null}
                <button type="button" className="inline-flex min-h-11 items-center justify-center rounded-full border border-white/10 bg-white/5 px-3.5 text-sm font-semibold text-white" onClick={() => void act(lead.id, { status: "recovered" })}>
                  {copy.markRecovered}
                </button>
                <button type="button" className="inline-flex min-h-11 items-center justify-center rounded-full border border-white/10 bg-white/5 px-3.5 text-sm font-semibold text-white" onClick={() => void act(lead.id, { status: "ordered" })}>
                  {copy.markOrdered}
                </button>
                <button type="button" className="inline-flex min-h-11 items-center justify-center rounded-full border border-[#EF4444]/40 bg-[#EF4444]/10 px-3.5 text-sm font-semibold text-[#FCA5A5]" onClick={() => void act(lead.id, { blacklist: true })}>
                  {copy.blacklist}
                </button>
                {lead.source === "test" ? (
                  <button
                    type="button"
                    className="inline-flex min-h-11 items-center justify-center rounded-full border border-[#EF4444]/40 bg-[#EF4444]/10 px-3.5 text-sm font-semibold text-[#FCA5A5] disabled:opacity-50"
                    onClick={() => void removeTest(lead.id)}
                    disabled={deletingId === lead.id}
                  >
                    {deletingId === lead.id ? copy.deleting : copy.deleteTest}
                  </button>
                ) : null}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function ManualLead({ onClose, onCreated }: { onClose: () => void; onCreated: () => void }) {
  const { t, message } = useI18n();
  const copy = t.leads;
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [product, setProduct] = useState("");
  const [price, setPrice] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const firstField = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    firstField.current?.focus();
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError("");
    try {
      await api("/api/dashboard/leads", {
        method: "POST",
        body: JSON.stringify({
          customerName: name,
          phone,
          productSummary: product,
          cartValue: price,
          source: "manual",
          status: "incomplete",
          isDhaka: true,
        }),
      });
      onCreated();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "লিড সেভ করা যায়নি।");
      setPending(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-3 sm:items-center" onClick={onClose}>
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby="new-lead-title"
        className={`${panel} grid max-h-[90vh] w-full max-w-lg gap-3 overflow-y-auto p-5 sm:grid-cols-2`}
        onClick={(event) => event.stopPropagation()}
        onSubmit={onSubmit}
      >
        <div className="flex items-start justify-between gap-3 sm:col-span-2">
          <div>
            <h2 id="new-lead-title" className="text-lg font-semibold text-white">
              {copy.manualTitle}
            </h2>
            <p className="mt-1 text-sm text-[#94A3B8]">{copy.manualBody}</p>
          </div>
          <button type="button" className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/10 text-[#94A3B8]" onClick={onClose} aria-label={copy.close}>
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        <label className="grid gap-1.5 text-sm font-medium text-white/80">
          {copy.name}
          <input ref={firstField} className={darkField} value={name} onChange={(event) => setName(event.target.value)} />
        </label>
        <label className="grid gap-1.5 text-sm font-medium text-white/80">
          {copy.phone}
          <input className={darkField} required value={phone} onChange={(event) => setPhone(event.target.value)} placeholder={copy.phonePh} />
        </label>
        <label className="grid gap-1.5 text-sm font-medium text-white/80">
          {copy.product}
          <input className={darkField} value={product} onChange={(event) => setProduct(event.target.value)} />
        </label>
        <label className="grid gap-1.5 text-sm font-medium text-white/80">
          {copy.price}
          <input className={darkField} inputMode="numeric" value={price} onChange={(event) => setPrice(event.target.value)} />
        </label>
        {error ? <p className="text-sm text-[#FCA5A5] sm:col-span-2">{message(error)}</p> : null}
        <button className="glow-btn sm:col-span-2" type="submit" disabled={pending}>
          {pending ? copy.saving : copy.add}
        </button>
      </form>
    </div>
  );
}
