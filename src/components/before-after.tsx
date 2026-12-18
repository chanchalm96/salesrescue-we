import { SampleBadge } from "@/components/sample-badge";

const before = [
  "প্রতিদিন ১০০ অর্ডারে ২০–২৫টা রিটার্ন",
  "অসম্পূর্ণ চেকআউট হারিয়ে যাওয়া",
  "ডেলিভারি + প্যাকেজিং + অ্যাড খরচে মাসে হাজার হাজার টাকা লস",
];

const after = [
  "৩০ মিনিটে অটো বাংলা SMS + ১-ট্যাপ কল/WhatsApp",
  "৫ কুরিয়ারের লাইভ রেশিও স্ক্যান",
  "শুধু ঝুঁকিপূর্ণ অর্ডারে ৳৭০/৳১৩০ bKash/Nagad অগ্রিম",
  "সাপ্তাহিক Telegram ROI",
];

export function BeforeAfter() {
  return (
    <section className="px-4 py-16 sm:px-6 sm:py-20" aria-labelledby="compare-title">
      <div className="mx-auto w-full max-w-6xl">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="max-w-2xl">
            <p className="text-sm font-semibold text-emerald">তুলনা</p>
            <h2 id="compare-title" className="mt-2 text-[1.7rem] font-semibold leading-snug tracking-tight text-balance sm:text-4xl">
              আগে বনাম এখন
            </h2>
          </div>
          <SampleBadge />
        </div>
        <div className="mt-8 grid gap-4 lg:grid-cols-2">
          <article className="overflow-hidden rounded-2xl border border-[#F0C4C4] bg-white shadow-[0_16px_40px_rgba(220,38,38,0.06)]">
            <header className="border-b border-[#F0C4C4] bg-[#FDECEC] px-5 py-4">
              <p className="text-xs font-semibold text-danger">ক্ষতির দিক</p>
              <h3 className="mt-1 text-lg font-semibold">SalesRescue ছাড়া (আগে)</h3>
            </header>
            <ul className="space-y-3 px-5 py-5">
              {before.map((item) => (
                <li key={item} className="flex gap-3 text-sm leading-7 text-ink">
                  <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-crimson" aria-hidden="true" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </article>
          <article className="overflow-hidden rounded-2xl border border-[#9ED9CF] bg-white shadow-[0_16px_40px_rgba(15,118,110,0.12)]">
            <header className="border-b border-[#9ED9CF] bg-[#E7F6F1] px-5 py-4">
              <p className="text-xs font-semibold text-emerald">রিকভারি</p>
              <h3 className="mt-1 text-lg font-semibold">SalesRescue ব্যবহারের পর</h3>
            </header>
            <ul className="space-y-3 px-5 py-5">
              {after.map((item) => (
                <li key={item} className="flex gap-3 text-sm leading-7 text-ink">
                  <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-safe" aria-hidden="true" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </article>
        </div>
        <p className="mt-4 text-sm leading-6 text-muted">
          উদাহরণ চিত্র — কোনো স্টোরের আসল রিপোর্ট নয়। ১০০ অর্ডারের হিসাবটি স্যাম্পল দৃশ্য।
        </p>
      </div>
    </section>
  );
}
