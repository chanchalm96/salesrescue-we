import { LandingView } from "@/components/landing/landing-view";
import { imageUrl } from "@/lib/landing/content";
import { linkedStock, recordView, type LandingPage } from "@/lib/landing/pages";
import { SITE_URL } from "@/lib/seo";
import type { StoreRecord } from "@/lib/stores";
import type { Metadata } from "next";
import { cookies } from "next/headers";
import { after } from "next/server";
import Script from "next/script";

/** Page title, description and share image; `origin` is the shop's own domain when it has one. */
export function landingMetadata(found: { store: StoreRecord; page: LandingPage } | null, origin = SITE_URL): Metadata {
  if (!found) return { title: "পেজ পাওয়া যায়নি", robots: { index: false } };
  const c = found.page.content;
  const title = c.headline || c.products[0]?.name || found.store.name;
  const image = c.heroImage ? `${origin}${imageUrl(c.heroImage)}` : undefined;
  return {
    title: c.brand ? `${title} | ${c.brand}` : title,
    description: c.subheadline.slice(0, 160) || undefined,
    robots: { index: found.page.published, follow: found.page.published },
    openGraph: { title, description: c.subheadline.slice(0, 200) || undefined, images: image ? [{ url: image }] : undefined, type: "website" },
    other: { google: "notranslate" },
  };
}

function offerIsLive(endsAt: string): boolean {
  return Boolean(endsAt) && Date.parse(endsAt) > Date.now();
}

function chooseDesign(page: LandingPage, pinned: string | undefined): string {
  if (!page.designB) return page.design;
  if (pinned === page.design || pinned === page.designB) return pinned;
  return Math.random() < 0.5 ? page.design : page.designB;
}

/** A shop's landing page, on salesrescue.com/p/... or on the shop's own domain. */
export async function LandingRoute({ store, page, preview, design: asked }: { store: StoreRecord; page: LandingPage; preview: boolean; design?: string }) {
  const jar = await cookies();
  const design =
    preview && (asked === page.design || asked === page.designB) ? asked : chooseDesign(page, jar.get(`lp_${page.id.slice(0, 8)}`)?.value);
  const stock = await linkedStock(store.id, page.content);
  if (!preview) after(() => recordView(page.id, design).catch(() => undefined));
  const pixel = page.content.pixelId;

  return (
    <>
      {pixel && !preview ? (
        <Script id="fb-pixel" strategy="afterInteractive">
          {`!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init','${pixel}');fbq('track','PageView');fbq('track','ViewContent',{currency:'BDT'});`}
        </Script>
      ) : null}
      {preview && !page.published ? (
        <p className="sticky top-0 z-50 bg-[#1F2937] px-4 py-2 text-center text-sm text-white">প্রিভিউ — পেজটা এখনো চালু করা হয়নি, ক্রেতারা দেখতে পাচ্ছেন না</p>
      ) : null}
      <LandingView
        pageId={page.id}
        design={design}
        content={page.content}
        stock={stock}
        preview={preview}
        offerLive={offerIsLive(page.content.offerEndsAt)}
        logoUrl={store.logoUpdatedAt ? `/api/public/logo/${store.id}?v=${new Date(store.logoUpdatedAt).getTime()}` : null}
      />
    </>
  );
}
