"use client";

import { api } from "@/lib/api-client";
import { formatTaka } from "@/lib/format";
import { card, primaryBtn, secondaryBtn, textField } from "@/lib/ui";
import type { LeadView } from "@/lib/view-types";
import { useEffect, useState, type FormEvent } from "react";

const filters = [
  { id: "", label: "সব" },
  { id: "incomplete", label: "অসম্পূর্ণ" },
  { id: "recovered", label: "উদ্ধার" },
  { id: "ordered", label: "অর্ডার" },
  { id: "blocked", label: "ব্লক" },
] as const;

const statusLabel: Record<string, string> = {
  incomplete: "অসম্পূর্ণ",
  recovered: "উদ্ধার হয়েছে",
  ordered: "অর্ডার",
  blocked: "ব্লক",
};

function courierLabel(summary: Record<string, unknown>): string {
  return typeof summary.label === "string" && summary.label ? summary.label : "স্টোর হিস্ট্রি / আনভেরিফায়েড";
}

function waHref(phone: string | null): string | null {
  if (!phone || !/^01[3-9]\d{8}$/.test(phone)) return null;
  return `https://wa.me/880${phone.slice(1)}`;
}

export function LeadsTab() {
  const [status, setStatus] = useState("");
  const [query, setQuery] = useState("");
  const [leads, setLeads] = useState<LeadView[]>([]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(true);
  const [smsPending, setSmsPending] = useState(false);
  const [manualOpen, setManualOpen] = useState(false);

  async function load(nextStatus = status, nextQuery = query) {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams();
      if (nextStatus) params.set("status", nextStatus);
      if (nextQuery.trim()) params.set("q", nextQuery.trim());
      const data = await api<{ leads: LeadView[] }>(`/api/dashboard/leads?${params.toString()}`);
      setLeads(data.leads);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "লিড লোড করা যায়নি।");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      const params = new URLSearchParams();
      if (status) params.set("status", status);
      if (query.trim()) params.set("q", query.trim());
      api<{ leads: LeadView[] }>(`/api/dashboard/leads?${params.toString()}`, { signal: controller.signal })
        .then((data) => {
          setLeads(data.leads);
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
    await api(`/api/dashboard/leads/${id}`, { method: "PATCH", body: JSON.stringify(body) });
    await load();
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
      <div className="flex flex-wrap items-center gap-2">
        {filters.map((item) => (
          <button
            key={item.id || "all"}
            type="button"
            className={status === item.id ? primaryBtn : secondaryBtn}
            onClick={() => setStatus(item.id)}
          >
            {item.label}
          </button>
        ))}
        <button type="button" className={secondaryBtn} onClick={() => void sendSms()} disabled={smsPending}>
          {smsPending ? "পাঠানো হচ্ছে…" : "পেন্ডিং SMS পাঠান"}
        </button>
        <button type="button" className={secondaryBtn} onClick={() => setManualOpen((open) => !open)}>
          নতুন লিড
        </button>
      </div>
      <form
        className="flex gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          void load();
        }}
      >
        <input className={textField} placeholder="নাম বা ফোন" value={query} onChange={(event) => setQuery(event.target.value)} />
        <button className={secondaryBtn} type="submit">খুঁজুন</button>
      </form>
      {notice ? <p className="text-sm text-ink">{notice}</p> : null}
      {error ? <p className="text-sm text-danger">{error}</p> : null}
      {manualOpen ? <ManualLead onCreated={() => { setManualOpen(false); void load(); }} /> : null}
      {loading ? <p className="text-sm text-muted">লিড লোড হচ্ছে…</p> : null}
      {!loading && leads.length === 0 ? (
        <section className={`${card} p-5`}>
          <h2 className="text-lg font-semibold text-ink">কোনো লিড নেই</h2>
          <p className="mt-2 text-sm leading-6 text-muted">এই ফিল্টারে এখনো কিছু আসেনি। নতুন স্টোরে সংখ্যা ০ থাকে।</p>
        </section>
      ) : null}
      <ul className="grid gap-3">
        {leads.map((lead) => {
          const phone = lead.phoneNormalized;
          const whatsapp = waHref(phone);
          return (
            <li key={lead.id} className={`${card} p-4`}>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="font-semibold text-ink">{lead.customerName || "নাম নেই"}</p>
                  <p className="font-numeric text-sm text-muted">{phone || lead.phoneRaw || "ফোন নেই"}</p>
                </div>
                <p className="text-sm font-semibold text-emerald">{statusLabel[lead.status] ?? lead.status}</p>
              </div>
              <p className="mt-2 text-sm text-ink">{lead.productSummary || "পণ্য লেখা নেই"} · {formatTaka(lead.cartValue)}</p>
              <p className="mt-1 text-sm leading-6 text-muted">{courierLabel(lead.courierSummary)}</p>
              <p className="text-xs text-muted">{lead.isDhaka ? "ঢাকার ভেতরে" : "ঢাকার বাইরে"} · {lead.source || "অজানা সোর্স"}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {phone ? <a className={secondaryBtn} href={`tel:+880${phone.slice(1)}`}>কল</a> : null}
                {whatsapp ? (
                  <a className={secondaryBtn} href={whatsapp} target="_blank" rel="noreferrer">WhatsApp</a>
                ) : null}
                <button type="button" className={secondaryBtn} onClick={() => void act(lead.id, { status: "recovered" })}>উদ্ধার হয়েছে</button>
                <button type="button" className={secondaryBtn} onClick={() => void act(lead.id, { status: "ordered" })}>অর্ডার কনফার্ম</button>
                <button type="button" className={secondaryBtn} onClick={() => void act(lead.id, { blacklist: true })}>ব্ল্যাকলিস্ট</button>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function ManualLead({ onCreated }: { onCreated: () => void }) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [product, setProduct] = useState("");
  const [price, setPrice] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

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
    <form className={`${card} grid gap-3 p-4 sm:grid-cols-2`} onSubmit={onSubmit}>
      <label className="grid gap-1 text-sm font-medium">নাম<input className={textField} value={name} onChange={(event) => setName(event.target.value)} /></label>
      <label className="grid gap-1 text-sm font-medium">ফোন<input className={textField} required value={phone} onChange={(event) => setPhone(event.target.value)} /></label>
      <label className="grid gap-1 text-sm font-medium">পণ্য<input className={textField} value={product} onChange={(event) => setProduct(event.target.value)} /></label>
      <label className="grid gap-1 text-sm font-medium">দাম<input className={textField} inputMode="numeric" value={price} onChange={(event) => setPrice(event.target.value)} /></label>
      {error ? <p className="text-sm text-danger sm:col-span-2">{error}</p> : null}
      <button className={`${primaryBtn} sm:col-span-2`} type="submit" disabled={pending}>{pending ? "সেভ হচ্ছে…" : "লিড যোগ করুন"}</button>
    </form>
  );
}
