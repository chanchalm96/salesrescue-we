"use client";

import { useI18n } from "@/components/dashboard/prefs";
import { panel, quietBtn } from "@/components/dashboard/theme";
import { api } from "@/lib/api-client";
import { FileSpreadsheet, Wallet } from "lucide-react";
import { useEffect, useRef, useState } from "react";

type Match = { leadId: string; code: string; customer: string | null; status: string | null; expected: number; collected: number | null; charge: number | null; net: number | null; diff: number | null; settled: boolean };
type Payout = { id: string; amount: number; method: string; status: string; createdAt: string | null; paidAt: string | null; matched: boolean };
type Check = { rows: number; matched: Match[]; unknown: string[]; columns: { collected: string | null; charge: string | null }; fileNet: number; expected: number; shortCount: number };

function toBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1] ?? "");
    reader.onerror = () => reject(new Error("read"));
    reader.readAsDataURL(file);
  });
}

/** Upload the courier's payment file (CSV/Excel): see which parcels were paid short, then mark them paid in one go. */
export function PayoutFileCard({ onDone }: { onDone: () => void }) {
  const { tr, taka, count } = useI18n();
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<string>("");
  const [name, setName] = useState("");
  const [check, setCheck] = useState<Check | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");
  /** Steadfast only: its payouts, read straight from the API, so no file is needed. */
  const [payouts, setPayouts] = useState<Payout[] | null>(null);
  const [payoutId, setPayoutId] = useState("");
  const [payoutError, setPayoutError] = useState("");

  useEffect(() => {
    let alive = true;
    api<{ connected: boolean; payouts: Payout[] }>("/api/dashboard/money/steadfast-payouts")
      .then((res) => {
        if (alive) setPayouts(res.connected ? res.payouts : null);
      })
      .catch((e) => {
        if (alive) setPayoutError(e instanceof Error ? e.message : "");
      });
    return () => {
      alive = false;
    };
  }, []);

  async function checkPayout(id: string) {
    setError("");
    setDone("");
    setCheck(null);
    setFile("");
    setPayoutId(id);
    setBusy(true);
    try {
      const res = await api<{ check: Check }>("/api/dashboard/money/steadfast-payouts", { method: "POST", body: JSON.stringify({ payoutId: id }) });
      setCheck(res.check);
    } catch (e) {
      setError(e instanceof Error ? e.message : tr("পেমেন্টটা মেলানো যায়নি।", "Couldn't check the payout."));
    } finally {
      setBusy(false);
    }
  }

  async function pick(f: File | undefined) {
    if (!f) return;
    setError("");
    setDone("");
    setCheck(null);
    setPayoutId("");
    setBusy(true);
    try {
      const b64 = await toBase64(f);
      setFile(b64);
      setName(f.name);
      const res = await api<{ check: Check }>("/api/dashboard/money/payout-file", { method: "POST", body: JSON.stringify({ file: b64 }) });
      setCheck(res.check);
    } catch (e) {
      setError(e instanceof Error ? e.message : tr("ফাইলটা মেলানো যায়নি।", "Couldn't check the file."));
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  async function confirm() {
    setBusy(true);
    setError("");
    try {
      const res = payoutId
        ? await api<{ settled: { parcels: number; received: number } }>("/api/dashboard/money/steadfast-payouts", {
            method: "POST",
            body: JSON.stringify({ payoutId, confirm: true }),
          })
        : await api<{ settled: { parcels: number; received: number } }>("/api/dashboard/money/payout-file", {
            method: "POST",
            body: JSON.stringify({ file, confirm: true, note: name.slice(0, 100) }),
          });
      if (payoutId) setPayouts((list) => list?.map((p) => (p.id === payoutId ? { ...p, matched: true } : p)) ?? list);
      setDone(tr(`${count(res.settled.parcels)}টা পার্সেলের ${taka(res.settled.received)} পেয়েছি হিসেবে চিহ্ন দেওয়া হলো।`, `Marked ${res.settled.parcels} parcels (${taka(res.settled.received)}) as paid.`));
      setCheck(null);
      onDone();
    } catch (e) {
      setError(e instanceof Error ? e.message : tr("চিহ্ন দেওয়া যায়নি।", "Couldn't mark them."));
    } finally {
      setBusy(false);
    }
  }

  const open = check?.matched.filter((m) => !m.settled) ?? [];
  const short = check?.matched.filter((m) => m.diff !== null && m.diff < -5) ?? [];

  return (
    <section className={`${panel} p-5`}>
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#10B981]/15 text-[#34D399]">
          <FileSpreadsheet className="h-5 w-5" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <h2 className="font-semibold text-white">{tr("কুরিয়ারের পেমেন্ট মেলান", "Check the courier's payouts")}</h2>
          <p className="mt-1 text-xs leading-5 text-[#94A3B8]">
            {tr(
              "কুরিয়ার প্যানেল থেকে পেমেন্টের (ইনভয়েস) ফাইলটা নামিয়ে এখানে দিন, CSV বা Excel। প্রতিটা পার্সেলের টাকা আপনার হিসাবের সাথে মিলিয়ে দেখাবে কোনটায় কম এসেছে, তারপর এক চাপে সবগুলো \"টাকা পেয়েছি\" হবে।",
              "Download the payment (invoice) file from the courier panel and drop it here, CSV or Excel. Each parcel is checked against your numbers, short ones are shown, then one tap marks them all paid.",
            )}
          </p>
        </div>
      </div>
      {payouts ? (
        <div className="mt-4 rounded-xl border border-white/10 p-3">
          <p className="flex items-center gap-2 text-sm font-semibold text-white">
            <Wallet className="h-4 w-4 text-[#34D399]" aria-hidden="true" />
            {tr("Steadfast-এর পেমেন্ট, ফাইল ছাড়াই", "Steadfast payouts, no file needed")}
          </p>
          {payouts.length ? (
            <div className="mt-2 grid gap-1.5">
              {payouts.slice(0, 5).map((p) => (
                <div key={p.id} className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#E2E8F0]">
                  <span className="font-numeric">
                    {p.id} · {taka(p.amount)}
                    {p.paidAt || p.createdAt ? ` · ${String(p.paidAt || p.createdAt).slice(0, 10)}` : ""}
                    {p.method ? ` · ${p.method}` : ""}
                  </span>
                  {p.matched ? (
                    <span className="text-[#34D399]">{tr("মেলানো হয়েছে", "Matched")}</span>
                  ) : (
                    <button type="button" className={quietBtn} disabled={busy} onClick={() => void checkPayout(p.id)}>
                      {busy && payoutId === p.id && !check ? tr("মেলানো হচ্ছে…", "Checking…") : tr("মিলিয়ে দেখুন", "Check")}
                    </button>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <p className="mt-2 text-xs text-[#94A3B8]">{tr("Steadfast এখনো কোনো পেমেন্ট দেয়নি।", "Steadfast hasn't made a payout yet.")}</p>
          )}
        </div>
      ) : payoutError ? (
        <p className="mt-3 text-xs text-[#FBBF24]">{payoutError}</p>
      ) : null}
      <input ref={input} type="file" accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" className="hidden" onChange={(e) => void pick(e.target.files?.[0])} />
      <button type="button" className={`${quietBtn} mt-3`} disabled={busy} onClick={() => input.current?.click()}>
        {busy && !check ? tr("মেলানো হচ্ছে…", "Checking…") : tr("ফাইল বাছুন", "Choose file")}
      </button>
      {error ? <p className="mt-3 text-sm text-[#F87171]">{error}</p> : null}
      {done ? <p className="mt-3 text-sm text-[#34D399]">{done}</p> : null}
      {check ? (
        <div className="mt-4 grid gap-3">
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded-xl border border-white/10 px-2 py-3">
              <p className="text-xs text-[#94A3B8]">{tr("মিলেছে", "Matched")}</p>
              <p className="mt-1 font-semibold text-white">{tr(`${count(check.matched.length)}টা পার্সেল`, `${check.matched.length} parcels`)}</p>
            </div>
            <div className="rounded-xl border border-white/10 px-2 py-3">
              <p className="text-xs text-[#94A3B8]">{payoutId ? tr("Steadfast বলছে", "Steadfast says") : tr("ফাইলে পাওনা", "File says")}</p>
              <p className="mt-1 font-semibold text-white">{taka(check.fileNet)}</p>
            </div>
            <div className="rounded-xl border border-white/10 px-2 py-3">
              <p className="text-xs text-[#94A3B8]">{tr("আপনার হিসাবে", "Your numbers")}</p>
              <p className="mt-1 font-semibold text-white">{taka(check.expected)}</p>
            </div>
          </div>
          {!check.columns.collected ? (
            <p className="rounded-xl bg-[#F59E0B]/10 px-3 py-2 text-xs leading-5 text-[#FBBF24]">
              {tr("ফাইলে টাকার কলাম চেনা যায়নি, তাই আপনার হিসাবের টাকাই ধরা হচ্ছে।", "No money column was recognised in the file, so your own numbers are used.")}
            </p>
          ) : null}
          {short.length ? (
            <div className="rounded-xl border border-[#F87171]/30 p-3">
              <p className="text-sm font-semibold text-[#F87171]">{tr(`${count(short.length)}টা পার্সেলে টাকা কম এসেছে`, `${short.length} parcels were paid short`)}</p>
              <div className="mt-2 grid gap-1 text-xs text-[#E2E8F0]">
                {short.slice(0, 20).map((m) => (
                  <p key={m.leadId} className="flex flex-wrap justify-between gap-2">
                    <span className="font-numeric">
                      {m.code} {m.customer ? `· ${m.customer}` : ""}
                    </span>
                    <span>
                      {tr("পাওয়ার কথা", "Expected")} {taka(m.expected)} · {tr("এসেছে", "Paid")} {taka(m.net ?? 0)} ·{" "}
                      <span className="font-semibold text-[#F87171]">{taka(m.diff ?? 0)}</span>
                    </span>
                  </p>
                ))}
              </div>
            </div>
          ) : (
            <p className="text-sm text-[#34D399]">{tr("কোনো পার্সেলে টাকা কম আসেনি।", "No parcel was paid short.")}</p>
          )}
          {check.unknown.length ? (
            <p className="text-xs text-[#94A3B8]">
              {tr(`ফাইলের ${count(check.unknown.length)}টা পার্সেল আপনার অর্ডারে পাওয়া যায়নি (হয়তো কুরিয়ারের অ্যাপ থেকে বুক করা)।`, `${check.unknown.length} parcels in the file aren't in your orders (maybe booked in the courier's app).`)}
            </p>
          ) : null}
          {open.length ? (
            <button type="button" className="glow-btn w-fit" disabled={busy} onClick={() => void confirm()}>
              {tr(`${count(open.length)}টা পার্সেল "টাকা পেয়েছি" করুন`, `Mark ${open.length} parcels as paid`)}
            </button>
          ) : (
            <p className="text-xs text-[#94A3B8]">{tr("এই ফাইলের সব পার্সেল আগেই টাকা পেয়েছি হিসেবে আছে।", "All parcels in this file are already marked paid.")}</p>
          )}
        </div>
      ) : null}
    </section>
  );
}
