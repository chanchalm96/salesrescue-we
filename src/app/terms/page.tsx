import { Footer } from "@/components/footer";
import { LegalPage } from "@/components/legal-page";
import { Navbar } from "@/components/navbar";
import { DocTitle } from "@/components/page-prefs";
import { SiteShell } from "@/components/site-shell";
import { termsOfService } from "@/lib/legal";
import type { Metadata } from "next";

const title = "ব্যবহারের শর্তাবলি — SalesRescue.com";
const description = "SalesRescue.com ব্যবহারের নিয়ম: ফ্রি ট্রায়াল, প্যাকেজ, পেমেন্ট, রিফান্ড আর দায়িত্ব।";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/terms" },
  openGraph: { title, description, url: "/terms" },
  twitter: { title, description },
};

export default function TermsPage() {
  return (
    <SiteShell>
      <DocTitle bn={title} en="Terms of Service — SalesRescue.com" />
      <Navbar />
      <LegalPage doc={termsOfService} />
      <Footer />
    </SiteShell>
  );
}
