import { SampleBadge } from "@/components/sample-badge";
import { SectionHeading } from "@/components/section-heading";
import { courierColor } from "@/lib/brands";
import { platforms } from "@/lib/content";
import { formatTaka } from "@/lib/format";
import { courierPercent, profileForPhone } from "@/lib/risk";
import { card } from "@/lib/ui";

const sampleProfile = profileForPhone("01711-000111");
const sampleCouriers = sampleProfile.ok ? sampleProfile.profile.couriers : [];

const platformColor: Record<(typeof platforms)[number], string> = {
  WooCommerce: "#7F54B3",
  Shopify: "#95BF47",
  "Custom Website": "#10B981",
  "Facebook Page": "#1877F2",
};

export function FeatureBento() {
  return (
    <section className="px-4 pb-16 sm:px-6 sm:pb-24">
      <div className="mx-auto w-full max-w-6xl">
        <SectionHeading
          kicker="সুবিধা"
          title={
            <>
              কেন <span className="font-numeric">SalesRescue.com</span>
            </>
          }
        >
          <p>পাঁচটি কাজ এক ড্যাশবোর্ডে। কার্ডের ভেতরের অঙ্কগুলো স্যাম্পল — কোনো স্টোরের আসল হিসাব নয়।</p>
        </SectionHeading>

        <div className="mt-10 grid grid-cols-1 gap-4 lg:grid-cols-12">
          <article className={`${card} overflow-hidden p-6 sm:p-7 lg:col-span-7`}>
            <CardTitle index="01" title="অসম্পূর্ণ চেকআউট ও লিড রিকভারি" />
            <p className="mt-3 max-w-xl text-sm leading-7 text-muted sm:text-base">
              ৩০ মিনিটের বাংলা SMS + ১-ট্যাপ কল/WhatsApp
            </p>
            <div className="mt-6 rounded-2xl border border-line bg-[#F4F7F6] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-2 rounded-full bg-ink px-3 py-1 text-xs font-semibold text-ivory">
                  <span className="font-numeric tabular-nums">30:00</span>
                  টাইমার
                </span>
                <SampleBadge />
              </div>
              <div className="mt-4 max-w-md rounded-2xl rounded-bl-md bg-white px-4 py-3 shadow-[0_8px_20px_rgba(7,30,23,0.06)]">
                <p className="text-[11px] font-semibold text-emerald">SalesRescue SMS</p>
                <p className="mt-1 text-[15px] leading-7">
                  আপনার কার্টে <span className="font-numeric font-semibold tabular-nums">{formatTaka(2450)}</span> এর অর্ডার অসম্পূর্ণ আছে। এক ট্যাপে শেষ করুন।
                </p>
              </div>
              <div className="mt-3 flex flex-wrap gap-2 text-xs font-semibold">
                <span className="rounded-full border border-line bg-white px-3 py-1.5">কল</span>
                <span className="rounded-full border border-[#25D366]/40 bg-[#E9F9EF] px-3 py-1.5 text-[#128C4A]">WhatsApp</span>
              </div>
            </div>
          </article>

          <article className={`${card} p-6 sm:p-7 lg:col-span-5`}>
            <CardTitle index="02" title="৫-কুরিয়ার ডেলিভারি রেশিও গার্ড" />
            <p className="mt-3 text-sm leading-7 text-muted">Steadfast, Pathao, RedX, Paperfly, Carrybee</p>
            <div className="mt-5">
              <SampleBadge />
              <ul className="mt-3 space-y-2.5">
                {sampleCouriers.map((courier) => {
                  const percent = courierPercent(courier);
                  const color = courierColor[courier.name];
                  return (
                    <li key={courier.name} className="grid grid-cols-[5.5rem_minmax(0,1fr)_2.5rem] items-center gap-2">
                      <span className="flex items-center gap-1.5 font-numeric text-xs font-semibold">
                        <span className="h-2 w-2 rounded-full" style={{ backgroundColor: color }} aria-hidden="true" />
                        {courier.name}
                      </span>
                      <span className="h-1.5 overflow-hidden rounded-full bg-[#F3F1EA]">
                        <span className="block h-full rounded-full" style={{ width: `${percent}%`, backgroundColor: color }} />
                      </span>
                      <span className="font-numeric text-xs font-semibold tabular-nums">{percent}%</span>
                    </li>
                  );
                })}
              </ul>
            </div>
          </article>

          <article className={`${card} p-6 sm:p-7 lg:col-span-4`}>
            <CardTitle index="03" title="স্মার্ট আংশিক COD" />
            <p className="mt-3 text-sm leading-7 text-muted">
              ভালো কাস্টমারকে বিরক্ত না করে শুধু ঝুঁকিপূর্ণ অর্ডারে ৳৭০/৳১৩০ অগ্রিম
            </p>
            <div className="mt-5 space-y-2 text-sm">
              <SampleBadge />
              <div className="rounded-xl border border-line bg-ivory p-3">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs font-semibold text-muted">আংশিক COD</span>
                  <span className="relative h-6 w-11 rounded-full bg-emerald" aria-hidden="true">
                    <span className="absolute top-0.5 right-0.5 h-5 w-5 rounded-full bg-white" />
                  </span>
                </div>
                <p className="mt-3 flex items-center justify-between gap-3 rounded-lg bg-white px-3 py-2">
                  <span>ভালো রেশিও · ঢাকা</span>
                  <span className="font-numeric font-semibold">Full COD</span>
                </p>
                <p className="mt-2 flex items-center justify-between gap-2 rounded-lg bg-[#FDECEC] px-3 py-2">
                  <span>ঝুঁকিপূর্ণ</span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#E2136E] px-2.5 py-1 text-xs font-semibold text-white">
                    bKash <span className="font-numeric tabular-nums">৳130</span>
                  </span>
                </p>
              </div>
            </div>
          </article>

          <article className={`${card} p-6 sm:p-7 lg:col-span-4`}>
            <CardTitle index="04" title="ফেক ও ডুপ্লিকেট অর্ডার ব্লকার" />
            <p className="mt-3 text-sm leading-7 text-muted">বাংলা-ইংরেজি ডিজিট নর্মালাইজেশনসহ</p>
            <div className="mt-5 rounded-xl border border-[#F0C4C4] bg-[#FFF8F8] p-4">
              <SampleBadge />
              <p className="mt-4 inline-flex max-w-full flex-wrap items-center gap-2 rounded-full border border-[#F0C4C4] bg-white px-3 py-2 text-sm font-semibold">
                <span className="font-numeric tabular-nums">০১৭১১...</span>
                <span aria-hidden="true">→</span>
                <span className="text-danger">ডুপ্লিকেট ব্লকড</span>
              </p>
              <p className="mt-3 text-xs leading-5 text-muted">
                একই নম্বর বাংলা বা ইংরেজি অঙ্কে এলেও আলাদা অর্ডার হিসেবে গণনা হয় না।
              </p>
            </div>
          </article>

          <article className={`${card} p-6 sm:p-7 lg:col-span-4`}>
            <CardTitle index="05" title="সব প্ল্যাটফর্মে চলে" />
            <p className="mt-3 text-sm leading-7 text-muted">WooCommerce, Shopify, কাস্টম সাইট ও Facebook পেজ</p>
            <div className="relative mt-5 rounded-xl border border-line bg-ivory p-4">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-ink font-numeric text-xs font-bold text-ivory">
                SR
              </div>
              <ul className="mt-3 grid grid-cols-2 gap-2">
                {platforms.map((platform) => (
                  <li
                    key={platform}
                    className="flex items-center gap-2 rounded-lg border border-line bg-white px-2 py-2 text-xs font-semibold"
                  >
                    <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: platformColor[platform] }} aria-hidden="true" />
                    <span className="font-numeric">{platform}</span>
                  </li>
                ))}
              </ul>
            </div>
          </article>
        </div>
      </div>
    </section>
  );
}

function CardTitle({ index, title }: { index: string; title: string }) {
  return (
    <div className="flex items-start gap-3">
      <span className="font-numeric text-sm font-semibold text-emerald">{index}</span>
      <h3 className="text-lg font-semibold leading-7">{title}</h3>
    </div>
  );
}
