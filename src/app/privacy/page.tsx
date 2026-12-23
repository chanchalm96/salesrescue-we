import { Footer } from "@/components/footer";
import { SHARE_IMAGE, SHARE_TWITTER } from "@/lib/seo";
import { LegalPage } from "@/components/legal-page";
import { Navbar } from "@/components/navbar";
import { DocTitle } from "@/components/page-prefs";
import { SiteShell } from "@/components/site-shell";
import { privacyPolicy } from "@/lib/legal";
import type { Metadata } from "next";

const title = "প্রাইভেসি পলিসি — SalesRescue";
const description = "SalesRescue কোন তথ্য রাখে, কেন রাখে, কার সাথে শেয়ার করে আর কীভাবে মুছবেন।";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/privacy" },
  openGraph: { images: [SHARE_IMAGE], title, description, url: "/privacy" },
  twitter: { ...SHARE_TWITTER, title, description },
};

export default function PrivacyPage() {
  return (
    <SiteShell>
      <DocTitle bn={title} en="Privacy Policy — SalesRescue" />
      <Navbar />
      <LegalPage doc={privacyPolicy} />
      <Footer />
    </SiteShell>
  );
}
