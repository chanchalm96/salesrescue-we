import { OrderLink } from "@/components/landing/bits";
import { CompareBlock, ContactBlock, FaqBlock, FooterBlock, GalleryBlock, Logo, OfferBlock, OrderBlock, ProductPicks, ReviewsBlock, SpecsBlock, VideoBlock } from "@/components/landing/designs/blocks";
import { Headline, heroPhotos, lowestPrice, on, Pic, Stories, type DesignProps } from "@/components/landing/parts";
import { bnNum, discountPercent, taka } from "@/lib/landing/content";
import { Droplets, Heart, Leaf, Phone, ShoppingCart, Sparkles } from "lucide-react";

const ICONS = [Sparkles, Droplets, Leaf, Heart];
const ARCH = "rounded-t-[999px] rounded-b-[28px]";

/** Beauty and skin care: soft blush page, photos in arch frames, "who it suits" as pills, a routine in steps. */
export function RupDesign(props: DesignProps) {
  const c = props.content;
  const { preview } = props;
  const { price, oldPrice } = lowestPrice(c);
  const off = discountPercent(price, oldPrice);
  const photos = heroPhotos(c);
  const wrap = "mx-auto max-w-6xl px-4";
  const h2 = "font-[family-name:var(--lp-display)] text-[27px] font-semibold leading-tight md:text-[36px]";
  const blush = "bg-[color-mix(in_srgb,var(--lp-p)_7%,white)]";
  const btn =
    "inline-flex items-center justify-center gap-2 rounded-full bg-[var(--lp-p)] px-8 py-3.5 text-[17px] font-semibold text-white shadow-[0_12px_28px_-10px_color-mix(in_srgb,var(--lp-p)_70%,transparent)] transition hover:brightness-110";

  return (
    <div className="bg-white text-[var(--lp-ink)]">
      {c.announcement ? <div className={`${blush} px-3 py-2 text-center text-sm font-semibold text-[color-mix(in_srgb,var(--lp-p)_80%,black)]`}>{c.announcement}</div> : null}

      <header className={`${wrap} flex items-center justify-between gap-3 py-4`}>
        <div className="flex items-center gap-2.5">
          <Logo props={props} className="h-10 w-10 rounded-full object-cover" />
          <span className="font-[family-name:var(--lp-display)] text-xl font-semibold">{c.brand}</span>
        </div>
        <OrderLink className="rounded-full border border-[var(--lp-p)] px-4 py-2 text-sm font-semibold text-[var(--lp-p)]">{c.cta}</OrderLink>
      </header>

      <section className="pb-12 pt-4 md:pb-20 md:pt-8">
        <div className={`${wrap} grid items-center gap-10 md:grid-cols-2`}>
          <div className="order-2 md:order-1">
            {off ? <span className={`inline-block rounded-full ${blush} px-3 py-1 text-sm font-semibold text-[var(--lp-p)]`}>এখন {bnNum(off)}% কমে</span> : null}
            <h1 className="mt-4 font-[family-name:var(--lp-display)] text-[34px] font-semibold leading-[1.2] md:text-[50px]">
              <Headline text={c.headline} highlight={c.highlight} mark={(t) => <span className="italic text-[var(--lp-p)]">{t}</span>} />
            </h1>
            {c.subheadline ? <p className="mt-4 max-w-lg text-[17px] leading-relaxed text-[var(--lp-muted)]">{c.subheadline}</p> : null}
            {price ? (
              <div className="mt-6 flex items-baseline gap-3">
                <span className="font-[family-name:var(--lp-display)] text-4xl font-semibold">{taka(price)}</span>
                {oldPrice > price ? <s className="text-xl text-[var(--lp-muted)]">{taka(oldPrice)}</s> : null}
              </div>
            ) : null}
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <OrderLink className={btn}>
                <ShoppingCart className="h-5 w-5" aria-hidden /> {c.cta}
              </OrderLink>
              {c.phone ? (
                <a href={`tel:${c.phone}`} className="inline-flex items-center gap-2 px-2 py-3 font-semibold text-[var(--lp-muted)]">
                  <Phone className="h-4 w-4" aria-hidden /> {bnNum(c.phone)}
                </a>
              ) : null}
            </div>
            {c.badges.length ? (
              <ul className="mt-7 flex flex-wrap gap-2">
                {c.badges.map((b) => (
                  <li key={b} className="rounded-full border border-[var(--lp-line)] px-3.5 py-1.5 text-sm font-medium">
                    {b}
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
          <div className="relative order-1 mx-auto w-full max-w-md md:order-2">
            <div className={`absolute -right-3 -top-3 h-full w-full ${ARCH} ${blush}`} aria-hidden />
            <Pic id={photos[0] ?? ""} alt={c.headline} preview={preview} className={`relative aspect-[4/5] w-full object-cover ${ARCH}`} />
            {photos.length > 1 ? (
              <div className="relative mt-3 flex justify-center gap-2">
                {photos.slice(1, 4).map((id) => (
                  <Pic key={id} id={id} alt="" preview={preview} className="h-16 w-16 rounded-full border-2 border-white object-cover shadow" />
                ))}
              </div>
            ) : null}
          </div>
        </div>
      </section>

      {on(props, "features") && c.features.length ? (
        <section className={`${blush} py-14 md:py-20`}>
          <div className={wrap}>
            <h2 className={`${h2} text-center`}>{c.featuresTitle}</h2>
            <div className={`mt-10 grid gap-5 sm:grid-cols-2 ${c.features.length >= 4 ? "lg:grid-cols-4" : "lg:grid-cols-3"}`}>
              {c.features.map((f, i) => {
                const Icon = ICONS[i % ICONS.length];
                return (
                  <div key={f.title} className="rounded-[28px] bg-white p-6 text-center shadow-[0_10px_30px_-20px_rgba(120,40,60,0.4)]">
                    <span className={`mx-auto grid h-14 w-14 place-items-center rounded-full ${blush} text-[var(--lp-p)]`}>
                      <Icon className="h-6 w-6" aria-hidden />
                    </span>
                    <h3 className="mt-4 text-lg font-semibold">{f.title}</h3>
                    {f.text ? <p className="mt-1.5 text-[15px] leading-relaxed text-[var(--lp-muted)]">{f.text}</p> : null}
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      ) : null}

      {/* Who it suits: soft pills around a photo */}
      {on(props, "benefits") && c.benefits.length ? (
        <section className="py-14 md:py-20">
          <div className={`${wrap} grid items-center gap-10 ${c.benefitsImage ? "md:grid-cols-[0.8fr_1fr]" : ""}`}>
            {c.benefitsImage ? <Pic id={c.benefitsImage} alt={c.benefitsTitle} preview={preview} className={`mx-auto aspect-[4/5] w-full max-w-sm object-cover ${ARCH}`} /> : null}
            <div className={c.benefitsImage ? "" : "text-center"}>
              {c.benefitsTitle ? <h2 className={h2}>{c.benefitsTitle}</h2> : null}
              <ul className={`mt-6 flex flex-wrap gap-2.5 ${c.benefitsImage ? "" : "justify-center"}`}>
                {c.benefits.map((b) => (
                  <li key={b} className={`rounded-full ${blush} px-4 py-2 text-[16px] font-medium text-[color-mix(in_srgb,var(--lp-p)_75%,black)]`}>
                    {b}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>
      ) : null}

      <ProductPicks
        props={props}
        s={{ section: `${blush} py-14 md:py-20`, title: `${h2} text-center`, wrap }}
        card="flex flex-col overflow-hidden rounded-[28px] bg-white"
        img="aspect-square w-full object-cover"
        price="text-xl text-[var(--lp-p)]"
        btn="flex w-full items-center justify-center rounded-full bg-[var(--lp-p)] py-2.5 font-semibold text-white"
      />

      {on(props, "stories") && c.stories.length ? (
        <section className="py-14 md:py-20">
          <div className={wrap}>
            <Stories
              content={c}
              preview={preview}
              imageClass={ARCH}
              titleClass="font-[family-name:var(--lp-display)] text-2xl font-semibold md:text-3xl"
              textClass="mt-3 text-[17px] leading-relaxed text-[var(--lp-muted)]"
            />
          </div>
        </section>
      ) : null}

      {/* The routine: round steps in a row */}
      {on(props, "steps") && c.steps.length ? (
        <section className={`${blush} py-14 md:py-20`}>
          <div className={wrap}>
            {c.stepsTitle ? <h2 className={`${h2} text-center`}>{c.stepsTitle}</h2> : null}
            <ol className={`mt-10 grid gap-6 ${c.steps.length >= 4 ? "sm:grid-cols-2 md:grid-cols-4" : "md:grid-cols-3"}`}>
              {c.steps.map((x, i) => (
                <li key={x} className="text-center">
                  <span className="mx-auto grid h-16 w-16 place-items-center rounded-full border-2 border-[var(--lp-p)] bg-white font-[family-name:var(--lp-display)] text-2xl font-semibold text-[var(--lp-p)]">
                    {bnNum(i + 1)}
                  </span>
                  <p className="mt-3 text-[17px] font-medium">{x}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>
      ) : null}

      <CompareBlock
        props={props}
        s={{ section: "py-14 md:py-20", title: `${h2} text-center` }}
        ours={`rounded-[28px] ${blush} p-6`}
        others="rounded-[28px] border border-[var(--lp-line)] p-6"
        oursHead="mb-3 text-lg font-semibold text-[var(--lp-p)]"
        check="text-[var(--lp-p)]"
      />

      <SpecsBlock props={props} s={{ section: "pb-14" }} table="rounded-[20px] border border-[var(--lp-line)]" th="bg-[color-mix(in_srgb,var(--lp-p)_6%,white)]" />

      <OfferBlock
        props={props}
        s={{ section: "py-10 md:py-14" }}
        box="overflow-hidden rounded-[32px] bg-gradient-to-br from-[color-mix(in_srgb,var(--lp-p)_12%,white)] to-[color-mix(in_srgb,var(--lp-a)_18%,white)]"
        head="px-4 pt-7 text-center font-[family-name:var(--lp-display)] text-xl font-semibold md:text-2xl"
        priceText="mt-1 font-[family-name:var(--lp-display)] text-3xl font-semibold text-[var(--lp-p)] md:text-4xl"
        btn={btn}
        timer="w-[70px] rounded-2xl bg-white py-2.5 text-[var(--lp-p)] shadow-sm"
      />

      <GalleryBlock props={props} s={{ section: "py-14 md:py-20", title: `${h2} text-center` }} img="aspect-[4/5] w-full rounded-[24px] object-cover" />

      <VideoBlock props={props} s={{ section: "pb-14" }} frame="rounded-[28px] shadow-lg" />

      <ReviewsBlock props={props} s={{ section: `${blush} py-14 md:py-20`, title: `${h2} text-center` }} card="rounded-[28px] bg-white p-6" stars="text-lg text-[#E3A008]" />

      <FaqBlock props={props} s={{ section: "py-14 md:py-20", title: `${h2} text-center` }} item="rounded-[20px] border border-[var(--lp-line)] px-5 py-4" sign="text-[var(--lp-p)]" />

      <ContactBlock
        props={props}
        s={{ section: "py-10", title: "font-[family-name:var(--lp-display)] text-2xl font-semibold md:text-3xl" }}
        text="mb-5 mt-2 text-[var(--lp-muted)]"
        button="inline-flex items-center gap-2 rounded-full px-5 py-3 font-semibold text-white"
      />

      <OrderBlock
        props={props}
        section={`${blush} pb-14 pt-10`}
        title="mb-6 text-center font-[family-name:var(--lp-display)] text-2xl font-semibold md:text-3xl"
        card="rounded-[32px] bg-white p-4 shadow-[0_20px_50px_-30px_rgba(120,40,60,0.45)] md:p-7"
      />

      <FooterBlock props={props} className="border-t border-[var(--lp-line)] text-[var(--lp-muted)]" />
    </div>
  );
}
