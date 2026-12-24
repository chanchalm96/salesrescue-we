import { INTEGRATIONS } from "@/lib/integrations";

/** A courier's logo tile (or its initials) for per-courier ratio lists. */
export function CourierLogo({ id, label, size = 32 }: { id: string; label: string; size?: number }) {
  const key = id.toLowerCase();
  const name = label.toLowerCase().replace(/\s+/g, "");
  const mark = INTEGRATIONS.find((item) => {
    const n = item.name.toLowerCase().replace(/\s+/g, "");
    return n === key || n === name;
  });
  return (
    <span
      className="flex shrink-0 items-center justify-center overflow-hidden rounded-lg text-[11px] font-bold"
      style={{ width: size, height: size, background: mark?.logo && !mark.tile ? "#ffffff" : mark?.color ?? "#334155", color: "#ffffff", border: "1px solid rgba(148,163,184,0.25)" }}
      aria-hidden
    >
      {mark?.logo ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={mark.logo} alt="" className={mark.tile ? "h-full w-full object-cover" : "object-contain"} style={mark.tile ? undefined : { width: size - 8, height: size - 8 }} />
      ) : (
        (mark?.initials ?? (label.replace(/[^A-Za-z]/g, "").slice(0, 2) || "?")).toUpperCase()
      )}
    </span>
  );
}
