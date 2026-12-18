import type { Metadata, Viewport } from "next";
import { Hind_Siliguri, Plus_Jakarta_Sans } from "next/font/google";
import type { ReactNode } from "react";
import { SkipLink } from "@/components/skip-link";
import { siteBootScript } from "@/lib/site-pref-keys";
import "./globals.css";

const hind = Hind_Siliguri({
  subsets: ["bengali", "latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-hind",
  display: "swap",
});

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
  variable: "--font-jakarta",
  display: "swap",
});

export const metadata: Metadata = {
  title: "SalesRescue.com — অসম্পূর্ণ অর্ডার রিকভারি ও COD রিটার্ন সুরক্ষা",
  description:
    "বাংলাদেশের অনলাইন স্টোর ও F-Commerce-এর জন্য অসম্পূর্ণ চেকআউট রিকভারি, ৫ কুরিয়ারের ডেলিভারি রেশিও চেক এবং স্মার্ট আংশিক COD। WooCommerce, Shopify, কাস্টম ওয়েবসাইট ও Facebook পেজ।",
  applicationName: "SalesRescue.com",
};

export const viewport: Viewport = {
  themeColor: "#FAF9F6",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="bn" className={`${hind.variable} ${jakarta.variable} h-full antialiased`} suppressHydrationWarning>
      <body className="min-h-full bg-ivory font-sans text-ink">
        <script dangerouslySetInnerHTML={{ __html: siteBootScript }} />
        <SkipLink />
        {children}
      </body>
    </html>
  );
}
