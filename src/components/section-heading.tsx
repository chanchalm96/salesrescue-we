import type { ReactNode } from "react";

export function SectionHeading({
  title,
  children,
  tone = "light",
  titleId,
}: {
  title: ReactNode;
  children?: ReactNode;
  tone?: "light" | "dark";
  titleId?: string;
}) {
  const titleColor = tone === "dark" ? "text-ivory" : "text-ink";
  const bodyColor = tone === "dark" ? "text-ivory/75" : "text-muted";
  return (
    <div className="max-w-2xl">
      <h2 id={titleId} className={`text-[1.7rem] font-semibold leading-snug tracking-tight text-balance sm:text-4xl ${titleColor}`}>
        {title}
      </h2>
      {children ? <div className={`mt-4 text-base leading-8 sm:text-lg ${bodyColor}`}>{children}</div> : null}
    </div>
  );
}
