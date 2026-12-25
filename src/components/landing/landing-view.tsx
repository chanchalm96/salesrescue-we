import { StickyOrderBar, VisitorPin } from "@/components/landing/bits";
import { KhatiDesign } from "@/components/landing/designs/khati";
import { NakshiDesign } from "@/components/landing/designs/nakshi";
import { VoltDesign } from "@/components/landing/designs/volt";
import { BaharDesign } from "@/components/landing/designs/bahar";
import { GhorowaDesign } from "@/components/landing/designs/ghorowa";
import { KhushiDesign } from "@/components/landing/designs/khushi";
import { NirDesign } from "@/components/landing/designs/nir";
import { OlonkarDesign } from "@/components/landing/designs/olonkar";
import { PholDesign } from "@/components/landing/designs/phol";
import { RupDesign } from "@/components/landing/designs/rup";
import { ShekorDesign } from "@/components/landing/designs/shekor";
import { SubasDesign } from "@/components/landing/designs/subas";
import { anek, hind } from "@/components/landing/fonts";
import { lowestPrice, type DesignProps } from "@/components/landing/parts";
import { designById } from "@/lib/landing/content";
import type { CSSProperties, ComponentType } from "react";

const DESIGNS: Record<string, ComponentType<DesignProps>> = {
  khati: KhatiDesign,
  nakshi: NakshiDesign,
  volt: VoltDesign,
  phol: PholDesign,
  rup: RupDesign,
  shekor: ShekorDesign,
  bahar: BaharDesign,
  subas: SubasDesign,
  ghorowa: GhorowaDesign,
  khushi: KhushiDesign,
  olonkar: OlonkarDesign,
  nir: NirDesign,
};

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
  if (design === "phol") {
    return { ...base, "--lp-ink": "#2B1D10", "--lp-line": "#EAD9BC", "--lp-muted": "#6E5A45", "--lp-radius": "12px" };
  }
  if (design === "rup") {
    return { ...base, "--lp-ink": "#2A1E22", "--lp-line": "#F0DDE3", "--lp-muted": "#7A6268", "--lp-radius": "16px" };
  }
  if (design === "shekor") {
    return { ...base, "--lp-ink": "#26291C", "--lp-line": "#E3DAC6", "--lp-muted": "#5F604F", "--lp-radius": "14px" };
  }
  if (design === "bahar") {
    return { ...base, "--lp-ink": "#111111", "--lp-line": "#E4E2DD", "--lp-muted": "#666460", "--lp-radius": "0px" };
  }
  if (design === "subas") {
    // Dark page, but the order form sits on a white card, so the form colours stay light.
    return { ...base, "--lp-on-btn": "#1A1408", "--lp-on-p": "#1A1408", "--lp-ink": "#1C1916", "--lp-line": "#E6E0D4", "--lp-muted": "#6B645A", "--lp-radius": "4px" };
  }
  if (design === "ghorowa") {
    return { ...base, "--lp-btn": accent, "--lp-on-btn": "#1F1400", "--lp-ink": "#0F1F1D", "--lp-line": "#DCE7E5", "--lp-muted": "#56706C", "--lp-radius": "12px" };
  }
  if (design === "khushi") {
    return { ...base, "--lp-ink": "#2A2340", "--lp-line": "#EDE6F7", "--lp-muted": "#6A6380", "--lp-radius": "16px" };
  }
  if (design === "olonkar") {
    return { ...base, "--lp-ink": "#2A1A1C", "--lp-line": "#E8DCCB", "--lp-muted": "#6E5C58", "--lp-radius": "3px" };
  }
  if (design === "nir") {
    return { ...base, "--lp-btn": accent, "--lp-ink": "#1E2235", "--lp-line": "#E3E1DC", "--lp-muted": "#5E6273", "--lp-radius": "12px" };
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
  const Design = DESIGNS[base.id] ?? KhatiDesign;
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
