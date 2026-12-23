import { AppDownload } from "@/components/app-download";
import { SHARE_IMAGE, SHARE_TWITTER } from "@/lib/seo";
import { Footer } from "@/components/footer";
import { Navbar } from "@/components/navbar";
import { DocTitle } from "@/components/page-prefs";
import { SiteShell } from "@/components/site-shell";
import type { Metadata } from "next";

const title = "SalesRescue Android অ্যাপ ডাউনলোড";
const description = "দোকানের লিড, অর্ডার আর কুরিয়ার রিস্ক চেক ফোনের অ্যাপে। নতুন অর্ডারের নোটিফিকেশন অ্যাপ বন্ধ থাকলেও।";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/app" },
  openGraph: { images: [SHARE_IMAGE], title, description, url: "/app" },
  twitter: { ...SHARE_TWITTER, title, description },
};

export default function AppPage() {
  return (
    <SiteShell>
      <DocTitle bn={title} en="Download the SalesRescue Android app" />
      <Navbar />
      <AppDownload />
      <Footer />
    </SiteShell>
  );
}
