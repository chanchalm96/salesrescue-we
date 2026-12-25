import Link from "next/link";
import type { Metadata } from "next";
import { ArrowRight, CheckCircle2, PackageX, PhoneCall, ShieldCheck, Truck, Wallet } from "lucide-react";
import { Footer } from "@/components/footer";
import { Navbar } from "@/components/navbar";
import { SiteShell } from "@/components/site-shell";
import { HOMEPAGE_PLANS } from "@/lib/plan-copy";
import { SHARE_IMAGE } from "@/lib/seo";

const title = "ফেক অর্ডার আর পার্সেল ফেরতে আর টাকা হারাবেন না — SalesRescue";
const description = "অর্ডার নেওয়ার আগেই দেখুন ক্রেতা আগে কতবার পার্সেল ফেরত দিয়েছে, অসম্পূর্ণ অর্ডার SMS-এ ফিরিয়ে আনুন, এক চাপে কুরিয়ার বুকিং। ১৪ দিন ফ্রি।";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/start" },
  robots: { index: false, follow: true },
  openGraph: { images: [SHARE_IMAGE], title, description, url: "/start" },
};

const fromPrice = Math.min(...HOMEPAGE_PLANS.map((p) => p.price).filter((p) => p > 0));
const bn = (n: number) => String(n).replace(/\d/g, (d) => "০১২৩৪৫৬৭৮৯"[Number(d)]).replace(/\B(?=(\d{3})+(?!\d))/g, ",");

const benefits = [
  { icon: ShieldCheck, title: "অর্ডারের আগেই ঝুঁকি চেক", text: "ক্রেতার নম্বর দিলেই দেখবেন সব কুরিয়ারে সে কতবার পার্সেল নিয়েছে আর কতবার ফেরত দিয়েছে। ঝুঁকি থাকলে আগাম টাকা চান।" },
  { icon: PhoneCall, title: "অসম্পূর্ণ অর্ডার ফিরে আসে", text: "যে ক্রেতা ফর্ম পূরণ করে চলে গেছে, তাকে অটো বাংলা SMS যায়। কল লিস্টে নম্বর আসে, কল করে অর্ডার কনফার্ম করুন।" },
  { icon: Truck, title: "এক চাপে কুরিয়ার বুকিং", text: "Steadfast, Pathao বা Carrybee-তে বুকিং, লেবেল প্রিন্ট আর ক্রেতাকে ট্র্যাকিং SMS, সব এক জায়গা থেকে।" },
  { icon: Wallet, title: "আসল লাভের হিসাব", text: "কুরিয়ারের কাছে কত COD টাকা পাওনা, বিজ্ঞাপন আর ফেরত খরচ বাদে মাসে আসল লাভ কত, পরিষ্কার দেখবেন।" },
];

const steps = [
  "২ মিনিটে ফ্রি অ্যাকাউন্ট খুলুন, কোনো কার্ড লাগবে না",
  "Facebook পেজ, WooCommerce, Shopify বা নিজের সাইট যুক্ত করুন",
  "প্রথম দিন থেকেই ফেক অর্ডার আটকান আর হারানো অর্ডার ফেরত আনুন",
];

const faqs = [
  { q: "আমার তো ওয়েবসাইট নেই, শুধু Facebook পেজ। চলবে?", a: "হ্যাঁ। পেজের জন্য এক পাতার অর্ডার লিংক আর ল্যান্ডিং পেজ পাবেন। Messenger-এর মেসেজ কপি করে বসালেও নম্বর আর ঠিকানা নিজে থেকে উঠে আসে।" },
  { q: "১৪ দিন পর কী হবে?", a: `নিজে থেকে কোনো টাকা কাটবে না। ভালো লাগলে bKash/Nagad-এ মাসে ৳${bn(fromPrice)} থেকে প্যাকেজ নেবেন, না নিলে অ্যাকাউন্ট বন্ধ থাকবে।` },
  { q: "মোবাইল থেকে চালানো যায়?", a: "হ্যাঁ। Android অ্যাপ আছে, নতুন অর্ডার এলেই নোটিফিকেশন পাবেন।" },
];

function Cta({ className = "" }: { className?: string }) {
  return (
    <Link href="/signup" className={`inline-flex items-center justify-center gap-2 rounded-full bg-[#10B981] px-7 py-4 text-lg font-bold text-[#fff] shadow-[0_12px_30px_rgba(16,185,129,0.35)] transition hover:bg-[#0EA371] ${className}`}>
      ১৪ দিন ফ্রি শুরু করুন <ArrowRight className="h-5 w-5" aria-hidden="true" />
    </Link>
  );
}

export default function StartPage() {
  return (
    <SiteShell>
      <Navbar />
      <main id="main" className="hero-shell relative overflow-hidden text-ivory">
        <div className="hero-grid pointer-events-none absolute inset-x-0 top-0 h-[42rem]" aria-hidden="true" />
        <section className="relative mx-auto w-full max-w-3xl px-4 pb-12 pt-28 text-center sm:px-6">
          <p className="mx-auto inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/6 px-4 py-1.5 text-sm font-semibold text-[#6EE7B7]">
            <PackageX className="h-4 w-4" aria-hidden="true" /> অনলাইন দোকানের জন্য
          </p>
          <h1 className="mt-5 text-3xl font-extrabold leading-tight sm:text-5xl">
            ফেক অর্ডার আর পার্সেল ফেরতে <span className="text-[#34D399]">আর টাকা হারাবেন না</span>
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-lg leading-relaxed text-ivory/80">
            অর্ডার পাঠানোর আগেই দেখুন ক্রেতা আগে কতবার পার্সেল ফেরত দিয়েছে। অসম্পূর্ণ অর্ডার ফিরিয়ে আনুন, এক চাপে কুরিয়ার বুক করুন।
          </p>
          <div className="mt-8 flex flex-col items-center gap-3">
            <Cta />
            <p className="text-sm text-ivory/60">কোনো কার্ড লাগবে না · ১৪ দিন সব ফিচার চালু · তারপর মাসে ৳{bn(fromPrice)} থেকে</p>
          </div>
        </section>

        <section className="relative mx-auto w-full max-w-3xl px-4 pb-12 sm:px-6">
          <div className="rounded-[1.4rem] border border-white/12 bg-[#07231A]/85 p-6 text-center">
            <p className="text-ivory/70">ধরুন মাসে ৩০০টা অর্ডার, তার ২০% ফেরত আসে</p>
            <p className="mt-2 text-2xl font-extrabold sm:text-3xl">৬০টা ফেরত × ৳১৫০ খরচ = <span className="text-[#FCA5A5]">৳৯,০০০ লস</span></p>
            <p className="mt-2 text-ivory/70">কুরিয়ার চার্জ আর রিটার্ন চার্জ মিলিয়ে, প্রতি মাসে। এর অর্ধেক আটকাতে পারলেই প্যাকেজের দাম কয়েকগুণ উঠে আসে।</p>
          </div>
        </section>

        <section className="relative mx-auto grid w-full max-w-5xl gap-4 px-4 pb-12 sm:grid-cols-2 sm:px-6">
          {benefits.map((b) => (
            <div key={b.title} className="rounded-[1.2rem] border border-white/12 bg-white/6 p-5">
              <b.icon className="h-7 w-7 text-[#34D399]" aria-hidden="true" />
              <h2 className="mt-3 text-lg font-bold">{b.title}</h2>
              <p className="mt-1.5 leading-relaxed text-ivory/75">{b.text}</p>
            </div>
          ))}
        </section>

        <section className="relative mx-auto w-full max-w-3xl px-4 pb-12 sm:px-6">
          <h2 className="text-center text-2xl font-extrabold">শুরু করা খুব সহজ</h2>
          <ol className="mt-5 grid gap-3">
            {steps.map((s, i) => (
              <li key={s} className="flex items-center gap-3 rounded-2xl border border-white/12 bg-white/6 p-4">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[#10B981] font-bold text-[#fff]">{bn(i + 1)}</span>
                <span className="text-ivory/85">{s}</span>
              </li>
            ))}
          </ol>
        </section>

        <section className="relative mx-auto w-full max-w-3xl px-4 pb-12 sm:px-6">
          <h2 className="text-center text-2xl font-extrabold">সাধারণ প্রশ্ন</h2>
          <div className="mt-5 grid gap-3">
            {faqs.map((f) => (
              <details key={f.q} className="rounded-2xl border border-white/12 bg-white/6 p-4">
                <summary className="cursor-pointer font-semibold">{f.q}</summary>
                <p className="mt-2 leading-relaxed text-ivory/75">{f.a}</p>
              </details>
            ))}
          </div>
        </section>

        <section className="relative mx-auto w-full max-w-3xl px-4 pb-28 text-center sm:px-6 sm:pb-20">
          <ul className="mx-auto mb-6 grid max-w-md gap-2 text-left text-ivory/80">
            {["সব কুরিয়ারের ফেরতের হিসাব এক জায়গায়", "বাংলায় সহজ প্যানেল আর Android অ্যাপ", "যেকোনো সময় বন্ধ করা যায়, কোনো চুক্তি নেই"].map((x) => (
              <li key={x} className="flex items-center gap-2"><CheckCircle2 className="h-5 w-5 text-[#34D399]" aria-hidden="true" /> {x}</li>
            ))}
          </ul>
          <Cta />
        </section>

        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-white/10 bg-[#07231A]/85 p-3 backdrop-blur sm:hidden">
          <Cta className="w-full !py-3 !text-base" />
        </div>
      </main>
      <Footer />
    </SiteShell>
  );
}
