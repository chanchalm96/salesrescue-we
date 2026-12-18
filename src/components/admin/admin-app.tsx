"use client";

import { darkField, panel } from "@/components/dashboard/theme";
import { RecoveryCodes } from "@/components/admin/admin-login";
import { LogoMark } from "@/components/logo";
import { api } from "@/lib/api-client";
import { courierLimitText, FEATURE_LABELS, FEATURE_ORDER, leadLimitText } from "@/lib/plan-copy";
import { formatFullDate, formatTakaLocale, toBanglaDigits } from "@/lib/locale-format";
import {
  CheckCircle2,
  CreditCard,
  ExternalLink,
  LayoutDashboard,
  LogOut,
  Package,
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
  createdAt: string;
};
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

const taka = (value: number) => formatTakaLocale(value, "bn");
const num = (value: number) => toBanglaDigits(String(value));
const date = (iso: string | null) => (iso ? formatFullDate(iso, "bn") : "—");

const accessLabel: Record<Access, string> = { active: "চালু", grace: "গ্রেস পিরিয়ড", locked: "বন্ধ / বকেয়া", suspended: "সাসপেন্ড" };
const accessTone: Record<Access, string> = {
  active: "bg-[#10B981]/15 text-[#34D399]",
  grace: "bg-[#F59E0B]/15 text-[#FCD34D]",
  locked: "bg-[#EF4444]/15 text-[#FCA5A5]",
  suspended: "bg-white/10 text-white/70",
};

const tabs = [
  { id: "overview", label: "ওভারভিউ", icon: LayoutDashboard, group: "business", subtitle: "সব দোকান, আয় আর অপেক্ষায় থাকা কাজ এক নজরে" },
  { id: "stores", label: "দোকান", icon: Store, group: "business", subtitle: "দোকান যোগ করুন, প্যাকেজ ও মেয়াদ সেট করুন, ড্যাশবোর্ডে ঢুকুন" },
  { id: "payments", label: "পেমেন্ট", icon: CreditCard, group: "business", subtitle: "bKash/Nagad TrxID যাচাই করে অনুমোদন দিন" },
  { id: "plans", label: "প্যাকেজ", icon: Package, group: "business", subtitle: "মাসিক প্যাকেজের নাম, দাম আর বিবরণ" },
  { id: "audit", label: "অডিট লগ", icon: ScrollText, group: "system", subtitle: "কে কখন কী করেছে, সব রেকর্ড" },
  { id: "settings", label: "সেটিংস", icon: Settings, group: "system", subtitle: "পেমেন্ট নম্বর, পাসওয়ার্ড আর 2-ধাপের যাচাই" },
] as const;
type TabId = (typeof tabs)[number]["id"];
const groups = [
  { id: "business", label: "ব্যবসা" },
  { id: "system", label: "সিস্টেম" },
] as const;

function AdminBrand({ compact = false }: { compact?: boolean }) {
  return (
    <span className="flex min-w-0 items-center gap-2">
      <LogoMark className={`shrink-0 ${compact ? "h-8 w-8" : "h-9 w-9"}`} tone="light" />
      <span className="min-w-0">
        <span className="block truncate font-numeric text-sm font-semibold tracking-tight">SalesRescue.com</span>
        <span className="mt-0.5 block font-numeric text-[10px] font-semibold tracking-[0.18em] text-[#FBBF24]">SUPER · ADMIN</span>
      </span>
    </span>
  );
}

export function AdminApp({ email }: { email: string }) {
  const [tab, setTab] = useState<TabId>("overview");
  const [pendingCount, setPendingCount] = useState(0);
  const [loggingOut, setLoggingOut] = useState(false);
  const current = tabs.find((item) => item.id === tab) ?? tabs[0];

  async function logout() {
    setLoggingOut(true);
    await api("/api/super-admin/logout", { method: "POST" }).catch(() => undefined);
    window.location.reload();
  }

  function badge(id: TabId) {
    return id === "payments" && pendingCount > 0 ? pendingCount : 0;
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
              <span className="block truncate text-sm font-semibold text-white">মূল অ্যাডমিন</span>
              <span className="block truncate text-[11px] text-[#94A3B8]">{email}</span>
            </span>
          </div>
          <span className="mt-3 inline-flex items-center gap-1 rounded-full border border-[#10B981]/30 bg-[#10B981]/10 px-2.5 py-1 text-[11px] font-semibold text-[#6EE7B7]">
            <ShieldCheck className="h-3 w-3" aria-hidden="true" />
            2FA চালু
          </span>
        </div>
        <nav className="mt-2 px-3 pb-3" aria-label="অ্যাডমিন মেনু">
          {groups.map((group) => (
            <div key={group.id}>
              <p className="px-3 pt-4 pb-1 text-[11px] font-semibold text-white/35">{group.label}</p>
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
                        <span className="min-w-0 flex-1">{item.label}</span>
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
          <a href="/" target="_blank" rel="noreferrer" className="flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-medium text-white/70 hover:bg-white/5">
            <House className="h-4 w-4 shrink-0 text-[#34D399]" aria-hidden="true" />
            হোমপেজ
          </a>
          <button
            type="button"
            className="flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-left text-sm font-semibold text-white/70 hover:bg-white/5 disabled:opacity-60"
            onClick={() => void logout()}
            disabled={loggingOut}
          >
            <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
            {loggingOut ? "বের হচ্ছি…" : "লগআউট"}
          </button>
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        <div className="sticky top-0 z-40 border-b border-white/10 bg-[#080C0B]/95 backdrop-blur lg:hidden">
          <div className="flex items-center gap-2 px-4 py-2.5">
            <AdminBrand compact />
            <button
              type="button"
              className="ml-auto inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-white/5 text-white/70 disabled:opacity-60"
              onClick={() => void logout()}
              disabled={loggingOut}
              aria-label="লগআউট"
              title="লগআউট"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
          <nav className="flex gap-2 overflow-x-auto px-4 pb-3" aria-label="অ্যাডমিন মেনু">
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
                  {item.label}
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
            <span className="text-white/80">{current.label}</span>
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-white">{current.label}</h1>
          <p className="mt-1 text-sm leading-6 text-[#94A3B8]">{current.subtitle}</p>
        </div>
        <div className="mx-auto w-full max-w-6xl px-4 py-4 sm:px-6 lg:px-8">
          {tab === "overview" ? <OverviewPanel onPending={setPendingCount} onGo={setTab} /> : null}
          {tab === "stores" ? <StoresPanel /> : null}
          {tab === "payments" ? <PaymentsPanel onPending={setPendingCount} /> : null}
          {tab === "plans" ? <PlansPanel /> : null}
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
  return <p className={`text-sm ${error ? "text-[#FCA5A5]" : "text-[#94A3B8]"}`}>{error || "লোড হচ্ছে…"}</p>;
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
  const { data, error, reload } = useLoad<{ overview: Overview; pending: Payment[]; demoRequests: DemoRequest[] }>("/api/super-admin/overview");
  useEffect(() => {
    if (data) onPending(data.overview.pendingPayments);
  }, [data, onPending]);
  if (!data) return <Loading error={error} />;
  const o = data.overview;
  return (
    <div className="grid gap-4">
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="মোট দোকান" value={num(o.stores)} note={`চালু ${num(o.active)} · গ্রেস ${num(o.grace)} · বন্ধ ${num(o.locked)}`} />
        <Stat label="মাসিক আয় (চালু দোকান)" value={taka(o.monthlyRevenue)} tone="text-[#34D399]" />
        <Stat label="গত ৩০ দিনে আদায়" value={taka(o.collected30d)} />
        <Stat
          label="যাচাই বাকি পেমেন্ট"
          value={num(o.pendingPayments)}
          note={o.pendingAmount > 0 ? taka(o.pendingAmount) : undefined}
          tone={o.pendingPayments > 0 ? "text-[#FCD34D]" : "text-white"}
        />
        <Stat label="সব দোকানে লিড (৩০ দিন)" value={num(o.leads30d)} />
        <Stat label="উদ্ধার করা বিক্রি (৩০ দিন)" value={taka(o.recoveredValue30d)} />
        <Stat label="ডেমো অনুরোধ (৭ দিন)" value={num(o.demoRequests7d)} />
        <Stat label="সাসপেন্ড" value={num(o.suspended)} />
      </section>

      {data.pending.length > 0 ? (
        <section className={`${panel} p-4 sm:p-5`}>
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-sm font-semibold">যাচাই বাকি পেমেন্ট</h2>
            <button type="button" className="text-sm font-semibold text-emerald" onClick={() => onGo("payments")}>
              সব দেখুন
            </button>
          </div>
          <PaymentList payments={data.pending} onChanged={reload} />
        </section>
      ) : null}

      <section className={`${panel} p-4 sm:p-5`}>
        <h2 className="text-sm font-semibold">ফ্রি ডেমো অনুরোধ</h2>
        {data.demoRequests.length === 0 ? (
          <p className="mt-3 text-sm text-[#94A3B8]">এখনো কোনো অনুরোধ নেই।</p>
        ) : (
          <ul className="mt-3 grid gap-2">
            {data.demoRequests.map((item) => (
              <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[0.06] p-3 text-sm">
                <span className="min-w-0">
                  <span className="font-semibold">{item.name}</span>
                  <span className="text-[#94A3B8]">
                    {" "}· {item.storeLink} · দিনে {num(item.dailyOrders)} অর্ডার · {date(item.createdAt)}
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
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  async function review(id: string, action: "approve" | "reject") {
    let note: string | null = null;
    if (action === "reject") {
      note = window.prompt("বাতিলের কারণ (দোকান মালিক দেখবেন):", "TrxID মেলেনি");
      if (note === null) return;
    }
    setBusy(id);
    setError("");
    try {
      await api(`/api/super-admin/payments/${id}`, { method: "PATCH", body: JSON.stringify({ action, note }) });
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "হয়নি।");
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
                {" "}· <span className="font-numeric text-white">{taka(item.amount)}</span> · {item.planName ?? ""} · {num(item.months)} মাস ·{" "}
                {item.method === "bkash" ? "bKash" : "Nagad"} · TrxID <span className="font-numeric text-white">{item.trxId}</span> · প্রেরক{" "}
                <span className="font-numeric">{item.senderPhone}</span> · {date(item.createdAt)}
              </span>
              {item.note ? <span className="block text-xs text-[#94A3B8]">নোট: {item.note}</span> : null}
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
                  অনুমোদন
                </button>
                <button
                  type="button"
                  disabled={busy === item.id}
                  onClick={() => void review(item.id, "reject")}
                  className="inline-flex min-h-9 items-center gap-1 rounded-full border border-[#EF4444]/40 px-3 font-semibold text-[#FCA5A5]"
                >
                  <XCircle className="h-4 w-4" aria-hidden="true" />
                  বাতিল
                </button>
              </span>
            ) : (
              <span className={`shrink-0 font-semibold ${item.status === "approved" ? "text-[#34D399]" : "text-[#FCA5A5]"}`}>
                {item.status === "approved" ? "অনুমোদিত" : "বাতিল"}
              </span>
            )}
          </li>
        ))}
      </ul>
    </>
  );
}

function PaymentsPanel({ onPending }: { onPending: (n: number) => void }) {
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
            ["pending", "যাচাই বাকি"],
            ["approved", "অনুমোদিত"],
            ["rejected", "বাতিল"],
            ["", "সব"],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value || "all"}
            type="button"
            onClick={() => setStatus(value)}
            className={`min-h-9 rounded-full px-3 text-sm font-semibold ${status === value ? "bg-white text-[#041510]" : "bg-white/5 text-white/80"}`}
          >
            {label}
          </button>
        ))}
      </div>
      {!data ? (
        <div className="mt-3">
          <Loading error={error} />
        </div>
      ) : data.payments.length === 0 ? (
        <p className="mt-3 text-sm text-[#94A3B8]">কোনো পেমেন্ট নেই।</p>
      ) : (
        <PaymentList payments={data.payments} onChanged={reload} />
      )}
    </section>
  );
}

function StoresPanel() {
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState("");
  const { data, error, reload } = useLoad<{ stores: StoreRow[]; plans: Plan[] }>(`/api/super-admin/stores?q=${encodeURIComponent(search)}`);
  const [editing, setEditing] = useState<StoreRow | null>(null);
  const [creating, setCreating] = useState(false);
  const [notice, setNotice] = useState("");

  async function loginAs(store: StoreRow) {
    const reason = window.prompt(`"${store.name}" দোকানের ড্যাশবোর্ডে কেন ঢুকছেন? (অডিট লগে থাকবে)`, "সাপোর্ট");
    if (reason === null) return;
    try {
      await api(`/api/super-admin/stores/${store.id}/login-as`, { method: "POST", body: JSON.stringify({ reason }) });
      window.open("/dashboard", "_blank", "noopener");
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "খোলা যায়নি।");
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
          <input className={`${darkField} pl-9`} placeholder="নাম, ইমেইল, ফোন বা ওয়েবসাইট" value={query} onChange={(event) => setQuery(event.target.value)} />
        </form>
        <button type="button" className="glow-btn gap-1.5" onClick={() => setCreating(true)}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          নতুন দোকান যোগ করুন
        </button>
      </div>
      {notice ? <p className="text-sm text-[#34D399]">{notice}</p> : null}
      {!data ? (
        <Loading error={error} />
      ) : data.stores.length === 0 ? (
        <p className="text-sm text-[#94A3B8]">কোনো দোকান পাওয়া যায়নি।</p>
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
                  {accessLabel[store.access]}
                </span>
              </div>
              <p className="text-sm text-[#94A3B8]">
                প্যাকেজ: <span className="text-white">{store.planName ?? "নেই"}</span>
                {store.planName ? ` (${taka(store.planPrice)}/মাস)` : ""} · মেয়াদ: <span className="text-white">{date(store.paidUntil)}</span> · ৩০ দিনে লিড{" "}
                {num(store.leads30d)}, উদ্ধার {num(store.recovered30d)}
                {store.pendingPayments > 0 ? <span className="text-[#FCD34D]"> · যাচাই বাকি পেমেন্ট {num(store.pendingPayments)}</span> : null}
              </p>
              {store.adminNote ? <p className="text-xs text-[#94A3B8]">নোট: {store.adminNote}</p> : null}
              <div className="flex flex-wrap gap-2">
                <button type="button" className="min-h-9 rounded-full bg-white/10 px-3 text-sm font-semibold" onClick={() => setEditing(store)}>
                  এডিট / প্যাকেজ
                </button>
                <button type="button" className="inline-flex min-h-9 items-center gap-1 rounded-full bg-white/10 px-3 text-sm font-semibold" onClick={() => void loginAs(store)}>
                  দোকানের ড্যাশবোর্ড খুলুন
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

function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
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
          <button type="button" onClick={onClose} aria-label="বন্ধ করুন" className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/10">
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
        onSaved(`${form.storeName} আপডেট হয়েছে।`);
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
        onSaved(`${form.storeName} যোগ হয়েছে। মালিককে লগইনের ইমেইল আর পাসওয়ার্ড পাঠিয়ে দিন।`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "সেভ হয়নি।");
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
    <Modal title={editing ? `${store?.name} এডিট` : "নতুন দোকান যোগ করুন"} onClose={onClose}>
      <form className="grid gap-3" onSubmit={(event) => void onSubmit(event)}>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="দোকানের নাম">
            <input className={darkField} value={form.storeName} onChange={(event) => set("storeName", event.target.value)} required />
          </Field>
          <Field label="মালিকের নাম">
            <input className={darkField} value={form.ownerName} onChange={(event) => set("ownerName", event.target.value)} required />
          </Field>
          <Field label="লগইন ইমেইল">
            <input className={darkField} type="email" value={form.email} onChange={(event) => set("email", event.target.value)} required />
          </Field>
          <Field label="ফোন">
            <input className={darkField} inputMode="tel" value={form.phone} onChange={(event) => set("phone", event.target.value)} />
          </Field>
        </div>
        <Field label="ওয়েবসাইট">
          <input className={darkField} placeholder="https://shop.com" value={form.websiteUrl} onChange={(event) => set("websiteUrl", event.target.value)} />
        </Field>
        <div className="grid gap-3 sm:grid-cols-2">
          {!editing ? (
            <Field label="প্ল্যাটফর্ম">
              <select className={darkField} value={form.platform} onChange={(event) => set("platform", event.target.value)}>
                <option value="woocommerce">WooCommerce</option>
                <option value="shopify">Shopify</option>
                <option value="facebook">Facebook পেজ</option>
                <option value="custom">কাস্টম ওয়েবসাইট</option>
              </select>
            </Field>
          ) : null}
          <Field label="মাসিক প্যাকেজ">
            <select className={darkField} value={form.planId} onChange={(event) => set("planId", event.target.value)}>
              <option value="">প্যাকেজ নেই</option>
              {plans.map((plan) => (
                <option key={plan.id} value={plan.id}>
                  {plan.name} — {taka(plan.priceMonthly)}/মাস{plan.isActive ? "" : " (বন্ধ)"}
                </option>
              ))}
            </select>
          </Field>
        </div>

        {editing ? (
          <div className="grid gap-3 rounded-2xl border border-white/10 p-3 sm:grid-cols-2">
            <Field label="মেয়াদ শেষের তারিখ">
              <input className={darkField} type="date" value={form.paidUntil} onChange={(event) => set("paidUntil", event.target.value)} disabled={form.extendMonths > 0} />
            </Field>
            <Field label="অথবা মেয়াদ বাড়ান" hint="ক্যাশে টাকা পেলে এখান থেকে মাস যোগ করুন">
              <select className={darkField} value={form.extendMonths} onChange={(event) => set("extendMonths", Number(event.target.value))}>
                {[0, 1, 2, 3, 6, 12].map((value) => (
                  <option key={value} value={value}>
                    {value === 0 ? "বাড়াব না" : `+${num(value)} মাস`}
                  </option>
                ))}
              </select>
            </Field>
            <label className="flex items-center gap-2 text-sm sm:col-span-2">
              <input type="checkbox" className="h-4 w-4 accent-[#EF4444]" checked={form.suspended} onChange={(event) => set("suspended", event.target.checked)} />
              দোকান সাসপেন্ড করুন (লগইন থাকবে, সব ফিচার বন্ধ, সব ডিভাইস থেকে লগআউট)
            </label>
          </div>
        ) : (
          <Field label="ফ্রি / আগাম পরিশোধিত মাস" hint="০ দিলে দোকান পেমেন্ট না করা পর্যন্ত ফিচার বন্ধ থাকবে">
            <select className={darkField} value={form.freeMonths} onChange={(event) => set("freeMonths", Number(event.target.value))}>
              {[0, 1, 2, 3, 6, 12].map((value) => (
                <option key={value} value={value}>
                  {num(value)} মাস
                </option>
              ))}
            </select>
          </Field>
        )}

        <Field label={editing ? "নতুন পাসওয়ার্ড (খালি রাখলে বদলাবে না)" : "লগইন পাসওয়ার্ড"}>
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
              বানিয়ে দিন
            </button>
          </div>
        </Field>
        {editing ? (
          <Field label="অ্যাডমিন নোট (শুধু আপনি দেখবেন)">
            <textarea className={`${darkField} min-h-20 py-2`} value={form.adminNote} onChange={(event) => set("adminNote", event.target.value)} />
          </Field>
        ) : null}
        {error ? (
          <p role="alert" className="text-sm text-[#FCA5A5]">
            {error}
          </p>
        ) : null}
        <button type="submit" className="glow-btn w-full" disabled={pending}>
          {pending ? "সেভ হচ্ছে…" : editing ? "সেভ করুন" : "দোকান যোগ করুন"}
        </button>
      </form>
    </Modal>
  );
}

function PlansPanel() {
  const { data, error, reload } = useLoad<{ plans: Plan[] }>("/api/super-admin/plans");
  const [editing, setEditing] = useState<Plan | "new" | null>(null);
  if (!data) return <Loading error={error} />;
  return (
    <div className="grid gap-3">
      <div className="flex justify-end">
        <button type="button" className="glow-btn gap-1.5" onClick={() => setEditing("new")}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          নতুন প্যাকেজ
        </button>
      </div>
      <ul className="grid gap-3 sm:grid-cols-2">
        {data.plans.map((plan) => (
          <li key={plan.id} className={`${panel} grid gap-2 p-4`}>
            <div className="flex items-start justify-between gap-2">
              <p className="font-semibold">
                {plan.name}
                {plan.isPopular ? <span className="ml-2 rounded-full bg-[#10B981] px-2 py-0.5 text-[11px] font-bold text-[#04130D]">জনপ্রিয়</span> : null}
              </p>
              <span
                className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${plan.isTrial ? "bg-[#38BDF8]/15 text-[#7DD3FC]" : plan.isActive ? "bg-[#10B981]/15 text-[#34D399]" : "bg-white/10 text-white/60"}`}
              >
                {plan.isTrial ? "ট্রায়াল (সাইনআপে নিজে থেকে)" : plan.isActive ? "চালু" : "বন্ধ"}
              </span>
            </div>
            <p className="font-numeric text-xl font-semibold">
              {plan.isTrial ? "ফ্রি" : taka(plan.priceMonthly)}
              {plan.isTrial ? null : <span className="text-sm font-normal text-[#94A3B8]"> / মাস</span>}
            </p>
            <ul className="grid gap-0.5 text-xs leading-5 text-[#CBD5E1]">
              <li>• {leadLimitText(plan, true, plan.isTrial)}</li>
              <li>• {courierLimitText(plan, true)}</li>
              {FEATURE_ORDER.map((feature) => (
                <li key={feature} className={plan.features.includes(feature) ? "" : "text-[#64748B] line-through"}>
                  • {FEATURE_LABELS[feature].bn}
                </li>
              ))}
            </ul>
            {plan.description ? <p className="text-sm text-[#94A3B8]">{plan.description}</p> : null}
            <button type="button" className="justify-self-start text-sm font-semibold text-emerald" onClick={() => setEditing(plan)}>
              এডিট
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
    </div>
  );
}

function PlanForm({ plan, onClose, onSaved }: { plan: Plan | null; onClose: () => void; onSaved: () => void }) {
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
      setError(err instanceof Error ? err.message : "সেভ হয়নি।");
      setPending(false);
    }
  }
  return (
    <Modal title={plan ? "প্যাকেজ এডিট" : "নতুন প্যাকেজ"} onClose={onClose}>
      <form className="grid gap-3" onSubmit={(event) => void onSubmit(event)}>
        <Field label="নাম">
          <input className={darkField} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} required />
        </Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="মাসিক দাম (৳)">
            <input className={darkField} inputMode="numeric" value={form.priceMonthly} onChange={(event) => setForm({ ...form, priceMonthly: Number(event.target.value) || 0 })} />
          </Field>
          <Field label="ক্রম (ছোট সংখ্যা আগে)">
            <input className={darkField} inputMode="numeric" value={form.sortOrder} onChange={(event) => setForm({ ...form, sortOrder: Number(event.target.value) || 0 })} />
          </Field>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label={trial ? "ট্রায়ালে মোট লিড (খালি = আনলিমিটেড)" : "মাসে লিড সীমা (খালি = আনলিমিটেড)"}>
            <input className={darkField} inputMode="numeric" value={form.leadLimit} onChange={(event) => setForm({ ...form, leadLimit: event.target.value.replace(/[^0-9]/g, "") })} />
          </Field>
          <Field label="দিনে কুরিয়ার চেক">
            <input className={darkField} inputMode="numeric" value={form.courierChecksDay} onChange={(event) => setForm({ ...form, courierChecksDay: Number(event.target.value) || 0 })} />
          </Field>
        </div>
        <fieldset className="grid gap-2">
          <legend className="mb-1 text-sm font-medium text-white/80">ফিচার</legend>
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
              {FEATURE_LABELS[feature].bn}
            </label>
          ))}
        </fieldset>
        <Field label="বিবরণ (দোকান মালিক দেখবেন)">
          <textarea className={`${darkField} min-h-20 py-2`} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} />
        </Field>
        {trial ? (
          <p className="text-sm text-[#94A3B8]">নতুন দোকান নিজে সাইনআপ করলে এই প্যাকেজ ১৪ দিনের জন্য নিজে থেকে পায়। এটা কেনা যায় না।</p>
        ) : (
          <>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" className="h-4 w-4 accent-[#10B981]" checked={form.isActive} onChange={(event) => setForm({ ...form, isActive: event.target.checked })} />
              দোকানগুলো এই প্যাকেজ কিনতে পারবে
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" className="h-4 w-4 accent-[#10B981]" checked={form.isPopular} onChange={(event) => setForm({ ...form, isPopular: event.target.checked })} />
              &ldquo;সবচেয়ে জনপ্রিয়&rdquo; ব্যাজ দেখাও
            </label>
          </>
        )}
        {error ? <p className="text-sm text-[#FCA5A5]">{error}</p> : null}
        <button type="submit" className="glow-btn w-full" disabled={pending}>
          {pending ? "সেভ হচ্ছে…" : "সেভ করুন"}
        </button>
      </form>
    </Modal>
  );
}

function SettingsPanel({ email }: { email: string }) {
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
      setNotice("সেভ হয়েছে। দোকানগুলো এখন এই নম্বরে টাকা পাঠাতে পারবে।");
    } catch (err) {
      setFail(err instanceof Error ? err.message : "সেভ হয়নি।");
    }
  }

  async function changePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPwNotice("");
    setPwFail("");
    try {
      await api("/api/super-admin/password", { method: "POST", body: JSON.stringify(pw) });
      setPw({ current: "", next: "" });
      setPwNotice("পাসওয়ার্ড বদলানো হয়েছে।");
    } catch (err) {
      setPwFail(err instanceof Error ? err.message : "হয়নি।");
    }
  }

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <form className={`${panel} grid gap-3 p-5`} onSubmit={(event) => void savePayment(event)}>
        <h2 className="font-semibold">পেমেন্ট নেওয়ার নম্বর</h2>
        <p className="text-sm text-[#94A3B8]">দোকান মালিকরা বিল ও প্যাকেজ পেজে এই নম্বর দেখে Send Money করবেন।</p>
        <Field label="bKash নম্বর">
          <input className={darkField} inputMode="tel" value={current.bkashNumber} onChange={(event) => setPayment({ ...current, bkashNumber: event.target.value })} />
        </Field>
        <Field label="Nagad নম্বর">
          <input className={darkField} inputMode="tel" value={current.nagadNumber} onChange={(event) => setPayment({ ...current, nagadNumber: event.target.value })} />
        </Field>
        <Field label="নির্দেশনা (ঐচ্ছিক)">
          <textarea
            className={`${darkField} min-h-20 py-2`}
            placeholder="যেমন: রেফারেন্সে দোকানের নাম লিখুন"
            value={current.instructions}
            onChange={(event) => setPayment({ ...current, instructions: event.target.value })}
          />
        </Field>
        {notice ? <p className="text-sm text-[#34D399]">{notice}</p> : null}
        {fail ? <p className="text-sm text-[#FCA5A5]">{fail}</p> : null}
        <button type="submit" className="glow-btn">
          সেভ করুন
        </button>
      </form>
      <form className={`${panel} grid content-start gap-3 p-5`} onSubmit={(event) => void changePassword(event)}>
        <h2 className="font-semibold">অ্যাডমিন পাসওয়ার্ড</h2>
        <p className="text-sm text-[#94A3B8]">{email}</p>
        <Field label="বর্তমান পাসওয়ার্ড">
          <input className={darkField} type="password" autoComplete="current-password" value={pw.current} onChange={(event) => setPw({ ...pw, current: event.target.value })} required />
        </Field>
        <Field label="নতুন পাসওয়ার্ড (অন্তত ১০ অক্ষর)">
          <input className={darkField} type="password" autoComplete="new-password" minLength={10} value={pw.next} onChange={(event) => setPw({ ...pw, next: event.target.value })} required />
        </Field>
        {pwNotice ? <p className="text-sm text-[#34D399]">{pwNotice}</p> : null}
        {pwFail ? <p className="text-sm text-[#FCA5A5]">{pwFail}</p> : null}
        <button type="submit" className="glow-btn">
          পাসওয়ার্ড বদলান
        </button>
      </form>
      <TwoFactorCard />
    </div>
  );
}

function TwoFactorCard() {
  const { data, reload } = useLoad<{ left: number }>("/api/super-admin/recovery-codes");
  const devices = useLoad<{ devices: { id: string; userAgent: string; createdAt: string; lastUsedAt: string | null }[] }>("/api/super-admin/devices");
  const [deviceNote, setDeviceNote] = useState("");

  async function forgetDevices() {
    if (!window.confirm("সব মনে রাখা ডিভাইস ভুলে যাবে? প্রতিটাতে পরের লগইনে আবার কোড লাগবে।")) return;
    await api("/api/super-admin/devices", { method: "DELETE" });
    setDeviceNote("সব ডিভাইস ভুলে যাওয়া হয়েছে।");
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
      setFail(err instanceof Error ? err.message : "হয়নি।");
    }
  }

  if (codes) {
    return (
      <div className={`${panel} p-5 lg:col-span-2`}>
        <RecoveryCodes
          codes={codes}
          continueLabel="ঠিক আছে"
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
        2-ধাপের যাচাই (চালু আছে)
      </h2>
      <p className="text-sm leading-6 text-[#94A3B8]">
        নতুন ডিভাইসে লগইনে পাসওয়ার্ডের সাথে Authenticator অ্যাপের কোড লাগে। “মনে রাখুন” দেওয়া ডিভাইসে ৩০ দিন শুধু পাসওয়ার্ডেই ঢোকা যায়। ৩০ মিনিট কিছু না করলে নিজে থেকে লগআউট হয়।
        {left !== null ? ` রিকভারি কোড বাকি: ${num(left)}টা।` : ""}
        {left !== null && left <= 2 ? " নতুন কোড বানিয়ে নিন।" : ""}
      </p>
      <div className="flex flex-col gap-2 sm:flex-row">
        <input
          className={`${darkField} sm:max-w-48`}
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          placeholder="অ্যাপের ৬ সংখ্যার কোড"
          value={code}
          onChange={(event) => setCode(event.target.value.replace(/\D/g, ""))}
          aria-label="Authenticator কোড"
        />
        <button type="submit" className="rounded-full border border-white/15 px-4 py-2 text-sm font-semibold hover:bg-white/5" disabled={code.length !== 6}>
          নতুন রিকভারি কোড বানান
        </button>
      </div>
      {fail ? <p className="text-sm text-[#FCA5A5]">{fail}</p> : null}
      <div className="mt-2 grid gap-2 border-t border-white/10 pt-4">
        <p className="text-sm font-semibold">মনে রাখা ডিভাইস ({num(devices.data?.devices.length ?? 0)}টা)</p>
        {(devices.data?.devices ?? []).map((device) => (
          <p key={device.id} className="text-xs text-[#94A3B8]">
            {deviceName(device.userAgent)} · যোগ হয়েছে {formatFullDate(device.createdAt, "bn")}
          </p>
        ))}
        {devices.data?.devices.length ? (
          <button type="button" className="justify-self-start rounded-full border border-[#EF4444]/40 px-4 py-2 text-sm text-[#FCA5A5] hover:bg-[#EF4444]/10" onClick={() => void forgetDevices()}>
            সব ডিভাইস ভুলে যান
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

const auditLabels: Record<string, string> = {
  "admin.login": "অ্যাডমিন লগইন",
  "admin.login_recovery_code": "রিকভারি কোডে লগইন",
  "admin.login_failed": "ভুল পাসওয়ার্ডে লগইনের চেষ্টা",
  "admin.mfa_failed": "ভুল 2FA কোড",
  "admin.mfa_enabled": "2FA চালু",
  "admin.login_trusted_device": "মনে রাখা ডিভাইস থেকে লগইন",
  "admin.device_trusted": "ডিভাইস ৩০ দিনের জন্য মনে রাখা",
  "admin.devices_forgotten": "সব ডিভাইস ভুলে যাওয়া",
  "admin.mfa_reset": "2FA রিসেট (স্ক্রিপ্ট দিয়ে)",
  "admin.recovery_codes_reset": "নতুন রিকভারি কোড",
  "admin.password_changed": "অ্যাডমিন পাসওয়ার্ড বদল",
  "admin.logout": "লগআউট",
  "store.create": "দোকান যোগ",
  "store.update": "দোকানের তথ্য বদল",
  "store.suspend": "দোকান সাসপেন্ড",
  "store.activate": "দোকান চালু",
  "store.login_as": "দোকানে ঢোকা (Login as Shop)",
  "payment.approve": "পেমেন্ট অনুমোদন",
  "payment.reject": "পেমেন্ট বাতিল",
  "plan.create": "প্যাকেজ তৈরি",
  "plan.update": "প্যাকেজ বদল",
  "settings.payment_update": "পেমেন্ট নম্বর বদল",
};

const auditFilters = [
  { id: "", label: "সব" },
  { id: "admin.", label: "লগইন ও নিরাপত্তা" },
  { id: "store.", label: "দোকান" },
  { id: "payment.", label: "পেমেন্ট" },
  { id: "plan.", label: "প্যাকেজ" },
] as const;

function detailText(details: Record<string, unknown>): string {
  return Object.entries(details)
    .filter(([, value]) => value !== null && value !== "" && value !== undefined)
    .map(([key, value]) => `${key}: ${typeof value === "object" ? JSON.stringify(value) : String(value)}`)
    .join(" · ");
}

function AuditPanel() {
  const [filter, setFilter] = useState("");
  const { data, error } = useLoad<{ logs: AuditLog[] }>(`/api/super-admin/audit${filter ? `?action=${filter}` : ""}`);
  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap gap-2" role="group" aria-label="অডিট লগ ফিল্টার">
        {auditFilters.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setFilter(item.id)}
            aria-pressed={filter === item.id}
            className={`rounded-full px-3 py-1.5 text-sm ${filter === item.id ? "bg-white text-[#080C0B]" : "bg-white/5 text-white/80 hover:bg-white/10"}`}
          >
            {item.label}
          </button>
        ))}
      </div>
      {!data ? (
        <Loading error={error} />
      ) : data.logs.length === 0 ? (
        <p className="text-sm text-[#94A3B8]">এখনো কিছু নেই।</p>
      ) : (
        <ol className={`${panel} divide-y divide-white/5`}>
          {data.logs.map((log) => {
            const warn = log.action.endsWith("_failed") || log.action === "store.suspend";
            const details = detailText(log.details);
            return (
              <li key={log.id} className="grid gap-1 px-4 py-3 sm:grid-cols-[10rem_1fr] sm:gap-4">
                <time className="text-xs text-[#94A3B8]" dateTime={log.createdAt}>
                  {formatFullDate(log.createdAt, "bn")}
                  <br />
                  {new Date(log.createdAt).toLocaleTimeString("bn-BD", { timeZone: "Asia/Dhaka", hour: "numeric", minute: "2-digit" })}
                </time>
                <div className="min-w-0">
                  <p className={`text-sm font-semibold ${warn ? "text-[#FCA5A5]" : "text-white"}`}>
                    {auditLabels[log.action] ?? log.action}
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
