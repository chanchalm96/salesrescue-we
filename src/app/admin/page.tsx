import { AdminApp } from "@/components/admin/admin-app";
import { AdminLogin } from "@/components/admin/admin-login";
import { getCurrentAdmin } from "@/lib/admin-auth";
import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";

export const metadata: Metadata = {
  title: "Admin — SalesRescue.com",
  robots: { index: false, follow: false, nocache: true },
};

export default function AdminPage() {
  return (
    <Suspense fallback={<main className="min-h-screen bg-[#080C0B]" />}>
      <AdminGate />
    </Suspense>
  );
}

async function AdminGate() {
  await connection();
  const admin = await getCurrentAdmin().catch(() => null);
  return (
    <main id="main" className="min-h-screen bg-[#080C0B] text-white">
      {admin ? <AdminApp email={admin.email} /> : <AdminLogin />}
    </main>
  );
}
