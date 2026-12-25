import { StickyOrderBar, VisitorPin } from "@/components/landing/bits";
import { KhatiDesign } from "@/components/landing/designs/khati";
import { NakshiDesign } from "@/components/landing/designs/nakshi";
import { VoltDesign } from "@/components/landing/designs/volt";
import { anek, hind } from "@/components/landing/fonts";
import { lowestPrice, type DesignProps } from "@/components/landing/parts";
import { designById } from "@/lib/landing/content";
import type { CSSProperties } from "react";

type Theme = Record<string, string>;

function theme(design: string, primary: string, accent: string): Theme {
  const base: Theme = {
    "--lp-p": primary,
    "--lp-a": accent,
    "--lp-btn": primary,
    "--lp-on-btn": "#FFFFFF",
    "--lp-on-p": "#FFFFFF",
    "--lp-card": "#FFFFFF",
    "--lp-field": "#FFFFFF",
  };
  if (design === "volt") {
    return { ...base, "--lp-ink": "#0F172A", "--lp-line": "#E2E8F0", "--lp-muted": "#64748B", "--lp-radius": "12px" };
  }
  if (design === "nakshi") {
    return { ...base, "--lp-ink": "#1F1A1C", "--lp-line": "#EAD9E1", "--lp-muted": "#6B5F64", "--lp-radius": "8px" };
  }
  return { ...base, "--lp-ink": "#1F2A22", "--lp-line": "#DCE5DE", "--lp-muted": "#5C6B61", "--lp-radius": "8px" };
}

/** A whole landing page in the given design. */
export function LandingView(props: DesignProps) {
  const base = designById(props.design);
  const vars = theme(base.id, props.content.primary || base.primary, props.content.accent || base.accent) as CSSProperties;
  const { price } = lowestPrice(props.content);
  const Design = base.id === "volt" ? VoltDesign : base.id === "nakshi" ? NakshiDesign : KhatiDesign;
  return (
    <div
      className={`${anek.variable} ${hind.variable} min-h-screen font-[family-name:var(--lp-body)] text-[16px] antialiased`}
      style={vars}
      lang="bn"
    >
      <Design {...props} design={base.id} />
      {price > 0 ? <StickyOrderBar price={price} cta={props.content.cta} /> : null}
      {!props.preview ? <VisitorPin pageId={props.pageId} design={base.id} /> : null}
    </div>
  );
}
