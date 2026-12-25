"use client";

import { ShopSwitcher } from "@/components/dashboard/shops";

import { AnnouncementBar } from "@/components/dashboard/announcement-bar";
import { AccessBanner, BillingTab } from "@/components/dashboard/billing-tab";
import { CampaignsTab } from "@/components/dashboard/campaigns-tab";
import { ConnectionsTab } from "@/components/dashboard/connections-tab";
import { LeadsTab } from "@/components/dashboard/leads-tab";
import { MoneyTab } from "@/components/dashboard/money-tab";
import { OverviewTab, type OverviewPayload } from "@/components/dashboard/overview-tab";
import { CompactPreferences, DashboardPreferences } from "@/components/dashboard/preferences";
import { useI18n } from "@/components/dashboard/prefs";
import { AlertBell, AppPromo, LiveToasts, notifyNewLeads, useLiveLeads, useTitleCount, type LiveLead } from "@/components/dashboard/live-alerts";
import { RiskTab } from "@/components/dashboard/risk-tab";
import { SettingsTab } from "@/components/dashboard/settings-tab";
import { LandingTab } from "@/components/dashboard/landing-tab";
import { TutorialsTab } from "@/components/dashboard/tutorials-tab";
import { StockSyncBanner, StockTab } from "@/components/dashboard/stock-tab";
import { TeamTab } from "@/components/dashboard/team-tab";
import { ShareAppButton } from "@/components/dashboard/share-app-button";
import { SupportDialog, type SupportView } from "@/components/dashboard/support-panel";
import { LogoMark } from "@/components/logo";
import { api } from "@/lib/api-client";
import type { SessionStore } from "@/lib/view-types";
import { Bug, Cable, ClipboardList, PlayCircle, Megaphone, CreditCard, ExternalLink, House, Package, LayoutDashboard, LayoutTemplate, LifeBuoy, LogOut, MoreHorizontal, Plus, Settings, Shield, Users, Wallet, X } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

const tabMeta = [
  { id: "overview", icon: LayoutDashboard, group: "home" },
  { id: "leads", icon: ClipboardList, group: "recovery" },
  { id: "risk", icon: Shield, group: "recovery" },
  { id: "campaigns", icon: Megaphone, group: "recovery" },
  { id: "money", icon: Wallet, group: "recovery" },
  { id: "stock", icon: Package, group: "recovery" },
  { id: "landing", icon: LayoutTemplate, group: "recovery" },
  { id: "connections", icon: Cable, group: "system" },
  { id: "team", icon: Users, group: "system" },
  { id: "tutorials", icon: PlayCircle, group: "system" },
  { id: "settings", icon: Settings, group: "system" },
  { id: "billing", icon: CreditCard, group: "system" },
] as const;

type TabId = (typeof tabMeta)[number]["id"];

/** A moderator (team member) sees only these. */
const MEMBER_TABS: readonly TabId[] = ["leads", "risk", "tutorials"];
type SettingsFocus = "cod" | "telegram" | "sms";

const groups = ["home", "recovery", "system"] as const;

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const first = parts[0] ?? "স";
  if (parts.length > 1 && /^[A-Za-z]/.test(first)) return `${first[0] ?? ""}${parts[1]?.[0] ?? ""}`.toUpperCase();
  return first.slice(0, 1);
}

function BrandLockup({ compact = false }: { compact?: boolean }) {
  return (
    <span className="flex min-w-0 items-center gap-2">
      <span className={`relative block shrink-0 ${compact ? "h-8 w-8" : "h-9 w-9"}`}>
        <LogoMark className={`sr-logo-for-dark absolute inset-0 ${compact ? "h-8 w-8" : "h-9 w-9"}`} tone="light" />
        <LogoMark className={`sr-logo-for-light absolute inset-0 ${compact ? "h-8 w-8" : "h-9 w-9"}`} tone="ink" />
      </span>
      <span className="min-w-0">
        <span className="block truncate font-numeric text-sm font-semibold tracking-tight">SalesRescue</span>
        <span className="mt-0.5 block font-numeric text-[10px] font-semibold tracking-[0.18em] text-[#34D399]">PANEL · PRO</span>
      </span>
    </span>
  );
}

export function DashboardApp({
  store,
  initialTab,
  messengerNotice,
}: {
  store: SessionStore;
  initialTab?: string | null;
  messengerNotice?: string | null;
}) {
  const { locale, t, count: formatBadge, message } = useI18n();
  const isMember = store.role === "member";
  // A shop with a website keeps stock on its website (synced in the background), so no stock tab.
  const hasWebsite = (store.platforms?.length ? store.platforms : [store.platform]).some((p) => p === "woocommerce" || p === "shopify" || p === "custom");
  const visibleTabs = isMember ? tabMeta.filter((item) => MEMBER_TABS.includes(item.id)) : tabMeta.filter((item) => item.id !== "stock" || !hasWebsite);
  const [tab, setTab] = useState<TabId>(() =>
    visibleTabs.some((item) => item.id === initialTab) ? (initialTab as TabId) : isMember ? "leads" : "overview",
  );
  const [loggingOut, setLoggingOut] = useState(false);
  const [leadOpen, setLeadOpen] = useState(false);
  const [supportOpen, setSupportOpen] = useState(false);
  const [supportView, setSupportView] = useState<SupportView>("report");
  const [unseenReplies, setUnseenReplies] = useState(0);
  const [settingsFocus, setSettingsFocus] = useState<SettingsFocus | null>(null);
  const [settingsJump, setSettingsJump] = useState(0);
  const [overview, setOverview] = useState<OverviewPayload | null>(null);
  const [overviewError, setOverviewError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);
  const [liveTick, setLiveTick] = useState(0);
  const [unseenLeads, setUnseenLeads] = useState(0);
  const [toasts, setToasts] = useState<{ key: string; lead: LiveLead; more: number }[]>([]);
  const [apiKey, setApiKey] = useState(store.apiKey);
  const [propApiKey, setPropApiKey] = useState(store.apiKey);
  if (propApiKey !== store.apiKey) {
    setPropApiKey(store.apiKey);
    setApiKey(store.apiKey);
  }
  const copy = t.pages[tab];
  const orderHref = `/order/${store.slug}`;
  const closeSupport = useCallback(() => setSupportOpen(false), []);
  const markRepliesSeen = useCallback(() => setUnseenReplies(0), []);
  function openSupport(view: SupportView) {
    setSupportView(view);
    setSupportOpen(true);
  }

  useLiveLeads((leads, total) => {
    const lead = leads[0];
    setToasts((items) => [{ key: `${lead.id}-${Date.now()}`, lead, more: Math.max(0, total - 1) }, ...items].slice(0, 3));
    if (document.hidden || tab !== "leads") setUnseenLeads((value) => value + total);
    setRefreshKey((value) => value + 1);
    setLiveTick((value) => value + total);
    notifyNewLeads(leads, (item) => ({
      title: item.status === "incomplete" ? (locale === "en" ? "New incomplete order" : "নতুন অসম্পূর্ণ অর্ডার") : locale === "en" ? "New order" : "নতুন অর্ডার",
      body: [item.customerName || item.phone, item.cartValue > 0 ? `৳${item.cartValue.toLocaleString("en-US")}` : "", item.productSummary].filter(Boolean).join(" · "),
    }));
  });
  useTitleCount(unseenLeads);
  const dismissToast = useCallback((key: string) => setToasts((items) => items.filter((item) => item.key !== key)), []);

  useEffect(() => {
    const seen = () => {
      if (!document.hidden && tab === "leads") setUnseenLeads(0);
    };
    window.addEventListener("focus", seen);
    document.addEventListener("visibilitychange", seen);
    return () => {
      window.removeEventListener("focus", seen);
      document.removeEventListener("visibilitychange", seen);
    };
  }, [tab]);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/dashboard/reports?count=1", { signal: controller.signal, cache: "no-store" })
      .then((response) => (response.ok ? response.json() : null))
      .then((body: { unseen?: number } | null) => {
        if (body && typeof body.unseen === "number") setUnseenReplies(body.unseen);
      })
      .catch(() => undefined);
    return () => controller.abort();
  }, []);

  useEffect(() => {
    // The home page numbers (sales, money) are for the owner only.
    if (isMember) return;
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
  }, [refreshKey, isMember]);

  async function logout() {
    setLoggingOut(true);
    await fetch("/api/auth/logout", { method: "POST" });
    // Inside the Android app there is nothing but the panel: go back to the login form.
    // A full page load so no cached dashboard state survives the logout.
    window.location.replace(document.documentElement.hasAttribute("data-in-app") ? "/login" : "/");
  }

  function openTab(next: TabId) {
    if (isMember && !MEMBER_TABS.includes(next)) return;
    setSettingsFocus(null);
    if (next !== "leads") setLeadOpen(false);
    if (next === "leads") setUnseenLeads(0);
    setTab(next);
  }

  function openSettings(focus?: SettingsFocus) {
    if (focus) {
      setSettingsFocus(focus);
      setSettingsJump((value) => value + 1);
    } else {
      setSettingsFocus(null);
    }
    if (!isMember) setTab("settings");
  }

  function openNewLead() {
    setSettingsFocus(null);
    setTab("leads");
    setLeadOpen(true);
  }

  function platformName(platform: string): string {
    if (platform === "woocommerce" || platform === "shopify" || platform === "custom" || platform === "facebook") {
      return t.platforms[platform];
    }
    return platform;
  }

  const incomplete = overview?.all.incomplete ?? 0;
  const highRisk = overview?.all.riskPending ?? 0;

  return (
    <div lang={locale} className="sr-dashboard min-h-screen bg-[#080C0B] text-white lg:flex">
      <aside className="sticky top-0 z-40 hidden h-screen w-64 shrink-0 flex-col overflow-y-auto border-r border-white/10 bg-[#0B100E] lg:flex">
        <Link href="/" className="px-4 pt-5">
          <BrandLockup />
        </Link>
        <div className="mx-3 mt-5 rounded-2xl border border-white/10 bg-white/[0.03] p-3">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#10B981]/15 text-sm font-semibold text-[#34D399] ring-2 ring-[#10B981]">
              {initials(store.name)}
            </span>
            <span className="min-w-0">
              <span className="block truncate text-sm font-semibold text-white">{store.name}</span>
              <span className="block truncate text-[11px] text-[#94A3B8]">
                {isMember ? `${locale === "en" ? "Moderator" : "মডারেটর"}: ${store.memberName ?? ""}` : store.email}
              </span>
            </span>
          </div>
          <span className="mt-3 inline-flex rounded-full border border-white/10 px-2.5 py-1 text-[11px] font-semibold text-white/80">
            {platformName(store.platform)}
          </span>
          <ShopSwitcher className="mt-3" />
        </div>
        <nav className="mt-2 px-3 pb-3" aria-label={t.nav}>
          {groups.filter((group) => visibleTabs.some((item) => item.group === group)).map((group) => (
            <div key={group}>
              <p className="px-3 pt-4 pb-1 text-[11px] font-semibold text-white/35">{t.groups[group]}</p>
              <div className="grid gap-1">
                {visibleTabs
                  .filter((item) => item.group === group)
                  .map((item) => (
                    <NavButton
                      key={item.id}
                      label={t.tabs[item.id]}
                      icon={item.icon}
                      selected={tab === item.id}
                      count={item.id === "leads" ? incomplete : item.id === "risk" ? highRisk : 0}
                      countLabel={formatBadge(item.id === "leads" ? incomplete : item.id === "risk" ? highRisk : 0)}
                      alert={item.id === "risk"}
                      armed={Boolean(overview)}
                      onSelect={() => openTab(item.id)}
                    />
                  ))}
              </div>
            </div>
          ))}
        </nav>
        <div className="mt-auto grid gap-2 border-t border-white/10 p-3">
          <ShareAppButton className="flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-white/70 hover:bg-white/5" />
          <button
            type="button"
            className="flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-white/70 hover:bg-white/5"
            onClick={() => openSupport(unseenReplies > 0 ? "mine" : "report")}
          >
            <Bug className="h-4 w-4 shrink-0 text-[#34D399]" aria-hidden="true" />
            <span className="min-w-0 flex-1">{locale === "en" ? "Report a problem" : "সমস্যা জানান"}</span>
            {unseenReplies > 0 ? (
              <span className="rounded-full bg-[#F97316] px-1.5 py-0.5 font-numeric text-[11px] font-bold text-white" title={locale === "en" ? "New reply" : "নতুন উত্তর"}>
                {formatBadge(unseenReplies)}
              </span>
            ) : null}
          </button>
          <button
            type="button"
            className="flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-white/70 hover:bg-white/5"
            onClick={() => openSupport("contact")}
          >
            <LifeBuoy className="h-4 w-4 shrink-0 text-[#34D399]" aria-hidden="true" />
            {t.support.menu}
          </button>
          <a href={orderHref} target="_blank" rel="noreferrer" className="flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-medium text-white/70 hover:bg-white/5">
            <ExternalLink className="h-4 w-4 shrink-0 text-[#34D399]" aria-hidden="true" />
            {t.facebookOrder}
          </a>
          <Link href="/" className="flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-medium text-white/70 hover:bg-white/5">
            <House className="h-4 w-4 shrink-0 text-[#34D399]" aria-hidden="true" />
            {t.homepage}
          </Link>
          <button
            type="button"
            className="flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-left text-sm font-semibold text-white/70 hover:bg-white/5 disabled:opacity-60"
            onClick={() => void logout()}
            disabled={loggingOut}
          >
            <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
            {loggingOut ? t.loggingOut : t.logout}
          </button>
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        <div className="sticky top-0 z-40 border-b border-white/10 bg-[#080C0B]/95 backdrop-blur">
          <div className="border-b border-white/10 lg:hidden">
            <ShopSwitcher className="px-4 pt-2.5" />
            <div className="flex items-center gap-2 px-4 py-2.5">
              <Link href="/" className="min-w-0 shrink">
                <BrandLockup compact />
              </Link>
              <div className="ml-auto flex shrink-0 items-center gap-1.5">
                <div className="flex items-center gap-1.5 sm:hidden">
                  <CompactPreferences />
                </div>
                <div className="hidden sm:flex">
                  <DashboardPreferences />
                </div>
                <AlertBell />
                <button
                  type="button"
                  className="relative inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-white/5 text-[#34D399]"
                  onClick={() => openSupport(unseenReplies > 0 ? "mine" : "report")}
                  aria-label={t.support.menu}
                  title={t.support.menu}
                >
                  <LifeBuoy className="h-4 w-4" aria-hidden="true" />
                  {unseenReplies > 0 ? <span className="absolute top-1 right-1 h-2.5 w-2.5 rounded-full bg-[#F97316]" aria-hidden="true" /> : null}
                </button>
                <button
                  type="button"
                  className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-white/5 text-white/70 disabled:opacity-60"
                  onClick={() => void logout()}
                  disabled={loggingOut}
                  aria-label={loggingOut ? t.loggingOut : t.logout}
                  title={t.logout}
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>
        </div>
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end sm:justify-between px-4 py-4 sm:px-6 lg:px-8">
          <div className="min-w-0">
            <p className="text-xs text-[#94A3B8]">
              <button type="button" className="hover:text-white" onClick={() => openTab(isMember ? "leads" : "overview")}>
                {t.crumbHome}
              </button>
              <span className="px-1.5 text-white/25">/</span>
              <span className="text-white/80">{copy.title}</span>
            </p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-white">{copy.title}</h1>
            <p className="mt-1 text-sm leading-6 text-[#94A3B8]">{copy.subtitle}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2 [&>a]:flex-1 [&>button]:flex-1 sm:[&>a]:flex-none sm:[&>button]:flex-none">
            <div className="hidden items-center gap-2 lg:flex">
              <DashboardPreferences />
              <AlertBell />
            </div>
            <HeaderAction tab={tab} orderHref={orderHref} onConnections={() => openTab("connections")} onNewLead={openNewLead} />
          </div>
        </div>

        <div className="mx-auto w-full min-w-0 max-w-6xl px-4 pt-6 pb-[calc(6rem+env(safe-area-inset-bottom))] sm:px-6 lg:px-8 lg:pb-6">
          {store.impersonating ? (
            <div
              role="status"
              className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#EF4444]/40 bg-[#EF4444]/10 px-4 py-3 text-sm text-[#FCA5A5]"
            >
              <span>
                {locale === "bn"
                  ? "আপনি Super Admin হিসেবে এই দোকানের ড্যাশবোর্ড দেখছেন। সেশন ৩০ মিনিটে নিজে থেকে বন্ধ হবে।"
                  : "You are viewing this shop as Super Admin. This session ends by itself after 30 minutes."}
              </span>
              <button type="button" className="rounded-full border border-[#EF4444]/50 px-3 py-1 font-semibold text-white hover:bg-[#EF4444]/20" onClick={() => void logout()}>
                {locale === "bn" ? "বের হোন" : "Exit"}
              </button>
            </div>
          ) : null}
          <AppPromo />
          <AnnouncementBar />
          {!isMember && tab !== "connections" ? <StockSyncBanner /> : null}
          {tab !== "billing" && !isMember && store.access ? <AccessBanner access={store.access} onBilling={() => openTab("billing")} home={tab === "overview"} /> : null}
          {tab === "overview" ? (
            <OverviewTab
              store={store}
              data={overview}
              error={overviewError ? message(overviewError) : ""}
              onNavigate={(next, focus) => {
                if (next === "settings") openSettings(focus);
                else openTab(next);
              }}
            />
          ) : null}
          {tab === "leads" ? (
            <LeadsTab
              storeName={store.name}
              wooOrders={Boolean(store.siteOrders ?? store.wooOrders)}
              site={store.siteOrders === "shopify" ? "shopify" : "woo"}
              courierBooking={Boolean(store.courierBooking)}
              courierProvider={store.courierBooking ?? null}
              manualOpen={leadOpen}
              onManualOpenChange={setLeadOpen}
              onChanged={() => setRefreshKey((value) => value + 1)}
              liveTick={liveTick}
              orderSlug={store.platform === "facebook" || store.alsoFacebook ? store.slug : ""}
              member={isMember}
            />
          ) : null}
          {tab === "risk" ? (
            <RiskTab dhakaAdvance={store.dhakaAdvance} outsideDhakaAdvance={store.outsideDhakaAdvance} onChanged={() => setRefreshKey((value) => value + 1)} onSettings={() => openSettings()} />
          ) : null}
          {tab === "campaigns" ? (
            <CampaignsTab storeName={store.name} onBilling={() => openTab("billing")} onSettings={() => openSettings()} />
          ) : null}
          {tab === "money" ? <MoneyTab onConnections={() => openTab("connections")} /> : null}
          {tab === "connections" ? (
            <ConnectionsTab
              store={{ ...store, apiKey }}
              onApiKey={setApiKey}
              onOpenLeads={() => openTab("leads")}
              onActivity={() => setRefreshKey((value) => value + 1)}
              messengerNotice={messengerNotice}
            />
          ) : null}
          {tab === "stock" ? <StockTab /> : null}
          {tab === "landing" ? <LandingTab /> : null}
          {tab === "team" ? <TeamTab onBilling={() => openTab("billing")} /> : null}
          {tab === "tutorials" ? <TutorialsTab /> : null}
          {tab === "settings" ? <SettingsTab focus={settingsFocus} jump={settingsJump} /> : null}
          {tab === "billing" ? <BillingTab /> : null}
        </div>
      </div>
      <MobileNav
        tab={tab}
        member={isMember}
        hideStock={hasWebsite}
        leadsCount={overview ? incomplete : 0}
        riskCount={overview ? highRisk : 0}
        onSelect={openTab}
      />
      <LiveToasts
        items={toasts}
        onDismiss={dismissToast}
        onOpen={(key) => {
          dismissToast(key);
          openTab("leads");
        }}
      />
      <SupportDialog open={supportOpen} onClose={closeSupport} page={tab} initialView={supportView} onSeen={markRepliesSeen} />
    </div>
  );
}

function NavButton({
  label,
  icon: Icon,
  selected,
  count,
  countLabel,
  alert,
  armed,
  onSelect,
}: {
  label: string;
  icon: (typeof tabMeta)[number]["icon"];
  selected: boolean;
  count: number;
  countLabel: string;
  alert: boolean;
  armed: boolean;
  onSelect: () => void;
}) {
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
      <span className="min-w-0 flex-1">{label}</span>
      {armed && count > 0 ? (
        <span
          className={`rounded-full px-1.5 py-0.5 font-numeric text-[11px] font-bold ${
            alert ? "sr-on-fill bg-[#EF4444] text-white" : selected ? "sr-ink bg-[#041510] text-[#FDBA74]" : "sr-on-fill bg-[#F97316] text-white"
          }`}
        >
          {countLabel}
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
  const { t } = useI18n();
  if (tab === "billing" || tab === "campaigns" || tab === "money") return null;
  if (tab === "leads" || tab === "risk") {
    return (
      <button type="button" className="glow-btn shrink-0 gap-1.5 whitespace-nowrap" onClick={onNewLead}>
        <Plus className="h-4 w-4" aria-hidden="true" />
        {t.newLead}
      </button>
    );
  }
  if (tab === "connections") {
    return (
      <a className="glow-btn shrink-0 gap-1.5 whitespace-nowrap" href={orderHref} target="_blank" rel="noreferrer">
        <ExternalLink className="h-4 w-4" aria-hidden="true" />
        {t.openPreview}
      </a>
    );
  }
  return (
    <button type="button" className="glow-btn shrink-0 whitespace-nowrap" onClick={onConnections}>
      {t.connectionHub}
    </button>
  );
}

/** Phone and tablet: app-style tab bar at the bottom, with the rarer pages under "More". */
function MobileNav({
  tab,
  member,
  hideStock,
  leadsCount,
  riskCount,
  onSelect,
}: {
  tab: TabId;
  member: boolean;
  hideStock: boolean;
  leadsCount: number;
  riskCount: number;
  onSelect: (tab: TabId) => void;
}) {
  const { t, tr, count } = useI18n();
  const [moreOpen, setMoreOpen] = useState(false);
  const primary: { id: TabId; label: string; icon: (typeof tabMeta)[number]["icon"]; badge: number; alert?: boolean }[] = [
    { id: "overview", label: tr("হোম", "Home"), icon: LayoutDashboard, badge: 0 },
    { id: "leads", label: tr("লিড", "Leads"), icon: ClipboardList, badge: leadsCount },
    { id: "risk", label: tr("ঝুঁকি", "Risk"), icon: Shield, badge: riskCount, alert: true },
    { id: "campaigns", label: tr("ক্যাম্পেইন", "Campaigns"), icon: Megaphone, badge: 0 },
  ];
  const primaryShown = member ? primary.filter((item) => MEMBER_TABS.includes(item.id)) : primary;
  const more: TabId[] = member ? [] : ["money", ...(hideStock ? [] : (["stock"] as TabId[])), "landing", "connections", "team", "settings", "billing"];
  const inMore = more.includes(tab);

  useEffect(() => {
    if (!moreOpen) return;
    const close = (event: KeyboardEvent) => event.key === "Escape" && setMoreOpen(false);
    document.addEventListener("keydown", close);
    return () => document.removeEventListener("keydown", close);
  }, [moreOpen]);

  function pick(next: TabId) {
    setMoreOpen(false);
    onSelect(next);
    window.scrollTo({ top: 0 });
  }

  return (
    <>
      {moreOpen ? (
        <div className="fixed inset-0 z-[55] bg-black/50 lg:hidden" onClick={() => setMoreOpen(false)} aria-hidden="true" />
      ) : null}
      {moreOpen ? (
        <div
          role="dialog"
          aria-label={tr("আরও", "More")}
          className="notice-pop fixed right-3 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] left-3 z-[56] rounded-2xl border border-white/10 bg-[#101614] p-2 shadow-2xl lg:hidden"
        >
          <div className="flex items-center justify-between px-2 py-1">
            <span className="text-xs font-semibold text-[#94A3B8]">{tr("আরও", "More")}</span>
            <button type="button" className="rounded-full p-1.5 text-[#94A3B8] hover:bg-white/10" onClick={() => setMoreOpen(false)} aria-label={tr("বন্ধ করুন", "Close")}>
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
          {more.map((id) => {
            const meta = tabMeta.find((item) => item.id === id)!;
            const Icon = meta.icon;
            return (
              <button
                key={id}
                type="button"
                className={`flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm font-semibold ${tab === id ? "bg-[#10B981]/15 text-[#34D399]" : "text-white hover:bg-white/5"}`}
                onClick={() => pick(id)}
              >
                <Icon className="h-5 w-5" aria-hidden="true" />
                {t.tabs[id]}
              </button>
            );
          })}
          <div className="mt-1 border-t border-white/10 pt-1">
            <ShareAppButton
              className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm font-semibold text-white hover:bg-white/5"
              onDone={() => setMoreOpen(false)}
            />
          </div>
        </div>
      ) : null}
      <nav
        aria-label={t.nav}
        className="fixed right-0 bottom-0 left-0 z-40 border-t border-white/10 bg-[#0B100E] pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
      >
        <div className={`mx-auto grid max-w-xl ${member ? "grid-cols-2" : "grid-cols-5"}`}>
          {primaryShown.map((item) => {
            const selected = tab === item.id;
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                aria-current={selected ? "page" : undefined}
                className={`relative flex flex-col items-center gap-1 py-2.5 text-[11px] font-semibold ${selected ? "text-[#34D399]" : "text-white/60"}`}
                onClick={() => pick(item.id)}
              >
                <span className={`flex h-8 w-14 items-center justify-center rounded-full ${selected ? "bg-[#10B981]/15" : ""}`}>
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                {item.label}
                {item.badge > 0 ? (
                  <span
                    className={`sr-on-fill absolute top-1 left-1/2 ml-2 min-w-5 rounded-full px-1 text-center font-numeric text-[10px] leading-5 text-white ${item.alert ? "bg-[#EF4444]" : "bg-[#F97316]"}`}
                  >
                    {count(item.badge)}
                  </span>
                ) : null}
              </button>
            );
          })}
          {member ? null : (
          <button
            type="button"
            aria-expanded={moreOpen}
            className={`flex flex-col items-center gap-1 py-2.5 text-[11px] font-semibold ${inMore || moreOpen ? "text-[#34D399]" : "text-white/60"}`}
            onClick={() => setMoreOpen((value) => !value)}
          >
            <span className={`flex h-8 w-14 items-center justify-center rounded-full ${inMore ? "bg-[#10B981]/15" : ""}`}>
              <MoreHorizontal className="h-5 w-5" aria-hidden="true" />
            </span>
            {tr("আরও", "More")}
          </button>
          )}
        </div>
      </nav>
    </>
  );
}
