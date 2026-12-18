import { OpenDemoButton } from "@/components/demo-request";

export function FinalCta() {
  return (
    <section className="bg-[#041510] px-4 py-16 text-ivory sm:px-6 sm:py-24">
      <div className="mx-auto w-full max-w-3xl text-center">
        <h2 className="text-[1.7rem] font-semibold leading-snug tracking-tight text-balance text-white sm:text-4xl">
          আপনার স্টোরের জন্য ফ্রি ডেমো সেটআপ দেখতে চান?
        </h2>
        <p className="mx-auto mt-4 max-w-xl text-base leading-8 text-ivory/75">
          নাম, স্টোর বা পেজ লিংক, দৈনিক অর্ডার ও WhatsApp নম্বর দিন। কনফার্মেশন শুধু এই পেজেই থাকে।
        </p>
        <OpenDemoButton className="glow-btn mt-8">ডেমো রিকোয়েস্ট করুন</OpenDemoButton>
        <div className="mt-5 flex flex-wrap items-center justify-center gap-4 text-sm">
          <a href="/signup" className="font-semibold text-[#34D399]">
            অ্যাকাউন্ট খুলুন
          </a>
          <a href="/login" className="font-medium text-ivory/80 hover:text-white">
            লগইন
          </a>
        </div>
      </div>
    </section>
  );
}
