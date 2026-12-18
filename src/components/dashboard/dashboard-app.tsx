"use client";

import { ConnectionsTab } from "@/components/dashboard/connections-tab";
import { LeadsTab } from "@/components/dashboard/leads-tab";
import { OverviewTab } from "@/components/dashboard/overview-tab";
import { RiskTab } from "@/components/dashboard/risk-tab";
import { SettingsTab } from "@/components/dashboard/settings-tab";
import { LogoMark } from "@/components/logo";
import type { SessionStore } from "@/lib/view-types";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

const tabs = [
  { id: "overview", label: "ওভারভিউ" },
  { id: "leads", label: "লিড ও অর্ডার" },
  { id: "risk", label: "রিস্ক গার্ড ও ব্ল্যাকলিস্ট" },
  { id: "connections", label: "কানেকশন হাব" },
  { id: "settings", label: "সেটিংস" },
] as const;

type TabId = (typeof tabs)[number]["id"];

export function DashboardApp({ store }: { store: SessionStore }) {
  const [tab, setTab] = useState<TabId>("overview");
  const [loggingOut, setLoggingOut] = useState(false);
  const router = useRouter();

  async function logout() {
    setLoggingOut(true);
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/");
    router.refresh();
  }

  return (
    <div className="min-h-screen bg-ivory">
      <header className="hero-shell text-ivory">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center gap-3 px-4 sm:px-6">
          <Link href="/" className="flex min-w-0 items-center gap-2">
            <LogoMark className="h-8 w-8 shrink-0" tone="light" />
            <span className="truncate font-numeric text-sm font-semibold">SalesRescue.com</span>
          </Link>
          <p className="hidden min-w-0 truncate text-sm text-ivory/80 sm:block">{store.name}</p>
          <button
            type="button"
            className="ml-auto text-sm font-medium text-ivory/80 hover:text-white disabled:opacity-60"
            onClick={() => void logout()}
            disabled={loggingOut}
          >
            {loggingOut ? "বের হচ্ছি…" : "লগআউট"}
          </button>
        </div>
      </header>
      <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6">
        <h1 className="text-2xl font-semibold tracking-tight text-ink sm:text-3xl">{store.name}</h1>
        <p className="mt-1 text-sm text-muted">{store.email}</p>
        <div className="mt-5 flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label="ড্যাশবোর্ড">
          {tabs.map((item) => {
            const selected = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={selected}
                className={`shrink-0 rounded-full px-4 py-2 text-sm font-semibold ${
                  selected ? "bg-emerald text-white" : "border border-line bg-white text-ink"
                }`}
                onClick={() => setTab(item.id)}
              >
                {item.label}
              </button>
            );
          })}
        </div>
        <div className="mt-5" role="tabpanel">
          {tab === "overview" ? <OverviewTab store={store} onNavigate={setTab} /> : null}
          {tab === "leads" ? <LeadsTab /> : null}
          {tab === "risk" ? <RiskTab /> : null}
          {tab === "connections" ? <ConnectionsTab store={store} /> : null}
          {tab === "settings" ? <SettingsTab /> : null}
        </div>
      </div>
    </div>
  );
}
