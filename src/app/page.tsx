import { ComparisonMatrix } from "@/components/comparison-matrix";
import { Calculator } from "@/components/calculator";
import { DemoConsole } from "@/components/demo-console";
import { Faq } from "@/components/faq";
import { FeatureBento } from "@/components/feature-bento";
import { FinalCta } from "@/components/final-cta";
import { FraudCheckSection } from "@/components/fraud-checker";
import { Footer } from "@/components/footer";
import { Hero } from "@/components/hero";
import { HowItWorks } from "@/components/how-it-works";
import { WooPlugin } from "@/components/woo-plugin";
import { LandingShowcase } from "@/components/landing-showcase";
import { OrderLoop } from "@/components/order-loop";
import { MobileCtaBar } from "@/components/mobile-cta";
import { Navbar } from "@/components/navbar";
import { Pricing } from "@/components/pricing";
import { Reveal } from "@/components/reveal";
import { SiteShell } from "@/components/site-shell";
import { DocTitle } from "@/components/page-prefs";
import { homeJsonLd, jsonLdScript, SITE_TITLE, SITE_TITLE_EN } from "@/lib/seo";

export default function HomePage() {
  return (
    <SiteShell>
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdScript(homeJsonLd()) }} />
    <DocTitle bn={SITE_TITLE} en={SITE_TITLE_EN} />
      <Navbar />
      <main id="main">
        <Hero />
        <Reveal>
          <OrderLoop />
        </Reveal>
        <FraudCheckSection />
        <Reveal>
          <DemoConsole />
        </Reveal>
        <Reveal>
          <HowItWorks />
        </Reveal>
        <Reveal>
          <WooPlugin />
        </Reveal>
        <Reveal>
          <FeatureBento />
        </Reveal>
        <Reveal>
          <LandingShowcase />
        </Reveal>
        <Reveal>
          <Calculator />
        </Reveal>
        <Reveal>
          <ComparisonMatrix />
        </Reveal>
        <Reveal>
          <Pricing />
        </Reveal>
        <Reveal>
          <Faq />
        </Reveal>
        <Reveal>
          <FinalCta />
        </Reveal>
      </main>
      <Footer />
      <MobileCtaBar />
    </SiteShell>
  );
}
