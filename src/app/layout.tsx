import { installCaptureScript } from "@/components/dashboard/pref-keys";
import { SitePixel } from "@/components/site-pixel";
import type { Metadata, Viewport } from "next";
import { Noto_Sans_Bengali, Plus_Jakarta_Sans } from "next/font/google";
import { Suspense, type ReactNode } from "react";
import { SkipLink } from "@/components/skip-link";
import { SITE_DESCRIPTION, SITE_KEYWORDS, SITE_NAME, SITE_TITLE, SITE_URL } from "@/lib/seo";
import { siteBootScript } from "@/lib/site-pref-keys";
import "./globals.css";

const bangla = Noto_Sans_Bengali({
  subsets: ["bengali", "latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-bangla",
  display: "swap",
});

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
  variable: "--font-jakarta",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: SITE_TITLE,
  description: SITE_DESCRIPTION,
  // Stops Chrome's "Translate this page?" bar: the site already has its own Bangla/English switch.
  // facebook-domain-verification: proves to Meta that this business owns salesrescue.com.
  other: { google: "notranslate", "facebook-domain-verification": "oobg9yjxolijz1hku2p5cvwwpfr9fc" },
  applicationName: SITE_NAME,
  keywords: SITE_KEYWORDS,
  authors: [{ name: SITE_NAME, url: SITE_URL }],
  creator: SITE_NAME,
  publisher: SITE_NAME,
  category: "business",
  alternates: { canonical: "/" },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1 },
  },
  openGraph: {
    type: "website",
    url: SITE_URL,
    siteName: SITE_NAME,
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    locale: "bn_BD",
    alternateLocale: ["en_US"],
  },
  twitter: {
    card: "summary_large_image",
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
  },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: "#FAF9F6",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="bn" translate="no" className={`notranslate ${bangla.variable} ${jakarta.variable} h-full antialiased`} suppressHydrationWarning>
      <body className="min-h-full bg-ivory font-sans text-ink">
        <script dangerouslySetInnerHTML={{ __html: siteBootScript }} />
        <script dangerouslySetInnerHTML={{ __html: installCaptureScript }} />
        <SkipLink />
        {children}
        <Suspense fallback={null}>
          <SitePixel />
        </Suspense>
      </body>
    </html>
  );
}
