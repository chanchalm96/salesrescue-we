import { OrderLink, PhotoGallery } from "@/components/landing/bits";
import { CompareBlock, ContactBlock, FaqBlock, FooterBlock, GalleryBlock, Logo, OfferBlock, OrderBlock, ProductPicks, ReviewsBlock, SpecsBlock, VideoBlock } from "@/components/landing/designs/blocks";
import { Headline, heroPhotos, lowestPrice, on, Pic, Stories, type DesignProps } from "@/components/landing/parts";
import { bnNum, discountPercent, taka } from "@/lib/landing/content";
import { Check, Phone, ShoppingCart } from "lucide-react";

/** Herbal and health goods: quiet paper page, centred like a printed leaflet, numbered ingredients, an olive band. */
export function ShekorDesign(props: DesignProps) {
  const c = props.content;
  const { preview } = props;
  const { price, oldPrice } = lowestPrice(c);
  const off = discountPercent(price, oldPrice);
  const photos = heroPhotos(c);
  const narrow = "mx-auto max-w-3xl px-4";
  const wrap = "mx-auto max-w-5xl px-4";
  const h2 = "font-[family-name:var(--lp-display)] text-[27px] font-bold leading-tight text-[var(--lp-p)] md:text-[36px]";
  const btn =
    "inline-flex items-center justify-center gap-2 rounded-full bg-[var(--lp-p)] px-8 py-3.5 text-[17px] font-bold text-white ring-4 ring-[color-mix(in_srgb,var(--lp-p)_15%,transparent)] transition hover:brightness-110";
  const paper = "bg-[#F6F1E6]";

  return (
    <div className={`${paper} text-[var(--lp-ink)]`}>
      {c.announcement ? <div className="border-b border-[#E3DAC6] px-3 py-2 text-center text-sm font-semibold text-[var(--lp-p)]">{c.announcement}</div> : null}

      <header className={`${wrap} flex items-center justify-between gap-3 py-4`}>
        <div className="flex items-center gap-2.5">
          <Logo props={props} className="h-11 w-11 rounded-full object-cover" />
          <span className="font-[family-name:var(--lp-display)] text-xl font-bold text-[var(--lp-p)]">{c.brand}</span>
        </div>
        {c.phone ? (
          <a href={`tel:${c.phone}`} className="inline-flex items-center gap-1.5 text-sm font-bold text-[var(--lp-p)]">
            <Phone className="h-4 w-4" aria-hidden /> {bnNum(c.phone)}
          </a>
        ) : null}
      </header>

      {/* Top: centred like a leaflet */}
      <section className="pb-12 pt-6 text-center md:pb-16 md:pt-10">
        <div className={narrow}>
          {c.badges[0] ? <p className="text-sm font-bold text-[var(--lp-a)]">— {c.badges[0]} —</p> : null}
          <h1 className="mt-3 font-[family-name:var(--lp-display)] text-[33px] font-bold leading-[1.25] text-[color-mix(in_srgb,var(--lp-p)_85%,black)] md:text-[48px]">
            <Headline
              text={c.headline}
              highlight={c.highlight}
              mark={(t) => <span className="underline decoration-[var(--lp-a)] decoration-wavy decoration-2 underline-offset-[10px]">{t}</span>}
            />
          </h1>
          {c.subheadline ? <p className="mx-auto mt-5 max-w-2xl text-[17px] leading-relaxed text-[var(--lp-muted)]">{c.subheadline}</p> : null}
        </div>
        <div className="mx-auto mt-8 max-w-4xl px-4">
          {photos.length ? (
            <PhotoGallery ids={photos} alt={c.headline} frameClass="rounded-[28px] bg-white p-2 shadow-[0_20px_50px_-30px_rgba(60,50,20,0.5)]" thumbClass="rounded-xl" />
          ) : (
            <Pic id="" alt="" preview={preview} className="aspect-[4/3] w-full rounded-[28px]" />
          )}
        </div>
        <div className={`${narrow} mt-8`}>
          {price ? (
            <div className="flex flex-wrap items-baseline justify-center gap-3">
              <span className="font-[family-name:var(--lp-display)] text-4xl font-bold text-[var(--lp-p)]">{taka(price)}</span>
              {oldPrice > price ? <s className="text-xl text-[var(--lp-muted)]">{taka(oldPrice)}</s> : null}
              {off ? <span className="rounded-full border border-[var(--lp-a)] px-2.5 py-0.5 text-sm font-bold text-[var(--lp-a)]">{bnNum(off)}% ছাড়</span> : null}
            </div>
          ) : null}
          <OrderLink className={`${btn} mt-5 w-full sm:w-auto`}>
            <ShoppingCart className="h-5 w-5" aria-hidden /> {c.cta}
          </OrderLink>
          {c.badges.length > 1 ? (
            <ul className="mt-6 flex flex-wrap justify-center gap-x-5 gap-y-2 text-[15px] font-semibold text-[var(--lp-p)]">
              {c.badges.slice(1).map((b) => (
                <li key={b} className="inline-flex items-center gap-1.5">
                  <Check className="h-4 w-4 text-[var(--lp-a)]" aria-hidden /> {b}
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      </section>

      {/* Ingredients / reasons as a numbered list */}
      {on(props, "features") && c.features.length ? (
        <section className="border-y border-[#E3DAC6] bg-[#FBF8F1] py-12 md:py-16">
          <div className={wrap}>
            <h2 className={`${h2} text-center`}>{c.featuresTitle}</h2>
            <div className="mt-10 grid gap-x-10 gap-y-8 md:grid-cols-2">
              {c.features.map((f, i) => (
                <div key={f.title} className="flex gap-4 border-t border-[#E3DAC6] pt-5">
                  <span className="font-[family-name:var(--lp-display)] text-4xl font-bold leading-none text-[var(--lp-a)]">{bnNum(String(i + 1).padStart(2, "0"))}</span>
                  <div>
                    <h3 className="text-lg font-bold">{f.title}</h3>
                    {f.text ? <p className="mt-1 text-[15px] leading-relaxed text-[var(--lp-muted)]">{f.text}</p> : null}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      ) : null}

      <ProductPicks
        props={props}
        s={{ section: "py-12 md:py-16", title: `${h2} text-center`, wrap }}
        card="flex flex-col overflow-hidden rounded-3xl bg-white"
        img="aspect-square w-full object-cover"
        price="text-xl text-[var(--lp-p)]"
        btn="flex w-full items-center justify-center rounded-full border-2 border-[var(--lp-p)] py-2 font-bold text-[var(--lp-p)]"
      />

      {on(props, "stories") && c.stories.length ? (
        <section className="py-12 md:py-16">
          <div className={wrap}>
            <Stories
              content={c}
              preview={preview}
              imageClass="rounded-[28px]"
              titleClass="font-[family-name:var(--lp-display)] text-2xl font-bold text-[var(--lp-p)] md:text-3xl"
              textClass="mt-3 text-[17px] leading-relaxed text-[var(--lp-muted)]"
            />
          </div>
        </section>
      ) : null}

      {/* Who it helps: olive band */}
      {on(props, "benefits") && c.benefits.length ? (
        <section className="bg-[var(--lp-p)] py-12 text-white md:py-16">
          <div className={`${wrap} grid items-center gap-8 ${c.benefitsImage ? "md:grid-cols-[1fr_0.8fr]" : ""}`}>
            <div>
              {c.benefitsTitle ? <h2 className="font-[family-name:var(--lp-display)] text-[27px] font-bold leading-tight md:text-[36px]">{c.benefitsTitle}</h2> : null}
              <ul className="mt-6 grid gap-x-6 gap-y-3 sm:grid-cols-2">
                {c.benefits.map((b) => (
                  <li key={b} className="flex items-start gap-2.5 border-b border-white/20 pb-3 text-[17px]">
                    <Check className="mt-1 h-4 w-4 shrink-0 text-[color-mix(in_srgb,var(--lp-a)_60%,white)]" aria-hidden /> {b}
                  </li>
                ))}
              </ul>
            </div>
            {c.benefitsImage ? <Pic id={c.benefitsImage} alt={c.benefitsTitle} preview={preview} className="aspect-[4/5] w-full rounded-[28px] object-cover" /> : null}
          </div>
        </section>
      ) : null}

      {on(props, "steps") && c.steps.length ? (
        <section className="py-12 md:py-16">
          <div className={wrap}>
            {c.stepsTitle ? <h2 className={`${h2} text-center`}>{c.stepsTitle}</h2> : null}
            <div className={`mt-8 grid gap-4 ${c.steps.length >= 3 ? "md:grid-cols-3" : "md:grid-cols-2"}`}>
              {c.steps.map((x, i) => (
                <div key={x} className="rounded-3xl bg-white p-6 text-center">
                  <p className="text-sm font-bold text-[var(--lp-a)]">নিয়ম {bnNum(i + 1)}</p>
                  <p className="mt-2 text-[17px] font-semibold">{x}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      ) : null}

      <CompareBlock
        props={props}
        s={{ section: "bg-[#FBF8F1] py-12 md:py-16", title: `${h2} text-center` }}
        ours="rounded-3xl border-2 border-[var(--lp-p)] bg-white p-6"
        others="rounded-3xl border border-[#E3DAC6] bg-white/60 p-6"
        oursHead="mb-3 text-lg font-bold text-[var(--lp-p)]"
        check="text-[var(--lp-p)]"
      />

      <SpecsBlock props={props} s={{ section: "py-12" }} table="rounded-2xl border border-[#E3DAC6] bg-white" th="bg-[#FBF8F1] text-[var(--lp-p)]" />

      <OfferBlock
        props={props}
        s={{ section: "py-10 md:py-14" }}
        box="overflow-hidden rounded-[28px] border-4 border-double border-[var(--lp-p)] bg-white"
        head="px-4 pt-6 text-center font-[family-name:var(--lp-display)] text-xl font-bold text-[var(--lp-p)] md:text-2xl"
        priceText="mt-1 font-[family-name:var(--lp-display)] text-3xl font-bold text-[var(--lp-p)] md:text-4xl"
        btn={btn}
        timer="w-[70px] rounded-2xl bg-[var(--lp-p)] py-2.5 text-white"
      />

      <GalleryBlock props={props} s={{ section: "py-12 md:py-16", title: `${h2} text-center` }} img="aspect-square w-full rounded-2xl object-cover" />

      <VideoBlock props={props} s={{ section: "pb-12" }} frame="rounded-[28px] shadow-lg" />

      <ReviewsBlock props={props} s={{ section: "bg-[#FBF8F1] py-12 md:py-16", title: `${h2} text-center` }} card="rounded-3xl bg-white p-5" stars="text-lg text-[#C08A1E]" />

      <FaqBlock props={props} s={{ section: "py-12 md:py-16", title: `${h2} text-center` }} item="border-b border-[#E3DAC6] py-4" sign="text-[var(--lp-a)]" />

      <ContactBlock
        props={props}
        s={{ section: "py-10", title: "font-[family-name:var(--lp-display)] text-2xl font-bold text-[var(--lp-p)] md:text-3xl" }}
        text="mb-5 mt-2 text-[var(--lp-muted)]"
        button="inline-flex items-center gap-2 rounded-full px-5 py-3 font-bold text-white"
      />

      <OrderBlock
        props={props}
        section="bg-[var(--lp-p)] pb-14 pt-10"
        title="mb-6 text-center font-[family-name:var(--lp-display)] text-2xl font-bold text-white md:text-3xl"
        card="rounded-[28px] bg-white p-4 shadow-xl md:p-7"
      />

      <FooterBlock props={props} className="bg-[color-mix(in_srgb,var(--lp-p)_80%,black)] text-white/75" />
    </div>
  );
}
