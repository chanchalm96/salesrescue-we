import { OrderForm } from "@/components/order-form";
import { LogoMark } from "@/components/logo";
import { DatabaseConfigError } from "@/lib/db";
import { findStoreBySlug, publicStore } from "@/lib/stores";
import type { PublicStore } from "@/lib/view-types";
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";

export const instant = false;

export const metadata: Metadata = {
  title: "অর্ডার — SalesRescue.com",
};

type LoadedOrder =
  | { status: "ok"; store: PublicStore }
  | { status: "missing" }
  | { status: "unavailable" };

export default function OrderPage({ params }: { params: Promise<{ storeSlug: string }> }) {
  return (
    <Suspense fallback={<OrderFallback title="অর্ডার পেজ লোড হচ্ছে…" />}>
      <OrderGate params={params} />
    </Suspense>
  );
}

async function loadOrder(storeSlug: string): Promise<LoadedOrder> {
  try {
    const store = await findStoreBySlug(storeSlug);
    if (!store) return { status: "missing" };
    return { status: "ok", store: publicStore(store) };
  } catch (error) {
    if (error instanceof DatabaseConfigError) return { status: "unavailable" };
    throw error;
  }
}

async function OrderGate({ params }: { params: Promise<{ storeSlug: string }> }) {
  await connection();
  const { storeSlug } = await params;
  const loaded = await loadOrder(storeSlug);
  if (loaded.status === "missing") {
    return <OrderFallback title="এই অর্ডার পেজটি পাওয়া যায়নি" body="লিংকটি চেক করুন, অথবা স্টোরের সাথে যোগাযোগ করুন।" />;
  }
  if (loaded.status === "unavailable") {
    return <OrderFallback title="অর্ডার পেজ এখন খোলা যাচ্ছে না" body="একটু পরে আবার চেষ্টা করুন।" />;
  }
  return (
    <main id="main" className="min-h-screen bg-ivory">
      <header className="hero-shell text-ivory">
        <div className="mx-auto flex h-16 w-full max-w-lg items-center px-4">
          <Link href="/" className="flex items-center gap-2 font-numeric text-sm font-semibold">
            <LogoMark className="h-8 w-8" tone="light" />
            SalesRescue.com
          </Link>
        </div>
      </header>
      <div className="mx-auto w-full max-w-lg px-4 py-8">
        <p className="text-sm font-medium text-emerald">ফেসবুক অর্ডার</p>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight text-ink">{loaded.store.name}</h1>
        <p className="mt-2 text-sm leading-6 text-muted">নাম, ফোন, এলাকা, ঠিকানা এবং পণ্যের দাম দিন।</p>
        <div className="mt-5">
          <OrderForm store={loaded.store} />
        </div>
      </div>
    </main>
  );
}

function OrderFallback({ title, body }: { title: string; body?: string }) {
  return (
    <main id="main" className="min-h-screen bg-ivory px-4 py-16">
      <div className="mx-auto max-w-lg">
        <h1 className="text-2xl font-semibold text-ink">{title}</h1>
        {body ? <p className="mt-3 text-base leading-7 text-muted">{body}</p> : null}
        <Link className="mt-6 inline-flex font-semibold text-emerald" href="/">
          SalesRescue.com
        </Link>
      </div>
    </main>
  );
}
