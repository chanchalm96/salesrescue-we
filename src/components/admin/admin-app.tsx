"use client";

import { darkField, panel } from "@/components/dashboard/theme";
import { RecoveryCodes } from "@/components/admin/admin-login";
import { LogoMark } from "@/components/logo";
import { api } from "@/lib/api-client";
import { courierLimitText, FEATURE_LABELS, FEATURE_ORDER, leadLimitText } from "@/lib/plan-copy";
import { useAdminT } from "@/components/admin/admin-i18n";
import { CompactPreferences, DashboardPreferences } from "@/components/dashboard/preferences";
import {
  Megaphone,
  Bug,
  CheckCircle2,
  CreditCard,
  ExternalLink,
  LayoutDashboard,
  LogOut,
  Package,
  PlayCircle,
  House,
  Plus,
  ScrollText,
  Search,
  Settings,
  ShieldCheck,
  Store,
  X,
  XCircle,
} from "lucide-react";
import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from "react";

type Access = "active" | "grace" | "locked" | "suspended";
type Plan = {
  id: string;
  name: string;
  priceMonthly: number;
  description: string | null;
  sortOrder: number;
  isActive: boolean;
  isTrial: boolean;
  isPopular: boolean;
  leadLimit: number | null;
  courierChecksDay: number;
  features: string[];
};
type StoreRow = {
  id: string;
  name: string;
  slug: string;
  ownerName: string;
  email: string;
  phone: string | null;
  platform: string;
  websiteUrl: string | null;
  adminNote: string | null;
  planId: string | null;
  planName: string | null;
  planPrice: number;
  paidUntil: string | null;
  suspended: boolean;
  access: Access;
  leads30d: number;
  recovered30d: number;
  lastLeadAt: string | null;
  checkoutDown: boolean;
  smsReady: boolean;
  pendingPayments: number;
  createdAt: string;
};
type Payment = {
  id: string;
  storeId: string;
  storeName: string;
  planName: string | null;
  amount: number;
  months: number;
  method: string;
  trxId: string | null;
  senderPhone: string | null;
  status: "pending" | "approved" | "rejected";
  note: string | null;
  promoCode?: string | null;
  discount?: number;
  createdAt: string;
};
type PromoCode = {
  id: string;
  code: string;
  percentOff: number;
  maxUses: number | null;
  usedCount: number;
  expiresAt: string | null;
  isActive: boolean;
  note: string | null;
};
type Announcement = { active: boolean; tone: "info" | "warning"; textBn: string; textEn: string };
type Overview = {
  stores: number;
  active: number;
  grace: number;
  locked: number;
  suspended: number;
  monthlyRevenue: number;
  pendingPayments: number;
  pendingAmount: number;
  collected30d: number;
  leads30d: number;
  recoveredValue30d: number;
  demoRequests7d: number;
};
type DemoRequest = { id: string; name: string; storeLink: string; dailyOrders: number; whatsapp: string; createdAt: string };


const accessLabel: Record<Access, [string, string]> = {
  active: ["চালু", "Active"],
  grace: ["গ্রেস পিরিয়ড", "Grace period"],
  locked: ["বন্ধ / বকেয়া", "Locked / overdue"],
  suspended: ["সাসপেন্ড", "Suspended"],
};
const accessTone: Record<Access, string> = {
  active: "bg-[#10B981]/15 text-[#34D399]",
  grace: "bg-[#F59E0B]/15 text-[#FCD34D]",
  locked: "bg-[#EF4444]/15 text-[#FCA5A5]",
  suspended: "bg-white/10 text-white/70",
};

const tabs = [
  { id: "overview", label: "ওভারভিউ", labelEn: "Overview", icon: LayoutDashboard, group: "business", subtitle: "সব দোকান, আয় আর অপেক্ষায় থাকা কাজ এক নজরে", subtitleEn: "All shops, revenue and pending work at a glance" },
  { id: "stores", label: "দোকান", labelEn: "Shops", icon: Store, group: "business", subtitle: "দোকান যোগ করুন, প্যাকেজ ও মেয়াদ সেট করুন, ড্যাশবোর্ডে ঢুকুন", subtitleEn: "Add shops, set plans and expiry, open their dashboard" },
  { id: "payments", label: "পেমেন্ট", labelEn: "Payments", icon: CreditCard, group: "business", subtitle: "bKash/Nagad TrxID যাচাই করে অনুমোদন দিন", subtitleEn: "Check bKash/Nagad TrxIDs and approve" },
  { id: "reports", label: "রিপোর্ট", labelEn: "Reports", icon: Bug, group: "business", subtitle: "দোকান থেকে আসা সমস্যা আর প্রশ্ন, উত্তর দিন ও সমাধান করুন", subtitleEn: "Problems and questions from shops: reply and resolve" },
  { id: "plans", label: "প্যাকেজ", labelEn: "Plans", icon: Package, group: "business", subtitle: "মাসিক প্যাকেজের নাম, দাম আর বিবরণ", subtitleEn: "Monthly plan names, prices and details" },
  { id: "ads", label: "বিজ্ঞাপন", labelEn: "Ads", icon: Megaphone, group: "business", subtitle: "কোন বিজ্ঞাপন থেকে কতজন দোকান খুলল আর কতজন টাকা দিল", subtitleEn: "Which ad brought how many shops, and how many paid" },
  { id: "tutorials", label: "টিউটোরিয়াল", labelEn: "Tutorials", icon: PlayCircle, group: "business", subtitle: "দোকানের প্যানেল আর অ্যাপে যে ভিডিওগুলো দেখায়", subtitleEn: "Videos shown in the shop panel and app" },
  { id: "audit", label: "অডিট লগ", labelEn: "Audit log", icon: ScrollText, group: "system", subtitle: "কে কখন কী করেছে, সব রেকর্ড", subtitleEn: "Who did what and when" },
  { id: "settings", label: "সেটিংস", labelEn: "Settings", icon: Settings, group: "system", subtitle: "পেমেন্ট নম্বর, পাসওয়ার্ড আর 2-ধাপের যাচাই", subtitleEn: "Payment numbers, password and two-step verification" },
] as const;
type TabId = (typeof tabs)[number]["id"];
const groups = [
  { id: "business", label: "ব্যবসা", labelEn: "Business" },
  { id: "system", label: "সিস্টেম", labelEn: "System" },
] as const;

function AdminBrand({ compact = false }: { compact?: boolean }) {
  return (
    <span className="flex min-w-0 items-center gap-2">
      <LogoMark className={`shrink-0 ${compact ? "h-8 w-8" : "h-9 w-9"}`} tone="light" />
      <span className="min-w-0">
        <span className="block truncate font-numeric text-sm font-semibold tracking-tight">SalesRescue</span>
        <span className="mt-0.5 block font-numeric text-[10px] font-semibold tracking-[0.18em] text-[#FBBF24]">SUPER · ADMIN</span>
      </span>
    </span>
  );
}

export function AdminApp({ email }: { email: string }) {
  const { t, num } = useAdminT();
  const [tab, setTab] = useState<TabId>("overview");
  const [pendingCount, setPendingCount] = useState(0);
  const [openReports, setOpenReports] = useState(0);
  const [loggingOut, setLoggingOut] = useState(false);
  const current = tabs.find((item) => item.id === tab) ?? tabs[0];

  async function logout() {
    setLoggingOut(true);
    await api("/api/super-admin/logout", { method: "POST" }).catch(() => undefined);
    window.location.reload();
  }

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/super-admin/reports?count=1", { signal: controller.signal, cache: "no-store" })
      .then((response) => (response.ok ? response.json() : null))
      .then((body: { open?: number } | null) => {
        if (body && typeof body.open === "number") setOpenReports(body.open);
      })
      .catch(() => undefined);
    return () => controller.abort();
  }, []);

  function badge(id: TabId) {
    if (id === "payments") return pendingCount;
    if (id === "reports") return openReports;
    return 0;
  }

  return (
    <div className="min-h-screen lg:flex">
      <aside className="sticky top-0 z-40 hidden h-screen w-64 shrink-0 flex-col overflow-y-auto border-r border-white/10 bg-[#0B100E] lg:flex">
        <div className="px-4 pt-5">
          <AdminBrand />
        </div>
        <div className="mx-3 mt-5 rounded-2xl border border-white/10 bg-white/[0.03] p-3">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#F59E0B]/15 text-[#FBBF24] ring-2 ring-[#F59E0B]/70">
              <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="min-w-0">
              <span className="block truncate text-sm font-semibold text-white">{t("মূল অ্যাডমিন", "Main admin")}</span>
              <span className="block truncate text-[11px] text-[#94A3B8]">{email}</span>
            </span>
          </div>
          <span className="mt-3 inline-flex items-center gap-1 rounded-full border border-[#10B981]/30 bg-[#10B981]/10 px-2.5 py-1 text-[11px] font-semibold text-[#6EE7B7]">
            <ShieldCheck className="h-3 w-3" aria-hidden="true" />
            {t("2FA চালু", "2FA on")}
          </span>
        </div>
        <nav className="mt-2 px-3 pb-3" aria-label={t("অ্যাডমিন মেনু", "Admin menu")}>
          {groups.map((group) => (
            <div key={group.id}>
              <p className="px-3 pt-4 pb-1 text-[11px] font-semibold text-white/35">{t(group.label, group.labelEn)}</p>
              <div className="grid gap-1">
                {tabs
                  .filter((item) => item.group === group.id)
                  .map((item) => {
                    const Icon = item.icon;
                    const selected = tab === item.id;
                    const count = badge(item.id);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        aria-current={selected ? "page" : undefined}
                        onClick={() => setTab(item.id)}
                        className={`flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-left text-sm font-semibold leading-5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#34D399] ${
                          selected ? "bg-[#10B981] text-[#041510] shadow-[0_0_18px_rgba(16,185,129,0.4)]" : "text-white/75 hover:bg-white/5"
                        }`}
                      >
                        <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span className="min-w-0 flex-1">{t(item.label, item.labelEn)}</span>
                        {count > 0 ? (
                          <span className={`rounded-full px-1.5 py-0.5 font-numeric text-[11px] font-bold ${selected ? "bg-[#041510] text-[#FDBA74]" : "bg-[#F97316] text-white"}`}>
                            {num(count)}
                          </span>
                        ) : null}
                      </button>
                    );
                  })}
              </div>
            </div>
          ))}
        </nav>
        <div className="mt-auto grid gap-2 border-t border-white/10 p-3">
          <div className="px-1 pb-1">
            <DashboardPreferences stacked />
          </div>
          <a href="/" target="_blank" rel="noreferrer" className="flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-medium text-white/70 hover:bg-white/5">
            <House className="h-4 w-4 shrink-0 text-[#34D399]" aria-hidden="true" />
            {t("হোমপেজ", "Homepage")}
          </a>
          <button
            type="button"
            className="flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-left text-sm font-semibold text-white/70 hover:bg-white/5 disabled:opacity-60"
            onClick={() => void logout()}
            disabled={loggingOut}
          >
            <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
            {loggingOut ? t("বের হচ্ছি…", "Logging out…") : t("লগআউট", "Log out")}
          </button>
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        <div className="sticky top-0 z-40 border-b border-white/10 bg-[#080C0B]/95 backdrop-blur lg:hidden">
          <div className="flex items-center gap-2 px-4 py-2.5">
            <AdminBrand compact />
            <span className="ml-auto flex items-center gap-1.5">
              <CompactPreferences />
            </span>
            <button
              type="button"
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-white/5 text-white/70 disabled:opacity-60"
              onClick={() => void logout()}
              disabled={loggingOut}
              aria-label={t("লগআউট", "Log out")}
              title={t("লগআউট", "Log out")}
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
          <nav className="flex gap-2 overflow-x-auto px-4 pb-3" aria-label={t("অ্যাডমিন মেনু", "Admin menu")}>
            {tabs.map((item) => {
              const Icon = item.icon;
              const selected = tab === item.id;
              const count = badge(item.id);
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-current={selected ? "page" : undefined}
                  onClick={() => setTab(item.id)}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-2 text-sm font-semibold ${
                    selected ? "bg-[#10B981] text-[#041510] shadow-[0_0_18px_rgba(16,185,129,0.35)]" : "bg-white/5 text-white/75"
                  }`}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  {t(item.label, item.labelEn)}
                  {count > 0 ? <span className="rounded-full bg-[#F97316] px-1.5 text-[11px] text-white">{num(count)}</span> : null}
                </button>
              );
            })}
          </nav>
        </div>
        <div className="mx-auto w-full max-w-6xl px-4 pt-5 pb-2 sm:px-6 lg:px-8">
          <p className="text-xs text-[#94A3B8]">
            <button type="button" className="hover:text-white" onClick={() => setTab("overview")}>
              Super Admin
            </button>
            <span className="px-1.5 text-white/25">/</span>
            <span className="text-white/80">{t(current.label, current.labelEn)}</span>
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-white">{t(current.label, current.labelEn)}</h1>
          <p className="mt-1 text-sm leading-6 text-[#94A3B8]">{t(current.subtitle, current.subtitleEn)}</p>
        </div>
        <div className="mx-auto w-full max-w-6xl px-4 py-4 sm:px-6 lg:px-8">
          {tab === "overview" ? <OverviewPanel onPending={setPendingCount} onGo={setTab} /> : null}
          {tab === "stores" ? <StoresPanel /> : null}
          {tab === "payments" ? <PaymentsPanel onPending={setPendingCount} /> : null}
          {tab === "reports" ? <ReportsPanel onOpenCount={setOpenReports} /> : null}
          {tab === "plans" ? <PlansPanel /> : null}
          {tab === "tutorials" ? <TutorialsPanel /> : null}
          {tab === "ads" ? <AdsPanel /> : null}
          {tab === "audit" ? <AuditPanel /> : null}
          {tab === "settings" ? <SettingsPanel email={email} /> : null}
        </div>
      </div>
    </div>
  );
}

function useLoad<T>(url: string) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    try {
      setData(await api<T>(url));
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "লোড করা যায়নি।");
    }
  }, [url]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch on mount and when the url changes
    void load();
  }, [load]);
  return { data, error, reload: load };
}

function Loading({ error }: { error: string }) {
  const { t, msg } = useAdminT();
  return <p className={`text-sm ${error ? "text-[#FCA5A5]" : "text-[#94A3B8]"}`}>{error ? msg(error) : t("লোড হচ্ছে…", "Loading…")}</p>;
}

function Stat({ label, value, note, tone = "text-white" }: { label: string; value: string; note?: string; tone?: string }) {
  return (
    <div className={`${panel} p-4`}>
      <p className="text-xs text-[#94A3B8]">{label}</p>
      <p className={`mt-1 font-numeric text-2xl font-semibold ${tone}`}>{value}</p>
      {note ? <p className="mt-1 text-xs text-[#94A3B8]">{note}</p> : null}
    </div>
  );
}

function OverviewPanel({ onPending, onGo }: { onPending: (n: number) => void; onGo: (tab: TabId) => void }) {
  const { t, num, taka, date } = useAdminT();
  const { data, error, reload } = useLoad<{ overview: Overview; pending: Payment[]; demoRequests: DemoRequest[] }>("/api/super-admin/overview");
  useEffect(() => {
    if (data) onPending(data.overview.pendingPayments);
  }, [data, onPending]);
  if (!data) return <Loading error={error} />;
  const o = data.overview;
  return (
    <div className="grid gap-4">
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label={t("মোট দোকান", "Total shops")} value={num(o.stores)} note={t(`চালু ${num(o.active)} · গ্রেস ${num(o.grace)} · বন্ধ ${num(o.locked)}`, `Active ${num(o.active)} · grace ${num(o.grace)} · locked ${num(o.locked)}`)} />
        <Stat label={t("মাসিক আয় (চালু দোকান)", "Monthly revenue (active shops)")} value={taka(o.monthlyRevenue)} tone="text-[#34D399]" />
        <Stat label={t("গত ৩০ দিনে আদায়", "Collected in the last 30 days")} value={taka(o.collected30d)} />
        <Stat
          label={t("যাচাই বাকি পেমেন্ট", "Payments to check")}
          value={num(o.pendingPayments)}
          note={o.pendingAmount > 0 ? taka(o.pendingAmount) : undefined}
          tone={o.pendingPayments > 0 ? "text-[#FCD34D]" : "text-white"}
        />
        <Stat label={t("সব দোকানে লিড (৩০ দিন)", "Leads across shops (30 days)")} value={num(o.leads30d)} />
        <Stat label={t("উদ্ধার করা বিক্রি (৩০ দিন)", "Recovered sales (30 days)")} value={taka(o.recoveredValue30d)} />
        <Stat label={t("ডেমো অনুরোধ (৭ দিন)", "Demo requests (7 days)")} value={num(o.demoRequests7d)} />
        <Stat label={t("সাসপেন্ড", "Suspended")} value={num(o.suspended)} />
      </section>

      {data.pending.length > 0 ? (
        <section className={`${panel} p-4 sm:p-5`}>
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-sm font-semibold">{t("যাচাই বাকি পেমেন্ট", "Payments to check")}</h2>
            <button type="button" className="text-sm font-semibold text-emerald" onClick={() => onGo("payments")}>
              {t("সব দেখুন", "See all")}
            </button>
          </div>
          <PaymentList payments={data.pending} onChanged={reload} />
        </section>
      ) : null}

      <section className={`${panel} p-4 sm:p-5`}>
        <h2 className="text-sm font-semibold">{t("ফ্রি ডেমো অনুরোধ", "Free demo requests")}</h2>
        {data.demoRequests.length === 0 ? (
          <p className="mt-3 text-sm text-[#94A3B8]">{t("এখনো কোনো অনুরোধ নেই।", "No requests yet.")}</p>
        ) : (
          <ul className="mt-3 grid gap-2">
            {data.demoRequests.map((item) => (
              <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[0.06] p-3 text-sm">
                <span className="min-w-0">
                  <span className="font-semibold">{item.name}</span>
                  <span className="text-[#94A3B8]">
                    {" "}· {item.storeLink} · {t(`দিনে ${num(item.dailyOrders)} অর্ডার`, `${num(item.dailyOrders)} orders a day`)} · {date(item.createdAt)}
                  </span>
                </span>
                <a
                  className="inline-flex min-h-9 items-center rounded-full bg-[#25D366] px-3 text-sm font-semibold text-[#052e16]"
                  href={`https://wa.me/88${item.whatsapp.replace(/^880/, "0")}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  WhatsApp
                </a>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function PaymentList({ payments, onChanged }: { payments: Payment[]; onChanged: () => void }) {
  const { t, msg, num, taka, date } = useAdminT();
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  async function review(id: string, action: "approve" | "reject") {
    let note: string | null = null;
    if (action === "reject") {
      note = window.prompt(t("বাতিলের কারণ (দোকান মালিক দেখবেন):", "Reason for rejecting (the shop owner will see it):"), t("TrxID মেলেনি", "TrxID did not match"));
      if (note === null) return;
    }
    setBusy(id);
    setError("");
    try {
      await api(`/api/super-admin/payments/${id}`, { method: "PATCH", body: JSON.stringify({ action, note }) });
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? msg(err.message) : t("হয়নি।", "That didn't work."));
    } finally {
      setBusy("");
    }
  }
  return (
    <>
      {error ? <p className="mt-2 text-sm text-[#FCA5A5]">{error}</p> : null}
      <ul className="mt-3 grid gap-2">
        {payments.map((item) => (
          <li key={item.id} className="grid gap-2 rounded-xl border border-white/[0.06] p-3 text-sm sm:flex sm:items-center sm:justify-between">
            <span className="min-w-0">
              <span className="font-semibold">{item.storeName}</span>
              <span className="text-[#94A3B8]">
                {" "}· <span className="font-numeric text-white">{taka(item.amount)}</span> · {item.planName ?? ""} · {t(`${num(item.months)} মাস`, `${num(item.months)} mo`)} ·{" "}
                {item.method === "bkash" ? "bKash" : "Nagad"} · TrxID <span className="font-numeric text-white">{item.trxId}</span> · {t("প্রেরক", "Sender")}{" "}
                <span className="font-numeric">{item.senderPhone}</span> · {date(item.createdAt)}
              </span>
              {item.promoCode ? (
                <span className="block text-xs text-[#7DD3FC]">
                  {t("প্রোমো", "Promo")} {item.promoCode} · −{taka(item.discount ?? 0)}
                </span>
              ) : null}
              {item.note ? <span className="block text-xs text-[#94A3B8]">{t("নোট", "Note")}: {item.note}</span> : null}
            </span>
            {item.status === "pending" ? (
              <span className="flex shrink-0 gap-2">
                <button
                  type="button"
                  disabled={busy === item.id}
                  onClick={() => void review(item.id, "approve")}
                  className="inline-flex min-h-9 items-center gap-1 rounded-full bg-[#10B981] px-3 font-semibold text-[#041510]"
                >
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  {t("অনুমোদন", "Approve")}
                </button>
                <button
                  type="button"
                  disabled={busy === item.id}
                  onClick={() => void review(item.id, "reject")}
                  className="inline-flex min-h-9 items-center gap-1 rounded-full border border-[#EF4444]/40 px-3 font-semibold text-[#FCA5A5]"
                >
                  <XCircle className="h-4 w-4" aria-hidden="true" />
                  {t("বাতিল", "Reject")}
                </button>
              </span>
            ) : (
              <span className="flex shrink-0 items-center gap-3">
                {item.status === "approved" ? (
                  <a className="text-xs font-semibold text-emerald underline underline-offset-2" href={`/super-admin/invoice/${item.id}`} target="_blank" rel="noreferrer">
                    {t("ইনভয়েস", "Invoice")}
                  </a>
                ) : null}
                <span className={`font-semibold ${item.status === "approved" ? "text-[#34D399]" : "text-[#FCA5A5]"}`}>
                  {item.status === "approved" ? t("অনুমোদিত", "Approved") : t("বাতিল", "Rejected")}
                </span>
              </span>
            )}
          </li>
        ))}
      </ul>
    </>
  );
}

function PaymentsPanel({ onPending }: { onPending: (n: number) => void }) {
  const { t } = useAdminT();
  const [status, setStatus] = useState<"pending" | "approved" | "rejected" | "">("pending");
  const { data, error, reload } = useLoad<{ payments: Payment[] }>(`/api/super-admin/payments${status ? `?status=${status}` : ""}`);
  useEffect(() => {
    if (data && status === "pending") onPending(data.payments.length);
  }, [data, status, onPending]);
  return (
    <section className={`${panel} p-4 sm:p-5`}>
      <div className="flex flex-wrap gap-2">
        {(
          [
            ["pending", "যাচাই বাকি", "To check"],
            ["approved", "অনুমোদিত", "Approved"],
            ["rejected", "বাতিল", "Rejected"],
            ["", "সব", "All"],
          ] as const
        ).map(([value, label, labelEn]) => (
          <button
            key={value || "all"}
            type="button"
            onClick={() => setStatus(value)}
            className={`min-h-9 rounded-full px-3 text-sm font-semibold ${status === value ? "bg-white text-[#041510]" : "bg-white/5 text-white/80"}`}
          >
            {t(label, labelEn)}
          </button>
        ))}
      </div>
      {!data ? (
        <div className="mt-3">
          <Loading error={error} />
        </div>
      ) : data.payments.length === 0 ? (
        <p className="mt-3 text-sm text-[#94A3B8]">{t("কোনো পেমেন্ট নেই।", "No payments.")}</p>
      ) : (
        <PaymentList payments={data.payments} onChanged={reload} />
      )}
    </section>
  );
}

function StoresPanel() {
  const { t, msg, num, taka, date } = useAdminT();
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState("");
  const { data, error, reload } = useLoad<{ stores: StoreRow[]; plans: Plan[] }>(`/api/super-admin/stores?q=${encodeURIComponent(search)}`);
  const [editing, setEditing] = useState<StoreRow | null>(null);
  const [creating, setCreating] = useState(false);
  const [notice, setNotice] = useState("");

  async function loginAs(store: StoreRow) {
    const reason = window.prompt(t(`"${store.name}" দোকানের ড্যাশবোর্ডে কেন ঢুকছেন? (অডিট লগে থাকবে)`, `Why are you opening "${store.name}"'s dashboard? (Saved in the audit log)`), t("সাপোর্ট", "Support"));
    if (reason === null) return;
    try {
      await api(`/api/super-admin/stores/${store.id}/login-as`, { method: "POST", body: JSON.stringify({ reason }) });
      window.open("/dashboard", "_blank", "noopener");
    } catch (err) {
      setNotice(err instanceof Error ? msg(err.message) : t("খোলা যায়নি।", "Could not open."));
    }
  }

  return (
    <div className="grid gap-4">
      <div className="flex flex-col gap-2 sm:flex-row">
        <form
          className="relative flex-1"
          onSubmit={(event) => {
            event.preventDefault();
            setSearch(query);
          }}
        >
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-white/40" aria-hidden="true" />
          <input className={`${darkField} pl-9`} placeholder={t("নাম, ইমেইল, ফোন বা ওয়েবসাইট", "Name, email, phone or website")} value={query} onChange={(event) => setQuery(event.target.value)} />
        </form>
        <button type="button" className="glow-btn gap-1.5" onClick={() => setCreating(true)}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          {t("নতুন দোকান যোগ করুন", "Add a new shop")}
        </button>
      </div>
      {notice ? <p className="text-sm text-[#34D399]">{notice}</p> : null}
      {!data ? (
        <Loading error={error} />
      ) : data.stores.length === 0 ? (
        <p className="text-sm text-[#94A3B8]">{t("কোনো দোকান পাওয়া যায়নি।", "No shops found.")}</p>
      ) : (
        <ul className="grid gap-3">
          {data.stores.map((store) => (
            <li key={store.id} className={`${panel} grid gap-3 p-4`}>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-semibold">{store.name}</p>
                  <p className="text-sm text-[#94A3B8]">
                    {store.ownerName} · {store.email}
                    {store.phone ? ` · ${store.phone}` : ""}
                  </p>
                  {store.websiteUrl ? (
                    <a className="inline-flex items-center gap-1 text-sm text-emerald hover:underline" href={store.websiteUrl} target="_blank" rel="noreferrer">
                      {store.websiteUrl.replace(/^https?:\/\//, "").replace(/\/$/, "")}
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                  ) : null}
                </div>
                <span className={`inline-flex min-h-7 items-center rounded-full px-2.5 text-xs font-semibold ${accessTone[store.access]}`}>
                  {t(...accessLabel[store.access])}
                </span>
              </div>
              <p className="text-sm text-[#94A3B8]">
                {t("প্যাকেজ", "Plan")}: <span className="text-white">{store.planName ?? t("নেই", "None")}</span>
                {store.planName ? ` (${taka(store.planPrice)}${t("/মাস", "/mo")})` : ""} · {t("মেয়াদ", "Paid until")}: <span className="text-white">{date(store.paidUntil)}</span> ·{" "}
                {t(`৩০ দিনে লিড ${num(store.leads30d)}, উদ্ধার ${num(store.recovered30d)}`, `${num(store.leads30d)} leads in 30 days, ${num(store.recovered30d)} recovered`)}
                {store.pendingPayments > 0 ? <span className="text-[#FCD34D]"> · {t("যাচাই বাকি পেমেন্ট", "Payments to check")} {num(store.pendingPayments)}</span> : null}
              </p>
              <StoreHealth store={store} />
              {store.adminNote ? <p className="text-xs text-[#94A3B8]">{t("নোট", "Note")}: {store.adminNote}</p> : null}
              <div className="flex flex-wrap gap-2">
                <button type="button" className="min-h-9 rounded-full bg-white/10 px-3 text-sm font-semibold" onClick={() => setEditing(store)}>
                  {t("এডিট / প্যাকেজ", "Edit / plan")}
                </button>
                <button type="button" className="inline-flex min-h-9 items-center gap-1 rounded-full bg-white/10 px-3 text-sm font-semibold" onClick={() => void loginAs(store)}>
                  {t("দোকানের ড্যাশবোর্ড খুলুন", "Open shop dashboard")}
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {creating && data ? (
        <StoreForm
          plans={data.plans}
          onClose={() => setCreating(false)}
          onSaved={(text) => {
            setCreating(false);
            setNotice(text);
            void reload();
          }}
        />
      ) : null}
      {editing && data ? (
        <StoreForm
          store={editing}
          plans={data.plans}
          onClose={() => setEditing(null)}
          onSaved={(text) => {
            setEditing(null);
            setNotice(text);
            void reload();
          }}
        />
      ) : null}
    </div>
  );
}

/** Is this shop actually sending leads? Helps spot a broken snippet before the owner complains. */
function StoreHealth({ store }: { store: StoreRow }) {
  const { t, date } = useAdminT();
  const [now] = useState(() => Date.now());
  const days = store.lastLeadAt ? (now - new Date(store.lastLeadAt).getTime()) / 86_400_000 : null;
  const chips: { label: string; tone: string }[] = [];
  if (days === null) chips.push({ label: t("এখনো কোনো লিড আসেনি", "No leads yet"), tone: "bg-white/10 text-[#CBD5E1]" });
  else if (days > 3) chips.push({ label: t(`শেষ লিড ${date(store.lastLeadAt)}`, `Last lead ${date(store.lastLeadAt)}`), tone: "bg-[#F59E0B]/15 text-[#FCD34D]" });
  else chips.push({ label: t("লিড আসছে", "Leads coming in"), tone: "bg-[#10B981]/15 text-[#34D399]" });
  if (store.checkoutDown) chips.push({ label: t("চেকআউট পেজ ডাউন", "Checkout page down"), tone: "bg-[#EF4444]/15 text-[#FCA5A5]" });
  if (!store.smsReady) chips.push({ label: t("SMS সেট করা নেই", "SMS not set up"), tone: "bg-white/10 text-[#CBD5E1]" });
  return (
    <div className="flex flex-wrap gap-1.5" aria-label={t("সংযোগের অবস্থা", "Integration health")}>
      {chips.map((chip) => (
        <span key={chip.label} className={`inline-flex min-h-6 items-center rounded-full px-2.5 text-xs font-semibold ${chip.tone}`}>
          {chip.label}
        </span>
      ))}
    </div>
  );
}

function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const { t } = useAdminT();
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-0 sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label={title}>
      <div className={`${panel} max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-b-none p-5 sm:rounded-b-[1.25rem]`}>
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="text-lg font-semibold">{title}</h2>
          <button type="button" onClick={onClose} aria-label={t("বন্ধ করুন", "Close")} className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/10">
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="grid gap-1.5 text-sm font-medium text-white/80">
      {label}
      {children}
      {hint ? <span className="text-xs font-normal text-[#94A3B8]">{hint}</span> : null}
    </label>
  );
}

function toDateInput(iso: string | null): string {
  if (!iso) return "";
  return new Date(iso).toISOString().slice(0, 10);
}

function StoreForm({
  store,
  plans,
  onClose,
  onSaved,
}: {
  store?: StoreRow;
  plans: Plan[];
  onClose: () => void;
  onSaved: (notice: string) => void;
}) {
  const { t, msg, num, taka } = useAdminT();
  const editing = Boolean(store);
  const [form, setForm] = useState({
    storeName: store?.name ?? "",
    ownerName: store?.ownerName ?? "",
    email: store?.email ?? "",
    phone: store?.phone ?? "",
    websiteUrl: store?.websiteUrl ?? "",
    platform: store?.platform ?? "woocommerce",
    planId: store?.planId ?? plans.find((plan) => plan.isActive)?.id ?? "",
    password: "",
    freeMonths: 1,
    paidUntil: toDateInput(store?.paidUntil ?? null),
    extendMonths: 0,
    suspended: store?.suspended ?? false,
    adminNote: store?.adminNote ?? "",
  });
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const set = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => setForm((current) => ({ ...current, [key]: value }));

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setPending(true);
    try {
      if (store) {
        const body: Record<string, unknown> = {
          name: form.storeName,
          ownerName: form.ownerName,
          email: form.email,
          phone: form.phone,
          websiteUrl: form.websiteUrl,
          planId: form.planId || null,
          suspended: form.suspended,
          adminNote: form.adminNote,
        };
        if (form.extendMonths > 0) body.extendMonths = form.extendMonths;
        else if (form.paidUntil !== toDateInput(store.paidUntil)) body.paidUntil = form.paidUntil ? `${form.paidUntil}T23:59:59+06:00` : null;
        if (form.password) body.password = form.password;
        await api(`/api/super-admin/stores/${store.id}`, { method: "PATCH", body: JSON.stringify(body) });
        onSaved(t(`${form.storeName} আপডেট হয়েছে।`, `${form.storeName} updated.`));
      } else {
        await api("/api/super-admin/stores", {
          method: "POST",
          body: JSON.stringify({
            storeName: form.storeName,
            ownerName: form.ownerName,
            email: form.email,
            phone: form.phone,
            websiteUrl: form.websiteUrl,
            platform: form.platform,
            planId: form.planId || null,
            password: form.password,
            freeMonths: form.freeMonths,
          }),
        });
        onSaved(t(`${form.storeName} যোগ হয়েছে। মালিককে লগইনের ইমেইল আর পাসওয়ার্ড পাঠিয়ে দিন।`, `${form.storeName} added. Send the owner their login email and password.`));
      }
    } catch (err) {
      setError(err instanceof Error ? msg(err.message) : t("সেভ হয়নি।", "Could not save."));
      setPending(false);
    }
  }

  function randomPassword() {
    const chars = "ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789";
    const values = new Uint32Array(12);
    crypto.getRandomValues(values);
    set("password", Array.from(values, (value) => chars[value % chars.length]).join(""));
  }

  return (
    <Modal title={editing ? t(`${store?.name} এডিট`, `Edit ${store?.name}`) : t("নতুন দোকান যোগ করুন", "Add a new shop")} onClose={onClose}>
      <form className="grid gap-3" onSubmit={(event) => void onSubmit(event)}>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label={t("দোকানের নাম", "Shop name")}>
            <input className={darkField} value={form.storeName} onChange={(event) => set("storeName", event.target.value)} required />
          </Field>
          <Field label={t("মালিকের নাম", "Owner name")}>
            <input className={darkField} value={form.ownerName} onChange={(event) => set("ownerName", event.target.value)} required />
          </Field>
          <Field label={t("লগইন ইমেইল", "Login email")}>
            <input className={darkField} type="email" value={form.email} onChange={(event) => set("email", event.target.value)} required />
          </Field>
          <Field label={t("ফোন", "Phone")}>
            <input className={darkField} inputMode="tel" value={form.phone} onChange={(event) => set("phone", event.target.value)} />
          </Field>
        </div>
        <Field label={t("ওয়েবসাইট", "Website")}>
          <input className={darkField} placeholder="https://shop.com" value={form.websiteUrl} onChange={(event) => set("websiteUrl", event.target.value)} />
        </Field>
        <div className="grid gap-3 sm:grid-cols-2">
          {!editing ? (
            <Field label={t("প্ল্যাটফর্ম", "Platform")}>
              <select className={darkField} value={form.platform} onChange={(event) => set("platform", event.target.value)}>
                <option value="woocommerce">WooCommerce</option>
                <option value="shopify">Shopify</option>
                <option value="facebook">{t("Facebook পেজ", "Facebook page")}</option>
                <option value="custom">{t("কাস্টম ওয়েবসাইট", "Custom website")}</option>
              </select>
            </Field>
          ) : null}
          <Field label={t("মাসিক প্যাকেজ", "Monthly plan")}>
            <select className={darkField} value={form.planId} onChange={(event) => set("planId", event.target.value)}>
              <option value="">{t("প্যাকেজ নেই", "No plan")}</option>
              {plans.map((plan) => (
                <option key={plan.id} value={plan.id}>
                  {plan.name} — {taka(plan.priceMonthly)}{t("/মাস", "/mo")}{plan.isActive ? "" : t(" (বন্ধ)", " (off)")}
                </option>
              ))}
            </select>
          </Field>
        </div>

        {editing ? (
          <div className="grid gap-3 rounded-2xl border border-white/10 p-3 sm:grid-cols-2">
            <Field label={t("মেয়াদ শেষের তারিখ", "Expiry date")}>
              <input className={darkField} type="date" value={form.paidUntil} onChange={(event) => set("paidUntil", event.target.value)} disabled={form.extendMonths > 0} />
            </Field>
            <Field label={t("অথবা মেয়াদ বাড়ান", "Or extend")} hint={t("ক্যাশে টাকা পেলে এখান থেকে মাস যোগ করুন", "Got paid in cash? Add months here")}>
              <select className={darkField} value={form.extendMonths} onChange={(event) => set("extendMonths", Number(event.target.value))}>
                {[0, 1, 2, 3, 6, 12].map((value) => (
                  <option key={value} value={value}>
                    {value === 0 ? t("বাড়াব না", "Don't extend") : t(`+${num(value)} মাস`, `+${num(value)} mo`)}
                  </option>
                ))}
              </select>
            </Field>
            <label className="flex items-center gap-2 text-sm sm:col-span-2">
              <input type="checkbox" className="h-4 w-4 accent-[#EF4444]" checked={form.suspended} onChange={(event) => set("suspended", event.target.checked)} />
              {t("দোকান সাসপেন্ড করুন (লগইন থাকবে, সব ফিচার বন্ধ, সব ডিভাইস থেকে লগআউট)", "Suspend shop (login stays, all features off, logged out everywhere)")}
            </label>
          </div>
        ) : (
          <Field label={t("ফ্রি / আগাম পরিশোধিত মাস", "Free / prepaid months")} hint={t("০ দিলে দোকান পেমেন্ট না করা পর্যন্ত ফিচার বন্ধ থাকবে", "With 0, features stay off until the shop pays")}>
            <select className={darkField} value={form.freeMonths} onChange={(event) => set("freeMonths", Number(event.target.value))}>
              {[0, 1, 2, 3, 6, 12].map((value) => (
                <option key={value} value={value}>
                  {t(`${num(value)} মাস`, `${num(value)} mo`)}
                </option>
              ))}
            </select>
          </Field>
        )}

        <Field label={editing ? t("নতুন পাসওয়ার্ড (খালি রাখলে বদলাবে না)", "New password (leave empty to keep)") : t("লগইন পাসওয়ার্ড", "Login password")}>
          <div className="flex gap-2">
            <input
              className={darkField}
              value={form.password}
              onChange={(event) => set("password", event.target.value)}
              minLength={8}
              required={!editing}
              autoComplete="new-password"
            />
            <button type="button" onClick={randomPassword} className="shrink-0 rounded-xl border border-white/10 px-3 text-sm">
              {t("বানিয়ে দিন", "Generate")}
            </button>
          </div>
        </Field>
        {editing ? (
          <Field label={t("অ্যাডমিন নোট (শুধু আপনি দেখবেন)", "Admin note (only you see it)")}>
            <textarea className={`${darkField} min-h-20 py-2`} value={form.adminNote} onChange={(event) => set("adminNote", event.target.value)} />
          </Field>
        ) : null}
        {error ? (
          <p role="alert" className="text-sm text-[#FCA5A5]">
            {error}
          </p>
        ) : null}
        <button type="submit" className="glow-btn w-full" disabled={pending}>
          {pending ? t("সেভ হচ্ছে…", "Saving…") : editing ? t("সেভ করুন", "Save") : t("দোকান যোগ করুন", "Add shop")}
        </button>
      </form>
    </Modal>
  );
}

function PlansPanel() {
  const { t, bn, taka } = useAdminT();
  const { data, error, reload } = useLoad<{ plans: Plan[] }>("/api/super-admin/plans");
  const [editing, setEditing] = useState<Plan | "new" | null>(null);
  if (!data) return <Loading error={error} />;
  return (
    <div className="grid gap-3">
      <div className="flex justify-end">
        <button type="button" className="glow-btn gap-1.5" onClick={() => setEditing("new")}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          {t("নতুন প্যাকেজ", "New plan")}
        </button>
      </div>
      <ul className="grid gap-3 sm:grid-cols-2">
        {data.plans.map((plan) => (
          <li key={plan.id} className={`${panel} grid gap-2 p-4`}>
            <div className="flex items-start justify-between gap-2">
              <p className="font-semibold">
                {plan.name}
                {plan.isPopular ? <span className="ml-2 rounded-full bg-[#10B981] px-2 py-0.5 text-[11px] font-bold text-[#04130D]">{t("জনপ্রিয়", "Popular")}</span> : null}
              </p>
              <span
                className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${plan.isTrial ? "bg-[#38BDF8]/15 text-[#7DD3FC]" : plan.isActive ? "bg-[#10B981]/15 text-[#34D399]" : "bg-white/10 text-white/60"}`}
              >
                {plan.isTrial ? t("ট্রায়াল (সাইনআপে নিজে থেকে)", "Trial (automatic on sign-up)") : plan.isActive ? t("চালু", "On sale") : t("বন্ধ", "Off")}
              </span>
            </div>
            <p className="font-numeric text-xl font-semibold">
              {plan.isTrial ? t("ফ্রি", "Free") : taka(plan.priceMonthly)}
              {plan.isTrial ? null : <span className="text-sm font-normal text-[#94A3B8]">{t(" / মাস", " / mo")}</span>}
            </p>
            <ul className="grid gap-0.5 text-xs leading-5 text-[#CBD5E1]">
              <li>• {leadLimitText(plan, bn, plan.isTrial)}</li>
              <li>• {courierLimitText(plan, bn)}</li>
              {FEATURE_ORDER.map((feature) => (
                <li key={feature} className={plan.features.includes(feature) ? "" : "text-[#64748B] line-through"}>
                  • {t(FEATURE_LABELS[feature].bn, FEATURE_LABELS[feature].en)}
                </li>
              ))}
            </ul>
            {plan.description ? <p className="text-sm text-[#94A3B8]">{plan.description}</p> : null}
            <button type="button" className="justify-self-start text-sm font-semibold text-emerald" onClick={() => setEditing(plan)}>
              {t("এডিট", "Edit")}
            </button>
          </li>
        ))}
      </ul>
      {editing ? (
        <PlanForm
          plan={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            void reload();
          }}
        />
      ) : null}
      <PromoCodesCard />
    </div>
  );
}

type TutorialRow = { id: string; youtubeId: string; titleBn: string; titleEn: string; active: boolean };

type AdsRow = { campaign: string; content: string; signups: number; trials: number; paid: number; revenue: number };

function AdsPanel() {
  const { t, num, taka } = useAdminT();
  const [days, setDays] = useState(30);
  const { data, error } = useLoad<{ rows: AdsRow[]; totals: AdsRow; pixelId: string; capiOn: boolean }>(`/api/super-admin/ads?days=${days}`);
  if (!data) return <Loading error={error} />;
  const rate = (r: AdsRow) => (r.signups ? `${num(Math.round((r.paid / r.signups) * 100))}%` : "—");
  return (
    <div className="grid gap-4">
      <div className={`${panel} grid gap-2 p-4 text-sm`}>
        <p className="font-semibold">
          {data.pixelId ? t(`Pixel চালু: ${data.pixelId}`, `Pixel on: ${data.pixelId}`) : t("Pixel এখনো বসানো হয়নি (hPanel-এ SR_META_PIXEL_ID)", "Pixel not set yet (SR_META_PIXEL_ID in hPanel)")}
          {" · "}
          {data.capiOn ? t("সার্ভার থেকে পাঠানো (CAPI) চালু", "Conversions API on") : t("CAPI বন্ধ (SR_META_CAPI_TOKEN নেই)", "CAPI off (no SR_META_CAPI_TOKEN)")}
        </p>
        <p className="opacity-70">
          {t(
            "বিজ্ঞাপনের লিংকে utm_campaign আর utm_content দিন, যেমন salesrescue.com/start?utm_source=fb&utm_campaign={{campaign.name}}&utm_content={{ad.name}}। তাহলে এখানে প্রতিটা বিজ্ঞাপন আলাদা দেখাবে।",
            "Put utm_campaign and utm_content in the ad link, e.g. salesrescue.com/start?utm_source=fb&utm_campaign={{campaign.name}}&utm_content={{ad.name}}, to see each ad here.",
          )}
        </p>
      </div>
      <div className="flex gap-2">
        {[7, 30, 90].map((d) => (
          <button key={d} type="button" onClick={() => setDays(d)} className={`rounded-full px-3 py-1.5 text-sm font-semibold ${days === d ? "bg-[#10B981] text-white" : "bg-white/10"}`}>
            {t(`${num(d)} দিন`, `${d} days`)}
          </button>
        ))}
      </div>
      <div className={`${panel} overflow-x-auto`}>
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead className="opacity-70">
            <tr>
              <th className="p-3">{t("ক্যাম্পেইন", "Campaign")}</th>
              <th className="p-3">{t("বিজ্ঞাপন", "Ad")}</th>
              <th className="p-3 text-right">{t("দোকান খুলেছে", "Sign-ups")}</th>
              <th className="p-3 text-right">{t("ট্রায়াল", "Trials")}</th>
              <th className="p-3 text-right">{t("টাকা দিয়েছে", "Paid")}</th>
              <th className="p-3 text-right">{t("হার", "Rate")}</th>
              <th className="p-3 text-right">{t("আয়", "Revenue")}</th>
            </tr>
          </thead>
          <tbody>
            {data.rows.length === 0 ? (
              <tr><td className="p-3 opacity-70" colSpan={7}>{t("এই সময়ে নতুন দোকান নেই।", "No new shops in this period.")}</td></tr>
            ) : null}
            {[...data.rows, ...(data.rows.length > 1 ? [{ ...data.totals, campaign: t("মোট", "Total") }] : [])].map((r, i) => (
              <tr key={`${r.campaign}-${r.content}-${i}`} className="border-t border-white/10">
                <td className="p-3 font-semibold">{r.campaign}</td>
                <td className="p-3 opacity-80">{r.content || "—"}</td>
                <td className="p-3 text-right">{num(r.signups)}</td>
                <td className="p-3 text-right">{num(r.trials)}</td>
                <td className="p-3 text-right">{num(r.paid)}</td>
                <td className="p-3 text-right">{rate(r)}</td>
                <td className="p-3 text-right">{taka(r.revenue)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-xs opacity-60">{t("বিজ্ঞাপনের খরচ Facebook Ads Manager-এ দেখুন। খরচ ÷ এখানের \"টাকা দিয়েছে\" = একজন গ্রাহক পেতে কত খরচ।", "See ad spend in Facebook Ads Manager. Spend ÷ \"Paid\" here = cost per paying customer.")}</p>
    </div>
  );
}

function TutorialsPanel() {
  const { t, msg } = useAdminT();
  const { data, error, reload } = useLoad<{ tutorials: TutorialRow[] }>("/api/super-admin/tutorials");
  const [form, setForm] = useState({ link: "", titleBn: "", titleEn: "" });
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");

  async function send(method: "POST" | "PATCH" | "DELETE", body?: Record<string, unknown>, query = "") {
    setBusy(true);
    setProblem("");
    try {
      await api(`/api/super-admin/tutorials${query}`, { method, body: body ? JSON.stringify(body) : undefined });
      await reload();
      return true;
    } catch (caught) {
      setProblem(msg(caught instanceof Error ? caught.message : ""));
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function add(event: FormEvent) {
    event.preventDefault();
    if (await send("POST", form)) setForm({ link: "", titleBn: "", titleEn: "" });
  }

  if (!data) return <Loading error={error} />;
  return (
    <div className="grid gap-4">
      <form onSubmit={add} className={`${panel} grid gap-3 p-4`}>
        <p className="font-semibold">{t("নতুন ভিডিও যোগ করুন", "Add a video")}</p>
        <input className={darkField} placeholder={t("ইউটিউব লিংক", "YouTube link")} value={form.link} onChange={(e) => setForm({ ...form, link: e.target.value })} required />
        <div className="grid gap-3 sm:grid-cols-2">
          <input className={darkField} placeholder={t("বাংলা নাম (ফাঁকা রাখলে ইউটিউবের নাম)", "Bangla title (empty = YouTube title)")} value={form.titleBn} onChange={(e) => setForm({ ...form, titleBn: e.target.value })} />
          <input className={darkField} placeholder={t("ইংরেজি নাম (ঐচ্ছিক)", "English title (optional)")} value={form.titleEn} onChange={(e) => setForm({ ...form, titleEn: e.target.value })} />
        </div>
        <button type="submit" disabled={busy} className="glow-btn justify-self-start gap-1.5">
          <Plus className="h-4 w-4" aria-hidden="true" />
          {t("যোগ করুন", "Add")}
        </button>
        {problem ? <p className="text-sm text-[#FCA5A5]">{problem}</p> : null}
      </form>
      <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {data.tutorials.map((row, index) => (
          <li key={row.id} className={`${panel} overflow-hidden ${row.active ? "" : "opacity-60"}`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`https://i.ytimg.com/vi/${row.youtubeId}/mqdefault.jpg`} alt="" className="aspect-video w-full object-cover" />
            <div className="grid gap-2 p-3">
              <p className="text-sm font-semibold leading-6">{row.titleBn}</p>
              {row.titleEn ? <p className="text-xs text-[#94A3B8]">{row.titleEn}</p> : null}
              <div className="flex flex-wrap gap-3 text-xs font-semibold">
                <button type="button" disabled={busy || index === 0} className="text-white/80 disabled:opacity-30" onClick={() => void send("PATCH", { id: row.id, move: "up" })}>
                  ↑ {t("আগে", "Up")}
                </button>
                <button type="button" disabled={busy || index === data.tutorials.length - 1} className="text-white/80 disabled:opacity-30" onClick={() => void send("PATCH", { id: row.id, move: "down" })}>
                  ↓ {t("পরে", "Down")}
                </button>
                <button type="button" disabled={busy} className="text-emerald" onClick={() => void send("PATCH", { id: row.id, active: !row.active })}>
                  {row.active ? t("লুকান", "Hide") : t("দেখান", "Show")}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  className="text-[#FCA5A5]"
                  onClick={() => {
                    if (window.confirm(t("ভিডিওটা তালিকা থেকে মুছবেন?", "Remove this video from the list?"))) void send("DELETE", undefined, `?id=${row.id}`);
                  }}
                >
                  {t("মুছুন", "Remove")}
                </button>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

function PromoCodesCard() {
  const { t, msg, num, date } = useAdminT();
  const { data, error, reload } = useLoad<{ promoCodes: PromoCode[] }>("/api/super-admin/promo-codes");
  const [form, setForm] = useState({ code: "", percentOff: "20", maxUses: "", expiresAt: "", note: "" });
  const [fail, setFail] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFail("");
    setNotice("");
    setBusy(true);
    try {
      await api("/api/super-admin/promo-codes", { method: "POST", body: JSON.stringify(form) });
      setNotice(t(`${form.code.toUpperCase()} কোড তৈরি হয়েছে।`, `Code ${form.code.toUpperCase()} created.`));
      setForm({ code: "", percentOff: form.percentOff, maxUses: "", expiresAt: "", note: "" });
      void reload();
    } catch (err) {
      setFail(err instanceof Error ? msg(err.message) : t("হয়নি।", "That didn't work."));
    } finally {
      setBusy(false);
    }
  }

  async function toggle(promo: PromoCode) {
    try {
      await api(`/api/super-admin/promo-codes/${promo.id}`, { method: "PATCH", body: JSON.stringify({ isActive: !promo.isActive }) });
      void reload();
    } catch (err) {
      setFail(err instanceof Error ? msg(err.message) : t("হয়নি।", "That didn't work."));
    }
  }

  return (
    <section className={`${panel} mt-2 grid gap-4 p-5`}>
      <div>
        <h2 className="font-semibold">{t("প্রোমো কোড", "Promo codes")}</h2>
        <p className="mt-1 text-sm text-[#94A3B8]">
          {t("দোকান মালিক পেমেন্টের সময় কোড দিলে ছাড় নিজে থেকে বসে যাবে। পেমেন্ট অনুমোদন দিলে ব্যবহার গোনা হয়।", "When a shop enters a code at payment, the discount is applied for them. A use is counted when you approve the payment.")}
        </p>
      </div>
      <form className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5" onSubmit={(event) => void create(event)}>
        <Field label={t("কোড", "Code")}>
          <input className={`${darkField} uppercase`} value={form.code} onChange={(event) => setForm({ ...form, code: event.target.value.toUpperCase() })} placeholder="EID25" required />
        </Field>
        <Field label={t("ছাড় (%)", "Discount (%)")}>
          <input className={darkField} inputMode="numeric" value={form.percentOff} onChange={(event) => setForm({ ...form, percentOff: event.target.value })} required />
        </Field>
        <Field label={t("কতবার (খালি = সীমাহীন)", "Uses (empty = no limit)")}>
          <input className={darkField} inputMode="numeric" value={form.maxUses} onChange={(event) => setForm({ ...form, maxUses: event.target.value })} />
        </Field>
        <Field label={t("শেষ তারিখ (ঐচ্ছিক)", "Ends on (optional)")}>
          <input className={darkField} type="date" value={form.expiresAt} onChange={(event) => setForm({ ...form, expiresAt: event.target.value })} />
        </Field>
        <div className="flex items-end">
          <button type="submit" className="glow-btn w-full" disabled={busy}>
            {t("কোড তৈরি করুন", "Create code")}
          </button>
        </div>
      </form>
      {notice ? <p className="text-sm text-[#34D399]">{notice}</p> : null}
      {fail ? <p className="text-sm text-[#FCA5A5]">{fail}</p> : null}
      {!data ? (
        <Loading error={error} />
      ) : data.promoCodes.length === 0 ? (
        <p className="text-sm text-[#94A3B8]">{t("এখনো কোনো কোড নেই।", "No codes yet.")}</p>
      ) : (
        <ul className="grid gap-2">
          {data.promoCodes.map((promo) => (
            <li key={promo.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[0.06] p-3 text-sm">
              <span className="min-w-0">
                <span className="font-numeric font-semibold text-white">{promo.code}</span>
                <span className="text-[#94A3B8]">
                  {" "}· {num(promo.percentOff)}% {t("ছাড়", "off")} · {t("ব্যবহার", "Used")} {num(promo.usedCount)}
                  {promo.maxUses !== null ? `/${num(promo.maxUses)}` : ""}
                  {promo.expiresAt ? ` · ${t("শেষ", "Ends")} ${date(promo.expiresAt)}` : ""}
                </span>
              </span>
              <button
                type="button"
                className={`min-h-8 rounded-full px-3 text-xs font-semibold ${promo.isActive ? "bg-[#10B981]/15 text-[#34D399]" : "bg-white/10 text-white/60"}`}
                onClick={() => void toggle(promo)}
                aria-pressed={promo.isActive}
              >
                {promo.isActive ? t("চালু (বন্ধ করুন)", "On (turn off)") : t("বন্ধ (চালু করুন)", "Off (turn on)")}
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function AnnouncementCard() {
  const { t, msg } = useAdminT();
  const { data, error } = useLoad<{ announcement: Announcement }>("/api/super-admin/announcement");
  const [draft, setDraft] = useState<Announcement | null>(null);
  const [notice, setNotice] = useState("");
  const [fail, setFail] = useState("");
  const current = draft ?? data?.announcement ?? null;
  if (!current) return <Loading error={error} />;

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNotice("");
    setFail("");
    try {
      const result = await api<{ announcement: Announcement }>("/api/super-admin/announcement", { method: "PATCH", body: JSON.stringify(current) });
      setDraft(result.announcement);
      setNotice(result.announcement.active ? t("সব দোকানের ড্যাশবোর্ডে দেখাচ্ছে।", "Showing on every shop's dashboard.") : t("ঘোষণা বন্ধ।", "Notice is off."));
    } catch (err) {
      setFail(err instanceof Error ? msg(err.message) : t("সেভ হয়নি।", "Could not save."));
    }
  }

  return (
    <form className={`${panel} grid content-start gap-3 p-5`} onSubmit={(event) => void save(event)}>
      <h2 className="font-semibold">{t("সব দোকানের জন্য ঘোষণা", "Notice for all shops")}</h2>
      <p className="text-sm text-[#94A3B8]">{t("যেমন নতুন ফিচার, মেইনটেন্যান্স বা অফার। দোকান মালিক বন্ধ করলে আর দেখবেন না, নতুন ঘোষণা দিলে আবার দেখবেন।", "For new features, maintenance or offers. A shop that closes it won't see it again until you post a new one.")}</p>
      <label className="flex min-h-11 items-center gap-3 rounded-xl border border-white/10 bg-white/5 px-3 text-sm font-medium">
        <input type="checkbox" className="h-4 w-4 accent-[#10B981]" checked={current.active} onChange={(event) => setDraft({ ...current, active: event.target.checked })} />
        {t("ড্যাশবোর্ডে দেখান", "Show on dashboards")}
      </label>
      <Field label={t("বাংলা লেখা", "Bangla text")}>
        <textarea className={`${darkField} min-h-20 py-2`} maxLength={300} value={current.textBn} onChange={(event) => setDraft({ ...current, textBn: event.target.value })} />
      </Field>
      <Field label={t("English লেখা (ঐচ্ছিক)", "English text (optional)")}>
        <textarea className={`${darkField} min-h-20 py-2`} maxLength={300} value={current.textEn} onChange={(event) => setDraft({ ...current, textEn: event.target.value })} />
      </Field>
      <Field label={t("ধরন", "Type")}>
        <select className={darkField} value={current.tone} onChange={(event) => setDraft({ ...current, tone: event.target.value === "warning" ? "warning" : "info" })}>
          <option value="info">{t("তথ্য (সবুজ)", "Info (green)")}</option>
          <option value="warning">{t("সতর্কতা (হলুদ)", "Warning (amber)")}</option>
        </select>
      </Field>
      {notice ? <p className="text-sm text-[#34D399]">{notice}</p> : null}
      {fail ? <p className="text-sm text-[#FCA5A5]">{fail}</p> : null}
      <button type="submit" className="glow-btn">
        {t("সেভ করুন", "Save")}
      </button>
    </form>
  );
}

function PlanForm({ plan, onClose, onSaved }: { plan: Plan | null; onClose: () => void; onSaved: () => void }) {
  const { t, msg } = useAdminT();
  const [form, setForm] = useState({
    name: plan?.name ?? "",
    priceMonthly: plan?.priceMonthly ?? 0,
    description: plan?.description ?? "",
    sortOrder: plan?.sortOrder ?? 0,
    isActive: plan?.isActive ?? true,
    isPopular: plan?.isPopular ?? false,
    leadLimit: plan ? (plan.leadLimit === null ? "" : String(plan.leadLimit)) : "300",
    courierChecksDay: plan?.courierChecksDay ?? 20,
    features: plan?.features ?? [],
  });
  const trial = Boolean(plan?.isTrial);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError("");
    try {
      await api(plan ? `/api/super-admin/plans/${plan.id}` : "/api/super-admin/plans", {
        method: plan ? "PATCH" : "POST",
        body: JSON.stringify({ ...form, leadLimit: form.leadLimit.trim() === "" ? null : Number(form.leadLimit) }),
      });
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? msg(err.message) : t("সেভ হয়নি।", "Could not save."));
      setPending(false);
    }
  }
  return (
    <Modal title={plan ? t("প্যাকেজ এডিট", "Edit plan") : t("নতুন প্যাকেজ", "New plan")} onClose={onClose}>
      <form className="grid gap-3" onSubmit={(event) => void onSubmit(event)}>
        <Field label={t("নাম", "Name")}>
          <input className={darkField} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} required />
        </Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label={t("মাসিক দাম (৳)", "Monthly price (৳)")}>
            <input className={darkField} inputMode="numeric" value={form.priceMonthly} onChange={(event) => setForm({ ...form, priceMonthly: Number(event.target.value) || 0 })} />
          </Field>
          <Field label={t("ক্রম (ছোট সংখ্যা আগে)", "Order (smaller first)")}>
            <input className={darkField} inputMode="numeric" value={form.sortOrder} onChange={(event) => setForm({ ...form, sortOrder: Number(event.target.value) || 0 })} />
          </Field>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label={trial ? t("ট্রায়ালে মোট লিড (খালি = আনলিমিটেড)", "Total leads in the trial (empty = unlimited)") : t("মাসে লিড সীমা (খালি = আনলিমিটেড)", "Monthly lead limit (empty = unlimited)")}>
            <input className={darkField} inputMode="numeric" value={form.leadLimit} onChange={(event) => setForm({ ...form, leadLimit: event.target.value.replace(/[^0-9]/g, "") })} />
          </Field>
          <Field label={t("দিনে কুরিয়ার চেক", "Courier checks a day")}>
            <input className={darkField} inputMode="numeric" value={form.courierChecksDay} onChange={(event) => setForm({ ...form, courierChecksDay: Number(event.target.value) || 0 })} />
          </Field>
        </div>
        <fieldset className="grid gap-2">
          <legend className="mb-1 text-sm font-medium text-white/80">{t("ফিচার", "Features")}</legend>
          {FEATURE_ORDER.map((feature) => (
            <label key={feature} className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                className="h-4 w-4 accent-[#10B981]"
                checked={form.features.includes(feature)}
                onChange={(event) =>
                  setForm({
                    ...form,
                    features: event.target.checked ? [...form.features, feature] : form.features.filter((item) => item !== feature),
                  })
                }
              />
              {t(FEATURE_LABELS[feature].bn, FEATURE_LABELS[feature].en)}
            </label>
          ))}
        </fieldset>
        <Field label={t("বিবরণ (দোকান মালিক দেখবেন)", "Description (shop owners see it)")}>
          <textarea className={`${darkField} min-h-20 py-2`} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} />
        </Field>
        {trial ? (
          <p className="text-sm text-[#94A3B8]">{t("নতুন দোকান নিজে সাইনআপ করলে এই প্যাকেজ ১৪ দিনের জন্য নিজে থেকে পায়। এটা কেনা যায় না।", "New shops get this plan for 14 days when they sign up themselves. It cannot be bought.")}</p>
        ) : (
          <>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" className="h-4 w-4 accent-[#10B981]" checked={form.isActive} onChange={(event) => setForm({ ...form, isActive: event.target.checked })} />
              {t("দোকানগুলো এই প্যাকেজ কিনতে পারবে", "Shops can buy this plan")}
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" className="h-4 w-4 accent-[#10B981]" checked={form.isPopular} onChange={(event) => setForm({ ...form, isPopular: event.target.checked })} />
              {t("“সবচেয়ে জনপ্রিয়” ব্যাজ দেখাও", "Show the “Most popular” badge")}
            </label>
          </>
        )}
        {error ? <p className="text-sm text-[#FCA5A5]">{error}</p> : null}
        <button type="submit" className="glow-btn w-full" disabled={pending}>
          {pending ? t("সেভ হচ্ছে…", "Saving…") : t("সেভ করুন", "Save")}
        </button>
      </form>
    </Modal>
  );
}

/** Sends one sample of every account email to an inbox, to check the design. */
function TestEmailCard({ email }: { email: string }) {
  const { t, msg } = useAdminT();
  const [to, setTo] = useState(email);
  const [pending, setPending] = useState(false);
  const [notice, setNotice] = useState("");
  const [fail, setFail] = useState("");

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setNotice("");
    setFail("");
    try {
      const result = await api<{ sent: number; to: string }>("/api/super-admin/test-email", { method: "POST", body: JSON.stringify({ to }) });
      setNotice(t(`${result.sent}টা নমুনা ইমেইল ${result.to}-এ পাঠানো হয়েছে।`, `${result.sent} sample emails sent to ${result.to}.`));
    } catch (err) {
      setFail(err instanceof Error ? msg(err.message) : t("পাঠানো যায়নি।", "Could not send."));
    } finally {
      setPending(false);
    }
  }

  return (
    <form className={`${panel} grid content-start gap-3 p-5`} onSubmit={(event) => void send(event)}>
      <h2 className="font-semibold">{t("টেস্ট ইমেইল", "Test emails")}</h2>
      <p className="text-sm text-[#94A3B8]">
        {t(
          "স্বাগতম, পাসওয়ার্ড, পেমেন্ট, মেয়াদ আর লিমিটের সব ইমেইলের একটা করে নমুনা এই ঠিকানায় যাবে।",
          "One sample of each email (welcome, password, payment, plan and limit) goes to this address.",
        )}
      </p>
      <Field label={t("কোন ইমেইলে পাঠাবেন", "Send to")}>
        <input className={darkField} type="email" value={to} onChange={(event) => setTo(event.target.value)} required />
      </Field>
      {notice ? <p className="text-sm text-[#34D399]">{notice}</p> : null}
      {fail ? <p className="text-sm text-[#FCA5A5]">{fail}</p> : null}
      <button type="submit" className="glow-btn" disabled={pending}>
        {pending ? t("পাঠানো হচ্ছে…", "Sending…") : t("টেস্ট ইমেইল পাঠান", "Send test emails")}
      </button>
    </form>
  );
}

function SettingsPanel({ email }: { email: string }) {
  const { t, msg } = useAdminT();
  const { data, error } = useLoad<{ payment: { bkashNumber: string; nagadNumber: string; instructions: string } }>("/api/super-admin/settings");
  const [payment, setPayment] = useState<{ bkashNumber: string; nagadNumber: string; instructions: string } | null>(null);
  const [notice, setNotice] = useState("");
  const [fail, setFail] = useState("");
  const [pw, setPw] = useState({ current: "", next: "" });
  const [pwNotice, setPwNotice] = useState("");
  const [pwFail, setPwFail] = useState("");
  const current = payment ?? data?.payment ?? null;
  if (!current) return <Loading error={error} />;

  async function savePayment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNotice("");
    setFail("");
    try {
      const result = await api<{ payment: typeof current }>("/api/super-admin/settings", { method: "PATCH", body: JSON.stringify(current) });
      setPayment(result.payment);
      setNotice(t("সেভ হয়েছে। দোকানগুলো এখন এই নম্বরে টাকা পাঠাতে পারবে।", "Saved. Shops can now send money to these numbers."));
    } catch (err) {
      setFail(err instanceof Error ? msg(err.message) : t("সেভ হয়নি।", "Could not save."));
    }
  }

  async function changePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPwNotice("");
    setPwFail("");
    try {
      await api("/api/super-admin/password", { method: "POST", body: JSON.stringify(pw) });
      setPw({ current: "", next: "" });
      setPwNotice(t("পাসওয়ার্ড বদলানো হয়েছে।", "Password changed."));
    } catch (err) {
      setPwFail(err instanceof Error ? msg(err.message) : t("হয়নি।", "That didn't work."));
    }
  }

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <form className={`${panel} grid gap-3 p-5`} onSubmit={(event) => void savePayment(event)}>
        <h2 className="font-semibold">{t("পেমেন্ট নেওয়ার নম্বর", "Numbers for receiving payments")}</h2>
        <p className="text-sm text-[#94A3B8]">{t("দোকান মালিকরা বিল ও প্যাকেজ পেজে এই নম্বর দেখে Send Money করবেন।", "Shop owners see these numbers on their billing page and Send Money to them.")}</p>
        <Field label={t("bKash নম্বর", "bKash number")}>
          <input className={darkField} inputMode="tel" value={current.bkashNumber} onChange={(event) => setPayment({ ...current, bkashNumber: event.target.value })} />
        </Field>
        <Field label={t("Nagad নম্বর", "Nagad number")}>
          <input className={darkField} inputMode="tel" value={current.nagadNumber} onChange={(event) => setPayment({ ...current, nagadNumber: event.target.value })} />
        </Field>
        <Field label={t("নির্দেশনা (ঐচ্ছিক)", "Instructions (optional)")}>
          <textarea
            className={`${darkField} min-h-20 py-2`}
            placeholder={t("যেমন: রেফারেন্সে দোকানের নাম লিখুন", "e.g. Put your shop name in the reference")}
            value={current.instructions}
            onChange={(event) => setPayment({ ...current, instructions: event.target.value })}
          />
        </Field>
        {notice ? <p className="text-sm text-[#34D399]">{notice}</p> : null}
        {fail ? <p className="text-sm text-[#FCA5A5]">{fail}</p> : null}
        <button type="submit" className="glow-btn">
          {t("সেভ করুন", "Save")}
        </button>
      </form>
      <form className={`${panel} grid content-start gap-3 p-5`} onSubmit={(event) => void changePassword(event)}>
        <h2 className="font-semibold">{t("অ্যাডমিন পাসওয়ার্ড", "Admin password")}</h2>
        <p className="text-sm text-[#94A3B8]">{email}</p>
        <Field label={t("বর্তমান পাসওয়ার্ড", "Current password")}>
          <input className={darkField} type="password" autoComplete="current-password" value={pw.current} onChange={(event) => setPw({ ...pw, current: event.target.value })} required />
        </Field>
        <Field label={t("নতুন পাসওয়ার্ড (অন্তত ১০ অক্ষর)", "New password (at least 10 characters)")}>
          <input className={darkField} type="password" autoComplete="new-password" minLength={10} value={pw.next} onChange={(event) => setPw({ ...pw, next: event.target.value })} required />
        </Field>
        {pwNotice ? <p className="text-sm text-[#34D399]">{pwNotice}</p> : null}
        {pwFail ? <p className="text-sm text-[#FCA5A5]">{pwFail}</p> : null}
        <button type="submit" className="glow-btn">
          {t("পাসওয়ার্ড বদলান", "Change password")}
        </button>
      </form>
      <TwoFactorCard />
      <AnnouncementCard />
      <TestEmailCard email={email} />
    </div>
  );
}

function TwoFactorCard() {
  const { t, msg, num, date } = useAdminT();
  const { data, reload } = useLoad<{ left: number }>("/api/super-admin/recovery-codes");
  const devices = useLoad<{ devices: { id: string; userAgent: string; createdAt: string; lastUsedAt: string | null }[] }>("/api/super-admin/devices");
  const [deviceNote, setDeviceNote] = useState("");

  async function forgetDevices() {
    if (!window.confirm(t("সব মনে রাখা ডিভাইস ভুলে যাবে? প্রতিটাতে পরের লগইনে আবার কোড লাগবে।", "Forget all remembered devices? Each will need a code at the next login."))) return;
    await api("/api/super-admin/devices", { method: "DELETE" });
    setDeviceNote(t("সব ডিভাইস ভুলে যাওয়া হয়েছে।", "All devices forgotten."));
    void devices.reload();
  }
  const [code, setCode] = useState("");
  const [codes, setCodes] = useState<string[] | null>(null);
  const [fail, setFail] = useState("");

  async function regenerate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFail("");
    try {
      const result = await api<{ recoveryCodes: string[] }>("/api/super-admin/recovery-codes", { method: "POST", body: JSON.stringify({ code }) });
      setCodes(result.recoveryCodes);
      setCode("");
    } catch (err) {
      setFail(err instanceof Error ? msg(err.message) : t("হয়নি।", "That didn't work."));
    }
  }

  if (codes) {
    return (
      <div className={`${panel} p-5 lg:col-span-2`}>
        <RecoveryCodes
          codes={codes}
          continueLabel={t("ঠিক আছে", "OK")}
          onContinue={() => {
            setCodes(null);
            void reload();
          }}
        />
      </div>
    );
  }

  const left = data?.left ?? null;
  return (
    <form className={`${panel} grid content-start gap-3 p-5 lg:col-span-2`} onSubmit={(event) => void regenerate(event)}>
      <h2 className="flex items-center gap-2 font-semibold">
        <ShieldCheck className="h-4 w-4 text-[#10B981]" aria-hidden="true" />
        {t("2-ধাপের যাচাই (চালু আছে)", "Two-step verification (on)")}
      </h2>
      <p className="text-sm leading-6 text-[#94A3B8]">
        {t(
          "নতুন ডিভাইসে লগইনে পাসওয়ার্ডের সাথে Authenticator অ্যাপের কোড লাগে। “মনে রাখুন” দেওয়া ডিভাইসে ৩০ দিন শুধু পাসওয়ার্ডেই ঢোকা যায়। ৩০ মিনিট কিছু না করলে নিজে থেকে লগআউট হয়।",
          "New devices need the Authenticator app code along with the password. A remembered device needs only the password for 30 days. After 30 idle minutes you are logged out.",
        )}
        {left !== null ? t(` রিকভারি কোড বাকি: ${num(left)}টা।`, ` Recovery codes left: ${num(left)}.`) : ""}
        {left !== null && left <= 2 ? t(" নতুন কোড বানিয়ে নিন।", " Make new codes.") : ""}
      </p>
      <div className="flex flex-col gap-2 sm:flex-row">
        <input
          className={`${darkField} sm:max-w-48`}
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          placeholder={t("অ্যাপের ৬ সংখ্যার কোড", "6-digit code from the app")}
          value={code}
          onChange={(event) => setCode(event.target.value.replace(/\D/g, ""))}
          aria-label={t("Authenticator কোড", "Authenticator code")}
        />
        <button type="submit" className="rounded-full border border-white/15 px-4 py-2 text-sm font-semibold hover:bg-white/5" disabled={code.length !== 6}>
          {t("নতুন রিকভারি কোড বানান", "Make new recovery codes")}
        </button>
      </div>
      {fail ? <p className="text-sm text-[#FCA5A5]">{fail}</p> : null}
      <div className="mt-2 grid gap-2 border-t border-white/10 pt-4">
        <p className="text-sm font-semibold">{t(`মনে রাখা ডিভাইস (${num(devices.data?.devices.length ?? 0)}টা)`, `Remembered devices (${num(devices.data?.devices.length ?? 0)})`)}</p>
        {(devices.data?.devices ?? []).map((device) => (
          <p key={device.id} className="text-xs text-[#94A3B8]">
            {deviceName(device.userAgent)} · {t("যোগ হয়েছে", "added")} {date(device.createdAt)}
          </p>
        ))}
        {devices.data?.devices.length ? (
          <button type="button" className="justify-self-start rounded-full border border-[#EF4444]/40 px-4 py-2 text-sm text-[#FCA5A5] hover:bg-[#EF4444]/10" onClick={() => void forgetDevices()}>
            {t("সব ডিভাইস ভুলে যান", "Forget all devices")}
          </button>
        ) : null}
        {deviceNote ? <p className="text-sm text-[#34D399]">{deviceNote}</p> : null}
      </div>
    </form>
  );
}

function deviceName(userAgent: string): string {
  const os = /iPhone|iPad/.test(userAgent) ? "iPhone/iPad" : /Android/.test(userAgent) ? "Android" : /Windows/.test(userAgent) ? "Windows" : /Mac OS/.test(userAgent) ? "Mac" : /Linux/.test(userAgent) ? "Linux" : "অজানা ডিভাইস";
  const browser = /Edg\//.test(userAgent) ? "Edge" : /Chrome\//.test(userAgent) ? "Chrome" : /Firefox\//.test(userAgent) ? "Firefox" : /Safari\//.test(userAgent) ? "Safari" : "";
  return browser ? `${os} · ${browser}` : os;
}

type AuditLog = {
  id: string;
  actorType: string;
  actorLabel: string | null;
  storeId: string | null;
  storeName: string | null;
  action: string;
  details: Record<string, unknown>;
  createdAt: string;
};

const auditLabels: Record<string, [string, string]> = {
  "support.report_create": ["দোকান রিপোর্ট পাঠিয়েছে", "Shop sent a report"],
  "support.report_update": ["রিপোর্টের উত্তর বা অবস্থা বদল", "Report replied or updated"],
  "promo.create": ["প্রোমো কোড তৈরি", "Promo code created"],
  "promo.enable": ["প্রোমো কোড চালু", "Promo code turned on"],
  "promo.disable": ["প্রোমো কোড বন্ধ", "Promo code turned off"],
  "settings.announcement_update": ["ঘোষণা বদলানো", "Notice updated"],
  "admin.login": ["অ্যাডমিন লগইন", "Admin login"],
  "admin.login_recovery_code": ["রিকভারি কোডে লগইন", "Login with a recovery code"],
  "admin.login_failed": ["ভুল পাসওয়ার্ডে লগইনের চেষ্টা", "Login attempt with a wrong password"],
  "admin.mfa_failed": ["ভুল 2FA কোড", "Wrong 2FA code"],
  "admin.mfa_enabled": ["2FA চালু", "2FA turned on"],
  "admin.login_trusted_device": ["মনে রাখা ডিভাইস থেকে লগইন", "Login from a remembered device"],
  "admin.device_trusted": ["ডিভাইস ৩০ দিনের জন্য মনে রাখা", "Device remembered for 30 days"],
  "admin.devices_forgotten": ["সব ডিভাইস ভুলে যাওয়া", "All devices forgotten"],
  "admin.mfa_reset": ["2FA রিসেট (স্ক্রিপ্ট দিয়ে)", "2FA reset (by script)"],
  "admin.recovery_codes_reset": ["নতুন রিকভারি কোড", "New recovery codes"],
  "admin.password_changed": ["অ্যাডমিন পাসওয়ার্ড বদল", "Admin password changed"],
  "admin.logout": ["লগআউট", "Log out"],
  "store.create": ["দোকান যোগ", "Shop added"],
  "store.update": ["দোকানের তথ্য বদল", "Shop details changed"],
  "store.suspend": ["দোকান সাসপেন্ড", "Shop suspended"],
  "store.activate": ["দোকান চালু", "Shop activated"],
  "store.login_as": ["দোকানে ঢোকা (Login as Shop)", "Opened shop (Login as Shop)"],
  "payment.approve": ["পেমেন্ট অনুমোদন", "Payment approved"],
  "payment.reject": ["পেমেন্ট বাতিল", "Payment rejected"],
  "plan.create": ["প্যাকেজ তৈরি", "Plan created"],
  "plan.update": ["প্যাকেজ বদল", "Plan changed"],
  "settings.payment_update": ["পেমেন্ট নম্বর বদল", "Payment numbers changed"],
};

const auditFilters = [
  { id: "", label: "সব", labelEn: "All" },
  { id: "admin.", label: "লগইন ও নিরাপত্তা", labelEn: "Login & security" },
  { id: "store.", label: "দোকান", labelEn: "Shops" },
  { id: "payment.", label: "পেমেন্ট", labelEn: "Payments" },
  { id: "plan.", label: "প্যাকেজ", labelEn: "Plans" },
  { id: "promo.", label: "প্রোমো কোড", labelEn: "Promo codes" },
] as const;

function detailText(details: Record<string, unknown>): string {
  return Object.entries(details)
    .filter(([, value]) => value !== null && value !== "" && value !== undefined)
    .map(([key, value]) => `${key}: ${typeof value === "object" ? JSON.stringify(value) : String(value)}`)
    .join(" · ");
}

function AuditPanel() {
  const { t, bn, date } = useAdminT();
  const [filter, setFilter] = useState("");
  const { data, error } = useLoad<{ logs: AuditLog[] }>(`/api/super-admin/audit${filter ? `?action=${filter}` : ""}`);
  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap gap-2" role="group" aria-label={t("অডিট লগ ফিল্টার", "Audit log filter")}>
        {auditFilters.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setFilter(item.id)}
            aria-pressed={filter === item.id}
            className={`rounded-full px-3 py-1.5 text-sm ${filter === item.id ? "bg-white text-[#080C0B]" : "bg-white/5 text-white/80 hover:bg-white/10"}`}
          >
            {t(item.label, item.labelEn)}
          </button>
        ))}
      </div>
      {!data ? (
        <Loading error={error} />
      ) : data.logs.length === 0 ? (
        <p className="text-sm text-[#94A3B8]">{t("এখনো কিছু নেই।", "Nothing yet.")}</p>
      ) : (
        <ol className={`${panel} divide-y divide-white/5`}>
          {data.logs.map((log) => {
            const warn = log.action.endsWith("_failed") || log.action === "store.suspend";
            const details = detailText(log.details);
            return (
              <li key={log.id} className="grid gap-1 px-4 py-3 sm:grid-cols-[10rem_1fr] sm:gap-4">
                <time className="text-xs text-[#94A3B8]" dateTime={log.createdAt}>
                  {date(log.createdAt)}
                  <br />
                  {new Date(log.createdAt).toLocaleTimeString(bn ? "bn-BD" : "en-GB", { timeZone: "Asia/Dhaka", hour: "numeric", minute: "2-digit" })}
                </time>
                <div className="min-w-0">
                  <p className={`text-sm font-semibold ${warn ? "text-[#FCA5A5]" : "text-white"}`}>
                    {auditLabels[log.action] ? t(...auditLabels[log.action]) : log.action}
                    {log.storeName ? <span className="font-normal text-[#94A3B8]"> · {log.storeName}</span> : null}
                  </p>
                  <p className="text-xs text-[#94A3B8]">{log.actorLabel ?? log.actorType}</p>
                  {details ? <p className="mt-1 break-words text-xs text-white/60">{details}</p> : null}
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}

type AdminReport = {
  id: string;
  storeId: string;
  storeName: string;
  storeEmail: string;
  kind: "bug" | "question" | "idea" | "deletion";
  subject: string;
  message: string;
  page: string | null;
  contactPhone: string | null;
  userAgent: string | null;
  status: "open" | "in_progress" | "resolved";
  adminReply: string | null;
  repliedAt: string | null;
  createdAt: string;
};

const reportFilters = [
  { id: "active", label: "খোলা", labelEn: "Open" },
  { id: "open", label: "নতুন", labelEn: "New" },
  { id: "in_progress", label: "কাজ চলছে", labelEn: "In progress" },
  { id: "resolved", label: "সমাধান", labelEn: "Resolved" },
  { id: "all", label: "সব", labelEn: "All" },
] as const;

const reportStatusStyle: Record<AdminReport["status"], string> = {
  open: "bg-[#F97316]/15 text-[#FDBA74]",
  in_progress: "bg-[#38BDF8]/15 text-[#7DD3FC]",
  resolved: "bg-[#10B981]/15 text-[#34D399]",
};

const pageLabels: Record<string, [string, string]> = {
  overview: ["ওভারভিউ", "Overview"],
  leads: ["লিড ও অর্ডার", "Leads"],
  risk: ["রিস্ক গার্ড", "Risk guard"],
  campaigns: ["ক্যাম্পেইন", "Campaigns"],
  connections: ["কানেকশন হাব", "Connections"],
  settings: ["সেটিংস", "Settings"],
  billing: ["বিল ও প্যাকেজ", "Billing"],
};

/** Short browser and device name from a user-agent string. */
function reportDevice(agent: string | null): string {
  if (!agent) return "";
  const os = /Android/i.test(agent) ? "Android" : /iPhone|iPad/i.test(agent) ? "iPhone" : /Windows/i.test(agent) ? "Windows" : /Mac OS/i.test(agent) ? "Mac" : /Linux/i.test(agent) ? "Linux" : "";
  const browser = /Edg\//.test(agent) ? "Edge" : /OPR\//.test(agent) ? "Opera" : /Chrome\//.test(agent) ? "Chrome" : /Firefox\//.test(agent) ? "Firefox" : /Safari\//.test(agent) ? "Safari" : "";
  return [browser, os].filter(Boolean).join(" · ");
}

function ReportsPanel({ onOpenCount }: { onOpenCount: (count: number) => void }) {
  const { t } = useAdminT();
  const [filter, setFilter] = useState<(typeof reportFilters)[number]["id"]>("active");
  const { data, error, reload } = useLoad<{ reports: AdminReport[]; open: number }>(`/api/super-admin/reports?status=${filter}`);
  const openCount = data?.open;
  useEffect(() => {
    if (typeof openCount === "number") onOpenCount(openCount);
  }, [openCount, onOpenCount]);

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap gap-2" role="group" aria-label={t("রিপোর্ট ফিল্টার", "Report filter")}>
        {reportFilters.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setFilter(item.id)}
            aria-pressed={filter === item.id}
            className={`rounded-full px-3 py-1.5 text-sm ${filter === item.id ? "bg-white text-[#080C0B]" : "bg-white/5 text-white/80 hover:bg-white/10"}`}
          >
            {t(item.label, item.labelEn)}
          </button>
        ))}
      </div>
      {!data ? (
        <Loading error={error} />
      ) : data.reports.length === 0 ? (
        <p className={`${panel} p-6 text-sm text-[#94A3B8]`}>{t("এই তালিকায় কোনো রিপোর্ট নেই।", "No reports in this list.")}</p>
      ) : (
        <div className="grid gap-3">
          {data.reports.map((report) => (
            <ReportCard key={report.id} report={report} onChanged={() => void reload()} />
          ))}
        </div>
      )}
    </div>
  );
}

function ReportCard({ report, onChanged }: { report: AdminReport; onChanged: () => void }) {
  const { t, msg } = useAdminT();
  const [reply, setReply] = useState(report.adminReply ?? "");
  const [pending, setPending] = useState("");
  const [notice, setNotice] = useState("");
  const kindLabel = report.kind === "bug" ? t("সমস্যা", "Problem") : report.kind === "idea" ? t("আইডিয়া", "Idea") : report.kind === "deletion" ? t("অ্যাকাউন্ট মুছুন", "Delete account") : t("প্রশ্ন", "Question");
  const statusLabel = report.status === "resolved" ? t("সমাধান", "Resolved") : report.status === "in_progress" ? t("কাজ চলছে", "In progress") : t("নতুন", "New");
  const when = new Date(report.createdAt).toLocaleString(t("bn-BD", "en-GB"), { timeZone: "Asia/Dhaka", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
  const page = report.page && pageLabels[report.page] ? t(...pageLabels[report.page]) : report.page;

  async function save(body: Record<string, unknown>, key: string) {
    setPending(key);
    setNotice("");
    try {
      await api(`/api/super-admin/reports/${report.id}`, { method: "PATCH", body: JSON.stringify(body) });
      onChanged();
    } catch (err) {
      setNotice(err instanceof Error ? msg(err.message) : t("সেভ করা যায়নি।", "Could not save."));
    } finally {
      setPending("");
    }
  }

  async function openShop() {
    try {
      await api(`/api/super-admin/stores/${report.storeId}/login-as`, { method: "POST", body: JSON.stringify({ reason: `রিপোর্ট: ${report.subject}`.slice(0, 200) }) });
      window.open("/dashboard", "_blank", "noopener");
    } catch (err) {
      setNotice(err instanceof Error ? msg(err.message) : t("খোলা যায়নি।", "Could not open."));
    }
  }

  return (
    <article className={`${panel} grid gap-3 p-4 sm:p-5`}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-xs text-[#94A3B8]">
            <span className="font-semibold text-white">{report.storeName}</span> · {report.storeEmail} · {when}
          </p>
          <h3 className="mt-1 text-base font-semibold text-white">{report.subject}</h3>
        </div>
        <div className="flex shrink-0 gap-1.5">
          <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${report.kind === "deletion" ? "bg-[#EF4444]/20 text-[#FCA5A5]" : "bg-white/10 text-white"}`}>{kindLabel}</span>
          <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${reportStatusStyle[report.status]}`}>{statusLabel}</span>
        </div>
      </div>
      <p className="whitespace-pre-line text-sm leading-6 text-[#CBD5E1]">{report.message}</p>
      <p className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#94A3B8]">
        {page ? <span>{t("পেজ", "Page")}: {page}</span> : null}
        {report.contactPhone ? (
          <a className="font-semibold text-[#34D399]" href={`tel:+${report.contactPhone}`}>
            {t("ফোন", "Phone")}: {report.contactPhone}
          </a>
        ) : null}
        {reportDevice(report.userAgent) ? <span>{reportDevice(report.userAgent)}</span> : null}
      </p>
      <form
        className="grid gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          void save({ reply, status: report.status === "open" ? "in_progress" : report.status }, "reply");
        }}
      >
        <label className="sr-only" htmlFor={`reply-${report.id}`}>
          {t("উত্তর", "Reply")}
        </label>
        <textarea
          id={`reply-${report.id}`}
          className={`${darkField} min-h-20 py-2.5 text-sm`}
          maxLength={2000}
          value={reply}
          onChange={(event) => setReply(event.target.value)}
          placeholder={t("দোকানকে উত্তর লিখুন, তাদের প্যানেলে দেখাবে", "Write a reply; it shows in the shop's panel")}
        />
        <div className="flex flex-wrap gap-2">
          <button
            type="submit"
            disabled={pending !== "" || reply.trim() === (report.adminReply ?? "")}
            className="inline-flex min-h-10 items-center rounded-full bg-[#10B981] px-4 text-sm font-semibold text-[#041510] disabled:opacity-50"
          >
            {pending === "reply" ? t("পাঠানো হচ্ছে…", "Sending…") : t("উত্তর পাঠান", "Send reply")}
          </button>
          {report.status !== "resolved" ? (
            <button
              type="button"
              disabled={pending !== ""}
              onClick={() => void save({ status: "resolved", ...(reply.trim() !== (report.adminReply ?? "") ? { reply } : {}) }, "resolve")}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-[#10B981]/40 px-4 text-sm font-semibold text-[#34D399] disabled:opacity-50"
            >
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              {t("সমাধান হয়েছে", "Mark resolved")}
            </button>
          ) : (
            <button
              type="button"
              disabled={pending !== ""}
              onClick={() => void save({ status: "open" }, "reopen")}
              className="inline-flex min-h-10 items-center rounded-full border border-white/10 px-4 text-sm font-semibold text-white/80 disabled:opacity-50"
            >
              {t("আবার খুলুন", "Reopen")}
            </button>
          )}
          {report.status === "open" ? (
            <button
              type="button"
              disabled={pending !== ""}
              onClick={() => void save({ status: "in_progress" }, "progress")}
              className="inline-flex min-h-10 items-center rounded-full border border-white/10 px-4 text-sm font-semibold text-white/80 disabled:opacity-50"
            >
              {t("কাজ চলছে", "In progress")}
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => void openShop()}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-white/10 px-4 text-sm font-semibold text-white/80"
          >
            <ExternalLink className="h-4 w-4" aria-hidden="true" />
            {t("দোকানের প্যানেলে ঢুকুন", "Open shop panel")}
          </button>
        </div>
        {notice ? <p className="text-sm text-[#FCA5A5]">{notice}</p> : null}
      </form>
    </article>
  );
}
