"use client";

import { panel, darkField } from "@/components/dashboard/theme";
import { useI18n } from "@/components/dashboard/prefs";
import { api } from "@/lib/api-client";
import { formatLeadWhen } from "@/lib/locale-format";
import { supportContacts } from "@/lib/support";
import { Bug, CheckCircle2, Clock, LifeBuoy, Mail, MessageCircle, Phone, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";

export type SupportView = "report" | "mine" | "contact";

type MyReport = {
  id: string;
  kind: string;
  subject: string;
  message: string;
  status: "open" | "in_progress" | "resolved";
  adminReply: string | null;
  repliedAt: string | null;
  storeSeen: boolean;
  createdAt: string;
};

const KINDS = [
  { id: "bug", bn: "কিছু কাজ করছে না", en: "Something is broken" },
  { id: "question", bn: "প্রশ্ন বা সাহায্য", en: "Question or help" },
  { id: "idea", bn: "নতুন আইডিয়া", en: "Idea" },
] as const;

export function SupportDialog({
  open,
  onClose,
  page = null,
  initialView = "report",
  onSeen,
}: {
  open: boolean;
  onClose: () => void;
  page?: string | null;
  initialView?: SupportView;
  onSeen?: () => void;
}) {
  const { locale, t, tr, message } = useI18n();
  const closeRef = useRef<HTMLButtonElement>(null);
  const hours = locale === "en" ? supportContacts.hoursEn : supportContacts.hoursBn;
  const [view, setView] = useState<SupportView>(initialView);
  const [justSent, setJustSent] = useState(false);
  const [openedWith, setOpenedWith] = useState<string>("");
  const openKey = open ? `open:${initialView}` : "";
  if (openKey !== openedWith) {
    setOpenedWith(openKey);
    if (open) {
      setView(initialView);
      setJustSent(false);
    }
  }

  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  if (!open) return null;

  const views: { id: SupportView; label: string }[] = [
    { id: "report", label: tr("সমস্যা জানান", "Report") },
    { id: "mine", label: tr("আমার রিপোর্ট", "My reports") },
    { id: "contact", label: tr("যোগাযোগ", "Contact") },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-3 sm:items-center" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="dash-support-title"
        className={`${panel} grid max-h-[92vh] w-full max-w-lg gap-3 overflow-y-auto p-5`}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#10B981]/15 text-[#34D399]">
              {view === "contact" ? <LifeBuoy className="h-5 w-5" aria-hidden="true" /> : <Bug className="h-5 w-5" aria-hidden="true" />}
            </span>
            <div>
              <h2 id="dash-support-title" className="text-lg font-semibold text-white">
                {view === "contact" ? t.support.title : tr("সমস্যা জানান", "Report a problem")}
              </h2>
              <p className="mt-1 text-sm leading-6 text-[#94A3B8]">
                {view === "contact" ? t.support.body : tr("সাধারণত কয়েক ঘণ্টার মধ্যে উত্তর দিই।", "We usually reply within a few hours.")}
              </p>
            </div>
          </div>
          <button
            ref={closeRef}
            type="button"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/10 text-[#94A3B8]"
            onClick={onClose}
            aria-label={t.support.close}
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        <div className="flex gap-1 rounded-full border border-white/10 p-1" role="tablist" aria-label={tr("সাপোর্ট", "Support")}>
          {views.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={view === item.id}
              className={`min-h-9 flex-1 rounded-full px-2 text-xs font-semibold sm:text-sm ${view === item.id ? "bg-[#10B981] text-[#041510]" : "text-[#94A3B8] hover:text-white"}`}
              onClick={() => setView(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>

        {view === "report" ? <ReportForm
            page={page}
            onSent={() => {
              setJustSent(true);
              setView("mine");
            }}
          /> : null}
        {view === "mine" && justSent ? (
          <p className="flex items-center gap-2 rounded-xl border border-[#10B981]/30 bg-[#10B981]/10 px-3 py-2.5 text-sm font-semibold text-[#34D399]" role="status">
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            {tr("রিপোর্ট পাঠানো হয়েছে। উত্তর এখানেই দেখতে পাবেন।", "Report sent. The reply will show up here.")}
          </p>
        ) : null}
        {view === "mine" ? <MyReports onSeen={onSeen} onNew={() => setView("report")} message={message} /> : null}
        {view === "contact" ? (
          <>
        <a
          className="rounded-2xl border border-white/10 bg-white/5 px-3 py-3 transition hover:bg-white/10"
          href={supportContacts.whatsappHref}
          target="_blank"
          rel="noreferrer"
        >
          <span className="flex items-center gap-2 text-sm font-semibold text-white">
            <MessageCircle className="h-4 w-4 text-[#34D399]" aria-hidden="true" />
            {t.support.whatsapp}
          </span>
          <span className="mt-1 block text-xs text-[#94A3B8]">{t.support.whatsappHint}</span>
          <span className="mt-1 block font-numeric text-sm font-semibold tabular-nums text-white">{supportContacts.whatsappDisplay}</span>
        </a>
        <a className="rounded-2xl border border-white/10 bg-white/5 px-3 py-3 transition hover:bg-white/10" href={supportContacts.phoneHref}>
          <span className="flex items-center gap-2 text-sm font-semibold text-white">
            <Phone className="h-4 w-4 text-[#34D399]" aria-hidden="true" />
            {t.support.phone}
          </span>
          <span className="mt-1 block text-xs text-[#94A3B8]">{t.support.phoneHint}</span>
          <span className="mt-1 block font-numeric text-sm font-semibold tabular-nums text-white">{supportContacts.phoneDisplay}</span>
        </a>
        <a className="rounded-2xl border border-white/10 bg-white/5 px-3 py-3 transition hover:bg-white/10" href={supportContacts.emailHref}>
          <span className="flex items-center gap-2 text-sm font-semibold text-white">
            <Mail className="h-4 w-4 text-[#34D399]" aria-hidden="true" />
            {t.support.email}
          </span>
          <span className="mt-1 block font-numeric text-sm font-semibold text-white">{supportContacts.email}</span>
        </a>
        <p className="flex items-center gap-2 text-sm text-[#94A3B8]">
          <Clock className="h-4 w-4 shrink-0 text-[#34D399]" aria-hidden="true" />
          <span>
            {t.support.hours}: <span className="font-semibold text-white">{hours}</span>
          </span>
        </p>
          </>
        ) : null}
      </div>
    </div>
  );
}

function ReportForm({ page, onSent }: { page: string | null; onSent: () => void }) {
  const { tr, message } = useI18n();
  const [kind, setKind] = useState<(typeof KINDS)[number]["id"]>("bug");
  const [subject, setSubject] = useState("");
  const [details, setDetails] = useState("");
  const [phone, setPhone] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent) {
    event.preventDefault();
    setPending(true);
    setError("");
    try {
      await api("/api/dashboard/reports", {
        method: "POST",
        body: JSON.stringify({ kind, subject, message: details, contactPhone: phone, page }),
      });
      onSent();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "পাঠানো যায়নি।");
    } finally {
      setPending(false);
    }
  }

  return (
    <form className="grid gap-3" onSubmit={submit}>
      <p className="text-sm leading-6 text-[#94A3B8]">
        {tr(
          "কোথাও আটকে গেলে বা কিছু ঠিকমতো না চললে এখানে লিখুন। রিপোর্ট সরাসরি আমাদের কাছে আসে, উত্তর এখানেই পাবেন।",
          "Stuck, or something not working? Write it here. It comes straight to us, and the reply shows up here.",
        )}
      </p>
      <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label={tr("ধরন", "Type")}>
        {KINDS.map((item) => (
          <button
            key={item.id}
            type="button"
            role="radio"
            aria-checked={kind === item.id}
            className={`inline-flex min-h-9 items-center rounded-full px-3 text-xs font-semibold ${kind === item.id ? "bg-white/15 text-white" : "border border-white/10 text-[#94A3B8] hover:text-white"}`}
            onClick={() => setKind(item.id)}
          >
            {tr(item.bn, item.en)}
          </button>
        ))}
      </div>
      <label className="grid gap-1.5 text-sm font-semibold text-white">
        {tr("এক লাইনে সমস্যা", "In one line")}
        <input
          className={`${darkField} min-h-11`}
          maxLength={120}
          required
          value={subject}
          onChange={(event) => setSubject(event.target.value)}
          placeholder={tr("যেমন: SMS যাচ্ছে না", "e.g. SMS is not going out")}
        />
      </label>
      <label className="grid gap-1.5 text-sm font-semibold text-white">
        {tr("কী হয়েছে বিস্তারিত", "What happened")}
        <textarea
          className={`${darkField} min-h-28 py-2.5`}
          maxLength={2000}
          required
          value={details}
          onChange={(event) => setDetails(event.target.value)}
          placeholder={tr("কোন পেজে, কী করতে গিয়ে, কী দেখাল…", "Which page, what you did, what you saw…")}
        />
      </label>
      <label className="grid gap-1.5 text-sm font-semibold text-white">
        <span>
          {tr("ফোন নম্বর", "Phone")} <span className="font-normal text-[#94A3B8]">{tr("(ঐচ্ছিক, কল দিয়ে সাহায্যের জন্য)", "(optional, so we can call)")}</span>
        </span>
        <input className={`${darkField} min-h-11`} inputMode="tel" maxLength={20} value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="01XXXXXXXXX" />
      </label>
      {error ? <p className="text-sm text-[#FCA5A5]">{message(error)}</p> : null}
      <button
        type="submit"
        disabled={pending}
        className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-[#10B981] px-5 text-sm font-semibold text-[#041510] disabled:opacity-60"
      >
        <Bug className="h-4 w-4" aria-hidden="true" />
        {pending ? tr("পাঠানো হচ্ছে…", "Sending…") : tr("রিপোর্ট পাঠান", "Send report")}
      </button>
    </form>
  );
}

function MyReports({ onSeen, onNew, message }: { onSeen?: () => void; onNew: () => void; message: (text: string) => string }) {
  const { tr, locale } = useI18n();
  const [reports, setReports] = useState<MyReport[] | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const result = await api<{ reports: MyReport[] }>("/api/dashboard/reports?seen=1");
      setReports(result.reports ?? []);
      onSeen?.();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "তথ্য আনা যায়নি।");
    }
  }, [onSeen]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- loads once when the list opens
    void load();
  }, [load]);

  const statusText = (status: MyReport["status"]) =>
    status === "resolved" ? tr("সমাধান হয়েছে", "Resolved") : status === "in_progress" ? tr("কাজ চলছে", "In progress") : tr("পেয়েছি", "Received");
  const statusClass = (status: MyReport["status"]) =>
    status === "resolved" ? "bg-[#10B981]/15 text-[#34D399]" : status === "in_progress" ? "bg-[#38BDF8]/15 text-[#7DD3FC]" : "bg-white/10 text-white";

  if (error) return <p className="text-sm text-[#FCA5A5]">{message(error)}</p>;
  if (!reports) return <p className="text-sm text-[#94A3B8]">{tr("লোড হচ্ছে…", "Loading…")}</p>;
  if (reports.length === 0)
    return (
      <div className="grid gap-3 py-4 text-center">
        <p className="text-sm text-[#94A3B8]">{tr("এখনো কোনো রিপোর্ট পাঠাননি।", "You haven't sent any reports yet.")}</p>
        <button type="button" className="mx-auto text-sm font-semibold text-[#34D399]" onClick={onNew}>
          {tr("সমস্যা জানান", "Report a problem")}
        </button>
      </div>
    );

  return (
    <ul className="grid gap-2">
      {reports.map((report) => (
        <li key={report.id} className="rounded-2xl border border-white/10 bg-white/5 p-3">
          <div className="flex items-start justify-between gap-2">
            <p className="min-w-0 font-semibold text-white">{report.subject}</p>
            <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold ${statusClass(report.status)}`}>{statusText(report.status)}</span>
          </div>
          <p className="mt-1 text-xs text-[#94A3B8]">{formatLeadWhen(report.createdAt, locale)}</p>
          <p className="mt-2 whitespace-pre-line text-sm leading-6 text-[#CBD5E1]">{report.message}</p>
          {report.adminReply ? (
            <div className="mt-3 rounded-xl border border-[#10B981]/30 bg-[#10B981]/10 p-3">
              <p className="flex items-center gap-1.5 text-xs font-semibold text-[#34D399]">
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                {tr("SalesRescue টিমের উত্তর", "Reply from SalesRescue")}
                {report.repliedAt ? <span className="font-normal text-[#94A3B8]">· {formatLeadWhen(report.repliedAt, locale)}</span> : null}
              </p>
              <p className="mt-1.5 whitespace-pre-line text-sm leading-6 text-white">{report.adminReply}</p>
            </div>
          ) : null}
        </li>
      ))}
    </ul>
  );
}
