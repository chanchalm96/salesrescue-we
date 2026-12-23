import { faqs } from "@/lib/content";

export const SITE_URL = "https://salesrescue.com";
export const SITE_NAME = "SalesRescue";
export const SITE_TITLE = "SalesRescue — অসম্পূর্ণ অর্ডার রিকভারি ও COD রিটার্ন সুরক্ষা";
export const SITE_TITLE_EN = "SalesRescue — Abandoned order recovery and COD return protection";
export const SITE_DESCRIPTION =
  "বাংলাদেশের অনলাইন স্টোর ও F-Commerce-এর জন্য অসম্পূর্ণ চেকআউট রিকভারি, ৫ কুরিয়ারের ডেলিভারি রেশিও চেক এবং স্মার্ট আংশিক COD। WooCommerce, Shopify, কাস্টম ওয়েবসাইট ও Facebook পেজ।";

export const SITE_KEYWORDS = [
  "COD রিটার্ন",
  "ফেক অর্ডার",
  "কুরিয়ার ফ্রড চেকার",
  "ডেলিভারি রেশিও চেক",
  "অসম্পূর্ণ অর্ডার রিকভারি",
  "abandoned cart recovery Bangladesh",
  "COD return protection",
  "courier fraud checker",
  "fake order Bangladesh",
  "F-Commerce",
  "Steadfast",
  "Pathao",
  "RedX",
  "Paperfly",
  "bKash",
  "Nagad",
  "WooCommerce",
  "Shopify",
];

/** Structured data for the home page (Organization, WebSite, product, FAQ). */
export function homeJsonLd() {
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": `${SITE_URL}/#org`,
        name: SITE_NAME,
        url: SITE_URL,
        logo: `${SITE_URL}/icon.svg`,
        areaServed: "BD",
      },
      {
        "@type": "WebSite",
        "@id": `${SITE_URL}/#website`,
        name: SITE_NAME,
        url: SITE_URL,
        inLanguage: ["bn-BD", "en"],
        publisher: { "@id": `${SITE_URL}/#org` },
      },
      {
        "@type": "SoftwareApplication",
        name: SITE_NAME,
        url: SITE_URL,
        applicationCategory: "BusinessApplication",
        operatingSystem: "Web",
        description: SITE_DESCRIPTION,
        inLanguage: "bn-BD",
        offers: [
          { "@type": "Offer", name: "Pilot package", price: "5000", priceCurrency: "BDT" },
          { "@type": "Offer", name: "Standard plan setup", price: "12000", priceCurrency: "BDT" },
        ],
        publisher: { "@id": `${SITE_URL}/#org` },
      },
      {
        "@type": "FAQPage",
        inLanguage: "bn-BD",
        mainEntity: faqs.map((item) => ({
          "@type": "Question",
          name: item.q,
          acceptedAnswer: { "@type": "Answer", text: item.a },
        })),
      },
    ],
  };
}

/** Escapes `<` so the JSON can't close the surrounding script tag. */
export function jsonLdScript(data: unknown) {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

/**
 * The site's share card (src/app/opengraph-image.tsx). A page that sets its own openGraph or
 * twitter metadata replaces the site-wide one, image and card type included, so every such page
 * must pass these again or WhatsApp and Facebook show the link with no picture.
 */
export const SHARE_IMAGE = {
  url: `${SITE_URL}/opengraph-image`,
  width: 1200,
  height: 630,
  alt: "SalesRescue",
};
export const SHARE_TWITTER = { card: "summary_large_image" as const, images: [SHARE_IMAGE.url] };
