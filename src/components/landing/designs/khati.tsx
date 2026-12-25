import { Countdown, OrderLink, PhotoGallery } from "@/components/landing/bits";
import { OrderBox } from "@/components/landing/order-box";
import { ContactButtons, Headline, heroPhotos, lowestPrice, on, Pic, ReviewShots, Stars, Stories, Video, type DesignProps } from "@/components/landing/parts";
import { bnNum, discountPercent, imageUrl, taka } from "@/lib/landing/content";
import { CheckCircle2, Phone, ShoppingCart, XCircle } from "lucide-react";

/** Food (honey, ghee, dates, pickles): white page, green bands, real photos big, plain check lists. */
export function KhatiDesign(props: DesignProps) {
  const c = props.content;
  const { preview } = props;
  const { price, oldPrice } = lowestPrice(c);
  const off = discountPercent(price, oldPrice);
  const photos = heroPhotos(c);
  const btn =
    "inline-flex items-center justify-center gap-2 rounded-md bg-[var(--lp-p)] px-7 py-3.5 text-[17px] font-bold text-white shadow-sm transition hover:brightness-110";
  const h2 = "font-[family-name:var(--lp-display)] text-[26px] font-bold leading-tight md:text-[34px]";
  const wrap = "mx-auto max-w-5xl px-4";

  return (
    <div className="bg-white text-[var(--lp-ink)]">
      {c.announcement ? <div className="bg-[var(--lp-p)] px-3 py-2 text-center text-sm font-semibold text-white">{c.announcement}</div> : null}

      <header className={`${wrap} flex items-center justify-between gap-3 py-3`}>
        <div className="flex items-center gap-2.5">
          {c.logo || props.logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={c.logo ? imageUrl(c.logo) : props.logoUrl!} alt="" className="h-11 w-11 rounded-full object-cover" />
          ) : null}
          <span className="font-[family-name:var(--lp-display)] text-xl font-bold text-[var(--lp-p)]">{c.brand}</span>
        </div>
        {c.phone ? (
          <a href={`tel:${c.phone}`} className="inline-flex items-center gap-1.5 rounded-md bg-[color-mix(in_srgb,var(--lp-p)_10%,white)] px-3 py-2 text-sm font-bold text-[var(--lp-p)]">
            <Phone className="h-4 w-4" aria-hidden /> {bnNum(c.phone)}
          </a>
        ) : null}
      </header>

      {/* Top: what it is, the price, and the photos */}
      <section className="bg-[color-mix(in_srgb,var(--lp-p)_5%,white)] pb-10 pt-6 md:pb-14 md:pt-10">
        <div className={`${wrap} grid items-center gap-8 md:grid-cols-2`}>
          <div className="order-2 md:order-1">
            <h1 className="font-[family-name:var(--lp-display)] text-[32px] font-bold leading-[1.2] text-[var(--lp-p)] md:text-[44px]">
              <Headline text={c.headline} highlight={c.highlight} mark={(t) => <span className="text-[var(--lp-a)]">{t}</span>} />
            </h1>
            {c.subheadline ? <p className="mt-4 text-[17px] leading-relaxed text-[var(--lp-muted)]">{c.subheadline}</p> : null}
            {price ? (
              <div className="mt-5 flex flex-wrap items-center gap-3">
                <span className="font-[family-name:var(--lp-display)] text-4xl font-bold">{taka(price)}</span>
                {oldPrice > price ? <s className="text-xl text-[var(--lp-muted)]">{taka(oldPrice)}</s> : null}
                {off ? <span className="rounded bg-[#DC2626] px-2 py-1 text-sm font-bold text-white">{bnNum(off)}% ছাড়</span> : null}
              </div>
            ) : null}
            <OrderLink className={`${btn} mt-6 w-full sm:w-auto`}>
              <ShoppingCart className="h-5 w-5" aria-hidden /> {c.cta}
            </OrderLink>
            {c.badges.length ? (
              <ul className="mt-5 grid gap-2 sm:grid-cols-2">
                {c.badges.map((b) => (
                  <li key={b} className="flex items-center gap-2 font-semibold">
                    <CheckCircle2 className="h-5 w-5 shrink-0 text-[var(--lp-p)]" aria-hidden /> {b}
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
          <div className="order-1 md:order-2">
            {photos.length ? (
              <PhotoGallery ids={photos} alt={c.headline} frameClass="rounded-xl border-4 border-white shadow-lg" />
            ) : (
              <Pic id="" alt="" preview={preview} className="aspect-square w-full rounded-xl" />
            )}
          </div>
        </div>
      </section>

      {on(props, "features") && c.features.length ? (
        <section className="bg-[var(--lp-p)] py-12 text-white md:py-16">
          <div className={wrap}>
            <h2 className={`${h2} text-center`}>{c.featuresTitle}</h2>
            <div className={`mt-8 grid gap-4 sm:grid-cols-2 ${c.features.length >= 4 ? "lg:grid-cols-4" : "lg:grid-cols-3"}`}>
              {c.features.map((f) => (
                <div key={f.title} className="rounded-lg bg-white p-5 text-center text-[var(--lp-ink)]">
                  <CheckCircle2 className="mx-auto h-9 w-9 text-[var(--lp-p)]" aria-hidden />
                  <h3 className="mt-3 text-lg font-bold">{f.title}</h3>
                  {f.text ? <p className="mt-1.5 text-[15px] leading-relaxed text-[var(--lp-muted)]">{f.text}</p> : null}
                </div>
              ))}
            </div>
          </div>
        </section>
      ) : null}

      {on(props, "stories") && c.stories.length ? (
        <section className="py-12 md:py-16">
          <div className={wrap}>
            <Stories
              content={c}
              preview={preview}
              imageClass="rounded-xl"
              titleClass="font-[family-name:var(--lp-display)] text-2xl font-bold text-[var(--lp-p)] md:text-3xl"
              textClass="mt-3 text-[17px] leading-relaxed text-[var(--lp-muted)]"
            />
          </div>
        </section>
      ) : null}

      {on(props, "benefits") && c.benefits.length ? (
        <section className="bg-[color-mix(in_srgb,var(--lp-p)_5%,white)] py-12 md:py-16">
          <div className={`${wrap} grid items-center gap-8 ${c.benefitsImage ? "md:grid-cols-2" : ""}`}>
            <div>
              <h2 className={`${h2} text-[var(--lp-p)]`}>{c.benefitsTitle}</h2>
              <ul className="mt-6 divide-y divide-[var(--lp-line)]">
                {c.benefits.map((b) => (
                  <li key={b} className="flex items-start gap-2.5 py-2.5 text-[17px]">
                    <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[var(--lp-p)]" aria-hidden /> {b}
                  </li>
                ))}
              </ul>
            </div>
            {c.benefitsImage ? <Pic id={c.benefitsImage} alt={c.benefitsTitle} preview={preview} className="aspect-square w-full rounded-xl object-cover shadow-md" /> : null}
          </div>
        </section>
      ) : null}

      {price ? (
        <section className="py-12 md:py-16">
          <div className="mx-auto max-w-3xl px-4">
            <div className="overflow-hidden rounded-xl border-2 border-[var(--lp-p)] text-center">
              <p className="bg-[var(--lp-p)] px-4 py-3 font-[family-name:var(--lp-display)] text-xl font-bold text-white md:text-2xl">
                {props.offerLive && c.offerText ? c.offerText : "আজই অর্ডার করলে পাচ্ছেন বিশেষ দাম"}
              </p>
              <div className="p-6">
                {oldPrice > price ? (
                  <p className="text-lg text-[var(--lp-muted)]">
                    নিয়মিত দাম: <s>{taka(oldPrice)}</s>
                  </p>
                ) : null}
                <p className="mt-1 font-[family-name:var(--lp-display)] text-3xl font-bold text-[var(--lp-p)] md:text-4xl">অফার দাম: মাত্র {taka(price)}</p>
                {on(props, "countdown") && props.offerLive ? (
                  <Countdown endsAt={c.offerEndsAt} className="mt-5 flex justify-center gap-2.5" boxClass="w-[70px] rounded-md bg-[var(--lp-p)] py-2.5 text-white" />
                ) : null}
                <OrderLink className={`${btn} mt-6`}>
                  <ShoppingCart className="h-5 w-5" aria-hidden /> {c.cta}
                </OrderLink>
              </div>
            </div>
          </div>
        </section>
      ) : null}

      {on(props, "comparison") && c.ours.length ? (
        <section className="bg-[color-mix(in_srgb,var(--lp-p)_5%,white)] py-12 md:py-16">
          <div className="mx-auto max-w-4xl px-4">
            <h2 className={`${h2} text-center text-[var(--lp-p)]`}>{c.comparisonTitle}</h2>
            <div className="mt-8 grid gap-4 md:grid-cols-2">
              <div className="rounded-lg border-2 border-[var(--lp-p)] bg-white p-5">
                <p className="mb-3 text-lg font-bold text-[var(--lp-p)]">{c.brand || "আমাদের পণ্য"}</p>
                {c.ours.map((x) => (
                  <p key={x} className="flex items-start gap-2 py-1.5">
                    <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[var(--lp-p)]" aria-hidden /> {x}
                  </p>
                ))}
              </div>
              {c.others.length ? (
                <div className="rounded-lg border border-[var(--lp-line)] bg-white p-5">
                  <p className="mb-3 text-lg font-bold text-[var(--lp-muted)]">বাজারের সাধারণ পণ্য</p>
                  {c.others.map((x) => (
                    <p key={x} className="flex items-start gap-2 py-1.5 text-[var(--lp-muted)]">
                      <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#DC2626]" aria-hidden /> {x}
                    </p>
                  ))}
                </div>
              ) : null}
            </div>
          </div>
        </section>
      ) : null}

      {on(props, "steps") && c.steps.length ? (
        <section className="py-12 md:py-16">
          <div className="mx-auto max-w-3xl px-4">
            <h2 className={`${h2} text-center text-[var(--lp-p)]`}>{c.stepsTitle}</h2>
            <ol className="mt-8 space-y-3">
              {c.steps.map((s, i) => (
                <li key={s} className="flex items-center gap-4 rounded-lg border border-[var(--lp-line)] p-4 text-[17px]">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[var(--lp-p)] text-lg font-bold text-white">{bnNum(i + 1)}</span>
                  {s}
                </li>
              ))}
            </ol>
          </div>
        </section>
      ) : null}

      {on(props, "specs") && c.specs.some((s) => s.value) ? (
        <section className="pb-12">
          <div className="mx-auto max-w-2xl px-4">
            <table className="w-full overflow-hidden rounded-lg border border-[var(--lp-line)] text-[16px]">
              <tbody>
                {c.specs
                  .filter((s) => s.value)
                  .map((s) => (
                    <tr key={s.label} className="border-b border-[var(--lp-line)] last:border-0">
                      <th className="w-2/5 bg-[color-mix(in_srgb,var(--lp-p)_6%,white)] px-4 py-3 text-left font-semibold">{s.label}</th>
                      <td className="px-4 py-3">{s.value}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      {on(props, "gallery") && c.gallery.length ? (
        <section className="py-12 md:py-16">
          <div className={wrap}>
            {c.galleryTitle ? <h2 className={`${h2} mb-8 text-center text-[var(--lp-p)]`}>{c.galleryTitle}</h2> : null}
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              {c.gallery.map((id) => (
                <Pic key={id} id={id} alt="" preview={preview} className="aspect-square w-full rounded-lg object-cover" />
              ))}
            </div>
          </div>
        </section>
      ) : null}

      {on(props, "video") && c.video ? (
        <section className="pb-12">
          <div className="mx-auto max-w-3xl px-4">
            <Video url={c.video} className="rounded-xl shadow-lg" />
          </div>
        </section>
      ) : null}

      {on(props, "reviews") && (c.reviewShots.length || c.reviews.length || preview) ? (
        <section className="bg-[var(--lp-p)] py-12 text-white md:py-16">
          <div className={wrap}>
            <h2 className={`${h2} mb-8 text-center`}>{c.reviewsTitle}</h2>
            <ReviewShots content={c} preview={preview && !c.reviews.length} />
            {c.reviews.length ? (
              <div className="mt-6 grid gap-4 md:grid-cols-3">
                {c.reviews.map((r, i) => (
                  <div key={i} className="rounded-lg bg-white p-5 text-[var(--lp-ink)]">
                    <Stars n={r.rating} className="text-lg text-[#E3A008]" />
                    <p className="mt-2 leading-relaxed">{r.text}</p>
                    {r.name ? <p className="mt-3 text-sm font-bold">{r.name}</p> : null}
                  </div>
                ))}
              </div>
            ) : null}
          </div>
        </section>
      ) : null}

      {on(props, "faq") && c.faq.length ? (
        <section className="py-12 md:py-16">
          <div className="mx-auto max-w-3xl px-4">
            <h2 className={`${h2} mb-6 text-center text-[var(--lp-p)]`}>সাধারণ কিছু প্রশ্ন</h2>
            <div className="space-y-2.5">
              {c.faq.map((f) => (
                <details key={f.q} className="group rounded-lg border border-[var(--lp-line)] bg-white px-4 py-3.5 open:bg-[color-mix(in_srgb,var(--lp-p)_4%,white)]">
                  <summary className="cursor-pointer list-none font-bold marker:hidden">
                    <span className="mr-2 text-[var(--lp-p)] group-open:hidden">+</span>
                    <span className="mr-2 hidden text-[var(--lp-p)] group-open:inline">−</span>
                    {f.q}
                  </summary>
                  {f.a ? <p className="mt-2 leading-relaxed text-[var(--lp-muted)]">{f.a}</p> : null}
                </details>
              ))}
            </div>
          </div>
        </section>
      ) : null}

      {on(props, "contact") && (c.phone || c.whatsapp || c.messenger) ? (
        <section className="border-t border-[var(--lp-line)] py-10 text-center">
          <div className="mx-auto max-w-3xl px-4">
            <h2 className="font-[family-name:var(--lp-display)] text-2xl font-bold text-[var(--lp-p)] md:text-3xl">অর্ডার বা কোনো প্রশ্ন?</h2>
            <p className="mb-5 mt-2 text-[var(--lp-muted)]">সরাসরি কল করুন অথবা মেসেজ দিন, আমরা দ্রুত উত্তর দিই।</p>
            <ContactButtons content={c} buttonClass="inline-flex items-center gap-2 rounded-md px-5 py-3 font-bold text-white" />
          </div>
        </section>
      ) : null}

      <section id="order" className="scroll-mt-4 bg-[var(--lp-p)] pb-14 pt-10">
        <div className="mx-auto max-w-5xl px-4">
          <h2 className="mb-6 text-center font-[family-name:var(--lp-display)] text-2xl font-bold text-white md:text-3xl">অর্ডার করতে সঠিক তথ্য দিয়ে নিচের ফর্মটি পূরণ করুন</h2>
          <div className="rounded-xl bg-white p-4 shadow-xl md:p-7">
            <OrderBox pageId={props.pageId} design={props.design} content={c} stock={props.stock} preview={preview} />
          </div>
        </div>
      </section>

      <footer className="bg-[color-mix(in_srgb,var(--lp-p)_85%,black)] px-4 py-5 pb-24 text-center text-sm text-white/80 md:pb-5">
        {c.footer || `© ${c.brand}`}
        {c.phone ? ` · ${bnNum(c.phone)}` : ""}
      </footer>
    </div>
  );
}
