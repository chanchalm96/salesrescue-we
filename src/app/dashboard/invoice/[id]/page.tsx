import { InvoiceDocument } from "@/components/invoice/invoice-document";
import { getCurrentStore } from "@/lib/auth";
import { findPayment } from "@/lib/billing";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";

export const metadata: Metadata = {
  title: "ইনভয়েস — SalesRescue",
  robots: { index: false, follow: false },
};

export default function ShopInvoicePage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<main id="main" className="min-h-screen bg-[#F1EFE8]" />}>
      <InvoiceGate params={params} />
    </Suspense>
  );
}

async function InvoiceGate({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const store = await getCurrentStore();
  if (!store) redirect("/login");
  if (store.memberId) redirect("/dashboard");
  const { id } = await params;
  const payment = await findPayment(id);
  if (!payment || payment.storeId !== store.id || payment.status !== "approved") notFound();
  return (
    <InvoiceDocument
      payment={payment}
      buyer={{ name: store.name, ownerName: store.ownerName, email: store.email, phone: store.phone }}
      backHref="/dashboard"
    />
  );
}
