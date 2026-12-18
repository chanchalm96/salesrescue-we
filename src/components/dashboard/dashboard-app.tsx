"use client";

import { ConnectionsTab } from "@/components/dashboard/connections-tab";
import { LeadsTab } from "@/components/dashboard/leads-tab";
import { OverviewTab, type OverviewPayload } from "@/components/dashboard/overview-tab";
import { RiskTab } from "@/components/dashboard/risk-tab";
import { SettingsTab } from "@/components/dashboard/settings-tab";
import { LogoMark } from "@/components/logo";
import { api } from "@/lib/api-client";
import type { SessionStore } from "@/lib/view-types";
import { Cable, ClipboardList, ExternalLink, House, LayoutDashboard, LogOut, Plus, Settings, Shield } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

const tabs = [
  { id: "overview", label: "ওভারভিউ", icon: LayoutDashboard, group: "হোম" },
  { id: "leads", label: "লিড ও অর্ডার", icon: ClipboardList, group: "রিকভারি" },
  { id: "risk", label: "রিস্ক গার্ড ও ব্ল্যাকলিস্ট", icon: Shield, group: "রিকভারি" },
  { id: "connections", label: "কানেকশন হাব", icon: Cable, group: "সিস্টেম" },
  { id: "settings", label: "সেটিংস", icon: Settings, group: "সিস্টেম" },
] as const;

type TabId = (typeof tabs)[number]["id"];
type SettingsFocus = "cod" | "telegram";

const groups = ["হোম", "রিকভারি", "সিস্টেম"] as const;

const platformLabel: Record<string, string> = {
  woocommerce: "WooCommerce",
  shopify: "Shopify",
  custom: "কাস্টম ওয়েবসাইট",
  facebook: "Facebook পেজ",
};

const pageCopy: Record<TabId, { title: string; subtitle: string }> = {
  overview: { title: "ওভারভিউ", subtitle: "আসল স্টোর হিসাব — খালি থাকলে সংখ্যা ০" },
  leads: { title: "লিড ও অর্ডার", subtitle: "অসম্পূর্ণ লিড, উদ্ধার ও কনফার্ম করা অর্ডার" },
  risk: { title: "রিস্ক গার্ড ও ব্ল্যাকলিস্ট", subtitle: "রেশিও না থাকলে আনভেরিফায়েড। নকল স্কোর নেই" },
  connections: { title: "কানেকশন হাব", subtitle: "স্নিপেট, ফেসবুক অর্ডার লিংক ও ওয়েবহুক" },
  settings: { title: "সেটিংস", subtitle: "স্টোর, আংশিক COD, কুরিয়ার, SMS ও টেলিগ্রাম" },
};

function platformName(platform: string): string {
  return platformLabel[platform] ?? platform;
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const first = parts[0] ?? "স";
  if (parts.length > 1 && /^[A-Za-z]/.test(first)) return `${first[0] ?? ""}${parts[1]?.[0] ?? ""}`.toUpperCase();
  return first.slice(0, 1);
}

export function DashboardApp({ store }: { store: SessionStore }) {
  const [tab, setTab] = useState<TabId>("overview");
  const [loggingOut, setLoggingOut] = useState(false);
  const [leadOpen, setLeadOpen] = useState(false);
  const [settingsFocus, setSettingsFocus] = useState<SettingsFocus | null>(null);
  const [settingsJump, setSettingsJump] = useState(0);
  const [overview, setOverview] = useState<OverviewPayload | null>(null);
  const [overviewError, setOverviewError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);
  const router = useRouter();
  const copy = pageCopy[tab];
  const orderHref = `/order/${store.slug}`;

  useEffect(() => {
    const controller = new AbortController();
    api<OverviewPayload>("/api/dashboard/overview", { signal: controller.signal })
      .then((payload) => {
        setOverview(payload);
        setOverviewError("");
      })
      .catch((caught: unknown) => {
        if (controller.signal.aborted) return;
        setOverviewError(caught instanceof Error ? caught.message : "ডেটা লোড করা যায়নি।");
      });
    return () => controller.abort();
  }, [refreshKey]);

  async function logout() {
    setLoggingOut(true);
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/");
    router.refresh();
  }

  function openTab(next: TabId) {
    setSettingsFocus(null);
    if (next !== "leads") setLeadOpen(false);
    setTab(next);
  }

  function openSettings(focus?: SettingsFocus) {
    if (focus) {
      setSettingsFocus(focus);
      setSettingsJump((value) => value + 1);
    } else {
      setSettingsFocus(null);
    }
    setTab("settings");
  }

  function openNewLead() {
    setSettingsFocus(null);
    setTab("leads");
    setLeadOpen(true);
  }

  const incomplete = overview?.all.incomplete ?? 0;
  const highRisk = overview?.all.highRisk ?? 0;

  return (
    <div className="min-h-screen bg-[#080C0B] text-white lg:flex">
      <aside className="sticky top-0 z-40 hidden h-screen w-64 shrink-0 flex-col overflow-y-auto border-r border-white/10 bg-[#0B100E] lg:flex">
        <Link href="/" className="flex items-center gap-2.5 px-4 pt-5">
          <LogoMark className="h-9 w-9 shrink-0" tone="light" />
          <span>
            <span className="block font-numeric text-sm font-semibold tracking-tight">SalesRescue.com</span>
            <span className="mt-0.5 block font-numeric text-[10px] font-semibold tracking-[0.18em] text-[#34D399]">PANEL · PRO</span>
          </span>
        </Link>
        <div className="mx-3 mt-5 rounded-2xl border border-white/10 bg-white/[0.03] p-3">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#10B981]/15 text-sm font-semibold text-[#34D399] ring-2 ring-[#10B981]">
              {initials(store.name)}
            </span>
            <span className="min-w-0">
              <span className="block truncate text-sm font-semibold text-white">{store.name}</span>
              <span className="block truncate text-[11px] text-[#94A3B8]">{store.email}</span>
            </span>
          </div>
          <span className="mt-3 inline-flex rounded-full border border-white/10 px-2.5 py-1 text-[11px] font-semibold text-white/80">
            {platformName(store.platform)}
          </span>
        </div>
        <nav className="mt-2 px-3 pb-3" aria-label="ড্যাশবোর্ড">
          {groups.map((group) => (
            <div key={group}>
              <p className="px-3 pt-4 pb-1 text-[11px] font-semibold text-white/35">{group}</p>
              <div className="grid gap-1">
                {tabs
                  .filter((item) => item.group === group)
                  .map((item) => (
                    <NavButton
                      key={item.id}
                      item={item}
                      selected={tab === item.id}
                      count={item.id === "leads" ? incomplete : item.id === "risk" ? highRisk : 0}
                      armed={Boolean(overview)}
                      onSelect={() => openTab(item.id)}
                    />
                  ))}
              </div>
            </div>
          ))}
        </nav>
        <div className="mt-auto grid gap-1 border-t border-white/10 p-3">
          <a href={orderHref} target="_blank" rel="noreferrer" className="flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-medium text-white/70 hover:bg-white/5">
            <ExternalLink className="h-4 w-4 shrink-0 text-[#34D399]" aria-hidden="true" />
            ফেসবুক অর্ডার পেজ
          </a>
          <Link href="/" className="flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-medium text-white/70 hover:bg-white/5">
            <House className="h-4 w-4 shrink-0 text-[#34D399]" aria-hidden="true" />
            হোমপেজ
          </Link>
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
        <div className="sticky top-0 z-40 border-b border-white/10 bg-[#080C0B]/95 backdrop-blur">
          <div className="border-b border-white/10 lg:hidden">
            <div className="flex h-14 items-center gap-2 px-4">
              <Link href="/" className="flex min-w-0 items-center gap-2">
                <LogoMark className="h-8 w-8 shrink-0" tone="light" />
                <span className="min-w-0">
                  <span className="block truncate font-numeric text-sm font-semibold">SalesRescue.com</span>
                  <span className="block font-numeric text-[10px] tracking-[0.16em] text-[#34D399]">PANEL · PRO</span>
                </span>
              </Link>
              <button
                type="button"
                className="ml-auto inline-flex min-h-10 shrink-0 items-center gap-1.5 text-sm font-semibold text-white/70 disabled:opacity-60"
                onClick={() => void logout()}
                disabled={loggingOut}
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                {loggingOut ? "বের হচ্ছি…" : "লগআউট"}
              </button>
            </div>
            <div className="flex gap-2 overflow-x-auto px-4 pb-3" role="tablist" aria-label="ড্যাশবোর্ড">
              {tabs.map((item) => {
                const selected = tab === item.id;
                const Icon = item.icon;
                const count = item.id === "leads" ? incomplete : item.id === "risk" ? highRisk : 0;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-2 text-sm font-semibold ${
                      selected ? "bg-[#10B981] text-[#041510] shadow-[0_0_18px_rgba(16,185,129,0.35)]" : "bg-white/5 text-white/75"
                    }`}
                    onClick={() => openTab(item.id)}
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                    {item.label}
                    {overview && count > 0 ? (
                      <span className={`rounded-full px-1.5 font-numeric text-[11px] ${item.id === "risk" ? "bg-[#EF4444] text-white" : "bg-[#F97316] text-white"}`}>
                        {count}
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          </div>
          <div className="mx-auto flex w-full max-w-6xl flex-wrap items-end justify-between gap-3 px-4 py-4 sm:px-6 lg:px-8">
            <div className="min-w-0">
              <p className="text-xs text-[#94A3B8]">
                <button type="button" className="hover:text-white" onClick={() => openTab("overview")}>
                  হোম
                </button>
                <span className="px-1.5 text-white/25">/</span>
                <span className="text-white/80">{copy.title}</span>
              </p>
              <h1 className="mt-1 text-2xl font-semibold tracking-tight text-white">{copy.title}</h1>
              <p className="mt-1 text-sm leading-6 text-[#94A3B8]">{copy.subtitle}</p>
            </div>
            <HeaderAction tab={tab} orderHref={orderHref} onConnections={() => openTab("connections")} onNewLead={openNewLead} />
          </div>
        </div>

        <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:px-8">
          {tab === "overview" ? (
            <OverviewTab
              store={store}
              data={overview}
              error={overviewError}
              onNavigate={(next, focus) => {
                if (next === "settings") openSettings(focus);
                else openTab(next);
              }}
            />
          ) : null}
          {tab === "leads" ? (
            <LeadsTab
              manualOpen={leadOpen}
              onManualOpenChange={setLeadOpen}
              onChanged={() => setRefreshKey((value) => value + 1)}
            />
          ) : null}
          {tab === "risk" ? <RiskTab /> : null}
          {tab === "connections" ? <ConnectionsTab store={store} /> : null}
          {tab === "settings" ? <SettingsTab focus={settingsFocus} jump={settingsJump} /> : null}
        </div>
      </div>
    </div>
  );
}

function NavButton({
  item,
  selected,
  count,
  armed,
  onSelect,
}: {
  item: (typeof tabs)[number];
  selected: boolean;
  count: number;
  armed: boolean;
  onSelect: () => void;
}) {
  const Icon = item.icon;
  const alert = item.id === "risk";
  return (
    <button
      type="button"
      aria-current={selected ? "page" : undefined}
      className={`flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-left text-sm font-semibold leading-5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#34D399] ${
        selected ? "bg-[#10B981] text-[#041510] shadow-[0_0_18px_rgba(16,185,129,0.4)]" : "text-white/75 hover:bg-white/5"
      }`}
      onClick={onSelect}
    >
      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span className="min-w-0 flex-1">{item.label}</span>
      {armed && count > 0 ? (
        <span className={`rounded-full px-1.5 py-0.5 font-numeric text-[11px] font-bold ${alert ? "bg-[#EF4444] text-white" : selected ? "bg-[#041510] text-[#FDBA74]" : "bg-[#F97316] text-white"}`}>
          {count}
        </span>
      ) : null}
    </button>
  );
}

function HeaderAction({
  tab,
  orderHref,
  onConnections,
  onNewLead,
}: {
  tab: TabId;
  orderHref: string;
  onConnections: () => void;
  onNewLead: () => void;
}) {
  if (tab === "leads" || tab === "risk") {
    return (
      <button type="button" className="glow-btn shrink-0 gap-1.5 whitespace-nowrap" onClick={onNewLead}>
        <Plus className="h-4 w-4" aria-hidden="true" />
        নতুন লিড যোগ করুন
      </button>
    );
  }
  if (tab === "connections") {
    return (
      <a className="glow-btn shrink-0 gap-1.5 whitespace-nowrap" href={orderHref} target="_blank" rel="noreferrer">
        <ExternalLink className="h-4 w-4" aria-hidden="true" />
        প্রিভিউ খুলুন
      </a>
    );
  }
  return (
    <button type="button" className="glow-btn shrink-0 whitespace-nowrap" onClick={onConnections}>
      কানেকশন হাব
    </button>
  );
}
