import { Footer } from "@/components/footer";
import { FraudChecker } from "@/components/fraud-checker";
import { Navbar } from "@/components/navbar";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "ফ্রি কুরিয়ার ফ্রড চেকার — SalesRescue.com",
  description:
    "লগইন ছাড়াই বাংলাদেশি মোবাইল নম্বরের কুরিয়ার ডেলিভারি হিস্ট্রি দেখুন। দিনে ৫টি ফ্রি চেক। পার্সেল না থাকলে রেশিও দেখানো হয় না।",
};

export default function FraudCheckPage() {
  return (
    <>
      <Navbar />
      <main id="main" className="hero-shell relative min-h-screen overflow-hidden text-ivory">
        <div className="hero-grid pointer-events-none absolute inset-x-0 top-0 h-[42rem]" aria-hidden="true" />
        <div className="relative mx-auto w-full max-w-3xl px-4 pb-16 pt-28 sm:px-6">
          <p className="text-sm font-semibold text-[#34D399]">ফ্রি ফ্রড চেকার</p>
          <h1 className="mt-2 text-3xl font-semibold leading-snug tracking-tight text-balance text-white sm:text-5xl">
            এই নম্বরে ডেলিভারি হয়েছে, নাকি বাতিল?
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-8 text-ivory/75">
            Pathao, Steadfast, RedX, Paperfly, CarryBee সহ BD Courier যে কুরিয়ার ফেরত দেয়, সেগুলোর আসল হিস্ট্রি। লগইন লাগে না। দিনে ৫টি ফ্রি চেক।
          </p>
          <div className="mt-8 rounded-[1.4rem] border border-white/12 bg-[#07231A]/85 p-4 shadow-[0_24px_70px_rgba(0,0,0,0.28)] sm:p-6">
            <FraudChecker />
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}
