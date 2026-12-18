import { BeforeAfter } from "@/components/before-after";
import { ComparisonMatrix } from "@/components/comparison-matrix";
import { Calculator } from "@/components/calculator";
import { DemoConsole } from "@/components/demo-console";
import { DemoRequestProvider } from "@/components/demo-request";
import { Faq } from "@/components/faq";
import { FeatureBento } from "@/components/feature-bento";
import { FinalCta } from "@/components/final-cta";
import { FraudCheckSection } from "@/components/fraud-checker";
import { Footer } from "@/components/footer";
import { Hero } from "@/components/hero";
import { HowItWorks } from "@/components/how-it-works";
import { MobileCtaBar } from "@/components/mobile-cta";
import { PipelineSim } from "@/components/pipeline-sim";
import { PlatformHub } from "@/components/platform-hub";
import { Navbar } from "@/components/navbar";
import { Pricing } from "@/components/pricing";
import { Reveal } from "@/components/reveal";
import { SiteShell } from "@/components/site-shell";
import { SupportSection } from "@/components/support-section";
import { DocTitle } from "@/components/page-prefs";
import { homeJsonLd, jsonLdScript, SITE_TITLE, SITE_TITLE_EN } from "@/lib/seo";

export default function HomePage() {
  return (
    <SiteShell>
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdScript(homeJsonLd()) }} />
    <DocTitle bn={SITE_TITLE} en={SITE_TITLE_EN} />
    <DemoRequestProvider>
      <Navbar />
      <main id="main">
        <Hero />
        <FraudCheckSection />
        <Reveal>
          <BeforeAfter />
        </Reveal>
        <Reveal>
          <DemoConsole />
        </Reveal>
        <Reveal>
          <PipelineSim />
        </Reveal>
        <Reveal>
          <HowItWorks />
        </Reveal>
        <Reveal>
          <PlatformHub />
        </Reveal>
        <Reveal>
          <FeatureBento />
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
        <SupportSection />
      </main>
      <Footer />
      <MobileCtaBar />
    </DemoRequestProvider>
    </SiteShell>
  );
}
