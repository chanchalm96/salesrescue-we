"use client";

import { useI18n } from "@/components/dashboard/prefs";
import { panel } from "@/components/dashboard/theme";
import { api } from "@/lib/api-client";
import { formatPhone } from "@/lib/format";
import { INTEGRATIONS } from "@/lib/integrations";
import { RefreshCw, ShieldAlert, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";

type Stat = { total?: number; delivered?: number; cancelled?: number; ratio?: number | null; name?: string; range?: string; ratioOnly?: boolean };
type Report = { id?: string; name?: string; details?: string; courierName?: string | null; createdAt?: string };
type Summary = {
  source?: string;
  successRatio?: number | null;
  totalOrders?: number;
  deliveredOrders?: number;
  cancelledOrders?: number;
  providerBreakdown?: Record<string, Stat>;
  reports?: Report[];
  checkedAt?: string;
};
type History = { stats: { total: number; ordered: number; incomplete: number; blocked: number }; blacklisted: boolean; blacklistReason: string | null };

const COURIER_ORDER = ["steadfast", "pathao", "redx", "paperfly", "carrybee"];

function tone(ratio: number | null | undefined) {
  if (ratio === null || ratio === undefined) return { bar: "#64748B", text: "text-[#94A3B8]" };
  if (ratio >= 80) return { bar: "#10B981", text: "text-[#34D399]" };
  if (ratio >= 50) return { bar: "#F59E0B", text: "text-[#FBBF24]" };
  return { bar: "#EF4444", text: "text-[#FCA5A5]" };
}

/** Clicking a lead's ratio chip: every courier's delivery record and fraud reports for that number. */
export function CourierDetailDialog({
  phone,
  name,
  summary,
  isDhaka,
  onClose,
}: {
  phone: string;
  name?: string | null;
  summary: Record<string, unknown>;
  isDhaka: boolean;
  onClose: () => void;
}) {
  const { tr, count, percent, message } = useI18n();
  const [data, setData] = useState<Summary>(summary as Summary);
  const [fresh, setFresh] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [history, setHistory] = useState<History | null>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    const controller = new AbortController();
    api<{ customer: History }>(`/api/dashboard/customer?phone=${encodeURIComponent(phone)}`, { signal: controller.signal })
      .then((body) => setHistory(body.customer))
      .catch(() => undefined);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
      controller.abort();
    };
  }, [onClose, phone]);

  async function refresh() {
    setRefreshing(true);
    setError("");
    try {
      const body = await api<{ risk: { courier: Summary } }>("/api/dashboard/risk-check", {
        method: "POST",
        body: JSON.stringify({ phone, isDhaka }),
      });
      setData(body.risk.courier);
      setFresh(true);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "আবার চেক করা যায়নি।");
    } finally {
      setRefreshing(false);
    }
  }

  const ratio = typeof data.successRatio === "number" ? data.successRatio : null;
  const overall = tone(ratio);
  const total = data.totalOrders ?? 0;
  const entries = Object.entries(data.providerBreakdown ?? {})
    .filter(([key]) => key !== "store")
    .sort(([a, sa], [b, sb]) => {
      const wa = sa.ratioOnly ? 0.5 : sa.total ?? 0;
      const wb = sb.ratioOnly ? 0.5 : sb.total ?? 0;
      if (wa !== wb) return wb - wa;
      const ia = COURIER_ORDER.indexOf(a.toLowerCase());
      const ib = COURIER_ORDER.indexOf(b.toLowerCase());
      return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
    });
  const reports = data.reports ?? [];
  const verdict =
    ratio === null
      ? tr("কুরিয়ারে এই নম্বরের কোনো রেকর্ড নেই। নতুন কাস্টমার হতে পারে, কল করে নিশ্চিত হয়ে নিন।", "No courier record for this number. Possibly a new customer; confirm with a call.")
      : ratio >= 80
        ? tr("ভালো কাস্টমার। নিশ্চিন্তে পুরো COD-তে পাঠাতে পারেন।", "Good customer. Safe to ship on full COD.")
        : ratio >= 50
          ? tr("মাঝারি ঝুঁকি। কল করে কনফার্ম করুন বা অল্প অগ্রিম নিন।", "Medium risk. Confirm with a call or take a small advance.")
          : tr("ঝুঁকি বেশি। পাঠানোর আগে অগ্রিম নিন।", "High risk. Take an advance before shipping.");

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-3 sm:items-center" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="courier-detail-title"
        className={`${panel} max-h-[92vh] w-full max-w-2xl overflow-y-auto p-5`}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="courier-detail-title" className="text-lg font-semibold text-white">
              {tr("কুরিয়ার রেকর্ড", "Courier record")}
            </h2>
            <p className="mt-1 text-sm text-[#94A3B8]">
              {name ? `${name} · ` : ""}
              <span className="font-numeric">{phone.length === 11 ? formatPhone(phone) : phone}</span>
              {fresh ? <span className="ml-2 text-[#34D399]">{tr("· এইমাত্র চেক করা", "· just checked")}</span> : null}
            </p>
          </div>
          <button ref={closeRef} type="button" className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/10 text-[#94A3B8]" onClick={onClose} aria-label={tr("বন্ধ করুন", "Close")}>
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-4 grid gap-4 rounded-2xl border border-white/10 p-4 sm:grid-cols-[auto_minmax(0,1fr)] sm:items-center">
          <div className="text-center sm:pr-4">
            <p className={`font-numeric text-4xl font-semibold tabular-nums ${overall.text}`}>{ratio === null ? "—" : percent(ratio)}</p>
            <p className="text-xs text-[#94A3B8]">{tr("সফল ডেলিভারি", "delivered")}</p>
          </div>
          <div>
            <div className="h-2.5 overflow-hidden rounded-full bg-white/10">
              <div className="h-full rounded-full" style={{ width: `${ratio ?? 0}%`, background: overall.bar }} />
            </div>
            <div className="mt-3 grid grid-cols-3 gap-2 text-center text-sm">
              <div className="rounded-xl bg-white/5 px-2 py-2">
                <p className="font-numeric font-semibold text-white">{count(total)}</p>
                <p className="text-xs text-[#94A3B8]">{tr("মোট পার্সেল", "Parcels")}</p>
              </div>
              <div className="rounded-xl bg-white/5 px-2 py-2">
                <p className="font-numeric font-semibold text-[#34D399]">{count(data.deliveredOrders ?? 0)}</p>
                <p className="text-xs text-[#94A3B8]">{tr("ডেলিভারি", "Delivered")}</p>
              </div>
              <div className="rounded-xl bg-white/5 px-2 py-2">
                <p className="font-numeric font-semibold text-[#FCA5A5]">{count(data.cancelledOrders ?? 0)}</p>
                <p className="text-xs text-[#94A3B8]">{tr("ফেরত/বাতিল", "Returned")}</p>
              </div>
            </div>
            <p className={`mt-3 text-sm font-medium ${overall.text}`}>{verdict}</p>
          </div>
        </div>

        {entries.length ? (
          <ul className="mt-4 grid gap-2 sm:grid-cols-2">
            {entries.map(([key, stat]) => {
              const label = stat.name?.trim() || key;
              const mark = INTEGRATIONS.find((item) => item.name.toLowerCase() === label.toLowerCase() || item.name.toLowerCase() === key.toLowerCase());
              const t = tone(stat.ratio);
              const empty = !stat.ratioOnly && !(stat.total ?? 0);
              return (
                <li key={key} className="rounded-2xl border border-white/10 p-3">
                  <div className="flex items-center gap-2.5">
                    <span
                      className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-xl text-xs font-bold"
                      style={{ background: mark?.logo && !mark.tile ? "#ffffff" : mark?.color ?? "#334155", color: "#ffffff" }}
                    >
                      {mark?.logo ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={mark.logo} alt="" className={mark.tile ? "h-full w-full object-cover" : "h-7 w-7 object-contain"} />
                      ) : (
                        (mark?.initials ?? label.slice(0, 2)).toUpperCase()
                      )}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-white">{mark?.name ?? label}</p>
                      <p className="text-xs text-[#94A3B8]">
                        {stat.ratioOnly
                          ? tr(`পার্সেল ${stat.range ?? "—"} · শুধু হার জানিয়েছে`, `${stat.range ?? "—"} parcels · rate only`)
                          : empty
                            ? tr("কোনো পার্সেল নেই", "No parcels")
                            : tr(
                                `${count(stat.delivered ?? 0)} সফল · ${count(stat.cancelled ?? 0)} বাতিল · মোট ${count(stat.total ?? 0)}`,
                                `${stat.delivered ?? 0} delivered · ${stat.cancelled ?? 0} returned · ${stat.total ?? 0} total`,
                              )}
                      </p>
                    </div>
                    <span className={`font-numeric text-sm font-semibold tabular-nums ${empty ? "text-[#64748B]" : t.text}`}>
                      {empty || stat.ratio === null || stat.ratio === undefined ? "—" : percent(stat.ratio)}
                    </span>
                  </div>
                  {!empty ? (
                    <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10">
                      <div className="h-full rounded-full" style={{ width: `${stat.ratio ?? 0}%`, background: t.bar }} />
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="mt-4 rounded-2xl border border-white/10 px-4 py-3 text-sm text-[#94A3B8]">
            {data.source === "bdcourier"
              ? tr("কোনো কুরিয়ারে এই নম্বরের পার্সেল পাওয়া যায়নি।", "No courier has parcels for this number.")
              : tr("এই লিডের সময় লাইভ কুরিয়ার চেক হয়নি, তাই আলাদা কুরিয়ারের হিসাব নেই। নিচে \"আবার চেক করুন\" চাপুন।", "No live courier check was done for this lead, so there's no per-courier record. Click \"Check again\" below.")}
          </p>
        )}

        {reports.length ? (
          <div className="mt-4 rounded-2xl border border-[#EF4444]/30 bg-[#EF4444]/10 p-4">
            <p className="flex items-center gap-1.5 text-sm font-semibold text-[#FCA5A5]">
              <ShieldAlert className="h-4 w-4" aria-hidden="true" />
              {tr(`${count(reports.length)}টা ফ্রড রিপোর্ট`, `${reports.length} fraud report${reports.length === 1 ? "" : "s"}`)}
            </p>
            <ul className="mt-2 grid gap-2 text-sm">
              {reports.slice(0, 10).map((report, index) => (
                <li key={report.id || index} className="rounded-xl bg-white/[0.04] px-3 py-2">
                  <span className="font-semibold text-white">{report.name || "—"}</span>
                  {report.courierName ? <span className="text-[#94A3B8]"> · {report.courierName}</span> : null}
                  {report.details ? <span className="mt-0.5 block text-[#CBD5E1]">{report.details}</span> : null}
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        {history ? (
          <div className="mt-4 rounded-2xl border border-white/10 p-4 text-sm">
            <p className="font-semibold text-white">{tr("আপনার দোকানে এই নম্বর", "This number at your shop")}</p>
            <p className="mt-1 text-[#94A3B8]">
              {tr(
                `মোট ${count(history.stats.total)}টা লিড · ${count(history.stats.ordered)}টা অর্ডার · ${count(history.stats.incomplete)}টা অসম্পূর্ণ`,
                `${history.stats.total} leads · ${history.stats.ordered} orders · ${history.stats.incomplete} incomplete`,
              )}
            </p>
            {history.blacklisted ? (
              <p className="mt-1 font-semibold text-[#FCA5A5]">
                {tr("ব্লকলিস্টে আছে", "On your block list")}
                {history.blacklistReason ? `: ${history.blacklistReason}` : ""}
              </p>
            ) : null}
          </div>
        ) : null}

        {error ? (
          <p role="alert" className="mt-4 rounded-2xl border border-[#EF4444]/30 bg-[#EF4444]/10 px-4 py-3 text-sm text-[#FCA5A5]">
            {message(error)}
          </p>
        ) : null}

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-[#94A3B8]">{tr("\"আবার চেক করুন\" দিনের কুরিয়ার চেকের সীমা থেকে ১টা নেয়।", "\"Check again\" uses 1 of today's courier checks.")}</p>
          <button
            type="button"
            className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-white/10 px-4 text-sm font-semibold text-white disabled:opacity-60"
            disabled={refreshing}
            onClick={() => void refresh()}
          >
            <RefreshCw className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`} aria-hidden="true" />
            {refreshing ? tr("চেক হচ্ছে…", "Checking…") : tr("আবার চেক করুন", "Check again")}
          </button>
        </div>
      </div>
    </div>
  );
}
