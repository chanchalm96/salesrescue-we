import { Countdown, OrderLink, PhotoGallery } from "@/components/landing/bits";
import { OrderBox } from "@/components/landing/order-box";
import { ContactButtons, Headline, heroPhotos, lowestPrice, on, Pic, ReviewShots, Stars, Stories, Video, type DesignProps } from "@/components/landing/parts";
import { bnNum, discountPercent, imageUrl, taka } from "@/lib/landing/content";
import { BadgeCheck, Check, Phone, ShieldCheck, ShoppingCart, Truck } from "lucide-react";

const TRUST_ICONS = [Truck, ShieldCheck, BadgeCheck];

/** Gadgets and beauty: clean white page, big product photo, photo+text blocks that alternate sides. */
export function VoltDesign(props: DesignProps) {
  const c = props.content;
  const { preview } = props;
  const { price, oldPrice } = lowestPrice(c);
  const off = discountPercent(price, oldPrice);
  const photos = heroPhotos(c);
  const wrap = "mx-auto max-w-6xl px-4";
  const h2 = "font-[family-name:var(--lp-display)] text-[26px] font-bold leading-tight md:text-[36px]";
  const btn =
    "inline-flex items-center justify-center gap-2 rounded-full bg-[var(--lp-p)] px-7 py-3.5 text-[17px] font-bold text-white shadow-[0_8px_20px_-6px_color-mix(in_srgb,var(--lp-p)_60%,transparent)] transition hover:brightness-110";
  const smallBtn = "mt-5 inline-flex items-center gap-2 rounded-full bg-[var(--lp-p)] px-5 py-2.5 font-bold text-white";

  return (
    <div className="bg-white text-[var(--lp-ink)]">
      {c.announcement ? <div className="bg-[#0F172A] px-3 py-2 text-center text-[13px] font-semibold text-white">{c.announcement}</div> : null}

      <header className="border-b border-[var(--lp-line)]">
        <div className={`${wrap} flex items-center justify-between gap-3 py-3`}>
          <div className="flex items-center gap-2.5">
            {c.logo || props.logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={c.logo ? imageUrl(c.logo) : props.logoUrl!} alt="" className="h-10 w-10 rounded-lg object-cover" />
            ) : null}
            <span className="font-[family-name:var(--lp-display)] text-xl font-bold">{c.brand}</span>
          </div>
          <OrderLink className="rounded-full bg-[var(--lp-p)] px-4 py-2 text-sm font-bold text-white">{c.cta}</OrderLink>
        </div>
      </header>

      <section className="bg-gradient-to-b from-[color-mix(in_srgb,var(--lp-p)_7%,white)] to-white pb-12 pt-8 md:pb-16 md:pt-14">
        <div className={`${wrap} grid items-center gap-10 md:grid-cols-[1.05fr_1fr]`}>
          <div>
            {off ? (
              <span className="inline-block rounded-full bg-[color-mix(in_srgb,var(--lp-a)_15%,white)] px-3 py-1 text-sm font-bold text-[color-mix(in_srgb,var(--lp-a)_75%,black)]">
                আজকের দামে {bnNum(off)}% কম
              </span>
            ) : null}
            <h1 className="mt-3 font-[family-name:var(--lp-display)] text-[32px] font-bold leading-[1.18] md:text-[46px]">
              <Headline text={c.headline} highlight={c.highlight} mark={(t) => <span className="text-[var(--lp-p)]">{t}</span>} />
            </h1>
            {c.subheadline ? <p className="mt-4 max-w-xl text-[17px] leading-relaxed text-[var(--lp-muted)]">{c.subheadline}</p> : null}
            {price ? (
              <div className="mt-5 flex items-baseline gap-3">
                <span className="font-[family-name:var(--lp-display)] text-4xl font-bold">{taka(price)}</span>
                {oldPrice > price ? <s className="text-xl text-[var(--lp-muted)]">{taka(oldPrice)}</s> : null}
              </div>
            ) : null}
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <OrderLink className={btn}>
                <ShoppingCart className="h-5 w-5" aria-hidden /> {c.cta}
              </OrderLink>
              {c.phone ? (
                <a href={`tel:${c.phone}`} className="inline-flex items-center gap-2 rounded-full border border-[var(--lp-line)] bg-white px-5 py-3 font-semibold">
                  <Phone className="h-4 w-4" aria-hidden /> {bnNum(c.phone)}
                </a>
              ) : null}
            </div>
          </div>
          <div>
            {photos.length ? (
              <PhotoGallery ids={photos} alt={c.headline} frameClass="rounded-3xl bg-white shadow-[0_25px_60px_-25px_rgba(15,23,42,0.35)]" thumbClass="rounded-xl" />
            ) : (
              <Pic id="" alt="" preview={preview} className="aspect-square w-full rounded-3xl" />
            )}
          </div>
        </div>
      </section>

      {c.badges.length ? (
        <section className="border-y border-[var(--lp-line)] bg-[#F8FAFC]">
          <div className={`${wrap} grid gap-4 py-6 sm:grid-cols-3`}>
            {c.badges.slice(0, 3).map((b, i) => {
              const Icon = TRUST_ICONS[i % TRUST_ICONS.length];
              return (
                <div key={b} className="flex items-center gap-3">
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-white text-[var(--lp-p)] shadow-sm">
                    <Icon className="h-5 w-5" aria-hidden />
                  </span>
                  <span className="font-semibold">{b}</span>
                </div>
              );
            })}
          </div>
        </section>
      ) : null}

      {on(props, "features") && c.features.length ? (
        <section className="py-14 md:py-20">
          <div className={wrap}>
            <h2 className={`${h2} text-center`}>{c.featuresTitle}</h2>
            <div className={`mt-10 grid gap-4 sm:grid-cols-2 ${c.features.length >= 4 ? "lg:grid-cols-4" : "lg:grid-cols-3"}`}>
              {c.features.map((f) => (
                <div key={f.title} className="rounded-2xl border border-[var(--lp-line)] bg-white p-6">
                  <span className="grid h-10 w-10 place-items-center rounded-full bg-[color-mix(in_srgb,var(--lp-p)_10%,white)] text-[var(--lp-p)]">
                    <Check className="h-5 w-5" aria-hidden />
                  </span>
                  <h3 className="mt-4 text-lg font-bold">{f.title}</h3>
                  {f.text ? <p className="mt-1.5 text-[15px] leading-relaxed text-[var(--lp-muted)]">{f.text}</p> : null}
                </div>
              ))}
            </div>
          </div>
        </section>
      ) : null}

      {on(props, "stories") && c.stories.length ? (
        <section className="bg-[#F8FAFC] py-14 md:py-20">
          <div className={wrap}>
            <Stories
              content={c}
              preview={preview}
              imageClass="rounded-3xl shadow-[0_20px_50px_-25px_rgba(15,23,42,0.35)]"
              titleClass="font-[family-name:var(--lp-display)] text-2xl font-bold md:text-[32px] md:leading-tight"
              textClass="mt-3 text-[17px] leading-relaxed text-[var(--lp-muted)]"
              button={
                <OrderLink className={smallBtn}>
                  <ShoppingCart className="h-4 w-4" aria-hidden /> {c.cta}
                </OrderLink>
              }
            />
          </div>
        </section>
      ) : null}

      {on(props, "benefits") && c.benefits.length ? (
        <section className="py-14 md:py-20">
          <div className={`${wrap} grid items-center gap-10 ${c.benefitsImage ? "md:grid-cols-2" : "max-w-3xl"}`}>
            {c.benefitsImage ? <Pic id={c.benefitsImage} alt="" preview={preview} className="aspect-square w-full rounded-3xl object-cover" /> : null}
            <div>
              <h2 className={h2}>{c.benefitsTitle}</h2>
              <ul className="mt-6 space-y-3">
                {c.benefits.map((b) => (
                  <li key={b} className="flex items-start gap-3 rounded-xl border border-[var(--lp-line)] px-4 py-3">
                    <Check className="mt-0.5 h-5 w-5 shrink-0 text-[var(--lp-p)]" aria-hidden /> {b}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>
      ) : null}

      {on(props, "specs") && c.specs.some((s) => s.value) ? (
        <section className="pb-14">
          <div className="mx-auto max-w-3xl px-4">
            <h2 className={`${h2} mb-6 text-center`}>স্পেসিফিকেশন</h2>
            <div className="overflow-hidden rounded-2xl border border-[var(--lp-line)]">
              {c.specs
                .filter((s) => s.value)
                .map((s, i) => (
                  <div key={s.label} className={`grid grid-cols-[2fr_3fr] gap-3 px-5 py-3.5 ${i % 2 ? "bg-white" : "bg-[#F8FAFC]"}`}>
                    <span className="text-[var(--lp-muted)]">{s.label}</span>
                    <span className="font-semibold">{s.value}</span>
                  </div>
                ))}
            </div>
          </div>
        </section>
      ) : null}

      {on(props, "steps") && c.steps.length ? (
        <section className="bg-[#F8FAFC] py-14">
          <div className="mx-auto max-w-4xl px-4">
            <h2 className={`${h2} text-center`}>{c.stepsTitle}</h2>
            <ol className="mt-8 grid gap-4 md:grid-cols-3">
              {c.steps.map((s, i) => (
                <li key={s} className="rounded-2xl bg-white p-5 shadow-sm">
                  <span className="font-[family-name:var(--lp-display)] text-3xl font-bold text-[var(--lp-p)]">{bnNum(i + 1)}</span>
                  <p className="mt-2 font-semibold">{s}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>
      ) : null}

      {on(props, "gallery") && c.gallery.length ? (
        <section className="py-14">
          <div className={wrap}>
            {c.galleryTitle ? <h2 className={`${h2} mb-8 text-center`}>{c.galleryTitle}</h2> : null}
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              {c.gallery.map((id) => (
                <Pic key={id} id={id} alt="" preview={preview} className="aspect-square w-full rounded-2xl object-cover" />
              ))}
            </div>
          </div>
        </section>
      ) : null}

      {on(props, "video") && c.video ? (
        <section className="pb-14">
          <Video url={c.video} className="mx-auto max-w-3xl rounded-2xl" />
        </section>
      ) : null}

      {on(props, "reviews") && (c.reviewShots.length || c.reviews.length || preview) ? (
        <section className="bg-[#F8FAFC] py-14">
          <div className={wrap}>
            <h2 className={`${h2} mb-8 text-center`}>{c.reviewsTitle}</h2>
            <ReviewShots content={c} preview={preview && !c.reviews.length} />
            {c.reviews.length ? (
              <div className="mt-6 grid gap-4 md:grid-cols-3">
                {c.reviews.map((r, i) => (
                  <div key={i} className="rounded-2xl bg-white p-5 shadow-sm">
                    <Stars n={r.rating} className="text-[#F59E0B]" />
                    <p className="mt-2 leading-relaxed">{r.text}</p>
                    {r.name ? <p className="mt-3 text-sm font-bold">{r.name}</p> : null}
                  </div>
                ))}
              </div>
            ) : null}
          </div>
        </section>
      ) : null}

      {price && (props.offerLive || oldPrice > price) ? (
        <section className="py-12">
          <div className="mx-auto max-w-3xl px-4 text-center">
            {props.offerLive && c.offerText ? <p className="font-[family-name:var(--lp-display)] text-2xl font-bold">{c.offerText}</p> : null}
            {on(props, "countdown") && props.offerLive ? (
              <Countdown endsAt={c.offerEndsAt} className="mt-4 flex justify-center gap-2.5" boxClass="w-[70px] rounded-xl bg-[#0F172A] py-2.5 text-white" />
            ) : null}
            <p className="mt-5 text-lg">
              {oldPrice > price ? (
                <>
                  <s className="text-[var(--lp-muted)]">{taka(oldPrice)}</s>{" "}
                </>
              ) : null}
              এখন মাত্র <b className="text-2xl text-[var(--lp-p)]">{taka(price)}</b>
            </p>
            <OrderLink className={`${btn} mt-5`}>
              <ShoppingCart className="h-5 w-5" aria-hidden /> {c.cta}
            </OrderLink>
          </div>
        </section>
      ) : null}

      {on(props, "faq") && c.faq.length ? (
        <section className="pb-14">
          <div className="mx-auto max-w-3xl px-4">
            <h2 className={`${h2} mb-6 text-center`}>প্রশ্ন ও উত্তর</h2>
            <div className="divide-y divide-[var(--lp-line)] rounded-2xl border border-[var(--lp-line)]">
              {c.faq.map((f) => (
                <details key={f.q} className="px-5 py-4">
                  <summary className="cursor-pointer font-bold">{f.q}</summary>
                  {f.a ? <p className="mt-2 leading-relaxed text-[var(--lp-muted)]">{f.a}</p> : null}
                </details>
              ))}
            </div>
          </div>
        </section>
      ) : null}

      {on(props, "contact") ? (
        <section className="pb-10">
          <ContactButtons content={c} buttonClass="inline-flex items-center gap-2 rounded-full px-5 py-3 font-bold text-white" />
        </section>
      ) : null}

      <section id="order" className="scroll-mt-4 bg-[#F8FAFC] px-3 py-12">
        <div className="mx-auto max-w-5xl">
          <h2 className={`${h2} text-center`}>অর্ডার কনফার্ম করুন</h2>
          <p className="mb-6 mt-2 text-center text-[var(--lp-muted)]">নিচের ফর্মে আপনার সঠিক তথ্য দিয়ে অর্ডার করুন।</p>
          <div className="rounded-2xl border border-[var(--lp-line)] bg-white p-4 shadow-[0_20px_50px_-30px_rgba(15,23,42,0.4)] md:p-7">
            <OrderBox pageId={props.pageId} design={props.design} content={c} stock={props.stock} preview={preview} />
          </div>
        </div>
      </section>

      <footer className="bg-[#0F172A] px-4 py-6 pb-24 text-center text-sm text-white/70 md:pb-6">
        {c.footer || `© ${c.brand}`}
        {c.phone ? ` · ${bnNum(c.phone)}` : ""}
      </footer>
    </div>
  );
}
