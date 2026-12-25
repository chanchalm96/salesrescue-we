import { FallbackCard, OrderChrome } from "@/components/order-chrome";
import { TrackCard } from "@/components/track-card";
import { FINAL_COURIER_STATUSES, refreshOneParcel } from "@/lib/courier-booking";
import { loadTrack, type TrackView } from "@/lib/parcel-notify";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";

export const instant = false;

export const metadata: Metadata = {
  title: "পার্সেল ট্র্যাকিং — SalesRescue",
  robots: { index: false, follow: false },
};

export default function TrackPage({ params }: { params: Promise<{ token: string }> }) {
  return (
    <Suspense fallback={<OrderChrome title={["পার্সেলের খবর আনা হচ্ছে…", "Loading your parcel…"]} />}>
      <TrackGate params={params} />
    </Suspense>
  );
}

async function TrackGate({ params }: { params: Promise<{ token: string }> }) {
  await connection();
  const { token } = await params;
  let track = await loadTrack(token).catch(() => undefined);
  if (track === undefined) {
    return (
      <OrderChrome title={["ট্র্যাকিং এখন খোলা যাচ্ছে না", "Tracking can't be opened right now"]}>
        <FallbackCard body={["একটু পরে আবার চেষ্টা করুন।", "Please try again in a little while."]} />
      </OrderChrome>
    );
  }
  if (!track) notFound();
  if (track.consignmentId && track.stale && !FINAL_COURIER_STATUSES.has(track.status ?? "")) {
    await refreshOneParcel(track.storeId, track.consignmentId);
    track = (await loadTrack(token).catch(() => null)) ?? track;
  }
  const view: TrackView = {
    storeName: track.storeName,
    storePhone: track.storePhone,
    firstName: track.firstName,
    product: track.product,
    cod: track.cod,
    status: track.status,
    trackingCode: track.trackingCode,
    courierLink: track.courierLink,
    courierName: track.courierName,
    bookedAt: track.bookedAt,
    statusAt: track.statusAt,
  };
  return (
    <OrderChrome kicker={["পার্সেল ট্র্যাকিং", "Parcel tracking"]} title={track.storeName}>
      <TrackCard track={view} token={token} />
    </OrderChrome>
  );
}
