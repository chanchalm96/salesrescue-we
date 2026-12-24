import { StickyOrderBar, VisitorPin } from "@/components/landing/bits";
import { KhatiDesign } from "@/components/landing/designs/khati";
import { NakshiDesign } from "@/components/landing/designs/nakshi";
import { VoltDesign } from "@/components/landing/designs/volt";
import { anek, hind, tiro } from "@/components/landing/fonts";
import { lowestPrice, type DesignProps } from "@/components/landing/parts";
import { designById } from "@/lib/landing/content";
import type { CSSProperties } from "react";

type Theme = Record<string, string>;

function theme(design: string, primary: string, accent: string): Theme {
  if (design === "volt") {
    return {
      "--lp-p": accent,
      "--lp-a": accent,
      "--lp-on-p": "#0B0D10",
      "--lp-btn": accent,
      "--lp-on-btn": "#0B0D10",
      "--lp-ink": "#E7EAEE",
      "--lp-card": "#181B20",
      "--lp-line": "#2C3138",
      "--lp-muted": "#8D95A1",
      "--lp-field": "#0E1013",
      "--lp-radius": "10px",
    };
  }
  if (design === "nakshi") {
    return {
      "--lp-p": primary,
      "--lp-a": accent,
      "--lp-btn": primary,
      "--lp-on-btn": "#FBEFD9",
      "--lp-ink": "#2E2224",
      "--lp-card": "#FFFFFF",
      "--lp-line": "#E3D5C0",
      "--lp-muted": "#7A686A",
      "--lp-field": "#FBF8F3",
      "--lp-radius": "3px",
    };
  }
  return {
    "--lp-p": primary,
    "--lp-a": accent,
    "--lp-btn": accent,
    "--lp-on-btn": "#2A1A05",
    "--lp-ink": "#2B2A26",
    "--lp-card": "#FFFFFF",
    "--lp-line": "#E2D6BE",
    "--lp-muted": "#6B6559",
    "--lp-field": "#FBF8F1",
    "--lp-radius": "12px",
  };
}

/** A whole landing page in the given design. */
export function LandingView(props: DesignProps) {
  const base = designById(props.design);
  const vars = theme(base.id, props.content.primary || base.primary, props.content.accent || base.accent) as CSSProperties;
  const { price } = lowestPrice(props.content);
  const Design = base.id === "volt" ? VoltDesign : base.id === "nakshi" ? NakshiDesign : KhatiDesign;
  return (
    <div
      className={`${anek.variable} ${hind.variable} ${tiro.variable} min-h-screen font-[family-name:var(--lp-body)] text-[16px] antialiased`}
      style={vars}
      lang="bn"
    >
      <Design {...props} design={base.id} />
      {price > 0 ? <StickyOrderBar price={price} cta={props.content.cta} /> : null}
      {!props.preview ? <VisitorPin pageId={props.pageId} design={base.id} /> : null}
    </div>
  );
}
