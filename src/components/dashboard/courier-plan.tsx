"use client";

import { useI18n } from "@/components/dashboard/prefs";
import type { CourierPlan } from "@/lib/courier";

export function CourierPlanBadge({ plan }: { plan: CourierPlan | null }) {
  const { t, digits, locale } = useI18n();
  if (!plan) return null;
  const copy = t.courierPlan;
  const left = locale === "bn" ? digits(String(plan.remaining ?? 0)) : String(plan.remaining ?? 0);
  const label = plan.mode === "byok" ? copy.byok : plan.mode === "builtin" ? copy.builtin(left) : copy.none;
  const help = plan.mode === "byok" ? copy.byokHelp : plan.mode === "builtin" ? copy.builtinHelp : copy.noneHelp;
  const tone =
    plan.mode === "byok"
      ? "border-[#10B981]/40 bg-[#10B981]/10 text-[#34D399]"
      : plan.mode === "builtin"
        ? "border-[#F59E0B]/40 bg-[#F59E0B]/10 text-[#FBBF24]"
        : "border-white/10 bg-white/5 text-white/80";
  return (
    <div className={`rounded-2xl border px-4 py-3 ${tone}`}>
      <p className="text-sm font-semibold">{label}</p>
      <p className="mt-1 text-xs leading-5 opacity-80">{help}</p>
    </div>
  );
}
