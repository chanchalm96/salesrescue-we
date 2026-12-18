import type { ReactNode } from "react";

export function SectionHeading({
  kicker,
  title,
  children,
  tone = "light",
  titleId,
}: {
  kicker?: string;
  title: ReactNode;
  children?: ReactNode;
  tone?: "light" | "dark";
  titleId?: string;
}) {
  const titleColor = tone === "dark" ? "text-ivory" : "text-ink";
  const bodyColor = tone === "dark" ? "text-ivory/75" : "text-muted";
  const kickerColor = tone === "dark" ? "text-ivory/80" : "text-emerald";
  return (
    <div className="max-w-2xl">
      {kicker ? <p className={`text-sm font-semibold ${kickerColor}`}>{kicker}</p> : null}
      <h2 id={titleId} className={`text-[1.7rem] font-semibold leading-snug tracking-tight text-balance sm:text-4xl ${kicker ? "mt-2" : ""} ${titleColor}`}>
        {title}
      </h2>
      {children ? <div className={`mt-4 text-base leading-8 sm:text-lg ${bodyColor}`}>{children}</div> : null}
    </div>
  );
}
