import { OpenDemoButton } from "@/components/demo-request";
import { SectionHeading } from "@/components/section-heading";
import { pilotBullets, pricingNote, standardBullets } from "@/lib/content";
import { card, primaryBtn, secondaryBtn } from "@/lib/ui";
import { Check } from "lucide-react";

export function Pricing() {
  return (
    <section id="pricing" className="scroll-mt-24 px-4 py-16 sm:px-6 sm:py-24">
      <div className="mx-auto w-full max-w-6xl">
        <SectionHeading kicker="মূল্য" title="প্রাইসিং">
          <p>দুটি স্পষ্ট প্যাকেজ। লুকানো ইউজার-কাউন্ট বা ফি নেই।</p>
        </SectionHeading>

        <div className="mt-10 grid items-stretch gap-6 lg:grid-cols-2">
          <article className={`${card} relative flex flex-col border-2 border-emerald p-6 shadow-[0_0_0_1px_rgba(16,185,129,0.35),0_20px_50px_rgba(15,118,110,0.22)] sm:p-8`}>
            <p className="absolute -top-3 left-6 inline-flex min-h-7 items-center rounded-full bg-emerald px-3 text-xs font-semibold text-white">
              সীমিত পাইলট অফার
            </p>
            <h3 className="text-xl font-semibold leading-8">পাইলট প্যাকেজ (প্রথম ৩টি স্টোরের জন্য)</h3>
            <p className="mt-4">
              <span className="font-numeric text-4xl font-semibold tracking-tight tabular-nums">৳5,000</span>
              <span className="text-muted"> / এককালীন</span>
            </p>
            <p className="mt-1 text-sm text-muted">৩০ দিনের পূর্ণ সেটআপ ও ট্রায়াল</p>
            <p className="mt-4 rounded-xl bg-[#E8F6F1] px-3 py-2.5 text-sm font-semibold leading-6 text-emerald">
              এই ৩০ দিনে মাসিক ফি নেই — সেটআপ ও ট্রায়াল এককালীন
            </p>
            <ul className="mt-6 space-y-3 text-sm leading-6">
              {pilotBullets.map((item) => (
                <Bullet key={item}>{item}</Bullet>
              ))}
            </ul>
            <OpenDemoButton className={`${primaryBtn} mt-8 w-full`}>পাইলট স্লট বুক করুন</OpenDemoButton>
          </article>

          <article className={`${card} flex flex-col p-6 sm:p-8`}>
            <h3 className="text-xl font-semibold leading-8">স্ট্যান্ডার্ড প্ল্যান</h3>
            <p className="mt-4">
              <span className="font-numeric text-4xl font-semibold tracking-tight tabular-nums">৳12,000</span>
              <span className="text-muted"> সেটআপ</span>
            </p>
            <p className="mt-1 text-muted">
              + <span className="font-numeric font-semibold tabular-nums text-ink">৳5,000</span> / মাস
            </p>
            <ul className="mt-6 space-y-3 text-sm leading-6">
              {standardBullets.map((item) => (
                <Bullet key={item}>{item}</Bullet>
              ))}
            </ul>
            <OpenDemoButton className={`${secondaryBtn} mt-8 w-full`}>ডেমো রিকোয়েস্ট করুন</OpenDemoButton>
          </article>
        </div>

        <p className="mt-6 max-w-3xl text-sm leading-7 text-muted">{pricingNote}</p>
      </div>
    </section>
  );
}

function Bullet({ children }: { children: string }) {
  return (
    <li className="flex gap-3">
      <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald" aria-hidden="true" />
      <span>{children}</span>
    </li>
  );
}
