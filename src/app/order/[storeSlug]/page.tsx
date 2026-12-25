import { OrderForm } from "@/components/order-form";
import { FbPixel } from "@/components/fb-pixel";
import { storePixel } from "@/lib/fb-capi";
import { FallbackCard, OrderChrome } from "@/components/order-chrome";
import { DatabaseConfigError } from "@/lib/db";
import { findStoreBySlug, publicStore } from "@/lib/stores";
import type { PublicStore } from "@/lib/view-types";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";

export const instant = false;

export const metadata: Metadata = {
  title: "অর্ডার — SalesRescue",
  robots: { index: false, follow: false },
};

type LoadedOrder =
  | { status: "ok"; store: PublicStore; pixel: { pixelId: string; capiOn: boolean } }
  | { status: "missing" }
  | { status: "unavailable" };

export default function OrderPage({ params }: { params: Promise<{ storeSlug: string }> }) {
  return (
    <Suspense fallback={<OrderChrome title={["অর্ডার পেজ লোড হচ্ছে…", "Loading order page…"]} />}>
      <OrderGate params={params} />
    </Suspense>
  );
}

async function loadOrder(storeSlug: string): Promise<LoadedOrder> {
  try {
    const store = await findStoreBySlug(storeSlug);
    if (!store) return { status: "missing" };
    const pixel = await storePixel(store.id).catch(() => ({ pixelId: "", capiOn: false }));
    return { status: "ok", store: publicStore(store), pixel };
  } catch (error) {
    if (error instanceof DatabaseConfigError) return { status: "unavailable" };
    throw error;
  }
}

async function OrderGate({ params }: { params: Promise<{ storeSlug: string }> }) {
  await connection();
  const { storeSlug } = await params;
  const loaded = await loadOrder(storeSlug);
  if (loaded.status === "missing") notFound();
  if (loaded.status === "unavailable") {
    return (
      <OrderChrome title={["অর্ডার পেজ এখন খোলা যাচ্ছে না", "The order page can't be opened right now"]}>
        <FallbackCard body={["একটু পরে আবার চেষ্টা করুন।", "Please try again in a little while."]} />
      </OrderChrome>
    );
  }
  return (
    <OrderChrome kicker={["ফেসবুক অর্ডার", "Facebook order"]}
      title={loaded.store.name}
      body={["নাম, ফোন, এলাকা, ঠিকানা এবং পণ্যের দাম দিন।", "Enter your name, phone, area, address and the product price."]}>
      <FbPixel pixelId={loaded.pixel.pixelId} capiOn={loaded.pixel.capiOn} />
      <OrderForm store={loaded.store} />
    </OrderChrome>
  );
}
