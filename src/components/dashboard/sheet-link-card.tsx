"use client";

import { useI18n } from "@/components/dashboard/prefs";
import { panel, quietBtn } from "@/components/dashboard/theme";
import { api } from "@/lib/api-client";
import { Sheet } from "lucide-react";
import { useEffect, useState } from "react";

/** A secret CSV link the shop pastes into Google Sheets; the sheet refreshes itself (about hourly). */
export function SheetLinkCard() {
  const { tr } = useI18n();
  const [link, setLink] = useState<string | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    api<{ link: string | null }>("/api/dashboard/sheet-link").then((d) => setLink(d.link), () => setLink(undefined));
  }, []);

  async function run(method: "POST" | "DELETE") {
    if (method === "POST" && link && !window.confirm(tr("নতুন লিংক বানালে পুরোনো লিংকের শিট আর আপডেট হবে না। বানাবেন?", "A new link stops the old sheet from updating. Make a new one?"))) return;
    setBusy(true);
    try {
      const d = await api<{ link: string | null }>("/api/dashboard/sheet-link", { method });
      setLink(d.link);
      setCopied(false);
    } finally {
      setBusy(false);
    }
  }

  if (link === undefined) return null;
  const formula = link ? `=IMPORTDATA("${link}")` : "";
  return (
    <section className={`${panel} p-5`}>
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#10B981]/15 text-[#34D399]">
          <Sheet className="h-5 w-5" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <h2 className="font-semibold text-white">{tr("Google Sheet-এ অর্ডার নিজে থেকে আসুক", "Orders in Google Sheets, automatically")}</h2>
          <p className="mt-1 text-xs leading-5 text-[#94A3B8]">
            {tr(
              "নিচের লাইনটা কপি করে Google Sheet-এর A1 ঘরে পেস্ট করুন। গত ৯০ দিনের অর্ডার চলে আসবে, আর Google নিজে প্রায় ঘণ্টায় একবার আপডেট করবে।",
              "Copy the line below and paste it into cell A1 of a Google Sheet. The last 90 days of orders appear, and Google refreshes it about once an hour.",
            )}
          </p>
        </div>
      </div>
      {link ? (
        <div className="mt-3 grid gap-2">
          <code className="block break-all rounded-xl bg-black/30 px-3 py-2.5 text-xs text-[#E2E8F0]">{formula}</code>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className="min-h-10 rounded-full bg-[#0F9D8A] px-4 text-sm font-semibold text-white"
              onClick={() => void navigator.clipboard.writeText(formula).then(() => setCopied(true))}
            >
              {copied ? tr("কপি হয়েছে", "Copied") : tr("কপি করুন", "Copy")}
            </button>
            <button type="button" className={quietBtn} disabled={busy} onClick={() => void run("POST")}>
              {tr("নতুন লিংক", "New link")}
            </button>
            <button type="button" className={quietBtn} disabled={busy} onClick={() => void run("DELETE")}>
              {tr("বন্ধ করুন", "Turn off")}
            </button>
          </div>
          <p className="text-xs leading-5 text-[#FBBF24]">
            {tr(
              "এই লিংকে কাস্টমারের নাম-ফোন-ঠিকানা আছে। শুধু নিজের শিটে ব্যবহার করুন, কাউকে পাঠাবেন না। ভুলে কারো কাছে গেলে \"নতুন লিংক\" চাপুন।",
              "This link shows customer names, phones and addresses. Use it only in your own sheet and don't send it to anyone. If it leaks, press \"New link\".",
            )}
          </p>
        </div>
      ) : (
        <button type="button" disabled={busy} className="mt-3 min-h-11 rounded-full bg-[#0F9D8A] px-4 text-sm font-semibold text-white" onClick={() => void run("POST")}>
          {tr("লিংক চালু করুন", "Turn on the link")}
        </button>
      )}
    </section>
  );
}
