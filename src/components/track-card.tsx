"use client";

import { DeliveryReply } from "@/components/delivery-reply";
import type { TrackView } from "@/lib/parcel-notify";
import { useT } from "@/lib/site-prefs";
import { card } from "@/lib/ui";
import { AlertTriangle, CheckCircle2, ExternalLink, Package, Phone, Truck } from "lucide-react";

type Stage = 0 | 1 | 2;

function stageOf(status: string | null): { stage: Stage; issue: "none" | "hold" | "returning" | "returned" } {
  switch (status ?? "") {
    case "delivered":
    case "delivered_approval_pending":
    case "partial_delivered":
    case "partial_delivered_approval_pending":
      return { stage: 2, issue: "none" };
    case "hold":
    case "exceptional":
    case "unknown":
    case "unknown_approval_pending":
      return { stage: 1, issue: "hold" };
    case "cancelled_approval_pending":
      return { stage: 1, issue: "returning" };
    case "cancelled":
      return { stage: 1, issue: "returned" };
    case "pending":
      return { stage: 1, issue: "none" };
    default:
      return { stage: 0, issue: "none" };
  }
}

function when(iso: string | null, locale: string): string {
  if (!iso) return "";
  return new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Dhaka" }).format(new Date(iso));
}

/** The buyer's view of their parcel: where it is, what to pay, who to call. */
export function TrackCard({ track, token }: { track: TrackView; token?: string }) {
  const t = useT();
  const locale = t("bn-BD", "en-GB");
  const { stage, issue } = stageOf(track.status);
  const steps = [
    { icon: Package, label: t("অর্ডার কুরিয়ারে দেওয়া হয়েছে", "Handed to the courier"), at: when(track.bookedAt, locale) },
    { icon: Truck, label: t("আপনার কাছে আসছে", "On the way to you"), at: stage >= 1 ? when(track.statusAt, locale) : "" },
    { icon: CheckCircle2, label: t("ডেলিভারি হয়েছে", "Delivered"), at: stage >= 2 ? when(track.statusAt, locale) : "" },
  ];
  const tel = track.storePhone?.replace(/[^\d+]/g, "") ?? "";
  return (
    <section className={`${card} relative grid gap-5 p-5`}>
      <div>
        <p className="text-sm text-muted">{track.firstName ? t(`${track.firstName}, আপনার পার্সেল`, `${track.firstName}, your parcel`) : t("আপনার পার্সেল", "Your parcel")}</p>
        {track.product ? <p className="mt-1 text-base font-semibold text-ink">{track.product}</p> : null}
      </div>

      {issue !== "none" ? (
        <div className="flex gap-3 rounded-xl border border-[#F59E0B]/40 bg-[#FEF3C7] p-4 text-[#92400E]">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
          <p className="text-sm leading-6">
            {issue === "returned"
              ? t("পার্সেলটি ফেরত গেছে। আবার পেতে চাইলে দোকানে কল করুন।", "The parcel was returned. Call the shop if you still want it.")
              : t(
                  "ডেলিভারিম্যান আপনাকে পার্সেল দিতে পারেননি। পার্সেলটি নিতে চাইলে এখনই দোকানে কল করুন, তাহলে আবার পাঠানো হবে।",
                  "The rider couldn't hand you the parcel. Call the shop now and it will be sent again.",
                )}
          </p>
        </div>
      ) : null}
      {token && (issue === "hold" || issue === "returning") ? <DeliveryReply token={token} /> : null}

      <ol className="grid gap-4">
        {steps.map((step, index) => {
          const done = index <= stage && !(index === 2 && issue !== "none");
          const Icon = step.icon;
          return (
            <li key={step.label} className="flex items-start gap-3">
              <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-full ${done ? "bg-[#10B981] text-white" : "bg-black/5 text-black/30"}`}>
                <Icon className="h-4.5 w-4.5" aria-hidden="true" />
              </span>
              <div className="pt-1">
                <p className={`text-sm font-semibold ${done ? "text-ink" : "text-muted"}`}>{step.label}</p>
                {done && step.at ? <p className="text-xs text-muted">{step.at}</p> : null}
              </div>
            </li>
          );
        })}
      </ol>

      {track.cod > 0 && stage < 2 && issue !== "returned" ? (
        <div className="rounded-xl bg-[#ECFDF5] p-4">
          <p className="text-sm text-[#065F46]">{t("ডেলিভারির সময় দিতে হবে", "Pay on delivery")}</p>
          <p className="font-numeric text-2xl font-semibold text-[#065F46]">৳{track.cod.toLocaleString(locale)}</p>
        </div>
      ) : null}

      <div className="grid gap-2 sm:grid-cols-2">
        {tel ? (
          <a className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#10B981] px-4 font-semibold text-white" href={`tel:${tel}`}>
            <Phone className="h-4 w-4" aria-hidden="true" />
            {t("দোকানে কল করুন", "Call the shop")}
          </a>
        ) : null}
        {track.courierLink ? (
          <a
            className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-black/10 px-4 font-semibold text-ink"
            href={track.courierLink}
            target="_blank"
            rel="noreferrer"
          >
            <ExternalLink className="h-4 w-4" aria-hidden="true" />
            {t(`${track.courierName}-এ দেখুন`, `View on ${track.courierName}`)}
          </a>
        ) : null}
      </div>
      {track.trackingCode ? <p className="text-xs text-muted">{t(`ট্র্যাকিং কোড: ${track.trackingCode}`, `Tracking code: ${track.trackingCode}`)}</p> : null}
    </section>
  );
}
