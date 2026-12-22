"use client";

import { useI18n } from "@/components/dashboard/prefs";
import { darkField, panel, quietBtn } from "@/components/dashboard/theme";
import { api } from "@/lib/api-client";
import { PastCustomersList } from "@/components/dashboard/past-customers-list";
import { FileUp, List, UserPlus } from "lucide-react";
import { useEffect, useRef, useState } from "react";

type Summary = { total: number; recent: { phone: string; name: string | null }[] };

/**
 * Lets a shop add customers who bought before SalesRescue (paste a list or pick a CSV),
 * so win-back campaigns have someone to send to from day one.
 */
export function PastCustomersCard({ onChanged, highlight }: { onChanged: () => void; highlight: boolean }) {
  const { tr, count, digits, message } = useI18n();
  const [summary, setSummary] = useState<Summary | null>(null);
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [confirmClear, setConfirmClear] = useState(false);
  const [showList, setShowList] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    api<Summary>("/api/dashboard/past-customers")
      .then(setSummary)
      .catch(() => setSummary({ total: 0, recent: [] }));
  }, []);

  const lines = text.split(/\r?\n/).filter((line) => line.trim()).length;

  async function save() {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const result = await api<{ added: number; skipped: number; total: number }>("/api/dashboard/past-customers", {
        method: "POST",
        body: JSON.stringify({ text }),
      });
      const fresh = await api<Summary>("/api/dashboard/past-customers");
      setSummary(fresh);
      setText("");
      setOpen(false);
      setNotice(
        tr(
          `${count(result.added)} জন নতুন যোগ হয়েছে।${result.skipped ? ` ${count(result.skipped)}টি লাইনে সঠিক নম্বর না থাকায় বাদ গেছে।` : ""}`,
          `${result.added} added.${result.skipped ? ` ${result.skipped} lines had no valid number and were skipped.` : ""}`,
        ),
      );
      onChanged();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "যোগ করা যায়নি।");
    } finally {
      setBusy(false);
    }
  }

  async function clearAll() {
    setBusy(true);
    setError("");
    try {
      await api("/api/dashboard/past-customers", { method: "DELETE" });
      setSummary({ total: 0, recent: [] });
      setConfirmClear(false);
      setShowList(false);
      setNotice(tr("তালিকা খালি করা হয়েছে।", "The list is cleared."));
      onChanged();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "মোছা যায়নি।");
    } finally {
      setBusy(false);
    }
  }

  /** After one customer is removed from the list: refresh the count and the campaign numbers. */
  function afterRemove() {
    api<Summary>("/api/dashboard/past-customers")
      .then((fresh) => {
        setSummary(fresh);
        if (fresh.total === 0) setShowList(false);
      })
      .catch(() => undefined);
    onChanged();
  }

  function readFile(file: File | undefined) {
    if (!file) return;
    if (/\.(xlsx?|numbers)$/i.test(file.name)) {
      setError(tr("Excel ফাইল সরাসরি নেওয়া যায় না। Excel-এ File → Save As → CSV করে সেই ফাইল দিন, অথবা কলামগুলো কপি করে নিচে পেস্ট করুন।", "Excel files can't be read directly. Save it as CSV (File → Save As → CSV), or copy the columns and paste them below."));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setText(String(reader.result ?? ""));
      setError("");
      setOpen(true);
    };
    reader.readAsText(file);
  }

  const total = summary?.total ?? 0;

  return (
    <section className={`${panel} p-5 sm:p-6 ${highlight && total === 0 ? "ring-1 ring-[#10B981]/40" : ""}`}>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#10B981]/10 text-[#34D399]">
            <UserPlus className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-lg font-semibold text-white">{tr("পুরনো কাস্টমার যোগ করুন", "Add past customers")}</h2>
            <p className="mt-1 text-sm leading-6 text-[#94A3B8]">
              {tr(
                "SalesRescue চালুর আগে যারা কিনেছেন, তাদের নাম আর নম্বর দিন। তারা \"পুরনো কাস্টমার ফেরান\" ক্যাম্পেইনে যোগ হবেন।",
                "Add the names and numbers of people who bought before you used SalesRescue. They join the win-back campaign.",
              )}
            </p>
            {summary ? (
              <p className="mt-2 text-sm text-white/80">
                {tr("এখন তালিকায়", "On your list")}:{" "}
                <span className="font-numeric font-semibold tabular-nums text-white">{count(total)}</span> {tr("জন", "people")}
              </p>
            ) : null}
          </div>
        </div>
        {!open ? (
          <button type="button" className="glow-btn w-full shrink-0 sm:w-auto" onClick={() => { setOpen(true); setShowList(false); setNotice(""); }}>
            {tr("কাস্টমার যোগ করুন", "Add customers")}
          </button>
        ) : null}
      </div>

      {notice ? <p className="mt-3 text-sm text-[#34D399]" role="status">{notice}</p> : null}
      {error ? <p className="mt-3 text-sm text-[#FCA5A5]" role="alert">{message(error)}</p> : null}

      {open ? (
        <div className="mt-4 grid gap-3">
          <label className="grid gap-1.5 text-sm font-medium text-white/80">
            {tr("প্রতি লাইনে একজন: নাম, নম্বর", "One per line: name, number")}
            <textarea
              className={`${darkField} min-h-40 font-mono text-sm`}
              value={text}
              onChange={(event) => setText(event.target.value)}
              placeholder={"রহিম, 01712345678\nকরিম, 01812345678\n01912345678"}
              spellCheck={false}
            />
          </label>
          <p className="text-xs leading-5 text-[#94A3B8]">
            {tr(
              "Excel বা Google Sheet থেকে নাম আর নম্বরের কলাম কপি করে এখানে পেস্ট করলেও হবে। শুধু নম্বর দিলেও চলবে। একই নম্বর দুবার এলে একবারই যোগ হবে।",
              "You can also copy the name and number columns from Excel or Google Sheets and paste them here. Numbers alone are fine too. A number that repeats is added once.",
            )}
          </p>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <button type="button" className="glow-btn" disabled={busy || lines === 0} onClick={() => void save()}>
              {busy ? tr("যোগ হচ্ছে…", "Adding…") : lines ? tr(`${count(lines)} লাইন যোগ করুন`, `Add ${lines} lines`) : tr("যোগ করুন", "Add")}
            </button>
            <button type="button" className={`${quietBtn} inline-flex items-center justify-center gap-2`} onClick={() => fileRef.current?.click()}>
              <FileUp className="h-4 w-4" aria-hidden="true" />
              {tr("CSV ফাইল থেকে", "From a CSV file")}
            </button>
            <button type="button" className={quietBtn} onClick={() => { setOpen(false); setText(""); setError(""); }}>
              {tr("বাতিল", "Cancel")}
            </button>
            <input
              ref={fileRef}
              type="file"
              accept=".csv,.txt,text/csv,text/plain"
              className="hidden"
              onChange={(event) => {
                readFile(event.target.files?.[0]);
                event.target.value = "";
              }}
            />
          </div>
        </div>
      ) : null}

      {total > 0 && !open && showList ? (
        <PastCustomersList total={total} onRemoved={afterRemove} onClose={() => setShowList(false)} />
      ) : null}

      {total > 0 && !open ? (
        <div className="mt-4 grid gap-3 border-t border-white/[0.06] pt-3">
          {!showList ? (
            <>
              <p className="truncate text-xs text-[#94A3B8]">
                {tr("সর্বশেষ", "Latest")}: {summary?.recent.map((item) => item.name || digits(item.phone)).join(", ")}
              </p>
              <button
                type="button"
                className={`${quietBtn} gap-2`}
                onClick={() => { setShowList(true); setConfirmClear(false); setNotice(""); }}
              >
                <List className="h-4 w-4" aria-hidden="true" />
                {tr(`তালিকা দেখুন ও সরান (${count(total)} জন)`, `See and remove (${total})`)}
              </button>
            </>
          ) : null}
          {confirmClear ? (
            <span className="flex flex-wrap items-center gap-2 text-xs text-[#94A3B8]">
              {tr("সব মুছে ফেলবেন?", "Remove everyone?")}
              <button type="button" className="font-semibold text-[#FCA5A5] hover:underline" disabled={busy} onClick={() => void clearAll()}>
                {tr("হ্যাঁ, মুছুন", "Yes, remove")}
              </button>
              <button type="button" className="hover:text-white" onClick={() => setConfirmClear(false)}>
                {tr("না", "No")}
              </button>
            </span>
          ) : (
            <button type="button" className="justify-self-start text-left text-xs text-[#94A3B8] hover:text-white hover:underline" onClick={() => setConfirmClear(true)}>
              {tr("তালিকা খালি করুন", "Clear the list")}
            </button>
          )}
        </div>
      ) : null}
    </section>
  );
}
