import { OrderForm } from "@/components/order-form";
import { LogoMark } from "@/components/logo";
import { DatabaseConfigError } from "@/lib/db";
import { card } from "@/lib/ui";
import { findStoreBySlug, publicStore } from "@/lib/stores";
import type { PublicStore } from "@/lib/view-types";
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import type { ReactNode } from "react";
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
    <Suspense fallback={<OrderChrome title="অর্ডার পেজ লোড হচ্ছে…" />}>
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
    return (
      <OrderChrome title="এই অর্ডার পেজটি পাওয়া যায়নি">
        <FallbackCard body="লিংকটি চেক করুন, অথবা স্টোরের সাথে যোগাযোগ করুন।" />
      </OrderChrome>
    );
  }
  if (loaded.status === "unavailable") {
    return (
      <OrderChrome title="অর্ডার পেজ এখন খোলা যাচ্ছে না">
        <FallbackCard body="একটু পরে আবার চেষ্টা করুন।" />
      </OrderChrome>
    );
  }
  return (
    <OrderChrome kicker="ফেসবুক অর্ডার" title={loaded.store.name} body="নাম, ফোন, এলাকা, ঠিকানা এবং পণ্যের দাম দিন।">
      <OrderForm store={loaded.store} />
    </OrderChrome>
  );
}

function OrderChrome({
  kicker,
  title,
  body,
  children,
}: {
  kicker?: string;
  title: string;
  body?: string;
  children?: ReactNode;
}) {
  return (
    <main id="main" className="min-h-screen bg-[#F6F4EE]">
      <header className="hero-shell relative overflow-hidden text-ivory">
        <div className="hero-grid pointer-events-none absolute inset-0" aria-hidden="true" />
        <div className="pointer-events-none absolute -left-10 top-0 h-48 w-48 rounded-full bg-[#10B981]/25 blur-3xl" aria-hidden="true" />
        <div className="relative mx-auto w-full max-w-lg px-4 pt-5 pb-12">
          <Link href="/" className="inline-flex items-center gap-2 font-numeric text-sm font-semibold">
            <LogoMark className="h-8 w-8" tone="light" />
            SalesRescue.com
          </Link>
          {kicker ? <p className="mt-6 text-sm font-medium text-[#34D399]">{kicker}</p> : <div className="mt-6" />}
          <h1 className="text-3xl font-semibold tracking-tight text-white">{title}</h1>
          {body ? <p className="mt-2 text-sm leading-6 text-ivory/70">{body}</p> : null}
        </div>
      </header>
      {children ? (
        <div className="mx-auto w-full max-w-lg px-4 pb-12">
          <div className="-mt-6">{children}</div>
        </div>
      ) : null}
    </main>
  );
}

function FallbackCard({ body }: { body: string }) {
  return (
    <section className={`${card} p-5`}>
      <p className="text-base leading-7 text-muted">{body}</p>
      <Link className="mt-5 inline-flex font-semibold text-emerald" href="/">
        SalesRescue.com
      </Link>
    </section>
  );
}
