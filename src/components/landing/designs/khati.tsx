import { Countdown, OrderLink } from "@/components/landing/bits";
import { OrderBox } from "@/components/landing/order-box";
import { ContactButtons, Headline, lowestPrice, on, Pic, Stars, Video, type DesignProps } from "@/components/landing/parts";
import { bnNum, discountPercent, imageUrl, taka } from "@/lib/landing/content";
import { Check, Phone, ShoppingCart, X } from "lucide-react";

/** Food and pure-goods shops: honey, ghee, pickles, dates. Cream paper, deep green and turmeric. */
export function KhatiDesign(props: DesignProps) {
  const { content: c, preview } = props;
  const { price, oldPrice } = lowestPrice(c);
  const off = discountPercent(price, oldPrice);
  const cta = (
    <OrderLink className="inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--lp-a)] px-7 py-3.5 text-lg font-bold text-[#2A1A05] shadow-[0_5px_0_#9A6410] transition active:translate-y-1 active:shadow-none">
      <ShoppingCart className="h-5 w-5" aria-hidden /> {c.cta}
    </OrderLink>
  );
  const heading = "font-[family-name:var(--lp-display)] font-extrabold leading-[1.25] text-[var(--lp-p)]";

  return (
    <div className="bg-[#FBF6EC] text-[#2B2A26]" style={{ backgroundImage: "radial-gradient(rgba(31,81,53,0.06) 1px, transparent 1px)", backgroundSize: "18px 18px" }}>
      {c.announcement ? <p className="bg-[var(--lp-p)] px-4 py-2 text-center text-[14px] font-semibold text-[#F7E3B5]">{c.announcement}</p> : null}

      <header className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
        <div className="flex items-center gap-2.5">
          {c.logo || props.logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={c.logo ? imageUrl(c.logo) : (props.logoUrl ?? "")} alt="" className="h-10 w-10 rounded-full border-2 border-white object-cover shadow" />
          ) : null}
          <span className="font-[family-name:var(--lp-display)] text-xl font-bold text-[var(--lp-p)]">{c.brand}</span>
        </div>
        {c.phone ? (
          <a href={`tel:${c.phone}`} className="inline-flex items-center gap-1.5 rounded-full border-2 border-[var(--lp-p)] px-3.5 py-1.5 text-sm font-bold text-[var(--lp-p)]">
            <Phone className="h-4 w-4" aria-hidden /> {bnNum(c.phone)}
          </a>
        ) : null}
      </header>

      {/* hero */}
      <section className="mx-auto grid max-w-6xl items-center gap-8 px-4 pb-12 pt-4 md:grid-cols-[1.1fr_1fr] md:pt-10">
        <div>
          <h1 className={`${heading} text-[34px] md:text-[52px]`}>
            <Headline
              text={c.headline}
              highlight={c.highlight}
              mark={(part) => (
                <span className="relative inline-block whitespace-nowrap text-[#B86E0A]">
                  {part}
                  <svg viewBox="0 0 200 12" preserveAspectRatio="none" className="absolute -bottom-1.5 left-0 h-3 w-full" aria-hidden>
                    <path d="M2 8 C 40 2, 80 2, 110 6 S 170 11, 198 4" fill="none" stroke="#D9911A" strokeWidth="4" strokeLinecap="round" />
                  </svg>
                </span>
              )}
            />
          </h1>
          {c.subheadline ? <p className="mt-5 max-w-xl text-[17px] leading-relaxed text-[#4A463E]">{c.subheadline}</p> : null}
          {price > 0 ? (
            <div className="mt-6 flex flex-wrap items-end gap-x-4 gap-y-2">
              <span className="font-[family-name:var(--lp-display)] text-5xl font-extrabold text-[var(--lp-p)]">{taka(price)}</span>
              {oldPrice > price ? <s className="mb-1.5 text-2xl text-[#9A9385]">{taka(oldPrice)}</s> : null}
              {off ? (
                <span className="mb-2 rounded-sm bg-[#C2341B] px-2.5 py-1 text-sm font-bold text-white [clip-path:polygon(0_0,100%_0,92%_50%,100%_100%,0_100%)] pr-5">
                  {bnNum(off)}% ছাড়
                </span>
              ) : null}
            </div>
          ) : null}
          {c.stockLeft > 0 ? (
            <div className="mt-4 max-w-sm">
              <p className="text-sm font-semibold text-[#9A3412]">স্টক আছে আর মাত্র {bnNum(c.stockLeft)}টা</p>
              <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-[#EADFC8]">
                <div className="h-full rounded-full bg-[#C2341B]" style={{ width: `${Math.max(8, Math.min(100, (c.stockLeft / 50) * 100))}%` }} />
              </div>
            </div>
          ) : null}
          <div className="mt-7 flex flex-wrap items-center gap-4">
            {cta}
            <span className="text-sm text-[#6B6559]">অগ্রিম টাকা লাগবে না</span>
          </div>
          {c.badges.length ? (
            <ul className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-[15px] font-semibold text-[var(--lp-p)]">
              {c.badges.map((b) => (
                <li key={b} className="inline-flex items-center gap-1.5">
                  <Check className="h-4 w-4 rounded-full bg-[var(--lp-p)] p-0.5 text-white" aria-hidden /> {b}
                </li>
              ))}
            </ul>
          ) : null}
        </div>
        <div className="relative mx-auto w-full max-w-md">
          <Pic id={c.heroImage} alt={c.headline} preview={preview} className="aspect-square w-full -rotate-2 rounded-[22px] border-[6px] border-white object-cover shadow-[0_18px_40px_-18px_rgba(31,81,53,0.55)]" />
          {c.badges[0] && (c.heroImage || preview) ? (
            <span className="absolute -bottom-5 -left-3 grid h-28 w-28 rotate-[-12deg] place-items-center rounded-full border-2 border-dashed border-[#F7E3B5] bg-[var(--lp-p)] p-3 text-center font-[family-name:var(--lp-display)] text-[15px] font-bold leading-tight text-[#F7E3B5] shadow-lg">
              {c.badges[0]}
            </span>
          ) : null}
        </div>
      </section>

      {/* why us */}
      {on(props, "features") && c.features.length ? (
        <section className="bg-[var(--lp-p)] px-4 py-14 text-white">
          <div className="mx-auto max-w-6xl">
            <h2 className="text-center font-[family-name:var(--lp-display)] text-3xl font-extrabold md:text-4xl">{c.featuresTitle}</h2>
            <div className="mt-9 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {c.features.map((f, i) => (
                <div key={f.title} className="rounded-2xl bg-[#FBF6EC] p-5 text-[#2B2A26]">
                  <span className="font-[family-name:var(--lp-display)] text-3xl font-extrabold text-[var(--lp-a)]">{bnNum(String(i + 1).padStart(2, "0"))}</span>
                  <h3 className="mt-1 text-xl font-bold text-[var(--lp-p)]">{f.title}</h3>
                  {f.text ? <p className="mt-1.5 leading-relaxed text-[#5A554B]">{f.text}</p> : null}
                </div>
              ))}
            </div>
            <div className="mt-9 text-center">{cta}</div>
          </div>
        </section>
      ) : null}

      {/* benefits */}
      {on(props, "benefits") && c.benefits.length ? (
        <section className="mx-auto grid max-w-6xl items-center gap-8 px-4 py-14 md:grid-cols-2">
          <div>
            <h2 className={`${heading} text-3xl md:text-4xl`}>{c.benefitsTitle}</h2>
            <ul className="mt-6 space-y-3">
              {c.benefits.map((b) => (
                <li key={b} className="flex gap-3 border-b border-dashed border-[#DCCFB2] pb-3 text-[17px]">
                  <span className="mt-1 h-3.5 w-3.5 shrink-0 rotate-45 rounded-[3px] bg-[var(--lp-a)]" aria-hidden />
                  {b}
                </li>
              ))}
            </ul>
          </div>
          <Pic id={c.benefitsImage} alt="" preview={preview} className="aspect-[4/3] w-full rounded-2xl object-cover" />
        </section>
      ) : null}

      {/* ours vs market */}
      {on(props, "comparison") && c.ours.length ? (
        <section className="px-4 pb-14">
          <div className="mx-auto max-w-4xl">
            <h2 className={`${heading} text-center text-3xl md:text-4xl`}>{c.comparisonTitle}</h2>
            <div className="mt-8 grid gap-4 md:grid-cols-2">
              <div className="overflow-hidden rounded-2xl border-2 border-[var(--lp-p)] bg-white">
                <p className="bg-[var(--lp-p)] px-5 py-3 text-lg font-bold text-white">{c.brand || "আমাদের"}</p>
                <ul className="space-y-3 p-5">
                  {c.ours.map((x) => (
                    <li key={x} className="flex gap-2.5">
                      <Check className="mt-0.5 h-5 w-5 shrink-0 text-[#15803D]" aria-hidden /> {x}
                    </li>
                  ))}
                </ul>
              </div>
              <div className="overflow-hidden rounded-2xl border-2 border-[#E2D6BE] bg-white/70">
                <p className="bg-[#EFE6D3] px-5 py-3 text-lg font-bold text-[#6B6559]">বাজারের সাধারণ পণ্য</p>
                <ul className="space-y-3 p-5 text-[#6B6559]">
                  {c.others.map((x) => (
                    <li key={x} className="flex gap-2.5">
                      <X className="mt-0.5 h-5 w-5 shrink-0 text-[#C2341B]" aria-hidden /> {x}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </section>
      ) : null}

      {on(props, "video") && c.video ? (
        <section className="mx-auto max-w-3xl px-4 pb-14">
          <Video url={c.video} className="rounded-2xl border-[6px] border-white shadow-lg" />
        </section>
      ) : null}

      {/* how to use */}
      {on(props, "steps") && c.steps.length ? (
        <section className="bg-[#F3EAD6] px-4 py-14">
          <div className="mx-auto max-w-5xl">
            <h2 className={`${heading} text-center text-3xl md:text-4xl`}>{c.stepsTitle}</h2>
            <ol className="mt-9 grid gap-6 md:grid-cols-3">
              {c.steps.map((s, i) => (
                <li key={s} className="relative flex items-start gap-4 md:flex-col md:items-center md:text-center">
                  <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full border-4 border-[#FBF6EC] bg-[var(--lp-a)] font-[family-name:var(--lp-display)] text-xl font-extrabold text-[#2A1A05] shadow">
                    {bnNum(i + 1)}
                  </span>
                  <p className="pt-2 text-[17px] font-semibold md:pt-0">{s}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>
      ) : null}

      {on(props, "specs") && c.specs.some((s) => s.value) ? (
        <section className="mx-auto max-w-2xl px-4 py-14">
          <table className="w-full overflow-hidden rounded-xl bg-white text-[16px]">
            <tbody>
              {c.specs.filter((s) => s.value).map((s) => (
                <tr key={s.label} className="border-b border-[#EFE6D3] last:border-0">
                  <th className="w-2/5 bg-[#F7F0E1] px-4 py-3 text-left font-semibold text-[var(--lp-p)]">{s.label}</th>
                  <td className="px-4 py-3">{s.value}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ) : null}

      {on(props, "gallery") && c.gallery.length ? (
        <section className="mx-auto max-w-6xl px-4 py-14">
          {c.galleryTitle ? <h2 className={`${heading} mb-8 text-center text-3xl`}>{c.galleryTitle}</h2> : null}
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {c.gallery.map((g) => (
              <Pic key={g} id={g} alt="" preview={false} className="aspect-square w-full rounded-xl object-cover" />
            ))}
          </div>
        </section>
      ) : null}

      {/* reviews */}
      {on(props, "reviews") && (c.reviews.length || c.reviewShots.length) ? (
        <section className="mx-auto max-w-6xl px-4 py-14">
          <h2 className={`${heading} text-center text-3xl md:text-4xl`}>{c.reviewsTitle}</h2>
          {c.reviewShots.length ? (
            <div className="mt-8 columns-2 gap-3 md:columns-3">
              {c.reviewShots.map((r) => (
                <Pic key={r} id={r} alt="ক্রেতার মেসেজ" preview={false} className="mb-3 w-full break-inside-avoid rounded-xl border border-[#E2D6BE] bg-white" />
              ))}
            </div>
          ) : null}
          {c.reviews.length ? (
            <div className="mt-8 grid gap-4 md:grid-cols-3">
              {c.reviews.map((r) => (
                <figure key={r.text} className="rounded-2xl border border-[#E8DCC3] bg-white p-5">
                  <Stars n={r.rating} className="text-lg text-[#E3A008]" />
                  <blockquote className="mt-2 leading-relaxed">{r.text}</blockquote>
                  {r.name ? <figcaption className="mt-3 font-semibold text-[var(--lp-p)]">— {r.name}</figcaption> : null}
                </figure>
              ))}
            </div>
          ) : null}
        </section>
      ) : null}

      {/* offer */}
      {on(props, "countdown") && props.offerLive ? (
        <section className="bg-[#173D28] px-4 py-12 text-center text-white">
          <h2 className="font-[family-name:var(--lp-display)] text-3xl font-extrabold text-[#F7E3B5]">{c.offerText || "অফার শেষ হচ্ছে"}</h2>
          <Countdown endsAt={c.offerEndsAt} className="mt-6 flex justify-center gap-3" boxClass="w-[72px] rounded-xl bg-[var(--lp-a)] py-3 text-[#2A1A05]" />
          <div className="mt-7">{cta}</div>
        </section>
      ) : null}

      {/* faq */}
      {on(props, "faq") && c.faq.length ? (
        <section className="mx-auto max-w-3xl px-4 py-14">
          <h2 className={`${heading} text-center text-3xl md:text-4xl`}>সাধারণ কিছু প্রশ্ন</h2>
          <div className="mt-8 space-y-3">
            {c.faq.map((f) => (
              <details key={f.q} className="group rounded-xl border border-[#E2D6BE] bg-white px-5 py-4 open:shadow-sm">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-[17px] font-bold text-[var(--lp-p)]">
                  {f.q}
                  <span className="text-2xl leading-none text-[var(--lp-a)] transition group-open:rotate-45">+</span>
                </summary>
                <p className="mt-3 leading-relaxed text-[#4A463E]">{f.a}</p>
              </details>
            ))}
          </div>
        </section>
      ) : null}

      {on(props, "contact") ? (
        <section className="px-4 pb-6 text-center">
          <p className="mb-3 text-lg font-semibold">অর্ডারের আগে কিছু জানতে চান?</p>
          <ContactButtons content={c} />
        </section>
      ) : null}

      {/* order */}
      <section id="order" className="scroll-mt-4 px-4 py-14">
        <div className="mx-auto max-w-5xl rounded-[26px] border-2 border-dashed border-[var(--lp-a)] bg-white p-4 md:p-8">
          <h2 className={`${heading} mb-7 text-center text-2xl md:text-3xl`}>অর্ডার করতে নিচের ফর্মটি পূরণ করুন</h2>
          <OrderBox pageId={props.pageId} design={props.design} content={c} stock={props.stock} preview={preview} />
        </div>
      </section>

      <footer className="bg-[var(--lp-p)] px-4 py-6 text-center text-sm text-[#F7E3B5]/90">
        {c.footer || `© ${c.brand}`}
        {c.phone ? <span className="ml-2">· {bnNum(c.phone)}</span> : null}
      </footer>
    </div>
  );
}
