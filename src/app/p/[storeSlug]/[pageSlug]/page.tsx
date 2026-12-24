import { LandingView } from "@/components/landing/landing-view";
import { requireOwner } from "@/lib/auth";
import { imageUrl } from "@/lib/landing/content";
import { findPublicPage, linkedStock, recordView, type LandingPage } from "@/lib/landing/pages";
import { SITE_URL } from "@/lib/seo";
import type { Metadata } from "next";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { after, connection } from "next/server";
import Script from "next/script";

export const instant = false;

type Params = { params: Promise<{ storeSlug: string; pageSlug: string }>; searchParams: Promise<{ preview?: string; design?: string }> };

async function isOwner(storeId: string): Promise<boolean> {
  try {
    return (await requireOwner()).id === storeId;
  } catch {
    return false;
  }
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  await connection();
  const { storeSlug, pageSlug } = await params;
  const found = await findPublicPage(storeSlug, pageSlug).catch(() => null);
  if (!found) return { title: "পেজ পাওয়া যায়নি", robots: { index: false } };
  const c = found.page.content;
  const title = c.headline || c.products[0]?.name || found.store.name;
  const image = c.heroImage ? `${SITE_URL}${imageUrl(c.heroImage)}` : undefined;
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

export default async function LandingPageRoute({ params, searchParams }: Params) {
  await connection();
  const { storeSlug, pageSlug } = await params;
  const query = await searchParams;
  const found = await findPublicPage(storeSlug, pageSlug);
  if (!found) notFound();
  const { store, page } = found;
  const preview = query.preview === "1" && (await isOwner(store.id));
  if (!page.published && !preview) notFound();

  const jar = await cookies();
  const design =
    preview && (query.design === page.design || query.design === page.designB)
      ? query.design
      : chooseDesign(page, jar.get(`lp_${page.id.slice(0, 8)}`)?.value);
  const stock = await linkedStock(store.id, page.content);
  if (!preview) after(() => recordView(page.id, design).catch(() => undefined));
  const pixel = page.content.pixelId;
  const offerLive = offerIsLive(page.content.offerEndsAt);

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
        offerLive={offerLive}
        logoUrl={store.logoUpdatedAt ? `/api/public/logo/${store.id}?v=${new Date(store.logoUpdatedAt).getTime()}` : null}
      />
    </>
  );
}
