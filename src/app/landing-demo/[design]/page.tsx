import { LandingView } from "@/components/landing/landing-view";
import { DESIGN_IDS, designById } from "@/lib/landing/content";
import { sampleContent } from "@/lib/landing/samples";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

/** What a shop sees before picking a design: the whole page with the starter text and sample photos. */
const DEMO: Record<string, { product: string; price: number; oldPrice: number; brand: string }> = {
  khati: { product: "সুন্দরবনের চাকের মধু", price: 950, oldPrice: 1200, brand: "মধুবাড়ি" },
  nakshi: { product: "থ্রি-পিস", price: 1400, oldPrice: 2500, brand: "রঙ্গন ফ্যাশন" },
  volt: { product: "ওয়্যারলেস ইয়ারবাডস", price: 1290, oldPrice: 1990, brand: "টেকবক্স" },
  phol: { product: "হিমসাগর আম", price: 1150, oldPrice: 1400, brand: "আমের হাট" },
  rup: { product: "অ্যালোভেরা ফেস ক্রিম", price: 650, oldPrice: 850, brand: "কোমল কেয়ার" },
  shekor: { product: "কালোজিরা গুঁড়া", price: 450, oldPrice: 550, brand: "প্রকৃতি ঘর" },
  bahar: { product: "লেদার হ্যান্ডব্যাগ", price: 1850, oldPrice: 2400, brand: "ঝোলা" },
  subas: { product: "উদ আতর", price: 690, oldPrice: 950, brand: "সুগন্ধি ঘর" },
  ghorowa: { product: "নন-স্টিক ফ্রাই প্যান", price: 1350, oldPrice: 1800, brand: "রান্নাঘর" },
  khushi: { product: "কাঠের শেপ সর্টার গাড়ি", price: 890, oldPrice: 1200, brand: "খেলাঘর" },
  olonkar: { product: "গোল্ড প্লেটেড ঝুমকা", price: 590, oldPrice: 850, brand: "গয়নাবাক্স" },
  nir: { product: "সুতি বিছানার চাদর সেট", price: 1650, oldPrice: 2200, brand: "আরামঘর" },
};

type Params = { params: Promise<{ design: string }> };

export function generateStaticParams() {
  return [...DESIGN_IDS].map((design) => ({ design }));
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { design } = await params;
  return { title: `ডেমো: ${designById(design).name[0]} ডিজাইন`, robots: { index: false, follow: false } };
}

export default async function LandingDemo({ params }: Params) {
  const { design } = await params;
  const demo = DEMO[design];
  if (!demo || !DESIGN_IDS.has(design)) notFound();
  const content = { ...sampleContent(design, demo.product, demo.price, demo.oldPrice), brand: demo.brand, phone: "01700000000", whatsapp: "01700000000" };
  return (
    <>
      <div className="sticky top-0 z-50 bg-[#111827] px-3 py-2 text-center text-[13px] text-white">
        ডেমো: “{designById(design).name[0]}” ডিজাইন। লেখা আর ছবি শুধু নমুনা, আপনি সব নিজের মতো বদলাতে পারবেন। এখান থেকে অর্ডার হবে না।
      </div>
      <LandingView pageId="demo" design={design} content={content} stock={{}} preview logoUrl={null} offerLive={false} />
    </>
  );
}
