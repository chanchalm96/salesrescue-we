import { Footer } from "@/components/footer";
import { SHARE_IMAGE, SHARE_TWITTER } from "@/lib/seo";
import { LegalPage } from "@/components/legal-page";
import { Navbar } from "@/components/navbar";
import { DocTitle } from "@/components/page-prefs";
import { SiteShell } from "@/components/site-shell";
import { dataDeletion } from "@/lib/legal";
import type { Metadata } from "next";

const title = "তথ্য মুছে ফেলার নির্দেশনা — SalesRescue";
const description = "SalesRescue থেকে দোকানের অ্যাকাউন্ট বা কাস্টমারের তথ্য কীভাবে মুছবেন।";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/data-deletion" },
  openGraph: { images: [SHARE_IMAGE], title, description, url: "/data-deletion" },
  twitter: { ...SHARE_TWITTER, title, description },
};

export default function DataDeletionPage() {
  return (
    <SiteShell>
      <DocTitle bn={title} en="Data Deletion Instructions — SalesRescue" />
      <Navbar />
      <LegalPage doc={dataDeletion} />
      <Footer />
    </SiteShell>
  );
}
