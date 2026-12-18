"use client";

import { ecosystem } from "@/lib/brands";
import { useT } from "@/lib/site-prefs";

function Pill({ name, color }: { name: string; color: string }) {
  return (
    <span className="inline-flex shrink-0 items-center gap-2 rounded-full border border-white/12 bg-white/8 px-3 py-1.5 font-numeric text-sm font-semibold text-ivory">
      <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: color }} aria-hidden="true" />
      {name}
    </span>
  );
}

export function EcosystemBar() {
  const t = useT();
  return (
    <div className="relative border-t border-white/10 bg-[#041510]/80">
      <p className="px-4 pt-3 text-center text-[11px] font-semibold tracking-wide text-ivory/60">
        {t("যে চ্যানেলে কাজ করে — পার্টনার লোগো নয়", "Channels it works with. Not partner logos.")}
      </p>
      <div className="marquee overflow-hidden py-3">
        <div className="marquee-track gap-2 px-2">
          {ecosystem.map((item) => (
            <Pill key={item.name} name={item.name} color={item.color} />
          ))}
          {ecosystem.map((item) => (
            <span key={`${item.name}-copy`} className="inline-flex shrink-0" aria-hidden="true">
              <Pill name={item.name} color={item.color} />
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
