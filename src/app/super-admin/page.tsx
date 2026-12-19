import { AdminApp } from "@/components/admin/admin-app";
import { AdminLogin } from "@/components/admin/admin-login";
import { getAdminSession } from "@/lib/admin-auth";
import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";

export const metadata: Metadata = {
  title: "Super Admin — SalesRescue.com",
  robots: { index: false, follow: false, nocache: true },
};

export default function SuperAdminPage() {
  return (
    <Suspense fallback={<main className="sr-dashboard min-h-screen bg-[#080C0B]" />}>
      <AdminGate />
    </Suspense>
  );
}

async function AdminGate() {
  await connection();
  const session = await getAdminSession().catch(() => null);
  const step = !session ? "password" : session.mfaDone ? null : session.hasTotp ? "verify" : "setup";
  return (
    <main id="main" className="sr-dashboard min-h-screen bg-[#080C0B] text-white">
      {session && step === null ? <AdminApp email={session.admin.email} /> : <AdminLogin initialStep={step ?? "password"} />}
    </main>
  );
}
