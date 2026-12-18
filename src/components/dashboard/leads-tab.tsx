"use client";

import { api } from "@/lib/api-client";
import { formatPhone, formatTaka, toWaDigits } from "@/lib/format";
import { darkField, panel } from "@/components/dashboard/theme";
import type { LeadView } from "@/lib/view-types";
import { MessageCircle, Phone, Search, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";

const filters = [
  { id: "", label: "সব" },
  { id: "incomplete", label: "অসম্পূর্ণ" },
  { id: "recovered", label: "উদ্ধার হয়েছে" },
  { id: "ordered", label: "অর্ডার" },
  { id: "blocked", label: "ব্লকড" },
] as const;

type FilterId = (typeof filters)[number]["id"];

const statusLabel: Record<string, string> = {
  incomplete: "অসম্পূর্ণ",
  recovered: "উদ্ধার হয়েছে",
  ordered: "অর্ডার",
  blocked: "ব্লকড",
};

const statusStyle: Record<string, string> = {
  incomplete: "bg-[#F97316]/15 text-[#FDBA74]",
  recovered: "bg-[#10B981]/15 text-[#34D399]",
  ordered: "bg-[#22D3EE]/15 text-[#67E8F9]",
  blocked: "bg-[#EF4444]/15 text-[#FCA5A5]",
};

const accent: Record<string, string> = {
  incomplete: "border-l-[#D97706]",
  recovered: "border-l-[#10B981]",
  ordered: "border-l-[#0E7490]",
  blocked: "border-l-[#DC2626]",
};

const sourceLabel: Record<string, string> = {
  manual: "ম্যানুয়াল",
  snippet: "ওয়েবসাইট",
  facebook: "ফেসবুক",
  order: "ফেসবুক",
  webhook: "ওয়েবহুক",
};

const emptyCounts: Record<FilterId, number> = { "": 0, incomplete: 0, recovered: 0, ordered: 0, blocked: 0 };

function courierLabel(summary: Record<string, unknown>): string {
  return typeof summary.label === "string" && summary.label ? summary.label : "স্টোর হিস্ট্রি / আনভেরিফায়েড";
}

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

function formatWhen(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("bn-BD", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(date);
}

function riskBadge(lead: LeadView): { label: string; className: string } {
  if (lead.status === "blocked" || lead.riskLevel === "blocked" || lead.codDecision === "blocked") {
    return { label: "ব্লকড", className: "bg-[#EF4444]/15 text-[#FCA5A5]" };
  }
  const source = courierSource(lead.courierSummary);
  const ratio = courierRatio(lead.courierSummary);
  if (source === "unverified" || ratio === null) {
    return { label: "আনভেরিফায়েড", className: "bg-white/10 text-[#94A3B8]" };
  }
  if (source === "bdcourier") {
    const tone = ratio >= 80 ? "bg-[#10B981]/15 text-[#34D399]" : ratio >= 50 ? "bg-[#F59E0B]/15 text-[#FBBF24]" : "bg-[#EF4444]/15 text-[#FCA5A5]";
    return { label: `রেশিও ${ratio}%`, className: tone };
  }
  return { label: `স্টোর হিস্ট্রি ${ratio}%`, className: "bg-white/10 text-white" };
}

export function LeadsTab({
  manualOpen = false,
  onManualOpenChange,
  onChanged,
}: {
  manualOpen?: boolean;
  onManualOpenChange?: (open: boolean) => void;
  onChanged?: () => void;
}) {
  const [status, setStatus] = useState<FilterId>("");
  const [query, setQuery] = useState("");
  const [leads, setLeads] = useState<LeadView[]>([]);
  const [counts, setCounts] = useState<Record<FilterId, number>>(emptyCounts);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(true);
  const [smsPending, setSmsPending] = useState(false);
  const closeManual = useCallback(() => {
    onManualOpenChange?.(false);
  }, [onManualOpenChange]);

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

  async function sendSms() {
    setSmsPending(true);
    setNotice("");
    setError("");
    try {
      const result = await api<{ sent: number; failed: number; skipped: number }>("/api/sms/process", { method: "POST" });
      setNotice(`পাঠানো ${result.sent}টি, ব্যর্থ ${result.failed}টি, এড়ানো ${result.skipped}টি।`);
      await load();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "SMS পাঠানো যায়নি।");
    } finally {
      setSmsPending(false);
    }
  }

  return (
    <div className="grid gap-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex gap-2 overflow-x-auto pb-1" role="group" aria-label="লিড ফিল্টার">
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
                <span className={`font-numeric tabular-nums ${selected ? "text-[#041510]/70" : "text-[#94A3B8]"}`}>{counts[item.id]}</span>
              </button>
            );
          })}
        </div>
        <button type="button" className="glow-btn shrink-0 whitespace-nowrap" onClick={() => void sendSms()} disabled={smsPending}>
          {smsPending ? "পাঠানো হচ্ছে…" : "পেন্ডিং SMS পাঠান"}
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
          নাম বা ফোন
        </label>
        <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-white/35" aria-hidden="true" />
        <input
          id="lead-search"
          className={`${darkField} pr-24 pl-10`}
          placeholder="নাম বা ফোন"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        <button className="absolute top-1/2 right-1.5 min-h-9 -translate-y-1/2 rounded-lg px-3 text-sm font-semibold text-emerald" type="submit">
          খুঁজুন
        </button>
      </form>

      {notice ? (
        <p role="status" className="notice-pop rounded-2xl border border-[#10B981]/30 bg-[#10B981]/10 px-4 py-3 text-sm leading-6 text-[#34D399]">
          {notice}
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="rounded-2xl border border-[#EF4444]/30 bg-[#EF4444]/10 px-4 py-3 text-sm leading-6 text-[#FCA5A5]">
          {error}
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

      {loading ? <p className="text-sm text-[#94A3B8]">লিড লোড হচ্ছে…</p> : null}
      {!loading && leads.length === 0 ? (
        <section className={`${panel} p-6 text-center`}>
          <h2 className="text-lg font-semibold text-white">কোনো লিড নেই</h2>
          <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-[#94A3B8]">
            এই ফিল্টারে এখনো কিছু আসেনি। নতুন স্টোরে সংখ্যা ০ থাকে — নমুনা লিড যোগ করা হয় না।
          </p>
        </section>
      ) : null}

      <ul className="grid gap-3">
        {leads.map((lead) => {
          const phone = lead.phoneNormalized;
          const wa = phone ? toWaDigits(phone) : null;
          const risk = riskBadge(lead);
          const when = formatWhen(lead.createdAt);
          const source = lead.source ? (sourceLabel[lead.source] ?? lead.source) : "অজানা সোর্স";
          const shownPhone = phone && phone.length === 11 ? formatPhone(phone) : phone || lead.phoneRaw || "ফোন নেই";
          return (
            <li key={lead.id} className={`${panel} border-l-4 p-4 sm:p-5 ${accent[lead.status] ?? "border-l-white/20"}`}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex min-w-0 items-start gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#10B981]/15 text-sm font-semibold text-[#34D399] ring-1 ring-[#10B981]/40" aria-hidden="true">
                    {(lead.customerName || "•").trim().slice(0, 1)}
                  </span>
                  <div className="min-w-0">
                    <p className="font-semibold text-white">{lead.customerName || "নাম নেই"}</p>
                    <p className="mt-0.5 font-numeric text-sm tabular-nums text-[#94A3B8]">{shownPhone}</p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <span className={`inline-flex min-h-7 items-center rounded-full px-2.5 text-xs font-semibold ${statusStyle[lead.status] ?? "bg-white/10 text-white"}`}>
                    {statusLabel[lead.status] ?? lead.status}
                  </span>
                  <span className={`inline-flex min-h-7 items-center rounded-full px-2.5 text-xs font-semibold ${risk.className}`}>
                    {risk.label}
                  </span>
                </div>
              </div>
              <p className="mt-3 text-sm text-white">
                {lead.productSummary || "পণ্য লেখা নেই"}
                <span className="text-[#94A3B8]"> · </span>
                <span className="font-numeric font-semibold tabular-nums">{formatTaka(lead.cartValue)}</span>
              </p>
              <p className="mt-1 text-sm leading-6 text-[#94A3B8]">{courierLabel(lead.courierSummary)}</p>
              <p className="text-xs leading-5 text-[#94A3B8]">
                {lead.isDhaka ? "ঢাকার ভেতরে" : "ঢাকার বাইরে"} · {source}
                {lead.advanceRequired > 0 ? (
                  <>
                    {" "}
                    · অগ্রিম <span className="font-numeric font-semibold tabular-nums text-white">{formatTaka(lead.advanceRequired)}</span>
                  </>
                ) : null}
                {lead.smsStatus === "sent" ? " · SMS পাঠানো হয়েছে" : null}
                {when ? ` · ${when}` : null}
              </p>
              <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
                {wa ? (
                  <a className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-[#10B981] px-4 text-sm font-semibold text-[#041510]" href={`tel:+${wa}`}>
                    <Phone className="h-4 w-4" aria-hidden="true" />
                    কল
                  </a>
                ) : null}
                {wa ? (
                  <a
                    className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-[#25D366] px-4 text-sm font-semibold text-[#052e16]"
                    href={`https://wa.me/${wa}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <MessageCircle className="h-4 w-4" aria-hidden="true" />
                    WhatsApp
                  </a>
                ) : null}
                <button type="button" className="inline-flex min-h-11 items-center justify-center rounded-full border border-white/10 bg-white/5 px-3.5 text-sm font-semibold text-white" onClick={() => void act(lead.id, { status: "recovered" })}>
                  উদ্ধার হয়েছে
                </button>
                <button type="button" className="inline-flex min-h-11 items-center justify-center rounded-full border border-white/10 bg-white/5 px-3.5 text-sm font-semibold text-white" onClick={() => void act(lead.id, { status: "ordered" })}>
                  অর্ডার কনফার্ম
                </button>
                <button type="button" className="inline-flex min-h-11 items-center justify-center rounded-full border border-[#EF4444]/40 bg-[#EF4444]/10 px-3.5 text-sm font-semibold text-[#FCA5A5]" onClick={() => void act(lead.id, { blacklist: true })}>
                  ব্ল্যাকলিস্ট
                </button>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function ManualLead({ onClose, onCreated }: { onClose: () => void; onCreated: () => void }) {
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
              নতুন লিড যোগ করুন
            </h2>
            <p className="mt-1 text-sm text-[#94A3B8]">ঢাকার ভেতরে, অসম্পূর্ণ লিড হিসেবে সেভ হবে।</p>
          </div>
          <button type="button" className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/10 text-[#94A3B8]" onClick={onClose} aria-label="বন্ধ করুন">
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        <label className="grid gap-1.5 text-sm font-medium text-white/80">
          নাম
          <input ref={firstField} className={darkField} value={name} onChange={(event) => setName(event.target.value)} />
        </label>
        <label className="grid gap-1.5 text-sm font-medium text-white/80">
          ফোন
          <input className={darkField} required value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="০১৭… বা 017…" />
        </label>
        <label className="grid gap-1.5 text-sm font-medium text-white/80">
          পণ্য
          <input className={darkField} value={product} onChange={(event) => setProduct(event.target.value)} />
        </label>
        <label className="grid gap-1.5 text-sm font-medium text-white/80">
          দাম
          <input className={darkField} inputMode="numeric" value={price} onChange={(event) => setPrice(event.target.value)} />
        </label>
        {error ? <p className="text-sm text-[#FCA5A5] sm:col-span-2">{error}</p> : null}
        <button className="glow-btn sm:col-span-2" type="submit" disabled={pending}>
          {pending ? "সেভ হচ্ছে…" : "লিড যোগ করুন"}
        </button>
      </form>
    </div>
  );
}
