import { DeliveryCalcIntro, DeliveryCalculator } from "@/components/delivery-calculator";
import { Footer } from "@/components/footer";
import { Navbar } from "@/components/navbar";
import { DocTitle } from "@/components/page-prefs";
import { SiteShell } from "@/components/site-shell";
import { SHARE_IMAGE, SHARE_TWITTER } from "@/lib/seo";
import type { Metadata } from "next";

const title = "ফ্রি ডেলিভারি চার্জ ক্যালকুলেটর — SalesRescue";
const description = "Steadfast-সহ কুরিয়ারের ডেলিভারি চার্জ আর ১% COD চার্জ বাদে পার্সেল থেকে আপনার হাতে কত টাকা আসবে, এক নজরে। ঢাকা, ঢাকার আশেপাশে আর ঢাকার বাইরে।";

export const metadata: Metadata = {
  title,
  description,
  keywords: ["ডেলিভারি চার্জ", "কুরিয়ার চার্জ ক্যালকুলেটর", "Steadfast delivery charge", "COD charge", "courier charge calculator Bangladesh"],
  alternates: { canonical: "/delivery-charge" },
  openGraph: { images: [SHARE_IMAGE], title, description, url: "/delivery-charge" },
  twitter: { ...SHARE_TWITTER, title, description },
};

export default function DeliveryChargePage() {
  return (
    <SiteShell>
      <DocTitle bn={title} en="Free delivery charge calculator — SalesRescue" />
      <Navbar />
      <main id="main" className="hero-shell relative min-h-screen overflow-hidden text-ivory">
        <div className="hero-grid pointer-events-none absolute inset-x-0 top-0 h-[42rem]" aria-hidden="true" />
        <div className="relative mx-auto w-full max-w-3xl px-4 pb-16 pt-28 sm:px-6">
          <DeliveryCalcIntro />
          <div className="mt-8 rounded-[1.4rem] border border-white/12 bg-[#07231A]/85 p-4 shadow-[0_24px_70px_rgba(0,0,0,0.28)] sm:p-6">
            <DeliveryCalculator />
          </div>
        </div>
      </main>
      <Footer />
    </SiteShell>
  );
}
