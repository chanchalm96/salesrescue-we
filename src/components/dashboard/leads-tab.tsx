"use client";

import { OrderLinkBar } from "@/components/dashboard/order-link-bar";
import { CourierDetailDialog } from "@/components/dashboard/courier-detail";
import { CourierBookDialog, CourierBulkBar, CourierChip, courierColor } from "@/components/dashboard/courier-ship";
import { CourierPickupBar } from "@/components/dashboard/courier-pickup";
import { ParcelMoneyDialog } from "@/components/dashboard/parcel-money";
import { WOO_CANCELLED_STATUSES, wooStatusSent } from "@/lib/woo-status";
import { useI18n } from "@/components/dashboard/prefs";
import { ProductPicker, pickedItems, type PickedProduct } from "@/components/dashboard/product-picker";
import { api } from "@/lib/api-client";
import { formatLeadWhen } from "@/lib/locale-format";
import { formatPhone, toWaDigits } from "@/lib/format";
import { darkField, panel } from "@/components/dashboard/theme";
import type { LeadView } from "@/lib/view-types";
import { DISTRICT_BN, parseCustomerMessage } from "@/lib/message-parse";
import { DEFAULT_WA_TEMPLATES, normalizeWaTemplates, renderWaTemplate, type WaTemplate } from "@/lib/wa-templates";
import { BellRing, Check, ChevronDown, ClipboardPaste, Download, Flame, History, Link2, MessageCircle, NotebookPen, PackageOpen, Phone, RotateCcw, Search, ShoppingCart, Truck, Wallet, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";

type FilterId = "" | "incomplete" | "recovered" | "ordered" | "blocked" | "closed" | "delivery_issue";

const ISSUE_STATUSES = new Set(["hold", "cancelled_approval_pending", "unknown_approval_pending", "unknown", "exceptional"]);

const accent: Record<string, string> = {
  incomplete: "border-l-[#D97706]",
  recovered: "border-l-[#10B981]",
  ordered: "border-l-[#0E7490]",
  blocked: "border-l-[#DC2626]",
  closed: "border-l-white/20",
};

const emptyCounts: Record<FilterId, number> = { "": 0, incomplete: 0, recovered: 0, ordered: 0, blocked: 0, closed: 0, delivery_issue: 0 };

function courierSource(summary: Record<string, unknown>): string {
  return typeof summary.source === "string" ? summary.source : "";
}

function courierRatio(summary: Record<string, unknown>): number | null {
  return typeof summary.successRatio === "number" ? summary.successRatio : null;
}

function tally(leads: LeadView[]): Record<FilterId, number> {
  const counts: Record<FilterId, number> = { "": leads.length, incomplete: 0, recovered: 0, ordered: 0, blocked: 0, closed: 0, delivery_issue: 0 };
  for (const lead of leads) {
    if (lead.status === "incomplete" && lead.callStatus === "fake") {
      // Marked fake after a call: not an open lead any more.
    } else if (lead.status === "incomplete" || lead.status === "recovered" || lead.status === "ordered" || lead.status === "blocked") {
      counts[lead.status] += 1;
    }
    if (lead.courierStatus && ISSUE_STATUSES.has(lead.courierStatus)) counts.delivery_issue += 1;
  }
  return counts;
}

type LeadListResponse = { leads: LeadView[]; callCounts?: Record<string, number>; dueCallbacks?: number; closedCount?: number; tryCounts?: Record<string, number> };

async function fetchLeadBundle(status: string, query: string, call: string, signal?: AbortSignal, assignee = "", tries = 0) {
  const queryText = query.trim();
  const params = new URLSearchParams();
  if (status) params.set("status", status);
  if (queryText) params.set("q", queryText);
  if (call) params.set("call", call);
  if (assignee) params.set("assignee", assignee);
  if (call === "no_answer" && tries) params.set("tries", String(tries));
  const countParams = new URLSearchParams();
  if (queryText) countParams.set("q", queryText);
  if (assignee) countParams.set("assignee", assignee);
  const listPromise = api<LeadListResponse>(`/api/dashboard/leads?${params.toString()}`, { signal });
  const countPromise = status || call
    ? api<LeadListResponse>(`/api/dashboard/leads?${countParams.toString()}`, { signal })
    : Promise.resolve(null);
  const [list, all] = await Promise.all([listPromise, countPromise]);
  const counts = tally(all?.leads ?? list.leads);
  counts.closed = list.closedCount ?? 0;
  if (status === "closed") counts[""] = all?.leads.length ?? counts[""];
  if (!call && (status === "incomplete" || status === "recovered" || status === "ordered" || status === "blocked")) {
    counts[status] = Math.max(counts[status], list.leads.length);
  }
  if (!call && status === "delivery_issue") counts.delivery_issue = Math.max(counts.delivery_issue, list.leads.length);
  return { leads: list.leads, counts, callCounts: list.callCounts ?? {}, dueCallbacks: list.dueCallbacks ?? 0, tryCounts: list.tryCounts ?? {} };
}

/** Worth calling first: still open, not risky, and a big cart, repeat visits or an earlier order. */
export function isPriorityLead(lead: LeadView): boolean {
  if (lead.status !== "incomplete" || lead.callStatus === "fake" || lead.callStatus === "confirmed") return false;
  if (lead.riskLevel === "high" || lead.riskLevel === "blocked" || lead.codDecision === "blocked") return false;
  return lead.cartValue >= 1500 || lead.attemptCount >= 2 || lead.priorOrders >= 1;
}

function priorityRank(lead: LeadView, now: number): number {
  let rank = 0;
  if (isPriorityLead(lead)) rank += 100;
  if (isCallbackDue(lead, now)) rank += 200;
  rank += Math.min(lead.attemptCount, 5) * 5 + Math.min(lead.priorOrders, 5) * 8 + Math.min(lead.cartValue / 500, 20);
  if (lead.status !== "incomplete") rank -= 300;
  return rank;
}

const CALL_FILTERS = ["", "pending", "no_answer", "callback", "confirmed", "fake"] as const;

/** WooCommerce order statuses that mean it won't ship. */
const WOO_CANCELLED = new Set<string>(WOO_CANCELLED_STATUSES);

/** The order's status on the shop's own site, as a short badge. */
function wooStatusBadge(status: string | null | undefined, tr: (bn: string, en: string) => string): { label: string; className: string } | null {
  if (!status) return null;
  const red = "bg-[#EF4444]/15 text-[#FCA5A5]";
  switch (status) {
    case "cancelled":
    case "trash":
      return { label: tr("সাইটে বাতিল", "Cancelled on site"), className: red };
    case "refunded":
      return { label: tr("রিফান্ড হয়েছে", "Refunded"), className: red };
    case "failed":
      return { label: tr("পেমেন্ট ব্যর্থ", "Payment failed"), className: red };
    case "completed":
      return { label: tr("সাইটে সম্পন্ন", "Completed on site"), className: "bg-[#10B981]/15 text-[#34D399]" };
    case "processing":
      return { label: tr("প্রসেসিং", "Processing"), className: "bg-white/10 text-white/80" };
    case "on-hold":
      return { label: tr("অপেক্ষায়", "On hold"), className: "bg-[#F59E0B]/15 text-[#FBBF24]" };
    default:
      // "shipped", "in-courier", ...: the shop already handed it to a courier from its own site.
      if (wooStatusSent(status)) return { label: tr("সাইট থেকে কুরিয়ারে পাঠানো", "Sent to courier from site"), className: "bg-[#0F9D8A]/20 text-[#5EEAD4]" };
      return { label: status, className: "bg-white/10 text-white/80" };
  }
}

export function LeadsTab({
  storeName = "",
  wooOrders = false,
  site = "woo",
  courierBooking = false,
  courierProvider = null,
  manualOpen = false,
  onManualOpenChange,
  onChanged,
  liveTick = 0,
  orderSlug = "",
  member = false,
}: {
  /** A moderator is logged in: no assigning, no deleting. */
  member?: boolean;
  storeName?: string;
  /** Shown as the page order link bar when the shop sells on a Facebook page. */
  orderSlug?: string;
  wooOrders?: boolean;
  /** Which site the order button makes the order on. */
  site?: "woo" | "shopify";
  /** A courier account is connected: show "Send to courier". */
  courierBooking?: boolean;
  courierProvider?: string | null;
  manualOpen?: boolean;
  onManualOpenChange?: (open: boolean) => void;
  onChanged?: () => void;
  /** Goes up by the number of new leads the panel hears about. */
  liveTick?: number;
}) {
  const { locale, t, tr, count, taka, message, courier } = useI18n();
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
  const [templates, setTemplates] = useState<WaTemplate[]>(DEFAULT_WA_TEMPLATES);
  const [waMenu, setWaMenu] = useState("");
  const [call, setCall] = useState<(typeof CALL_FILTERS)[number]>("");
  const [callCounts, setCallCounts] = useState<Record<string, number>>({});
  // Under "ধরেনি": only leads called 1, 2 or 3+ times (0 = all).
  const [tries, setTries] = useState(0);
  const [tryCounts, setTryCounts] = useState<Record<string, number>>({});
  const [dueCallbacks, setDueCallbacks] = useState(0);
  const [sort, setSort] = useState<"newest" | "priority">("newest");
  const [now, setNow] = useState(() => Date.now());
  const [profilePhone, setProfilePhone] = useState("");
  const closeProfile = useCallback(() => setProfilePhone(""), []);
  const [wooLead, setWooLead] = useState<LeadView | null>(null);
  const [detailsLead, setDetailsLead] = useState<LeadView | null>(null);
  const [courierLead, setCourierLead] = useState<LeadView | null>(null);
  const closeCourier = useCallback(() => setCourierLead(null), []);
  const closeWoo = useCallback(() => setWooLead(null), []);
  const [shipLead, setShipLead] = useState<LeadView | null>(null);
  /** "Close" and "Blacklist" ask once on the card first, so a stray tap changes nothing. */
  const [confirmAction, setConfirmAction] = useState<{ id: string; kind: "close" | "blacklist" } | null>(null);
  const [blockIp, setBlockIp] = useState(false);
  const closeShip = useCallback(() => setShipLead(null), []);
  const [moneyLead, setMoneyLead] = useState<LeadView | null>(null);
  const closeMoney = useCallback(() => setMoneyLead(null), []);
  const [courierTick, setCourierTick] = useState(0);
  /** "" all orders, "me" a moderator's own, "none" given to nobody, or a member id. */
  const [assignee, setAssignee] = useState("");
  const [team, setTeam] = useState<{ id: string; name: string; active?: boolean }[]>([]);

  useEffect(() => {
    const controller = new AbortController();
    api<{ members?: { id: string; name: string; active?: boolean }[] }>("/api/dashboard/team", { signal: controller.signal })
      .then((data) => setTeam((data.members ?? []).filter((m) => m.active !== false)))
      .catch(() => undefined);
    return () => controller.abort();
  }, []);

  async function assignTo(leadId: string, memberId: string) {
    try {
      const data = await api<{ lead: LeadView | null }>(`/api/dashboard/leads/${leadId}`, {
        method: "PATCH",
        body: JSON.stringify({ assignedMemberId: memberId || null }),
      });
      if (data.lead) updateLocal(data.lead);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "কাজটি করা যায়নি।");
    }
  }

  useEffect(() => {
    const controller = new AbortController();
    api<{ settings: { waTemplates?: unknown } }>("/api/dashboard/settings", { signal: controller.signal })
      .then((data) => setTemplates(normalizeWaTemplates(data.settings.waTemplates)))
      .catch(() => undefined);
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!waMenu) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setWaMenu("");
    }
    function onDown(event: MouseEvent) {
      if (!(event.target instanceof Element) || !event.target.closest("[data-wa-menu]")) setWaMenu("");
    }
    window.addEventListener("keydown", onKey);
    window.addEventListener("mousedown", onDown);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("mousedown", onDown);
    };
  }, [waMenu]);

  function updateLocal(next: LeadView) {
    setLeads((list) => list.map((item) => (item.id === next.id ? { ...item, ...next } : item)));
  }
  const closeManual = useCallback(() => {
    onManualOpenChange?.(false);
  }, [onManualOpenChange]);

  const filters = [
    { id: "" as const, label: copy.all },
    { id: "incomplete" as const, label: copy.incomplete },
    { id: "recovered" as const, label: copy.recovered },
    { id: "ordered" as const, label: copy.ordered },
    { id: "blocked" as const, label: copy.blocked },
    { id: "closed" as const, label: tr("বন্ধ", "Closed") },
    ...(courierBooking || counts.delivery_issue > 0
      ? [{ id: "delivery_issue" as const, label: tr("ডেলিভারি সমস্যা", "Delivery problems") }]
      : []),
  ];
  const statusLabel: Record<string, string> = {
    incomplete: copy.incomplete,
    recovered: copy.recovered,
    ordered: copy.ordered,
    blocked: copy.blocked,
    closed: tr("বন্ধ", "Closed"),
  };
  const statusStyle: Record<string, string> = {
    incomplete: "bg-[#F97316]/15 text-[#FDBA74]",
    recovered: "bg-[#10B981]/15 text-[#34D399]",
    ordered: "bg-[#22D3EE]/15 text-[#67E8F9]",
    blocked: "bg-[#EF4444]/15 text-[#FCA5A5]",
    closed: "bg-white/10 text-[#94A3B8]",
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
      const data = await fetchLeadBundle(nextStatus, nextQuery, call, undefined, assignee, tries);
      setLeads(data.leads);
      setCounts(data.counts);
      setCallCounts(data.callCounts);
      setTryCounts(data.tryCounts);
      setDueCallbacks(data.dueCallbacks);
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
      fetchLeadBundle(status, query, call, controller.signal, assignee, tries)
        .then((data) => {
          setLeads(data.leads);
          setCounts(data.counts);
          setCallCounts(data.callCounts);
      setTryCounts(data.tryCounts);
          setDueCallbacks(data.dueCallbacks);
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
  }, [status, query, call, assignee, tries]);

  // New leads arrived while the panel was open: refresh quietly, unless the owner is
  // in the middle of something, then offer a bar instead of moving the list under them.
  const [waiting, setWaiting] = useState(0);
  const seenTick = useRef(liveTick);
  useEffect(() => {
    if (liveTick === seenTick.current) return;
    const added = liveTick - seenTick.current;
    seenTick.current = liveTick;
    const active = document.activeElement;
    const typing = active instanceof HTMLElement && active.matches("input, textarea, select, [contenteditable=true]");
    const busy = typing || Boolean(query) || Boolean(wooLead || courierLead || shipLead || profilePhone || manualOpen || waMenu);
    if (busy) {
      setWaiting((value) => value + added);
      return;
    }
    fetchLeadBundle(status, query, call, undefined, assignee, tries)
      .then((data) => {
        setLeads(data.leads);
        setCounts(data.counts);
        setCallCounts(data.callCounts);
      setTryCounts(data.tryCounts);
        setDueCallbacks(data.dueCallbacks);
      })
      .catch(() => undefined);
  }, [liveTick, status, query, call, assignee, tries, wooLead, courierLead, shipLead, profilePhone, manualOpen, waMenu]);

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

  /** "Already sent to the courier" (or its undo): the lead leaves (or rejoins) the waiting banner. */
  async function markCourierSent(id: string, sent: boolean) {
    await act(id, { courierSentElsewhere: sent });
    setCourierTick((value) => value + 1);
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
    <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-4">
      {orderSlug ? <OrderLinkBar slug={orderSlug} /> : null}
      {waiting > 0 ? (
        <button
          type="button"
          className="notice-pop flex items-center justify-center gap-2 rounded-full border border-[#10B981]/40 bg-[#10B981]/10 px-4 py-2 text-sm font-semibold text-[#34D399] hover:bg-[#10B981]/20"
          onClick={() => {
            setWaiting(0);
            void load();
          }}
        >
          {tr(`${count(waiting)}টা নতুন লিড এসেছে, দেখান`, `${waiting} new lead${waiting === 1 ? "" : "s"}, show`)}
        </button>
      ) : null}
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
                  selected
                    ? "bg-[#10B981] text-[#041510]"
                    : item.id === "delivery_issue" && counts.delivery_issue > 0
                      ? "border border-[#EF4444]/40 bg-[#EF4444]/10 text-[#FCA5A5]"
                      : "border border-white/10 bg-white/5 text-white/80"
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

      {status === "delivery_issue" ? (
        <p className="rounded-xl border border-[#EF4444]/25 bg-[#EF4444]/10 px-4 py-3 text-sm leading-6 text-[#FCA5A5]">
          {tr(
            "কুরিয়ার এই পার্সেলগুলো ডেলিভারি দিতে পারেনি। পার্সেল ফেরত আসার আগে কাস্টমারকে কল করুন, তারপর কুরিয়ারকে আবার ডেলিভারির অনুরোধ দিন।",
            "The courier couldn't deliver these parcels. Call the customer before the parcel comes back, then ask the courier to try again.",
          )}
        </p>
      ) : null}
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

      {member ? null : (
      <details className="group -mt-1 text-sm">
        <summary className="inline-flex cursor-pointer list-none items-center gap-1.5 font-semibold text-[#94A3B8] hover:text-white">
          <Download className="h-4 w-4" aria-hidden="true" />
          {tr("অর্ডারের তালিকা Excel/Google Sheet-এ নামান", "Download orders for Excel / Google Sheets")}
        </summary>
        <div className="mt-2 flex flex-wrap gap-2">
          {[7, 30, 90, 365].map((days) => (
            <a
              key={days}
              href={`/api/dashboard/leads/export?days=${days}`}
              className="inline-flex min-h-9 items-center rounded-full border border-white/10 px-3.5 font-semibold text-white hover:bg-white/5"
            >
              {days === 365 ? tr("গত ১ বছর", "Last year") : tr(`গত ${count(days)} দিন`, `Last ${days} days`)}
            </a>
          ))}
        </div>
        <p className="mt-1.5 text-xs text-[#94A3B8]">
          {tr("CSV ফাইল নামবে। Google Sheet-এ File → Import দিয়ে খুলুন।", "A CSV file downloads. In Google Sheets, open it with File → Import.")}
        </p>
      </details>
      )}

      {dueCallbacks > 0 && call !== "callback" ? (
        <div className="flex flex-col gap-2 rounded-2xl border border-[#38BDF8]/40 bg-[#38BDF8]/10 px-4 py-3 text-sm text-[#7DD3FC] sm:flex-row sm:items-center sm:justify-between">
          <p className="flex items-center gap-2">
            <BellRing className="h-4 w-4 shrink-0" aria-hidden="true" />
            {tr(`${count(dueCallbacks)} জন কাস্টমারকে আবার কল করার সময় হয়েছে।`, `Time to call back ${count(dueCallbacks)} ${dueCallbacks > 1 ? "customers" : "customer"}.`)}
          </p>
          <button
            type="button"
            className="inline-flex min-h-9 shrink-0 items-center justify-center rounded-full bg-[#38BDF8]/20 px-4 font-semibold text-white"
            onClick={() => {
              setLoading(true);
              setStatus("");
              setCall("callback");
              setSort("priority");
            }}
          >
            {tr("দেখুন", "Show them")}
          </button>
        </div>
      ) : null}

      {team.length > 0 ? (
        <div className="flex min-w-0 gap-1.5 overflow-x-auto pb-1" role="group" aria-label={tr("কার অর্ডার", "Whose orders")}>
          {(member
            ? [
                { id: "", label: tr("সব অর্ডার", "All orders") },
                { id: "me", label: tr("আমার অর্ডার", "My orders") },
              ]
            : [
                { id: "", label: tr("সবার অর্ডার", "Everyone's") },
                { id: "none", label: tr("কাউকে দেওয়া হয়নি", "Not given") },
                ...team.map((m) => ({ id: m.id, label: m.name })),
              ]
          ).map((option) => (
            <button
              key={option.id || "all"}
              type="button"
              aria-pressed={assignee === option.id}
              className={`inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-full px-3 text-xs font-semibold ${
                assignee === option.id ? "bg-[#10B981]/20 text-[#34D399]" : "border border-white/10 text-[#94A3B8] hover:text-white"
              }`}
              onClick={() => {
                setLoading(true);
                setAssignee(option.id);
              }}
            >
              {option.label}
            </button>
          ))}
        </div>
      ) : null}

      <div className="flex min-w-0 flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 gap-1.5 overflow-x-auto pb-1" role="group" aria-label={tr("কলের অবস্থা দিয়ে ছাঁকুন", "Filter by call status")}>
          {CALL_FILTERS.map((id) => {
            const selected = call === id;
            const option = CALL_OPTIONS.find((item) => item.id === id);
            const label = option ? tr(option.bn, option.en) : tr("সব কল", "All calls");
            const total = id ? (callCounts[id] ?? 0) : Object.values(callCounts).reduce((sum, value) => sum + value, 0);
            return (
              <button
                key={id || "all"}
                type="button"
                aria-pressed={selected}
                className={`inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-full px-3 text-xs font-semibold ${
                  selected ? (option?.on ?? "bg-white/15 text-white") : "border border-white/10 text-[#94A3B8] hover:text-white"
                }`}
                onClick={() => {
                  setLoading(true);
                  setCall(id);
                  setTries(0);
                }}
              >
                {label}
                <span className="font-numeric tabular-nums opacity-70">{count(total)}</span>
              </button>
            );
          })}
          {call === "no_answer"
            ? ([1, 2, 3] as const).map((n) => (
                <button
                  key={`tries-${n}`}
                  type="button"
                  aria-pressed={tries === n}
                  className={`inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-full px-3 text-xs font-semibold ${
                    tries === n ? "bg-[#F59E0B]/20 text-[#FBBF24]" : "border border-dashed border-white/15 text-[#94A3B8] hover:text-white"
                  }`}
                  onClick={() => {
                    setLoading(true);
                    setTries(tries === n ? 0 : n);
                  }}
                >
                  {n === 3 ? tr("৩+ বার", "3+ times") : tr(`${count(n)} বার`, n === 1 ? "Once" : "Twice")}
                  <span className="font-numeric tabular-nums opacity-70">{count(tryCounts[String(n)] ?? 0)}</span>
                </button>
              ))
            : null}
        </div>
        <div className="flex shrink-0 items-center gap-1 self-start rounded-full border border-white/10 p-1 sm:self-auto" role="group" aria-label={tr("সাজানো", "Sort")}>
          {(["newest", "priority"] as const).map((id) => (
            <button
              key={id}
              type="button"
              aria-pressed={sort === id}
              className={`inline-flex min-h-8 items-center gap-1 rounded-full px-3 text-xs font-semibold ${sort === id ? "bg-white/15 text-white" : "text-[#94A3B8]"}`}
              onClick={() => {
                setNow(Date.now());
                setSort(id);
              }}
            >
              {id === "priority" ? <Flame className="h-3.5 w-3.5" aria-hidden="true" /> : null}
              {id === "newest" ? tr("নতুন আগে", "Newest") : tr("আগে কল করুন", "Call first")}
            </button>
          ))}
        </div>
      </div>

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

      {profilePhone ? <CustomerPanel phone={profilePhone} onClose={closeProfile} /> : null}
      {courierLead ? (
        <CourierDetailDialog
          phone={courierLead.phoneNormalized || courierLead.phoneRaw || ""}
          name={courierLead.customerName}
          summary={courierLead.courierSummary}
          isDhaka={courierLead.isDhaka}
          onClose={closeCourier}
        />
      ) : null}
      {detailsLead ? (
        <LeadDetailsDialog
          lead={detailsLead}
          onClose={() => setDetailsLead(null)}
          onSaved={(updated) => {
            updateLocal(updated);
            setDetailsLead(null);
          }}
        />
      ) : null}
      {wooLead ? (
        <WooOrderDialog
          site={site}
          lead={wooLead}
          onClose={closeWoo}
          onDone={(updated) => {
            if (updated) updateLocal(updated);
          }}
        />
      ) : null}

      {shipLead ? (
        <CourierBookDialog
          lead={shipLead}
          provider={courierProvider}
          onClose={closeShip}
          onDone={(updated) => {
            if (updated) updateLocal(updated);
            setCourierTick((value) => value + 1);
          }}
        />
      ) : null}
      {moneyLead ? (
        <ParcelMoneyDialog
          lead={moneyLead}
          provider={courierProvider}
          onClose={closeMoney}
          onDone={(updated) => {
            updateLocal(updated);
            setCourierTick((value) => value + 1);
          }}
        />
      ) : null}
      {courierBooking ? <CourierBulkBar refreshKey={courierTick + liveTick} onBooked={() => void load()} /> : null}
      {courierBooking ? <CourierPickupBar refreshKey={courierTick} /> : null}

      {manualOpen ? (
        <ManualLead
          onClose={closeManual}
          onCreated={() => {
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
        {(sort === "priority" ? [...leads].sort((a, b) => priorityRank(b, now) - priorityRank(a, now)) : leads).map((lead) => {
          const phone = lead.phoneNormalized;
          const wa = phone ? toWaDigits(phone) : null;
          const risk = riskBadge(lead);
          const woo = wooStatusBadge(lead.externalStatus, tr);
          const wooCancelled = WOO_CANCELLED.has(lead.externalStatus ?? "");
          const wooSent = wooStatusSent(lead.externalStatus);
          const when = formatLeadWhen(lead.createdAt, locale);
          const sourceKey = lead.source && lead.source in copy.sources ? (lead.source as keyof typeof copy.sources) : null;
          const source = sourceKey ? copy.sources[sourceKey] : lead.source || copy.unknownSource;
          const shownPhone = phone && phone.length === 11 ? formatPhone(phone) : phone || lead.phoneRaw || copy.noPhone;
          const summaryLabel = typeof lead.courierSummary.label === "string" && lead.courierSummary.label ? courier(lead.courierSummary.label) : courier("স্টোর হিস্ট্রি / আনভেরিফায়েড");
          return (
            <li key={lead.id} className={`${panel} border-l-4 p-4 sm:p-5 ${wooCancelled ? "border-l-[#EF4444]/60" : accent[lead.status] ?? "border-l-white/20"}`}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex min-w-0 items-start gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#10B981]/15 text-sm font-semibold text-[#34D399] ring-1 ring-[#10B981]/40" aria-hidden="true">
                    {(lead.customerName || "•").trim().slice(0, 1)}
                  </span>
                  <div className="min-w-0">
                    {phone ? (
                      <button
                        type="button"
                        className="group text-left"
                        onClick={() => setProfilePhone(phone)}
                        aria-label={tr(`${lead.customerName || shownPhone}-এর পুরো ইতিহাস দেখুন`, `See ${lead.customerName || shownPhone}'s full history`)}
                      >
                        <span className="block font-semibold text-white group-hover:underline group-hover:underline-offset-2">{lead.customerName || copy.noName}</span>
                        <span className="mt-0.5 flex items-center gap-1 font-numeric text-sm tabular-nums text-[#94A3B8]">
                          {shownPhone}
                          <History className="h-3.5 w-3.5 opacity-70" aria-hidden="true" />
                        </span>
                      </button>
                    ) : (
                      <>
                        <p className="font-semibold text-white">{lead.customerName || copy.noName}</p>
                        <p className="mt-0.5 font-numeric text-sm tabular-nums text-[#94A3B8]">{shownPhone}</p>
                      </>
                    )}
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {isPriorityLead(lead) ? (
                    <span className="inline-flex min-h-7 items-center gap-1 rounded-full bg-[#F97316]/20 px-2.5 text-xs font-semibold text-[#FDBA74]">
                      <Flame className="h-3.5 w-3.5" aria-hidden="true" />
                      {tr("আগে কল করুন", "Call first")}
                    </span>
                  ) : null}
                  {isCallbackDue(lead, now) ? (
                    <span className="inline-flex min-h-7 items-center gap-1 rounded-full bg-[#F59E0B]/20 px-2.5 text-xs font-semibold text-[#FBBF24]">
                      <BellRing className="h-3.5 w-3.5" aria-hidden="true" />
                      {tr("কলের সময় হয়েছে", "Call back now")}
                    </span>
                  ) : null}
                  {lead.attemptCount >= 2 ? (
                    <span className="inline-flex min-h-7 items-center rounded-full bg-[#A78BFA]/15 px-2.5 text-xs font-semibold text-[#C4B5FD]">
                      {tr(`${count(lead.attemptCount)} বার চেকআউটে এসেছেন`, `${lead.attemptCount} visits`)}
                    </span>
                  ) : null}
                  {lead.priorOrders >= 1 ? (
                    <span className="inline-flex min-h-7 items-center rounded-full bg-[#10B981]/15 px-2.5 text-xs font-semibold text-[#34D399]">
                      {tr(`আগে ${count(lead.priorOrders)} বার কিনেছেন`, `Bought ${lead.priorOrders}× before`)}
                    </span>
                  ) : null}
                  {lead.wcOrderState === "created" ? (
                    <span className="inline-flex min-h-7 items-center rounded-full bg-[#7F54B3]/20 px-2.5 text-xs font-semibold text-[#C4B5FD]">
                      {tr(`${site === "shopify" ? "Shopify" : "Woo"} অর্ডার #${lead.wcOrderNumber ?? ""}`, `${site === "shopify" ? "Shopify" : "Woo"} order #${lead.wcOrderNumber ?? ""}`)}
                    </span>
                  ) : lead.wcOrderState === "failed" ? (
                    <span className="inline-flex min-h-7 items-center rounded-full bg-[#EF4444]/15 px-2.5 text-xs font-semibold text-[#FCA5A5]" title={lead.wcOrderError ?? ""}>
                      {site === "shopify" ? tr("Shopify অর্ডার হয়নি", "Shopify order failed") : tr("Woo অর্ডার হয়নি", "Woo order failed")}
                    </span>
                  ) : null}
                  <CourierChip lead={lead} />
                  {lead.source === "test" ? (
                    <span className="inline-flex min-h-7 items-center rounded-full bg-[#F59E0B]/15 px-2.5 text-xs font-semibold text-[#FBBF24]">
                      {copy.testBadge}
                    </span>
                  ) : null}
                  {woo ? (
                    <span className={`inline-flex min-h-7 items-center rounded-full px-2.5 text-xs font-semibold ${woo.className}`} title={tr("আপনার সাইটে অর্ডারের অবস্থা", "Order status on your site")}>
                      {woo.label}
                    </span>
                  ) : null}
                  {lead.buyerReply ? (
                    <span
                      className={`inline-flex min-h-7 items-center rounded-full px-2.5 text-xs font-semibold ${lead.buyerReply === "cancelled" ? "bg-[#EF4444]/15 text-[#F87171]" : lead.buyerReply === "confirmed" ? "bg-[#10B981]/15 text-[#34D399]" : "bg-[#3B82F6]/15 text-[#60A5FA]"}`}
                      title={lead.buyerReplyNote ?? undefined}
                    >
                      {({
                        confirmed: tr("কাস্টমার SMS-এ নিশ্চিত করেছেন", "Buyer confirmed by SMS"),
                        cancelled: tr("কাস্টমার বাতিল করেছেন", "Buyer cancelled"),
                        retry: tr("কাস্টমার: আবার পাঠান", "Buyer: send again"),
                        later: tr("কাস্টমার: অন্য দিন", "Buyer: another day"),
                        address: tr("কাস্টমার: নতুন ঠিকানা", "Buyer: new address"),
                      } as Record<string, string>)[lead.buyerReply] ?? lead.buyerReply}
                      {lead.buyerReplyNote ? ` · ${lead.buyerReplyNote.slice(0, 60)}` : ""}
                    </span>
                  ) : null}
                  {lead.fromVpn ? (
                    <span className="inline-flex min-h-7 items-center rounded-full bg-[#F59E0B]/15 px-2.5 text-xs font-semibold text-[#FBBF24]" title={tr("কাস্টমার VPN বা প্রক্সি চালিয়ে অর্ডার দিয়েছেন", "The buyer ordered through a VPN or proxy")}>
                      VPN
                    </span>
                  ) : null}
                  {lead.otpVerified ? (
                    <span className="inline-flex min-h-7 items-center gap-1 rounded-full bg-[#10B981]/15 px-2.5 text-xs font-semibold text-[#34D399]" title={tr("কাস্টমার SMS কোড দিয়ে নম্বরটি নিশ্চিত করেছেন", "The buyer confirmed this number with an SMS code")}>
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      {tr("নম্বর যাচাই", "Number verified")}
                    </span>
                  ) : null}
                  {lead.status === "incomplete" && lead.callStatus === "fake" ? (
                    <span className="inline-flex min-h-7 items-center rounded-full bg-[#EF4444]/15 px-2.5 text-xs font-semibold text-[#FCA5A5]">{tr("ফেক", "Fake")}</span>
                  ) : (
                    <span className={`inline-flex min-h-7 items-center rounded-full px-2.5 text-xs font-semibold ${statusStyle[lead.status] ?? "bg-white/10 text-white"}`}>
                      {statusLabel[lead.status] ?? lead.status}
                    </span>
                  )}
                  <button
                    type="button"
                    className={`inline-flex min-h-7 items-center rounded-full px-2.5 text-xs font-semibold underline-offset-2 hover:underline ${risk.className}`}
                    onClick={() => setCourierLead(lead)}
                    title={tr("কুরিয়ার রেকর্ড দেখুন", "See courier record")}
                  >
                    {risk.label}
                  </button>
                </div>
              </div>
              <p className="mt-3 text-sm text-white">
                {lead.productSummary || copy.noProduct}
                <span className="text-[#94A3B8]"> · </span>
                <span className="font-numeric font-semibold tabular-nums">{taka(lead.cartValue)}</span>
              </p>
              {/* "লাইভ কুরিয়ার রেশিও N%" only repeats the badge at the top. */}
              {/^লাইভ কুরিয়ার রেশিও \d+%$/.test(String(lead.courierSummary.label ?? "")) ? null : (
                <p className="mt-1 text-sm leading-6 text-[#94A3B8]">{summaryLabel}</p>
              )}
              <p className="text-xs leading-5 text-[#94A3B8]">
                {lead.addressIncomplete ? (
                  <span
                    className="mr-1.5 inline-flex items-center rounded-full bg-[#F59E0B]/15 px-2 py-0.5 font-semibold text-[#FBBF24]"
                    title={tr("ঠিকানায় থানা বা এলাকা নেই। কলে জিজ্ঞেস করে নিন।", "No thana or area in the address. Ask on the call.")}
                  >
                    {tr("ঠিকানা অসম্পূর্ণ", "Address incomplete")}
                  </span>
                ) : null}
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
                  <div className="relative" data-wa-menu>
                    <button
                      type="button"
                      className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-[#25D366] px-4 text-sm font-semibold text-[#052e16]"
                      aria-haspopup="menu"
                      aria-expanded={waMenu === lead.id}
                      onClick={() => setWaMenu((open) => (open === lead.id ? "" : lead.id))}
                    >
                      <MessageCircle className="h-4 w-4" aria-hidden="true" />
                      {copy.whatsapp}
                      <ChevronDown className="h-4 w-4" aria-hidden="true" />
                    </button>
                    {waMenu === lead.id ? (
                      <div
                        role="menu"
                        // Phones: opens inside the card (pushing content down) so the bottom bar never covers it.
                        ref={(node) => node?.scrollIntoView({ block: "nearest", behavior: "smooth" })}
                        className="mt-2 w-full overflow-hidden rounded-2xl border border-white/10 bg-[#101614] p-1.5 shadow-2xl sm:absolute sm:left-0 sm:z-20 sm:w-72 sm:max-w-[calc(100vw-3rem)]"
                      >
                        <p className="px-3 pt-1.5 pb-1 text-xs font-semibold text-[#94A3B8]">{tr("কোন মেসেজ পাঠাবেন?", "Which message?")}</p>
                        {templates.map((template) => (
                          <a
                            key={template.id}
                            role="menuitem"
                            className="block rounded-xl px-3 py-2.5 text-sm text-white hover:bg-white/5"
                            href={`https://wa.me/${wa}?text=${encodeURIComponent(
                              renderWaTemplate(template.body, {
                                name: lead.customerName,
                                product: lead.productSummary,
                                price: lead.cartValue,
                                store: storeName,
                              }),
                            )}`}
                            target="_blank"
                            rel="noreferrer"
                            onClick={() => setWaMenu("")}
                          >
                            <span className="block font-semibold">{template.title}</span>
                            <span className="mt-0.5 line-clamp-2 block text-xs leading-5 text-[#94A3B8]">
                              {renderWaTemplate(template.body, {
                                name: lead.customerName,
                                product: lead.productSummary,
                                price: lead.cartValue,
                                store: storeName,
                              })}
                            </span>
                          </a>
                        ))}
                        <a
                          role="menuitem"
                          className="block rounded-xl px-3 py-2.5 text-sm font-semibold text-[#94A3B8] hover:bg-white/5"
                          href={`https://wa.me/${wa}`}
                          target="_blank"
                          rel="noreferrer"
                          onClick={() => setWaMenu("")}
                        >
                          {tr("খালি মেসেজ খুলুন", "Open a blank chat")}
                        </a>
                      </div>
                    ) : null}
                  </div>
                ) : null}
                {courierBooking && !wooCancelled && !wooSent && lead.status !== "blocked" && lead.status !== "closed" && !lead.courierConsignmentId && lead.courierStatus !== "booking" && lead.courierStatus !== "sent_elsewhere" ? (
                  <button
                    type="button"
                    className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full px-3.5 text-sm font-semibold text-white"
                    style={{ background: courierColor(courierProvider), color: "#ffffff" }}
                    onClick={() => setShipLead(lead)}
                  >
                    <Truck className="h-4 w-4" aria-hidden="true" />
                    {lead.courierError ? tr("আবার কুরিয়ারে পাঠান", "Send to courier again") : tr("কুরিয়ারে পাঠান", "Send to courier")}
                  </button>
                ) : null}
                {courierBooking && lead.callStatus === "confirmed" && !wooCancelled && !wooSent && lead.status !== "blocked" && lead.status !== "closed" && !lead.courierConsignmentId && !lead.courierStatus ? (
                  <button
                    type="button"
                    className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-3.5 text-sm font-semibold text-white"
                    onClick={() => void markCourierSent(lead.id, true)}
                    title={tr("নিজে বা অন্য কুরিয়ারে আগেই পাঠিয়ে থাকলে চাপুন, লিডটা পাঠানো বাকির তালিকা থেকে সরে যাবে", "Already sent it yourself or with another courier? It leaves the waiting list.")}
                  >
                    <Check className="h-4 w-4" aria-hidden="true" />
                    {tr("আগেই পাঠিয়েছি", "Already sent")}
                  </button>
                ) : null}
                {courierBooking && lead.status !== "blocked" && !lead.courierConsignmentId && lead.courierStatus !== "booking" && (lead.courierStatus === "sent_elsewhere" || lead.callStatus === "confirmed") ? (
                  <button
                    type="button"
                    className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-3.5 text-sm font-semibold text-white"
                    onClick={() => setMoneyLead(lead)}
                    title={tr("কুরিয়ারের অ্যাপে নিজে বুক করে থাকলে (যেমন পিক অ্যান্ড ড্রপ) আইডি বসান, তাহলে টাকার হিসাবে আসবে", "Booked it in the courier's own app (e.g. pick and drop)? Add the ID so it counts in the money tab")}
                  >
                    <Link2 className="h-4 w-4" aria-hidden="true" />
                    {tr("আইডি বসান", "Add ID")}
                  </button>
                ) : null}
                {lead.courierConsignmentId ? (
                  <button
                    type="button"
                    className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-3.5 text-sm font-semibold text-white"
                    onClick={() => setMoneyLead(lead)}
                  >
                    <Wallet className="h-4 w-4" aria-hidden="true" />
                    {lead.supplierCost !== null && lead.supplierCost !== undefined ? tr("খরচ বদলান", "Edit costs") : tr("খরচ লিখুন", "Add costs")}
                  </button>
                ) : null}
                {lead.courierStatus === "sent_elsewhere" && !lead.courierConsignmentId ? (
                  <button
                    type="button"
                    className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-3.5 text-sm font-semibold text-white"
                    onClick={() => void markCourierSent(lead.id, false)}
                  >
                    <RotateCcw className="h-4 w-4" aria-hidden="true" />
                    {tr("পাঠানো হয়নি, ফেরান", "Not sent, undo")}
                  </button>
                ) : null}
                {!lead.courierConsignmentId && lead.status !== "blocked" ? (
                  <button
                    type="button"
                    className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-3.5 text-sm font-semibold text-white"
                    onClick={() => setDetailsLead(lead)}
                  >
                    <PackageOpen className="h-4 w-4" aria-hidden="true" />
                    {!lead.productSummary || !lead.address ? tr("অর্ডারের তথ্য বসান", "Add order details") : tr("তথ্য বদলান", "Edit details")}
                  </button>
                ) : null}
                {wooOrders && !wooCancelled && lead.status !== "blocked" && lead.status !== "closed" && lead.wcOrderState !== "created" && !lead.externalOrderId ? (
                  <button
                    type="button"
                    className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full px-3.5 text-sm font-semibold text-white"
                    style={{ background: site === "shopify" ? "#008060" : "#7F54B3", color: "#ffffff" }}
                    onClick={() => setWooLead(lead)}
                  >
                    <ShoppingCart className="h-4 w-4" aria-hidden="true" />
                    {site === "shopify"
                      ? tr("Shopify-তে অর্ডার বানান", "Create Shopify order")
                      : lead.wcOrderState === "queued"
                        ? tr("Woo-তে যাচ্ছে…", "Sending to Woo…")
                        : tr("Woo-তে অর্ডার বানান", "Create Woo order")}
                  </button>
                ) : null}
                {/* Already an order: "recovered" / "order confirmed" would only muddle the numbers. */}
                {!wooCancelled && lead.status !== "closed" && lead.status !== "ordered" && lead.status !== "recovered" ? (
                  <>
                    <button type="button" className="inline-flex min-h-11 items-center justify-center rounded-full border border-white/10 bg-white/5 px-3.5 text-sm font-semibold text-white" onClick={() => void act(lead.id, { status: "recovered" })}>
                      {copy.markRecovered}
                    </button>
                    <button type="button" className="inline-flex min-h-11 items-center justify-center rounded-full border border-white/10 bg-white/5 px-3.5 text-sm font-semibold text-white" onClick={() => void act(lead.id, { status: "ordered" })}>
                      {copy.markOrdered}
                    </button>
                  </>
                ) : null}
                <button type="button" className="inline-flex min-h-11 items-center justify-center rounded-full border border-[#EF4444]/40 bg-[#EF4444]/10 px-3.5 text-sm font-semibold text-[#FCA5A5]" onClick={() => setConfirmAction({ id: lead.id, kind: "blacklist" })}>
                  {copy.blacklist}
                </button>
                {lead.status === "closed" ? (
                  <button
                    type="button"
                    className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-3.5 text-sm font-semibold text-white"
                    onClick={() => void act(lead.id, { status: "incomplete" })}
                  >
                    <RotateCcw className="h-4 w-4" aria-hidden="true" />
                    {tr("আবার খুলুন", "Reopen")}
                  </button>
                ) : lead.source !== "test" ? (
                  <button
                    type="button"
                    className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-3.5 text-sm font-semibold text-[#94A3B8] hover:text-white"
                    onClick={() => setConfirmAction({ id: lead.id, kind: "close" })}
                    title={tr("তালিকা থেকে সরিয়ে রাখুন। কোনো SMS যাবে না, পরে \"বন্ধ\" থেকে আবার খোলা যাবে।", "Set it aside. No SMS goes out; reopen it any time from \"Closed\".")}
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                    {tr("বন্ধ করুন", "Close")}
                  </button>
                ) : null}
                {lead.source === "test" && !member ? (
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
              {confirmAction?.id === lead.id ? (
                <div
                  role="alertdialog"
                  aria-label={confirmAction.kind === "close" ? tr("লিড বন্ধ করবেন?", "Close this lead?") : tr("ব্ল্যাকলিস্ট করবেন?", "Blacklist this number?")}
                  ref={(node) => node?.scrollIntoView({ block: "nearest", behavior: "smooth" })}
                  className={`mt-3 rounded-2xl border p-3 text-sm leading-6 ${confirmAction.kind === "blacklist" ? "border-[#EF4444]/40 bg-[#EF4444]/10" : "border-white/10 bg-white/5"}`}
                >
                  <p className="font-semibold text-white">
                    {confirmAction.kind === "close" ? tr("লিডটা বন্ধ করবেন?", "Close this lead?") : tr("এই নম্বর ব্ল্যাকলিস্ট করবেন?", "Blacklist this number?")}
                  </p>
                  <p className="mt-0.5 text-[#94A3B8]">
                    {confirmAction.kind === "close"
                      ? tr("তালিকা থেকে সরে যাবে, কোনো SMS যাবে না। পরে \"বন্ধ\" থেকে আবার খোলা যাবে।", "It leaves the list and gets no SMS. You can reopen it from \"Closed\".")
                      : tr("এই নম্বরের লিড ব্লক হবে আর পরের অর্ডারও আটকে যাবে। ভুল হলে ঝুঁকি পেজের ব্ল্যাকলিস্ট থেকে সরানো যাবে।", "This lead is blocked and later orders from this number are stopped too. You can remove it from the blacklist on the Risk page.")}
                  </p>
                  {confirmAction.kind === "blacklist" && lead.hasIp ? (
                    <label className="mt-3 flex cursor-pointer items-start gap-2.5 rounded-xl border border-white/10 bg-black/10 p-2.5">
                      <input type="checkbox" className="mt-1 h-4 w-4 shrink-0 accent-[#EF4444]" checked={blockIp} onChange={(event) => setBlockIp(event.target.checked)} />
                      <span>
                        <span className="block font-semibold text-white">{tr("এই অর্ডারের ইন্টারনেট (IP)-ও ৭ দিন ব্লক করুন", "Also block this order's internet address (IP) for 7 days")}</span>
                        <span className="block text-xs leading-5 text-[#94A3B8]">
                          {tr(
                            "অন্য নম্বর দিয়ে একই জায়গা থেকে আবার ভুয়া অর্ডার দিলেও আটকাবে। মোবাইল ইন্টারনেটে অনেকে একই IP শেয়ার করে, তাই ৭ দিন পর এটা নিজে থেকে উঠে যায়।",
                            "Stops fake orders sent again from the same place with another number. Many mobile users share one IP, so this lifts by itself after 7 days.",
                          )}
                        </span>
                      </span>
                    </label>
                  ) : null}
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button
                      type="button"
                      className={
                        confirmAction.kind === "blacklist"
                          ? "inline-flex min-h-11 items-center justify-center rounded-full bg-[#EF4444] px-4 text-sm font-semibold text-white"
                          : "inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full bg-[#10B981] px-4 text-sm font-semibold text-[#041510]"
                      }
                      onClick={() => {
                        const kind = confirmAction.kind;
                        setConfirmAction(null);
                        const withIp = blockIp && Boolean(lead.hasIp);
                        setBlockIp(false);
                        void act(lead.id, kind === "close" ? { status: "closed" } : { blacklist: true, blockIp: withIp });
                      }}
                    >
                      {confirmAction.kind === "close" ? tr("হ্যাঁ, বন্ধ করুন", "Yes, close") : tr("হ্যাঁ, ব্ল্যাকলিস্ট করুন", "Yes, blacklist")}
                    </button>
                    <button
                      type="button"
                      autoFocus
                      className="inline-flex min-h-11 items-center justify-center rounded-full border border-white/10 bg-white/5 px-4 text-sm font-semibold text-white"
                      onClick={() => setConfirmAction(null)}
                    >
                      {tr("না", "No")}
                    </button>
                  </div>
                </div>
              ) : null}
              {team.length > 0 ? (
                member ? (
                  lead.assignedMemberId ? (
                    <p className="text-xs text-[#94A3B8]">
                      {tr("দায়িত্বে", "With")}: <span className="font-semibold text-white">{team.find((m) => m.id === lead.assignedMemberId)?.name ?? "—"}</span>
                    </p>
                  ) : null
                ) : (
                  <label className="flex items-center gap-2 text-xs text-[#94A3B8]">
                    {tr("দায়িত্বে", "Given to")}
                    <select
                      className="min-h-9 rounded-full border border-white/10 bg-white/5 px-3 text-xs font-semibold text-white"
                      value={lead.assignedMemberId ?? ""}
                      onChange={(event) => void assignTo(lead.id, event.target.value)}
                    >
                      <option value="">{tr("কেউ না", "Nobody")}</option>
                      {team.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name}
                        </option>
                      ))}
                    </select>
                  </label>
                )
              ) : null}
              <CallBox lead={lead} onSaved={updateLocal} />
            </li>
          );
        })}
      </ul>
    </div>
  );
}

const CALL_OPTIONS = [
  { id: "pending", bn: "কল হয়নি", en: "Not called", on: "bg-white/15 text-white" },
  { id: "no_answer", bn: "ধরেনি", en: "No answer", on: "bg-[#F59E0B]/20 text-[#FBBF24]" },
  { id: "callback", bn: "পরে কল", en: "Call back", on: "bg-[#38BDF8]/20 text-[#7DD3FC]" },
  { id: "confirmed", bn: "কনফার্ম", en: "Confirmed", on: "bg-[#10B981]/20 text-[#34D399]" },
  { id: "fake", bn: "ফেক", en: "Fake", on: "bg-[#EF4444]/20 text-[#FCA5A5]" },
] as const;

const DHAKA_OFFSET_MS = 6 * 60 * 60 * 1000;

/** A UTC instant for hour:00 on the Dhaka calendar day `dayOffset` days from today. */
function dhakaAt(now: number, dayOffset: number, hour: number): number {
  const local = new Date(now + DHAKA_OFFSET_MS);
  return Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate() + dayOffset, hour) - DHAKA_OFFSET_MS;
}

function callbackChoices() {
  const now = Date.now();
  const evening = dhakaAt(now, 0, 19);
  const eveningToday = evening > now + 30 * 60 * 1000;
  return [
    { id: "1h", bn: "১ ঘণ্টা পরে", en: "In 1 hour", at: new Date(now + 60 * 60 * 1000).toISOString() },
    { id: "3h", bn: "৩ ঘণ্টা পরে", en: "In 3 hours", at: new Date(now + 3 * 60 * 60 * 1000).toISOString() },
    eveningToday
      ? { id: "eve", bn: "আজ সন্ধ্যা ৭টা", en: "Today 7 pm", at: new Date(evening).toISOString() }
      : { id: "eve", bn: "কাল সন্ধ্যা ৭টা", en: "Tomorrow 7 pm", at: new Date(dhakaAt(now, 1, 19)).toISOString() },
    { id: "am", bn: "কাল সকাল ১০টা", en: "Tomorrow 10 am", at: new Date(dhakaAt(now, 1, 10)).toISOString() },
  ];
}

function formatCallbackTime(iso: string, locale: string): string {
  return new Intl.DateTimeFormat(locale === "en" ? "en-GB" : "bn-BD", {
    timeZone: "Asia/Dhaka",
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(iso));
}

function isCallbackDue(lead: LeadView, now: number): boolean {
  return lead.callStatus === "callback" && Boolean(lead.callbackAt) && new Date(lead.callbackAt as string).getTime() <= now;
}

function CallBox({ lead, onSaved }: { lead: LeadView; onSaved: (lead: LeadView) => void }) {
  const { tr, message, locale, count } = useI18n();
  const date = (iso: string) => formatLeadWhen(iso, locale);
  const [noteOpen, setNoteOpen] = useState(Boolean(lead.callNote));
  const [note, setNote] = useState(lead.callNote ?? "");
  const [pending, setPending] = useState("");
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [pickOpen, setPickOpen] = useState(false);
  const [courierNote, setCourierNote] = useState<{ booked: boolean; error?: string } | null>(null);
  const [now] = useState(() => Date.now());

  async function save(body: Record<string, unknown>, key: string) {
    setPending(key);
    setError("");
    setSaved(false);
    try {
      const result = await api<{ lead: LeadView; courier?: { booked: boolean; error?: string } | null }>(`/api/dashboard/leads/${lead.id}`, { method: "PATCH", body: JSON.stringify(body) });
      if (result.lead) onSaved(result.lead);
      setCourierNote(result.courier ?? null);
      if (key === "note") setSaved(true);
      if (key === "callback") setPickOpen(false);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "আপডেট করা যায়নি।");
    } finally {
      setPending("");
    }
  }

  return (
    <div className="mt-4 border-t border-white/10 pt-3">
      <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label={tr("কলের অবস্থা", "Call status")}>
        <span className="mr-1 text-xs font-semibold text-[#94A3B8]">{tr("কলের অবস্থা", "Call")}</span>
        {CALL_OPTIONS.map((option) => {
          const active = lead.callStatus === option.id;
          return (
            <button
              key={option.id}
              type="button"
              aria-pressed={active}
              disabled={pending !== ""}
              className={`inline-flex min-h-8 items-center rounded-full px-3 text-xs font-semibold disabled:opacity-60 ${
                active ? option.on : "border border-white/10 text-[#94A3B8] hover:text-white"
              }`}
              title={option.id === "no_answer" && active ? tr("আবার ফোন করে পাননি? আবার চাপুন, গুনতি বাড়বে।", "Called again and no answer? Press again to count it.") : undefined}
              onClick={() => {
                if (option.id === "callback") setPickOpen((open) => !open);
                // "ধরেনি" again means another call that wasn't picked up: count it.
                else if (!active || option.id === "no_answer") void save({ callStatus: option.id }, option.id);
              }}
            >
              {tr(option.bn, option.en)}
              {active && option.id === "no_answer" && (lead.callTries ?? 0) >= 1 ? (
                <span className="ml-1 font-numeric tabular-nums">· {tr(`${count(lead.callTries ?? 0)} বার`, `${lead.callTries}×`)}</span>
              ) : null}
            </button>
          );
        })}
        <button
          type="button"
          className="ml-auto inline-flex min-h-8 items-center gap-1.5 rounded-full px-2.5 text-xs font-semibold text-[#94A3B8] hover:text-white"
          aria-expanded={noteOpen}
          onClick={() => setNoteOpen((open) => !open)}
        >
          <NotebookPen className="h-3.5 w-3.5" aria-hidden="true" />
          {lead.callNote ? tr("নোট", "Note") : tr("নোট লিখুন", "Add note")}
        </button>
      </div>
      {(lead.callTries ?? 0) >= 1 && lead.calledAt ? (
        <p className="mt-1.5 text-xs text-[#94A3B8]">
          {tr(`মোট ${count(lead.callTries ?? 0)} বার কল`, `${lead.callTries} call${(lead.callTries ?? 0) > 1 ? "s" : ""}`)} · {tr("শেষ কল", "last")}: {date(lead.calledAt)}
        </p>
      ) : null}
      {pickOpen ? (
        <div className="mt-2 rounded-xl border border-[#38BDF8]/30 bg-[#38BDF8]/5 p-2.5">
          <p className="text-xs font-semibold text-[#7DD3FC]">{tr("কখন আবার কল করবেন?", "When should you call back?")}</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {callbackChoices().map((choice) => (
              <button
                key={choice.id}
                type="button"
                disabled={pending !== ""}
                className="inline-flex min-h-8 items-center rounded-full border border-white/10 bg-white/5 px-3 text-xs font-semibold text-white hover:border-[#38BDF8]/50 disabled:opacity-60"
                onClick={() => void save({ callStatus: "callback", callbackAt: choice.at }, "callback")}
              >
                {tr(choice.bn, choice.en)}
              </button>
            ))}
            <button
              type="button"
              disabled={pending !== ""}
              className="inline-flex min-h-8 items-center rounded-full px-3 text-xs font-semibold text-[#94A3B8] hover:text-white disabled:opacity-60"
              onClick={() => void save({ callStatus: "callback", callbackAt: null }, "callback")}
            >
              {tr("সময় ছাড়া", "No time")}
            </button>
          </div>
        </div>
      ) : null}
      {courierNote ? (
        <p className={`mt-2 rounded-xl px-3 py-2 text-xs leading-5 ${courierNote.booked ? "bg-[#10B981]/10 text-[#34D399]" : "bg-[#F59E0B]/10 text-[#FBBF24]"}`}>
          {courierNote.booked
            ? tr("পার্সেল নিজে থেকে কুরিয়ারে বুক হয়ে গেছে।", "The parcel was booked with the courier automatically.")
            : `${tr("পার্সেল নিজে থেকে বুক হয়নি:", "The parcel was not booked automatically:")} ${message(courierNote.error ?? "")}`}
        </p>
      ) : null}
      {lead.callStatus === "callback" && lead.callbackAt ? (
        <p className={`mt-1.5 inline-flex items-center gap-1 text-xs font-semibold ${isCallbackDue(lead, now) ? "text-[#FBBF24]" : "text-[#7DD3FC]"}`}>
          <BellRing className="h-3.5 w-3.5" aria-hidden="true" />
          {tr("কল করবেন", "Call back")}: {formatCallbackTime(lead.callbackAt, locale)}
        </p>
      ) : null}
      {lead.calledAt && lead.callStatus !== "pending" ? (
        <p className="mt-1.5 text-xs text-[#94A3B8]">
          {tr("শেষ আপডেট", "Last update")}: {date(lead.calledAt)}
        </p>
      ) : null}
      {noteOpen ? (
        <form
          className="mt-2 flex flex-col gap-2 sm:flex-row"
          onSubmit={(event) => {
            event.preventDefault();
            void save({ callNote: note }, "note");
          }}
        >
          <label className="sr-only" htmlFor={`note-${lead.id}`}>
            {tr("কলের নোট", "Call note")}
          </label>
          <input
            id={`note-${lead.id}`}
            className={`${darkField} min-h-10 flex-1 text-sm`}
            maxLength={500}
            placeholder={tr("যেমন: সন্ধ্যা ৭টার পর কল দিতে বলেছে", "e.g. asked to call after 7 pm")}
            value={note}
            onChange={(event) => {
              setNote(event.target.value);
              setSaved(false);
            }}
          />
          <button
            type="submit"
            className="inline-flex min-h-10 items-center justify-center rounded-full border border-white/10 bg-white/5 px-4 text-sm font-semibold text-white disabled:opacity-60"
            disabled={pending !== "" || note.trim() === (lead.callNote ?? "")}
          >
            {pending === "note" ? tr("সেভ হচ্ছে…", "Saving…") : saved ? tr("সেভ হয়েছে", "Saved") : tr("সেভ", "Save")}
          </button>
        </form>
      ) : null}
      {error ? <p className="mt-2 text-xs text-[#FCA5A5]">{message(error)}</p> : null}
    </div>
  );
}

type SavedRisk = {
  riskLevel: string;
  codDecision: string;
  advanceRequired: number;
  blacklisted: boolean;
  courier?: { successRatio: number | null; totalOrders: number; source?: string };
};

function ManualLead({ onClose, onCreated }: { onClose: () => void; onCreated: () => void }) {
  const { t, tr, message } = useI18n();
  const copy = t.leads;
  const [pasted, setPasted] = useState("");
  const [phones, setPhones] = useState<string[]>([]);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [district, setDistrict] = useState("");
  const [isDhaka, setIsDhaka] = useState(true);
  const [product, setProduct] = useState("");
  const [price, setPrice] = useState("");
  // The product picked from the shop's list (website or panel); website ones can become a WooCommerce order.
  const [item, setItem] = useState<PickedProduct | null>(null);
  const [status, setStatus] = useState<"ordered" | "incomplete">("ordered");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<{ name: string; phone: string; risk: SavedRisk; wooOrder?: string | null; wooNumber?: string | null } | null>(null);
  const firstField = useRef<HTMLTextAreaElement>(null);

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

  function onPaste(text: string) {
    setPasted(text);
    const parsed = parseCustomerMessage(text);
    setPhones(parsed.phones);
    // Fill only what the message says; anything the shop typed by hand is kept.
    if (parsed.phone) setPhone(parsed.phone);
    if (parsed.name) setName(parsed.name);
    if (parsed.address) setAddress(parsed.address);
    if (parsed.district) setDistrict(parsed.district);
    setIsDhaka(parsed.isDhaka);
    if (parsed.product) setProduct(parsed.product);
    if (parsed.price) setPrice(String(parsed.price));
  }

  function reset() {
    setPasted("");
    setPhones([]);
    setName("");
    setPhone("");
    setAddress("");
    setDistrict("");
    setIsDhaka(true);
    setProduct("");
    setPrice("");
    setError("");
    setResult(null);
    setPending(false);
    window.setTimeout(() => firstField.current?.focus(), 0);
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError("");
    try {
      const body = await api<{ risk: SavedRisk; wooOrder?: string | null; lead?: { wcOrderNumber?: string | null } }>("/api/dashboard/leads", {
        method: "POST",
        body: JSON.stringify({
          customerName: name,
          phone,
          address,
          district,
          productSummary: product,
          cartValue: price,
          // One line for the picked website product, priced at what the customer agreed to pay.
          items: pickedItems(item, product, price),
          source: pasted.trim() ? "paste" : "manual",
          status,
          isDhaka,
        }),
      });
      setResult({ name, phone, risk: body.risk, wooOrder: body.wooOrder ?? null, wooNumber: body.lead?.wcOrderNumber ?? null });
      setPending(false);
      onCreated();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "লিড সেভ করা যায়নি।");
      setPending(false);
    }
  }

  const found = parseFoundLabel();
  function parseFoundLabel(): string {
    if (!pasted.trim()) return "";
    const bits: string[] = [];
    if (phones.length) bits.push(tr("নম্বর", "phone"));
    if (name) bits.push(tr("নাম", "name"));
    if (address) bits.push(tr("ঠিকানা", "address"));
    if (district) bits.push(tr("জেলা", "district"));
    if (product) bits.push(tr("পণ্য", "product"));
    if (price) bits.push(tr("দাম", "price"));
    return bits.length ? tr(`পাওয়া গেছে: ${bits.join(", ")}`, `Found: ${bits.join(", ")}`) : tr("মেসেজে কোনো নম্বর পাওয়া যায়নি। নিচে নিজে লিখুন।", "No phone number found in the message. Type it below.");
  }

  const districtLabel = district ? tr(DISTRICT_BN[district] ?? district, district) : "";

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-3 sm:items-center" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="new-lead-title"
        className={`${panel} max-h-[92vh] w-full max-w-xl overflow-y-auto p-5`}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="new-lead-title" className="text-lg font-semibold text-white">
              {copy.manualTitle}
            </h2>
            <p className="mt-1 text-sm text-[#94A3B8]">
              {tr(
                "Messenger বা WhatsApp-এর মেসেজ পেস্ট করুন, নম্বর-ঠিকানা নিজে থেকে বসে যাবে।",
                "Paste a Messenger or WhatsApp message and the phone and address fill in for you.",
              )}
            </p>
          </div>
          <button type="button" className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/10 text-[#94A3B8]" onClick={onClose} aria-label={copy.close}>
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {result ? (
          <ManualResult result={result} onAnother={reset} onClose={onClose} />
        ) : (
          <form className="mt-4 grid gap-3 sm:grid-cols-2" onSubmit={onSubmit}>
            <label className="grid gap-1.5 text-sm font-medium text-white/80 sm:col-span-2">
              <span className="flex items-center gap-1.5">
                <ClipboardPaste className="h-4 w-4 text-[#34D399]" aria-hidden="true" />
                {tr("কাস্টমারের মেসেজ (ঐচ্ছিক)", "Customer's message (optional)")}
              </span>
              <textarea
                ref={firstField}
                className={`${darkField} min-h-24 py-2.5 leading-6`}
                value={pasted}
                onChange={(event) => onPaste(event.target.value)}
                placeholder={tr("যেমন: নাম রহিম, ০১৭১২৩৪৫৬৭৮, মিরপুর ১০ ঢাকা, ব্রেক প্যাড ১২৫০ টাকা", "e.g. Rahim, 01712345678, Mirpur 10 Dhaka, brake pad 1250 tk")}
              />
              {found ? <span className={`text-xs ${phones.length ? "text-[#34D399]" : "text-[#FBBF24]"}`}>{found}</span> : null}
            </label>
            {phones.length > 1 ? (
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#94A3B8] sm:col-span-2">
                {tr("একাধিক নম্বর পাওয়া গেছে, কোনটা?", "More than one number, which one?")}
                {phones.map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => setPhone(item)}
                    className={`min-h-8 rounded-full border px-3 font-numeric text-xs font-semibold ${phone === item ? "border-[#34D399] bg-[#10B981]/15 text-[#34D399]" : "border-white/10 text-white/80"}`}
                  >
                    {formatPhone(item)}
                  </button>
                ))}
              </div>
            ) : null}
            <label className="grid gap-1.5 text-sm font-medium text-white/80">
              {copy.phone}
              <input className={darkField} required value={phone} onChange={(event) => setPhone(event.target.value)} placeholder={copy.phonePh} inputMode="tel" />
            </label>
            <label className="grid gap-1.5 text-sm font-medium text-white/80">
              {copy.name}
              <input className={darkField} value={name} onChange={(event) => setName(event.target.value)} />
            </label>
            <label className="grid gap-1.5 text-sm font-medium text-white/80 sm:col-span-2">
              {tr("ঠিকানা", "Address")}
              <input className={darkField} value={address} onChange={(event) => setAddress(event.target.value)} />
            </label>
            <div className="grid gap-1.5 text-sm font-medium text-white/80 sm:col-span-2">
              <span>
                {tr("ডেলিভারি এলাকা", "Delivery area")}
                {districtLabel ? <span className="ml-2 text-xs font-normal text-[#94A3B8]">{tr(`জেলা: ${districtLabel}`, `District: ${districtLabel}`)}</span> : null}
              </span>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { value: true, label: copy.inside },
                  { value: false, label: copy.outside },
                ].map((option) => (
                  <button
                    key={String(option.value)}
                    type="button"
                    aria-pressed={isDhaka === option.value}
                    onClick={() => setIsDhaka(option.value)}
                    className={`min-h-10 rounded-xl border px-3 text-sm font-semibold ${isDhaka === option.value ? "border-[#34D399] bg-[#10B981]/15 text-[#34D399]" : "border-white/10 text-white/80"}`}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </div>
            <ProductPicker id="new-lead-product" label={copy.product} value={product} onChange={setProduct} onPrice={(n) => setPrice(String(n))} picked={item} onPicked={setItem} />
            <label className="grid gap-1.5 text-sm font-medium text-white/80">
              {copy.price}
              <input className={darkField} inputMode="numeric" value={price} onChange={(event) => setPrice(event.target.value)} />
            </label>
            <div className="grid gap-1.5 text-sm font-medium text-white/80 sm:col-span-2">
              {tr("কাস্টমার কী করেছে?", "What did the customer do?")}
              <div className="grid gap-2 sm:grid-cols-2">
                {[
                  { value: "ordered" as const, label: tr("অর্ডার দিয়েছে", "Placed an order"), hint: tr("কনফার্ম কলের তালিকায় যাবে", "Goes to the confirm-call list") },
                  { value: "incomplete" as const, label: tr("শুধু জানতে চেয়েছে", "Only asked"), hint: tr("ফলো-আপ SMS যাবে", "Gets the follow-up SMS") },
                ].map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={status === option.value}
                    onClick={() => setStatus(option.value)}
                    className={`rounded-xl border px-3 py-2 text-left ${status === option.value ? "border-[#34D399] bg-[#10B981]/15" : "border-white/10"}`}
                  >
                    <span className={`block text-sm font-semibold ${status === option.value ? "text-[#34D399]" : "text-white"}`}>{option.label}</span>
                    <span className="block text-xs font-normal text-[#94A3B8]">{option.hint}</span>
                  </button>
                ))}
              </div>
            </div>
            {error ? <p className="text-sm text-[#FCA5A5] sm:col-span-2">{message(error)}</p> : null}
            <button className="glow-btn sm:col-span-2" type="submit" disabled={pending}>
              {pending ? tr("রিস্ক চেক করে সেভ হচ্ছে…", "Checking risk and saving…") : tr("রিস্ক চেক করে সেভ করুন", "Check risk and save")}
            </button>
          </form>
        )}
      </div>
    </div>
  );

}

function ManualResult({
  result: saved,
  onAnother,
  onClose: close,
}: {
  result: { name: string; phone: string; risk: SavedRisk; wooOrder?: string | null; wooNumber?: string | null };
  onAnother: () => void;
  onClose: () => void;
}) {
  const { t, tr, taka, count } = useI18n();
  const copy = t.leads;
  const risk = saved.risk;
  const ratio = risk.courier?.successRatio ?? null;
  const total = risk.courier?.totalOrders ?? 0;
  const tone =
    risk.codDecision === "blocked" || risk.blacklisted
      ? { box: "border-[#F87171]/40 bg-[#EF4444]/10", text: "text-[#FCA5A5]", title: tr("এই নম্বর ব্লকলিস্টে আছে", "This number is on your block list"), advice: tr("অর্ডার পাঠাবেন না। লিডটা ব্লক হিসেবে সেভ হয়েছে।", "Don't ship it. The lead was saved as blocked.") }
      : risk.riskLevel === "high"
        ? { box: "border-[#F87171]/40 bg-[#EF4444]/10", text: "text-[#FCA5A5]", title: tr("ঝুঁকি বেশি", "High risk"), advice: risk.advanceRequired > 0 ? tr(`পাঠানোর আগে ${taka(risk.advanceRequired)} অগ্রিম নিন।`, `Take ${taka(risk.advanceRequired)} in advance before shipping.`) : tr("পাঠানোর আগে কল করে কনফার্ম করুন।", "Call to confirm before shipping.") }
        : risk.riskLevel === "medium"
          ? { box: "border-[#FBBF24]/40 bg-[#F59E0B]/10", text: "text-[#FCD34D]", title: tr("মাঝারি ঝুঁকি", "Medium risk"), advice: risk.advanceRequired > 0 ? tr(`${taka(risk.advanceRequired)} অগ্রিম নিলে নিরাপদ।`, `Safer with ${taka(risk.advanceRequired)} in advance.`) : tr("একটা কনফার্ম কল করে পাঠান।", "Ship after a quick confirm call.") }
          : { box: "border-[#34D399]/40 bg-[#10B981]/10", text: "text-[#34D399]", title: tr("ভালো কাস্টমার", "Good customer"), advice: tr("নিশ্চিন্তে পুরো COD-তে পাঠাতে পারেন।", "Safe to ship on full COD.") };
  const woo =
    saved.wooOrder === "created"
      ? tr(`WooCommerce-এ অর্ডার তৈরি হয়েছে${saved.wooNumber ? ` (#${saved.wooNumber})` : ""}।`, `WooCommerce order created${saved.wooNumber ? ` (#${saved.wooNumber})` : ""}.`)
      : saved.wooOrder === "queued"
        ? tr("সাইটে সাড়া পাওয়া যায়নি, অর্ডারটা লাইনে রাখা হলো। সাইট চালু হলে নিজে থেকে তৈরি হবে।", "The site didn't answer; the order is queued and will be made when it's back.")
        : saved.wooOrder === "failed"
          ? tr("WooCommerce অর্ডার তৈরি হয়নি। লিড খুলে কারণ দেখুন।", "The WooCommerce order wasn't created. Open the lead to see why.")
          : null;
  return (
    <div className="mt-4 grid gap-3">
      {woo ? <p className={`rounded-2xl border px-4 py-3 text-sm font-semibold ${saved.wooOrder === "failed" ? "border-[#F87171]/40 text-[#FCA5A5]" : "border-[#7F54B3]/40 text-[#C4B5FD]"}`}>{woo}</p> : null}
      <div className={`rounded-2xl border p-4 ${tone.box}`}>
        <p className={`text-base font-semibold ${tone.text}`}>{tone.title}</p>
        <p className="mt-1 text-sm text-white">{tone.advice}</p>
        <p className="mt-2 text-sm text-[#94A3B8]">
          {saved.name ? `${saved.name} · ` : ""}
          <span className="font-numeric">{saved.phone}</span>
          {ratio !== null
            ? tr(` · কুরিয়ারে সফল ${count(Math.round(ratio))}% (${count(total)} পার্সেল)`, ` · ${Math.round(ratio)}% delivered (${total} parcels)`)
            : tr(" · কুরিয়ারে আগের কোনো রেকর্ড নেই", " · No courier history yet")}
        </p>
      </div>
      <p className="text-xs text-[#94A3B8]">{tr("লিড তালিকায় সেভ হয়েছে।", "Saved to your leads.")}</p>
      <div className="grid gap-2 sm:grid-cols-2">
        <button type="button" className="glow-btn" onClick={onAnother}>
          {tr("আরেকটা যোগ করুন", "Add another")}
        </button>
        <button type="button" className="min-h-11 rounded-full border border-white/10 px-4 text-sm font-semibold text-white" onClick={close}>
          {copy.close}
        </button>
      </div>
    </div>
  );
}

/** "অর্ডারের তথ্য বসান": fill in or correct name, address, area, product and price on an existing lead. */
function LeadDetailsDialog({ lead, onClose, onSaved }: { lead: LeadView; onClose: () => void; onSaved: (lead: LeadView) => void }) {
  const { t, tr, message } = useI18n();
  const copy = t.leads;
  const firstItem = lead.cartItems?.[0];
  const [name, setName] = useState(lead.customerName ?? "");
  const [address, setAddress] = useState(lead.address ?? "");
  const [isDhaka, setIsDhaka] = useState(lead.isDhaka);
  const [product, setProduct] = useState(lead.productSummary ?? "");
  const [price, setPrice] = useState(lead.cartValue ? String(lead.cartValue) : "");
  const [item, setItem] = useState<PickedProduct | null>(null);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const wooLocked = Boolean(lead.wcOrderState && lead.wcOrderState !== "failed");

  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setPending(true);
    setError("");
    const productChanged = product !== (lead.productSummary ?? "");
    const details: Record<string, unknown> = { customerName: name, address, isDhaka, productSummary: product, cartValue: price };
    // A newly picked website product replaces the lines; a product typed by hand clears old ones.
    if (!wooLocked && (item || productChanged)) details.items = pickedItems(item, product, price) ?? [];
    try {
      const body = await api<{ lead: LeadView }>(`/api/dashboard/leads/${lead.id}`, { method: "PATCH", body: JSON.stringify({ details }) });
      onSaved(body.lead);
    } catch (caught) {
      setError(message(caught instanceof Error ? caught.message : "সেভ করা যায়নি।"));
      setPending(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-3 sm:items-center" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-labelledby="lead-details-title" className={`${panel} max-h-[92vh] w-full max-w-xl overflow-y-auto p-5`} onClick={(event) => event.stopPropagation()}>
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="lead-details-title" className="text-lg font-semibold text-white">{tr("অর্ডারের তথ্য", "Order details")}</h2>
            <p className="mt-1 text-sm text-[#94A3B8]">{lead.phoneNormalized || lead.phoneRaw}</p>
          </div>
          <button type="button" className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/10 text-[#94A3B8]" onClick={onClose} aria-label={tr("বন্ধ করুন", "Close")}>
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        <form className="mt-4 grid gap-3 sm:grid-cols-2" onSubmit={save}>
          <label className="grid gap-1.5 text-sm font-medium text-white/80 sm:col-span-2">
            {tr("নাম", "Name")}
            <input className={darkField} value={name} onChange={(event) => setName(event.target.value)} maxLength={120} />
          </label>
          <label className="grid gap-1.5 text-sm font-medium text-white/80 sm:col-span-2">
            {tr("ঠিকানা", "Address")}
            <input className={darkField} value={address} onChange={(event) => setAddress(event.target.value)} maxLength={500} />
          </label>
          <div className="grid gap-1.5 text-sm font-medium text-white/80 sm:col-span-2">
            {tr("ডেলিভারি এলাকা", "Delivery area")}
            <div className="grid grid-cols-2 gap-2">
              {[
                { value: true, label: tr("ঢাকার ভেতরে", "Inside Dhaka") },
                { value: false, label: tr("ঢাকার বাইরে", "Outside Dhaka") },
              ].map((option) => (
                <button
                  key={String(option.value)}
                  type="button"
                  aria-pressed={isDhaka === option.value}
                  onClick={() => setIsDhaka(option.value)}
                  className={`min-h-10 rounded-xl border px-3 text-sm font-semibold ${isDhaka === option.value ? "border-[#34D399] bg-[#10B981]/15 text-[#34D399]" : "border-white/10 text-white/80"}`}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>
          {wooLocked ? (
            <p className="text-xs text-[#94A3B8] sm:col-span-2">
              {tr("এই লিডের WooCommerce অর্ডার আগেই বানানো হয়েছে, তাই সাইটের পণ্য বদলানো যাবে না। নাম আর দাম এখানে বদলালে সাইটের অর্ডারে বদলাবে না।", "This lead's WooCommerce order already exists, so its site product can't change here. Name and price changes here don't reach the site order.")}
            </p>
          ) : null}
          <ProductPicker id="lead-details-product" label={copy.product} value={product} onChange={setProduct} onPrice={(n) => setPrice(String(n))} picked={item} onPicked={setItem} />
          {firstItem && !item && product === (lead.productSummary ?? "") ? (
            <p className="text-xs text-[#34D399] sm:col-span-2">{tr("ওয়েবসাইটের পণ্য যুক্ত আছে", "A website product is linked")}: {firstItem.name}</p>
          ) : null}
          <label className="grid gap-1.5 text-sm font-medium text-white/80">
            {copy.price}
            <input className={darkField} inputMode="numeric" value={price} onChange={(event) => setPrice(event.target.value)} />
          </label>
          {error ? <p className="text-sm text-[#FCA5A5] sm:col-span-2" role="alert">{error}</p> : null}
          <button type="submit" disabled={pending} className="glow-btn sm:col-span-2">
            {pending ? tr("সেভ হচ্ছে…", "Saving…") : tr("সেভ করুন", "Save")}
          </button>
        </form>
      </div>
    </div>
  );
}

function WooOrderDialog({ site, lead, onClose, onDone }: { site: "woo" | "shopify"; lead: LeadView; onClose: () => void; onDone: (lead: LeadView | null) => void }) {
  const siteName = site === "shopify" ? "Shopify" : "WooCommerce";
  const { tr, taka, count, message } = useI18n();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(lead.wcOrderState === "failed" ? lead.wcOrderError ?? "" : "");
  const [result, setResult] = useState<{ state: string; number: string | null } | null>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const items = lead.cartItems ?? [];
  const shipping = lead.shippingCost ?? 0;
  const advance = lead.advanceTrxId && lead.advanceRequired > 0 ? lead.advanceRequired : 0;
  const itemsTotal = items.reduce((sum, item) => sum + item.price * item.qty, 0);
  const total = itemsTotal > 0 ? itemsTotal + shipping : lead.cartValue;

  useEffect(() => {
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
  }, [onClose]);

  async function create() {
    setPending(true);
    setError("");
    try {
      const body = await api<{ state: string; lead: LeadView | null }>(`/api/dashboard/leads/${lead.id}/woo-order`, { method: "POST", body: "{}" });
      onDone(body.lead);
      if (body.state === "failed") {
        setError(body.lead?.wcOrderError || `${siteName} অর্ডার বানাতে পারেনি।`);
      } else {
        setResult({ state: body.state, number: body.lead?.wcOrderNumber ?? null });
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "অর্ডার পাঠানো যায়নি।");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-3 sm:items-center" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="woo-order-title"
        className={`${panel} max-h-[92vh] w-full max-w-lg overflow-y-auto p-5`}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="woo-order-title" className="text-lg font-semibold text-white">
              {tr(`${siteName}-এ অর্ডার বানান`, `Create the ${siteName} order`)}
            </h2>
            <p className="mt-1 text-sm text-[#94A3B8]">
              {site === "shopify"
                ? tr("আপনার Shopify-তে অর্ডার তৈরি হবে, পেমেন্ট বাকি (COD), স্টক কমবে।", "An unpaid (COD) order is created in your Shopify, and stock goes down.")
                : tr("আপনার সাইটে Processing অর্ডার তৈরি হবে, পেমেন্ট COD, স্টক কমবে।", "A Processing order is created on your site, paid by COD, and stock goes down.")}
            </p>
          </div>
          <button ref={closeRef} type="button" className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/10 text-[#94A3B8]" onClick={onClose} aria-label={tr("বন্ধ করুন", "Close")}>
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-4 rounded-2xl border border-white/10 p-4 text-sm">
          <p className="font-semibold text-white">
            {lead.customerName || tr("নাম নেই", "No name")} · <span className="font-numeric">{lead.phoneNormalized ? formatPhone(lead.phoneNormalized) : lead.phoneRaw}</span>
          </p>
          <p className="mt-1 text-[#94A3B8]">{lead.address || tr("ঠিকানা নেই — অর্ডারে পরে বসিয়ে নিন", "No address — add it to the order later")}</p>
          {items.length ? (
            <ul className="mt-3 grid gap-1.5 border-t border-white/10 pt-3">
              {items.map((item) => (
                <li key={`${item.productId}-${item.variationId}`} className="flex justify-between gap-3 text-white">
                  <span className="min-w-0">
                    {item.name || `#${item.productId}`} <span className="text-[#94A3B8]">× {count(item.qty)}</span>
                  </span>
                  <span className="font-numeric shrink-0">{taka(item.price * item.qty)}</span>
                </li>
              ))}
              {shipping > 0 ? (
                <li className="flex justify-between gap-3 text-[#94A3B8]">
                  <span>{tr("ডেলিভারি চার্জ", "Delivery charge")}</span>
                  <span className="font-numeric">{taka(shipping)}</span>
                </li>
              ) : null}
              {advance > 0 ? (
                <li className="flex justify-between gap-3 text-[#34D399]">
                  <span>{tr(`অগ্রিম নেওয়া (TrxID ${lead.advanceTrxId})`, `Advance paid (TrxID ${lead.advanceTrxId})`)}</span>
                  <span className="font-numeric">−{taka(advance)}</span>
                </li>
              ) : null}
              <li className="flex justify-between gap-3 border-t border-white/10 pt-2 font-semibold text-white">
                <span>{tr("কুরিয়ারে আদায় করবেন", "Collect on delivery")}</span>
                <span className="font-numeric">{taka(Math.max(0, total - advance))}</span>
              </li>
            </ul>
          ) : (
            <p className="mt-3 rounded-xl border border-[#F59E0B]/40 bg-[#F59E0B]/10 px-3 py-2 text-[#FBBF24]">
              {tr(
                "এই লিডে কোন পণ্য সেটা লেখা নেই, তাই WooCommerce অর্ডার বানানো যাবে না। শুধু ওয়েবসাইটের চেকআউট থেকে আসা লিডে পণ্যসহ আসে।",
                "This lead doesn't say which products, so a WooCommerce order can't be made. Only leads from your website checkout come with products.",
              )}
            </p>
          )}
        </div>

        {result ? (
          <p role="status" className="mt-4 rounded-2xl border border-[#10B981]/30 bg-[#10B981]/10 px-4 py-3 text-sm leading-6 text-[#34D399]">
            {result.state === "created"
              ? tr(`অর্ডার #${result.number ?? ""} তৈরি হয়েছে। ${siteName} → Orders-এ দেখুন।`, `Order #${result.number ?? ""} created. See it in ${siteName} → Orders.`)
              : tr("অর্ডারটা আপনার সাইটে পাঠানো হয়েছে। সাইট এখনই সাড়া দেয়নি, ৫ মিনিটের মধ্যে plugin নিজে তৈরি করে নেবে।", "Sent to your site. It didn't answer right away; the plugin will create it within 5 minutes.")}
          </p>
        ) : null}
        {error ? (
          <p role="alert" className="mt-4 rounded-2xl border border-[#EF4444]/30 bg-[#EF4444]/10 px-4 py-3 text-sm leading-6 text-[#FCA5A5]">
            {message(error)}
          </p>
        ) : null}

        <div className="mt-4 grid gap-2 sm:grid-cols-2">
          {result ? (
            <button type="button" className="glow-btn sm:col-span-2" onClick={onClose}>
              {tr("ঠিক আছে", "Done")}
            </button>
          ) : (
            <>
              <button type="button" className="glow-btn" disabled={pending || !items.length} onClick={() => void create()}>
                {pending ? tr("অর্ডার বানানো হচ্ছে…", "Creating order…") : tr("অর্ডার বানান", "Create order")}
              </button>
              <button type="button" className="min-h-11 rounded-full border border-white/10 px-4 text-sm font-semibold text-white" onClick={onClose}>
                {tr("বাতিল", "Cancel")}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

type CustomerLead = {
  id: string;
  customerName: string | null;
  productSummary?: string | null;
  cartValue: number;
  status: string;
  callStatus: string;
  callNote: string | null;
  attemptCount?: number;
  createdAt: string;
};

type CustomerData = {
  phone: string;
  name: string | null;
  leads: CustomerLead[];
  stats: { total: number; ordered: number; incomplete: number; blocked: number; orderedValue: number };
  blacklisted: boolean;
  blacklistReason: string | null;
  smsCampaigns: { kind: string; createdAt: string }[];
};

function CustomerPanel({ phone, onClose }: { phone: string; onClose: () => void }) {
  const { t, tr, count, taka, locale, message } = useI18n();
  const copy = t.leads;
  const [data, setData] = useState<CustomerData | null>(null);
  const [error, setError] = useState("");
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/dashboard/customer?phone=${encodeURIComponent(phone)}`, { signal: controller.signal, cache: "no-store" })
      .then(async (response) => {
        const body = (await response.json().catch(() => ({}))) as { customer?: CustomerData; error?: string };
        if (!response.ok || !body.customer) throw new Error(body.error || "তথ্য আনা যায়নি।");
        setData(body.customer);
      })
      .catch((caught: unknown) => {
        if (controller.signal.aborted) return;
        setError(caught instanceof Error ? caught.message : "তথ্য আনা যায়নি।");
      });
    return () => controller.abort();
  }, [phone]);

  useEffect(() => {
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
  }, [onClose]);

  const statusLabel: Record<string, string> = {
    incomplete: copy.incomplete,
    recovered: copy.recovered,
    ordered: copy.ordered,
    blocked: copy.blocked,
    closed: tr("বন্ধ", "Closed"),
  };
  const callLabel = (id: string) => {
    const option = CALL_OPTIONS.find((item) => item.id === id);
    return option ? tr(option.bn, option.en) : id;
  };
  const campaignLabel = (kind: string) =>
    kind === "review" ? tr("রিভিউ চাওয়ার SMS", "Review request SMS") : tr("ফিরিয়ে আনার SMS", "Win-back SMS");

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <button type="button" aria-label={tr("বন্ধ করুন", "Close")} className="absolute inset-0 bg-black/50" onClick={onClose} tabIndex={-1} />
      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby="customer-panel-title"
        className="relative flex h-full w-full max-w-md flex-col overflow-y-auto border-l border-white/10 bg-[#101614] p-5 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-[#94A3B8]">{tr("কাস্টমারের ইতিহাস", "Customer history")}</p>
            <h2 id="customer-panel-title" className="mt-1 truncate text-lg font-semibold text-white">
              {data?.name || copy.noName}
            </h2>
            <p className="font-numeric text-sm tabular-nums text-[#94A3B8]">{phone}</p>
          </div>
          <button
            ref={closeRef}
            type="button"
            className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-white/10 text-[#94A3B8] hover:text-white"
            onClick={onClose}
            aria-label={tr("বন্ধ করুন", "Close")}
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {error ? <p className="mt-6 text-sm text-[#FCA5A5]">{message(error)}</p> : null}
        {!data && !error ? <p className="mt-6 text-sm text-[#94A3B8]">{tr("লোড হচ্ছে…", "Loading…")}</p> : null}

        {data ? (
          <>
            {data.blacklisted ? (
              <p className="mt-4 rounded-xl border border-[#EF4444]/40 bg-[#EF4444]/10 px-3 py-2 text-sm text-[#FCA5A5]">
                {tr("এই নম্বরটি আপনার ব্লক তালিকায় আছে", "This number is on your block list")}
                {data.blacklistReason ? `: ${data.blacklistReason}` : ""}
              </p>
            ) : null}

            <dl className="mt-4 grid grid-cols-2 gap-2">
              {[
                { label: tr("মোট ভিজিট", "Total visits"), value: count(data.leads.reduce((sum, item) => sum + Math.max(1, item.attemptCount ?? 1), 0)) },
                { label: tr("অর্ডার করেছেন", "Ordered"), value: count(data.stats.ordered) },
                { label: tr("অসম্পূর্ণ", "Incomplete"), value: count(data.stats.incomplete) },
                { label: tr("অর্ডারের মোট মূল্য", "Order value"), value: taka(data.stats.orderedValue) },
              ].map((item) => (
                <div key={item.label} className="rounded-xl border border-white/10 bg-white/5 px-3 py-2.5">
                  <dt className="text-xs text-[#94A3B8]">{item.label}</dt>
                  <dd className="mt-0.5 font-numeric text-base font-semibold tabular-nums text-white">{item.value}</dd>
                </div>
              ))}
            </dl>

            <h3 className="mt-6 text-sm font-semibold text-white">{tr("আগের সব চেকআউট", "All checkouts")}</h3>
            {data.leads.length === 0 ? (
              <p className="mt-2 text-sm text-[#94A3B8]">{tr("আর কোনো রেকর্ড নেই।", "No other records.")}</p>
            ) : (
              <ol className="mt-2 space-y-2">
                {data.leads.map((item) => (
                  <li key={item.id} className="rounded-xl border border-white/10 bg-white/5 px-3 py-2.5 text-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs text-[#94A3B8]">{formatLeadWhen(item.createdAt, locale)}</span>
                      <span className="font-numeric font-semibold tabular-nums text-white">{taka(item.cartValue)}</span>
                    </div>
                    {item.productSummary ? <p className="mt-1 truncate text-[#CBD5E1]">{item.productSummary}</p> : null}
                    <div className="mt-1.5 flex flex-wrap gap-1.5 text-xs">
                      <span className="rounded-full bg-white/10 px-2 py-0.5 text-white">{statusLabel[item.status] ?? item.status}</span>
                      {item.callStatus !== "pending" ? (
                        <span className="rounded-full bg-white/10 px-2 py-0.5 text-[#CBD5E1]">{callLabel(item.callStatus)}</span>
                      ) : null}
                    </div>
                    {item.callNote ? <p className="mt-1.5 text-xs text-[#94A3B8]">“{item.callNote}”</p> : null}
                  </li>
                ))}
              </ol>
            )}

            {data.smsCampaigns.length ? (
              <>
                <h3 className="mt-6 text-sm font-semibold text-white">{tr("পাঠানো SMS", "SMS sent")}</h3>
                <ul className="mt-2 space-y-1.5 text-sm">
                  {data.smsCampaigns.map((item, index) => (
                    <li key={`${item.kind}-${index}`} className="flex justify-between gap-2 text-[#CBD5E1]">
                      <span>{campaignLabel(item.kind)}</span>
                      <span className="text-xs text-[#94A3B8]">{formatLeadWhen(item.createdAt, locale)}</span>
                    </li>
                  ))}
                </ul>
              </>
            ) : null}
          </>
        ) : null}
      </aside>
    </div>
  );
}
