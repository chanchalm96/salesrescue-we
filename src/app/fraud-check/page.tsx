import { Footer } from "@/components/footer";
import { SHARE_IMAGE, SHARE_TWITTER } from "@/lib/seo";
import { FraudChecker, FraudCheckPageIntro } from "@/components/fraud-checker";
import { Navbar } from "@/components/navbar";
import { DocTitle } from "@/components/page-prefs";
import { SiteShell } from "@/components/site-shell";
import type { Metadata } from "next";

const title = "ফ্রি কুরিয়ার ফ্রড চেকার — SalesRescue";
const description =
  "লগইন ছাড়াই বাংলাদেশি মোবাইল নম্বরের কুরিয়ার ডেলিভারি হিস্ট্রি দেখুন। দিনে ৫টি ফ্রি চেক। পার্সেল না থাকলে রেশিও দেখানো হয় না।";

export const metadata: Metadata = {
  title,
  description,
  keywords: ["কুরিয়ার ফ্রড চেকার", "ফ্রড চেক", "ডেলিভারি রেশিও", "courier fraud checker Bangladesh", "Steadfast", "Pathao", "RedX"],
  alternates: { canonical: "/fraud-check" },
  openGraph: { images: [SHARE_IMAGE], title, description, url: "/fraud-check" },
  twitter: { ...SHARE_TWITTER, title, description },
};

export default function FraudCheckPage() {
  return (
    <SiteShell>
      <DocTitle bn={title} en="Free courier fraud checker — SalesRescue" />
      <Navbar />
      <main id="main" className="hero-shell relative min-h-screen overflow-hidden text-ivory">
        <div className="hero-grid pointer-events-none absolute inset-x-0 top-0 h-[42rem]" aria-hidden="true" />
        <div className="relative mx-auto w-full max-w-3xl px-4 pb-16 pt-28 sm:px-6">
          <FraudCheckPageIntro />
          <div className="mt-8 rounded-[1.4rem] border border-white/12 bg-[#07231A]/85 p-4 shadow-[0_24px_70px_rgba(0,0,0,0.28)] sm:p-6">
            <FraudChecker />
          </div>
        </div>
      </main>
      <Footer />
    </SiteShell>
  );
}
