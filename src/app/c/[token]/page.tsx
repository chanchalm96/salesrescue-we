import { ConfirmCard } from "@/components/confirm-card";
import { FallbackCard, OrderChrome } from "@/components/order-chrome";
import { loadConfirm } from "@/lib/buyer-reply";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";

export const instant = false;

export const metadata: Metadata = {
  title: "অর্ডার নিশ্চিত করুন — SalesRescue",
  robots: { index: false, follow: false },
};

export default function ConfirmPage({ params }: { params: Promise<{ token: string }> }) {
  return (
    <Suspense fallback={<OrderChrome title={["অর্ডার খোলা হচ্ছে…", "Opening your order…"]} />}>
      <ConfirmGate params={params} />
    </Suspense>
  );
}

async function ConfirmGate({ params }: { params: Promise<{ token: string }> }) {
  await connection();
  const { token } = await params;
  const view = await loadConfirm(token).catch(() => undefined);
  if (view === undefined) {
    return (
      <OrderChrome title={["এখন খোলা যাচ্ছে না", "Can't be opened right now"]}>
        <FallbackCard body={["একটু পরে আবার চেষ্টা করুন।", "Please try again in a little while."]} />
      </OrderChrome>
    );
  }
  if (!view) notFound();
  return (
    <OrderChrome kicker={["অর্ডার নিশ্চিত করুন", "Confirm your order"]} title={view.storeName}>
      <ConfirmCard token={token} view={view} />
    </OrderChrome>
  );
}
