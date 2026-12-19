import { Footer } from "@/components/footer";
import { LegalPage } from "@/components/legal-page";
import { Navbar } from "@/components/navbar";
import { DocTitle } from "@/components/page-prefs";
import { SiteShell } from "@/components/site-shell";
import { dataDeletion } from "@/lib/legal";
import type { Metadata } from "next";

const title = "তথ্য মুছে ফেলার নির্দেশনা — SalesRescue.com";
const description = "SalesRescue.com থেকে দোকানের অ্যাকাউন্ট বা কাস্টমারের তথ্য কীভাবে মুছবেন।";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/data-deletion" },
  openGraph: { title, description, url: "/data-deletion" },
  twitter: { title, description },
};

export default function DataDeletionPage() {
  return (
    <SiteShell>
      <DocTitle bn={title} en="Data Deletion Instructions — SalesRescue.com" />
      <Navbar />
      <LegalPage doc={dataDeletion} />
      <Footer />
    </SiteShell>
  );
}
