import { Footer } from "@/components/footer";
import { SHARE_IMAGE, SHARE_TWITTER } from "@/lib/seo";
import { LegalPage } from "@/components/legal-page";
import { Navbar } from "@/components/navbar";
import { DocTitle } from "@/components/page-prefs";
import { SiteShell } from "@/components/site-shell";
import { termsOfService } from "@/lib/legal";
import type { Metadata } from "next";

const title = "ব্যবহারের শর্তাবলি — SalesRescue";
const description = "SalesRescue ব্যবহারের নিয়ম: ফ্রি ট্রায়াল, প্যাকেজ, পেমেন্ট, রিফান্ড আর দায়িত্ব।";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/terms" },
  openGraph: { images: [SHARE_IMAGE], title, description, url: "/terms" },
  twitter: { ...SHARE_TWITTER, title, description },
};

export default function TermsPage() {
  return (
    <SiteShell>
      <DocTitle bn={title} en="Terms of Service — SalesRescue" />
      <Navbar />
      <LegalPage doc={termsOfService} />
      <Footer />
    </SiteShell>
  );
}
