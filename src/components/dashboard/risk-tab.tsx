"use client";

import { api } from "@/lib/api-client";
import { card, primaryBtn, secondaryBtn, textField } from "@/lib/ui";
import type { BlacklistEntry } from "@/lib/view-types";
import { useEffect, useState, type FormEvent } from "react";

type RiskPayload = {
  phone: string;
  risk: {
    codDecision: string;
    riskLevel: string;
    riskScore: number;
    advanceRequired: number;
    duplicateWarning: boolean;
    blacklisted: boolean;
    courier: {
      source: string;
      successRatio: number | null;
      totalOrders: number;
      deliveredOrders: number;
      cancelledOrders: number;
      label: string;
      note?: string;
      providerBreakdown: Record<string, { total: number; delivered: number; cancelled: number; ratio: number | null }>;
    };
  };
};

const decisionLabel: Record<string, string> = {
  full_cod: "সম্পূর্ণ COD",
  partial_cod: "আংশিক COD — অগ্রিম লাগবে",
  blocked: "ব্লক",
};

export function RiskTab() {
  const [phone, setPhone] = useState("");
  const [isDhaka, setIsDhaka] = useState(true);
  const [result, setResult] = useState<RiskPayload | null>(null);
  const [entries, setEntries] = useState<BlacklistEntry[]>([]);
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function loadList() {
    const data = await api<{ entries: BlacklistEntry[] }>("/api/dashboard/blacklist");
    setEntries(data.entries);
  }

  useEffect(() => {
    const controller = new AbortController();
    api<{ entries: BlacklistEntry[] }>("/api/dashboard/blacklist", { signal: controller.signal })
      .then((data) => setEntries(data.entries))
      .catch((caught: unknown) => {
        if (!controller.signal.aborted) setError(caught instanceof Error ? caught.message : "ব্ল্যাকলিস্ট লোড করা যায়নি।");
      });
    return () => controller.abort();
  }, []);

  async function onCheck(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError("");
    setResult(null);
    try {
      const data = await api<RiskPayload>("/api/dashboard/risk-check", {
        method: "POST",
        body: JSON.stringify({ phone, isDhaka }),
      });
      setResult(data);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "চেক করা যায়নি।");
    } finally {
      setPending(false);
    }
  }

  async function onAdd(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    try {
      await api("/api/dashboard/blacklist", {
        method: "POST",
        body: JSON.stringify({ phone, reason }),
      });
      setReason("");
      await loadList();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "যোগ করা যায়নি।");
    }
  }

  async function remove(id: string) {
    setError("");
    try {
      await api(`/api/dashboard/blacklist/${id}`, { method: "DELETE" });
      await loadList();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "মুছে ফেলা যায়নি।");
    }
  }

  const courier = result?.risk.courier;
  const breakdown = courier ? Object.entries(courier.providerBreakdown) : [];

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <section className={`${card} p-5`}>
        <h2 className="text-lg font-semibold text-ink">ইনস্ট্যান্ট রিস্ক চেক</h2>
        <p className="mt-2 text-sm leading-6 text-muted">লাইভ API না থাকলে ফলাফল স্টোর হিস্ট্রি / আনভেরিফায়েড। নকল কুরিয়ার রেশিও দেখানো হয় না।</p>
        <form className="mt-4 grid gap-3" onSubmit={onCheck}>
          <label className="grid gap-1 text-sm font-medium">
            ফোন
            <input className={textField} required value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="০১৭… বা 017…" />
          </label>
          <label className="flex min-h-11 items-center gap-2 text-sm">
            <input type="checkbox" checked={isDhaka} onChange={(event) => setIsDhaka(event.target.checked)} />
            ঢাকার ভেতরে
          </label>
          <button className={primaryBtn} type="submit" disabled={pending}>{pending ? "চেক হচ্ছে…" : "রিস্ক চেক করুন"}</button>
        </form>
        {courier ? (
          <div className="mt-4 rounded-xl bg-ivory p-3 text-sm leading-6">
            <p className="font-semibold text-ink">{courier.label}</p>
            <p>সিদ্ধান্ত: {decisionLabel[result?.risk.codDecision ?? ""] ?? result?.risk.codDecision}</p>
            <p>রেশিও: {courier.successRatio === null ? "নেই" : `${courier.successRatio}%`}</p>
            <p>অগ্রিম: ৳{result?.risk.advanceRequired ?? 0}</p>
            {result?.risk.duplicateWarning ? <p>গত ৩০ মিনিটে একই নম্বরে আরেকটি লিড আছে।</p> : null}
            {courier.note ? <p className="text-muted">{courier.note}</p> : null}
            {breakdown.length > 0 ? (
              <ul className="mt-2 grid gap-1">
                {breakdown.map(([name, stat]) => (
                  <li key={name}>
                    {name === "store" ? "স্টোর হিস্ট্রি" : name}: {stat.delivered}/{stat.total}
                    {stat.ratio === null ? "" : ` (${stat.ratio}%)`}
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        ) : null}
      </section>
      <section className={`${card} p-5`}>
        <h2 className="text-lg font-semibold text-ink">ব্ল্যাকলিস্ট</h2>
        <form className="mt-4 grid gap-3" onSubmit={onAdd}>
          <label className="grid gap-1 text-sm font-medium">
            কারণ (ঐচ্ছিক)
            <input className={textField} value={reason} onChange={(event) => setReason(event.target.value)} />
          </label>
          <button className={secondaryBtn} type="submit">নম্বর যোগ করুন</button>
        </form>
        {error ? <p className="mt-3 text-sm text-danger">{error}</p> : null}
        {entries.length === 0 ? <p className="mt-4 text-sm text-muted">ব্ল্যাকলিস্ট খালি।</p> : null}
        <ul className="mt-4 grid gap-2">
          {entries.map((entry) => (
            <li key={entry.id} className="flex items-center justify-between gap-3 rounded-xl border border-line px-3 py-2">
              <div>
                <p className="font-numeric text-sm font-semibold">{entry.phoneNormalized}</p>
                <p className="text-xs text-muted">{entry.reason || "কারণ লেখা নেই"}</p>
              </div>
              <button type="button" className="text-sm font-semibold text-danger" onClick={() => void remove(entry.id)}>
                সরান
              </button>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
