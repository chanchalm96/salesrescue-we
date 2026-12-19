import { DashboardApp } from "@/components/dashboard/dashboard-app";
import { AppConfigError, getCurrentStore } from "@/lib/auth";
import { DatabaseConfigError } from "@/lib/db";
import { sessionStore } from "@/lib/stores";
import type { Metadata, Viewport } from "next";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { Suspense } from "react";

export const instant = false;

export const viewport: Viewport = { themeColor: "#080C0B" };

export const metadata: Metadata = {
  title: "ড্যাশবোর্ড — SalesRescue",
  robots: { index: false, follow: false },
};

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default function DashboardPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={<DashboardFallback title="ড্যাশবোর্ড লোড হচ্ছে…" />}>
      <DashboardGate searchParams={searchParams} />
    </Suspense>
  );
}

async function DashboardGate({ searchParams }: { searchParams: SearchParams }) {
  await connection();
  const params = await searchParams;
  const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value) ?? null;
  let store;
  try {
    store = await getCurrentStore();
  } catch (error) {
    if (error instanceof DatabaseConfigError) {
      return <DashboardFallback title="ডাটাবেস এখনো সংযুক্ত নয়" body="DATABASE_URL সেট করে স্কিমা চালু করুন, তারপর আবার লগইন করুন।" />;
    }
    if (error instanceof AppConfigError) {
      return <DashboardFallback title="সেশন কনফিগার করা হয়নি" body="SESSION_SECRET সেট করুন।" />;
    }
    throw error;
  }
  if (!store) redirect(first(params.source) === "app" ? "/login?source=app" : "/login");
  return (
    <main id="main">
      <DashboardApp store={sessionStore(store)} initialTab={first(params.tab)} messengerNotice={first(params.messenger)?.slice(0, 20) ?? null} />
    </main>
  );
}

function DashboardFallback({ title, body }: { title: string; body?: string }) {
  return (
    <main id="main" className="min-h-screen bg-[#F6F4EE] px-4 py-16">
      <div className="mx-auto max-w-lg rounded-[1.4rem] border border-line bg-white p-6 shadow-[0_12px_32px_rgba(7,30,23,0.05)]">
        <h1 className="text-2xl font-semibold text-ink">{title}</h1>
        {body ? <p className="mt-3 text-base leading-7 text-muted">{body}</p> : null}
        <a className="mt-6 inline-flex font-semibold text-emerald" href="/login">
          লগইন
        </a>
      </div>
    </main>
  );
}
