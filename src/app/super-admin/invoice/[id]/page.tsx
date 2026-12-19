import { InvoiceDocument } from "@/components/invoice/invoice-document";
import { getCurrentAdmin } from "@/lib/admin-auth";
import { findPayment } from "@/lib/billing";
import { findStoreById } from "@/lib/stores";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";

export const metadata: Metadata = {
  title: "ইনভয়েস — Super Admin",
  robots: { index: false, follow: false },
};

export default function AdminInvoicePage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<main id="main" className="min-h-screen bg-[#F1EFE8]" />}>
      <InvoiceGate params={params} />
    </Suspense>
  );
}

async function InvoiceGate({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const admin = await getCurrentAdmin();
  if (!admin) redirect("/super-admin");
  const { id } = await params;
  const payment = await findPayment(id);
  if (!payment || payment.status !== "approved") notFound();
  const store = await findStoreById(payment.storeId);
  if (!store) notFound();
  return (
    <InvoiceDocument
      payment={payment}
      buyer={{ name: store.name, ownerName: store.ownerName, email: store.email, phone: store.phone }}
      backHref="/super-admin"
    />
  );
}
