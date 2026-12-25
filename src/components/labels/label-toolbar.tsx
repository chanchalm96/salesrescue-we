"use client";

import { api } from "@/lib/api-client";
import { Printer } from "lucide-react";
import { useState } from "react";

/** Print button for the label sheet; once printed, the labels are marked so "print the rest" skips them. */
export function LabelToolbar({ ids, size, query }: { ids: string[]; size: "a4" | "sticker" | "invoice"; query: string }) {
  const [done, setDone] = useState(false);
  async function print() {
    window.print();
    // Invoices don't count as printed labels.
    if (size === "invoice") return;
    try {
      await api("/api/dashboard/labels", { method: "POST", body: JSON.stringify({ ids }) });
      setDone(true);
    } catch {
      // Not marking is harmless: the labels simply show up again next time.
    }
  }
  const sizeLink = (next: "a4" | "sticker" | "invoice") => `/dashboard/labels?${query}${query ? "&" : ""}size=${next}`;
  return (
    <div className="mx-auto mb-5 flex max-w-[210mm] flex-wrap items-center justify-between gap-3 print:hidden">
      <a href="/dashboard?tab=leads" className="text-sm font-semibold text-[#0B3B2E] underline underline-offset-2">
        ← লিডে ফিরে যান
      </a>
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex rounded-full bg-white p-1 text-xs font-semibold shadow-sm">
          <a href={sizeLink("a4")} className={`rounded-full px-3 py-1.5 ${size === "a4" ? "bg-[#0B3B2E] text-white" : "text-[#0B3B2E]"}`}>
            A4 কাগজ (৮টা)
          </a>
          <a href={sizeLink("sticker")} className={`rounded-full px-3 py-1.5 ${size === "sticker" ? "bg-[#0B3B2E] text-white" : "text-[#0B3B2E]"}`}>
            স্টিকার ৪×৩ ইঞ্চি
          </a>
          <a href={sizeLink("invoice")} className={`rounded-full px-3 py-1.5 ${size === "invoice" ? "bg-[#0B3B2E] text-white" : "text-[#0B3B2E]"}`}>
            ইনভয়েস / প্যাকিং স্লিপ
          </a>
        </div>
        <button
          type="button"
          className="inline-flex min-h-10 items-center gap-2 rounded-full bg-[#0B3B2E] px-5 text-sm font-semibold text-white"
          onClick={() => void print()}
        >
          <Printer className="h-4 w-4" aria-hidden="true" />
          প্রিন্ট করুন ({ids.length})
        </button>
      </div>
      {done ? <p className="w-full text-right text-xs text-[#0B3B2E]">প্রিন্ট হয়েছে বলে চিহ্ন দেওয়া হলো। পরের বার শুধু নতুনগুলো আসবে।</p> : null}
    </div>
  );
}
