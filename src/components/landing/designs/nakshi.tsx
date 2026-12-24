import { Countdown, OrderLink } from "@/components/landing/bits";
import { OrderBox } from "@/components/landing/order-box";
import { ContactButtons, Headline, lowestPrice, on, Pic, Stars, Video, type DesignProps } from "@/components/landing/parts";
import { bnNum, discountPercent, imageUrl, taka } from "@/lib/landing/content";

/** A small diamond between two thin gold lines: the divider used across this design. */
function Rule({ className = "" }: { className?: string }) {
  return (
    <div className={`flex items-center justify-center gap-3 ${className}`} aria-hidden>
      <span className="h-px w-14 bg-[var(--lp-a)]" />
      <span className="h-2 w-2 rotate-45 border border-[var(--lp-a)]" />
      <span className="h-px w-14 bg-[var(--lp-a)]" />
    </div>
  );
}

/** Clothing: panjabi, saree, three-piece. Ivory, maroon and old gold, with a serif headline. */
export function NakshiDesign(props: DesignProps) {
  const { content: c, preview } = props;
  const { price, oldPrice } = lowestPrice(c);
  const off = discountPercent(price, oldPrice);
  const serif = "font-[family-name:var(--lp-serif)] font-normal leading-[1.3] text-[var(--lp-p)]";
  const sizes = c.products[0]?.options ?? [];
  const cta = (
    <OrderLink className="inline-flex items-center justify-center rounded-full bg-[var(--lp-p)] px-8 py-3.5 text-lg font-semibold tracking-wide text-[#FBEFD9] ring-1 ring-[var(--lp-a)] ring-offset-4 ring-offset-[#FAF6EF] transition hover:brightness-110">
      {c.cta}
    </OrderLink>
  );

  return (
    <div className="bg-[#FAF6EF] text-[#2E2224]">
      {c.announcement ? <p className="border-b border-[var(--lp-a)]/40 bg-[var(--lp-p)] px-4 py-2 text-center text-[14px] tracking-wide text-[#F3DFB4]">{c.announcement}</p> : null}

      <header className="mx-auto flex max-w-6xl flex-col items-center px-4 pb-2 pt-5">
        {c.logo || props.logoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={c.logo ? imageUrl(c.logo) : (props.logoUrl ?? "")} alt="" className="mb-2 h-12 w-12 rounded-full object-cover ring-1 ring-[var(--lp-a)] ring-offset-2 ring-offset-[#FAF6EF]" />
        ) : null}
        <span className={`${serif} text-2xl tracking-wide`}>{c.brand}</span>
      </header>

      {/* hero */}
      <section className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-8 md:grid-cols-2 md:py-14">
        <div className="order-2 text-center md:order-1 md:text-left">
          <h1 className={`${serif} text-[34px] md:text-[50px]`}>
            <Headline text={c.headline} highlight={c.highlight} mark={(part) => <span className="text-[#A87B2B]">{part}</span>} />
          </h1>
          <Rule className="mt-5 md:justify-start" />
          {c.subheadline ? <p className="mt-5 text-[17px] leading-relaxed text-[#5B4A4C]">{c.subheadline}</p> : null}
          {price > 0 ? (
            <div className="mt-7 inline-flex items-center gap-4 border-y border-[var(--lp-a)]/50 py-3">
              <span className="text-4xl font-bold text-[var(--lp-p)]">{taka(price)}</span>
              {oldPrice > price ? <s className="text-xl text-[#9B8B8D]">{taka(oldPrice)}</s> : null}
              {off ? <span className="rounded-full border border-[var(--lp-p)] px-3 py-0.5 text-sm font-semibold text-[var(--lp-p)]">{bnNum(off)}% কম</span> : null}
            </div>
          ) : null}
          {sizes.length > 1 ? (
            <div className="mt-5 flex flex-wrap items-center justify-center gap-2 md:justify-start">
              <span className="text-sm text-[#7A686A]">সাইজ:</span>
              {sizes.map((s) => (
                <span key={s} className="min-w-10 border border-[#CDB9A0] bg-white px-2.5 py-1 text-center text-sm font-semibold">
                  {s}
                </span>
              ))}
            </div>
          ) : null}
          <div className="mt-8">{cta}</div>
          {c.badges.length ? (
            <ul className="mt-7 flex flex-wrap justify-center gap-x-4 gap-y-2 text-[14px] text-[#6E5B5D] md:justify-start">
              {c.badges.map((b, i) => (
                <li key={b} className="flex items-center gap-4">
                  {i > 0 ? <span className="h-1 w-1 rounded-full bg-[var(--lp-a)]" aria-hidden /> : null}
                  {b}
                </li>
              ))}
            </ul>
          ) : null}
        </div>
        <div className="relative order-1 mx-auto w-full max-w-md md:order-2">
          <div className="absolute inset-0 translate-x-3 translate-y-3 border border-[var(--lp-a)]" aria-hidden />
          <Pic id={c.heroImage} alt={c.headline} preview={preview} className="relative aspect-[4/5] w-full object-cover" />
        </div>
      </section>

      {/* features: three columns split by gold lines */}
      {on(props, "features") && c.features.length ? (
        <section className="border-y border-[var(--lp-a)]/40 bg-[#F3EBDD] px-4 py-14">
          <h2 className={`${serif} text-center text-3xl md:text-4xl`}>{c.featuresTitle}</h2>
          <Rule className="mt-4" />
          <div className="mx-auto mt-10 grid max-w-5xl divide-y divide-[var(--lp-a)]/40 md:grid-cols-3 md:divide-x md:divide-y-0">
            {c.features.slice(0, 6).map((f) => (
              <div key={f.title} className="px-6 py-5 text-center">
                <h3 className={`${serif} text-2xl`}>{f.title}</h3>
                {f.text ? <p className="mt-2 leading-relaxed text-[#5B4A4C]">{f.text}</p> : null}
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {/* gallery */}
      {on(props, "gallery") && (c.gallery.length || c.products.some((p) => p.image)) ? (
        <section className="mx-auto max-w-6xl px-4 py-14">
          {c.galleryTitle ? (
            <>
              <h2 className={`${serif} text-center text-3xl md:text-4xl`}>{c.galleryTitle}</h2>
              <Rule className="mt-4" />
            </>
          ) : null}
          {c.products.filter((p) => p.image).length > 1 ? (
            <div className="mt-10 grid grid-cols-2 gap-4 md:grid-cols-3">
              {c.products.filter((p) => p.image).map((p) => (
                <figure key={p.id} className="bg-white p-2 shadow-[0_10px_30px_-20px_rgba(110,30,43,0.5)]">
                  <Pic id={p.image} alt={p.name} preview={false} className="aspect-[4/5] w-full object-cover" />
                  <figcaption className="px-1 pb-1 pt-3 text-center">
                    <span className="block font-semibold">{p.name}</span>
                    <span className="text-[var(--lp-p)]">{taka(p.price)}</span>
                    <OrderLink productId={p.id} className="mt-2 block border border-[var(--lp-p)] py-1.5 text-sm font-semibold text-[var(--lp-p)] hover:bg-[var(--lp-p)] hover:text-white">
                      এটা নেব
                    </OrderLink>
                  </figcaption>
                </figure>
              ))}
            </div>
          ) : null}
          {c.gallery.length ? (
            <div className="mt-6 columns-2 gap-4 md:columns-3">
              {c.gallery.map((g) => (
                <Pic key={g} id={g} alt="" preview={false} className="mb-4 w-full break-inside-avoid object-cover" />
              ))}
            </div>
          ) : null}
        </section>
      ) : null}

      {on(props, "video") && c.video ? (
        <section className="mx-auto max-w-3xl px-4 pb-14">
          <Video url={c.video} className="ring-1 ring-[var(--lp-a)] ring-offset-4 ring-offset-[#FAF6EF]" />
        </section>
      ) : null}

      {/* fabric details */}
      {on(props, "specs") && c.specs.some((s) => s.value) ? (
        <section className="mx-auto max-w-xl px-4 pb-14">
          <h2 className={`${serif} text-center text-3xl`}>পণ্যের বিবরণ</h2>
          <Rule className="mt-4" />
          <dl className="mt-8 space-y-3 text-[17px]">
            {c.specs.filter((s) => s.value).map((s) => (
              <div key={s.label} className="flex items-baseline gap-2">
                <dt className="text-[#7A686A]">{s.label}</dt>
                <span className="flex-1 border-b border-dotted border-[#CDB9A0]" aria-hidden />
                <dd className="font-semibold">{s.value}</dd>
              </div>
            ))}
          </dl>
        </section>
      ) : null}

      {on(props, "benefits") && c.benefits.length ? (
        <section className="mx-auto max-w-3xl px-4 pb-14">
          {c.benefitsTitle ? <h2 className={`${serif} text-center text-3xl`}>{c.benefitsTitle}</h2> : null}
          <ul className="mt-6 grid gap-3 sm:grid-cols-2">
            {c.benefits.map((b) => (
              <li key={b} className="flex gap-3 bg-white px-4 py-3">
                <span className="mt-2 h-2 w-2 shrink-0 rotate-45 bg-[var(--lp-a)]" aria-hidden /> {b}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {/* reviews */}
      {on(props, "reviews") && (c.reviews.length || c.reviewShots.length) ? (
        <section className="bg-[var(--lp-p)] px-4 py-14 text-[#FBEFD9]">
          <h2 className="text-center font-[family-name:var(--lp-serif)] text-3xl md:text-4xl">{c.reviewsTitle}</h2>
          <Rule className="mt-4" />
          {c.reviews.length ? (
            <div className="mx-auto mt-10 grid max-w-5xl gap-6 md:grid-cols-3">
              {c.reviews.map((r) => (
                <figure key={r.text} className="text-center">
                  <span className="font-[family-name:var(--lp-serif)] text-6xl leading-none text-[var(--lp-a)]" aria-hidden>
                    “
                  </span>
                  <blockquote className="-mt-4 leading-relaxed">{r.text}</blockquote>
                  <Stars n={r.rating} className="mt-3 block text-[var(--lp-a)]" />
                  {r.name ? <figcaption className="mt-1 text-sm opacity-80">{r.name}</figcaption> : null}
                </figure>
              ))}
            </div>
          ) : null}
          {c.reviewShots.length ? (
            <div className="mx-auto mt-10 max-w-5xl columns-2 gap-3 md:columns-3">
              {c.reviewShots.map((r) => (
                <Pic key={r} id={r} alt="ক্রেতার মেসেজ" preview={false} className="mb-3 w-full break-inside-avoid rounded-md" />
              ))}
            </div>
          ) : null}
        </section>
      ) : null}

      {on(props, "countdown") && props.offerLive ? (
        <section className="px-4 py-12 text-center">
          <h2 className={`${serif} text-3xl`}>{c.offerText || "অফার চলবে আর"}</h2>
          <Countdown
            endsAt={c.offerEndsAt}
            className="mt-6 flex justify-center gap-3"
            boxClass="w-[72px] border border-[var(--lp-a)] bg-white py-3 text-[var(--lp-p)]"
          />
          <div className="mt-8">{cta}</div>
        </section>
      ) : null}

      {on(props, "faq") && c.faq.length ? (
        <section className="mx-auto max-w-3xl px-4 py-14">
          <h2 className={`${serif} text-center text-3xl md:text-4xl`}>জিজ্ঞাসা</h2>
          <Rule className="mt-4" />
          <div className="mt-8 divide-y divide-[#E3D5C0] border-y border-[#E3D5C0]">
            {c.faq.map((f) => (
              <details key={f.q} className="group py-4">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-[17px] font-semibold">
                  {f.q}
                  <span className="text-[var(--lp-a)] transition group-open:rotate-180" aria-hidden>
                    ▾
                  </span>
                </summary>
                <p className="mt-2 leading-relaxed text-[#5B4A4C]">{f.a}</p>
              </details>
            ))}
          </div>
        </section>
      ) : null}

      {on(props, "contact") ? <ContactButtons content={c} className="flex flex-wrap justify-center gap-2.5 px-4 pb-4" buttonClass="inline-flex items-center gap-2 rounded-full px-5 py-2.5 font-semibold text-white" /> : null}

      <section id="order" className="scroll-mt-4 px-4 py-14">
        <div className="mx-auto max-w-5xl border border-[var(--lp-a)] bg-white">
          <div className="bg-[var(--lp-p)] px-5 py-4 text-center">
            <h2 className="font-[family-name:var(--lp-serif)] text-2xl text-[#FBEFD9] md:text-3xl">অর্ডার ফর্ম</h2>
            <p className="mt-1 text-sm text-[#F3DFB4]">নাম, নম্বর আর ঠিকানা দিন — আমরা ফোন করে কনফার্ম করব</p>
          </div>
          <div className="p-4 md:p-8">
            <OrderBox pageId={props.pageId} design={props.design} content={c} stock={props.stock} preview={preview} />
          </div>
        </div>
      </section>

      <footer className="border-t border-[var(--lp-a)]/40 px-4 py-7 text-center text-sm text-[#7A686A]">
        <span className={`${serif} text-lg`}>{c.brand}</span>
        <p className="mt-1">{c.footer || (c.phone ? `অর্ডার ও তথ্য: ${bnNum(c.phone)}` : "")}</p>
      </footer>
    </div>
  );
}
