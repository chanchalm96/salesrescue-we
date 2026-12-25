import { OrderLink } from "@/components/landing/bits";
import { BenefitsBlock, CompareBlock, ContactBlock, FaqBlock, FooterBlock, GalleryBlock, Logo, OfferBlock, OrderBlock, ProductPicks, ReviewsBlock, SpecsBlock, VideoBlock } from "@/components/landing/designs/blocks";
import { Headline, heroPhotos, lowestPrice, on, Pic, Stories, type DesignProps } from "@/components/landing/parts";
import { bnNum, discountPercent, taka } from "@/lib/landing/content";
import { BadgeCheck, Leaf, Phone, ShoppingCart, Sun, Truck } from "lucide-react";

const ICONS = [Leaf, Sun, Truck, BadgeCheck];

/** Seasonal fruit (mango, lychee, dates): a big orchard photo across the top, warm paper colours, a road from garden to door. */
export function PholDesign(props: DesignProps) {
  const c = props.content;
  const { preview } = props;
  const { price, oldPrice } = lowestPrice(c);
  const off = discountPercent(price, oldPrice);
  const photos = heroPhotos(c);
  const wrap = "mx-auto max-w-6xl px-4";
  const h2 = "font-[family-name:var(--lp-display)] text-[28px] font-extrabold leading-tight text-[color-mix(in_srgb,var(--lp-p)_80%,black)] md:text-[38px]";
  const btn =
    "inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--lp-p)] px-7 py-4 text-[17px] font-bold text-white shadow-[0_5px_0_0_color-mix(in_srgb,var(--lp-p)_55%,black)] transition active:translate-y-0.5";
  const paper = "bg-[#FBF1DE]";

  return (
    <div className="bg-[#FFFBF3] text-[var(--lp-ink)]">
      {c.announcement ? <div className="bg-[var(--lp-a)] px-3 py-2 text-center text-sm font-semibold text-white">{c.announcement}</div> : null}

      <header className={`${wrap} flex items-center justify-between gap-3 py-3`}>
        <div className="flex items-center gap-2.5">
          <Logo props={props} className="h-11 w-11 rounded-full object-cover ring-2 ring-[var(--lp-a)]" />
          <span className="font-[family-name:var(--lp-display)] text-xl font-extrabold text-[var(--lp-p)]">{c.brand}</span>
        </div>
        {c.phone ? (
          <a href={`tel:${c.phone}`} className="inline-flex items-center gap-1.5 rounded-full border-2 border-[var(--lp-a)] px-3 py-1.5 text-sm font-bold text-[color-mix(in_srgb,var(--lp-a)_75%,black)]">
            <Phone className="h-4 w-4" aria-hidden /> {bnNum(c.phone)}
          </a>
        ) : null}
      </header>

      {/* Top: the orchard photo with the headline on it */}
      <section className="relative">
        {photos[0] ? (
          <Pic id={photos[0]} alt={c.headline} preview={preview} className="aspect-[4/5] w-full object-cover sm:aspect-[16/10] md:aspect-[21/9]" />
        ) : (
          <div className="aspect-[4/5] w-full bg-[var(--lp-p)] sm:aspect-[16/10] md:aspect-[21/9]" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />
        <div className={`${wrap} absolute inset-x-0 bottom-0 pb-16 md:pb-20`}>
          {c.badges[0] ? <span className="inline-block rounded-full bg-[var(--lp-a)] px-3 py-1 text-sm font-bold text-white">{c.badges[0]}</span> : null}
          <h1 className="mt-3 max-w-3xl font-[family-name:var(--lp-display)] text-[34px] font-extrabold leading-[1.15] text-white md:text-[54px]">
            <Headline text={c.headline} highlight={c.highlight} mark={(t) => <span className="rounded-lg bg-[var(--lp-p)] px-2 [box-decoration-break:clone]">{t}</span>} />
          </h1>
          {c.subheadline ? <p className="mt-3 max-w-2xl text-[17px] leading-relaxed text-white/90">{c.subheadline}</p> : null}
        </div>
      </section>

      {/* Price card overlapping the photo */}
      <section className="relative z-10 -mt-10 pb-6">
        <div className={wrap}>
          <div className="flex flex-col gap-5 rounded-2xl bg-white p-5 shadow-[0_18px_40px_-18px_rgba(80,40,0,0.35)] md:flex-row md:items-center md:justify-between md:p-6">
            <div>
              {price ? (
                <div className="flex flex-wrap items-baseline gap-3">
                  <span className="font-[family-name:var(--lp-display)] text-4xl font-extrabold text-[var(--lp-p)]">{taka(price)}</span>
                  {oldPrice > price ? <s className="text-xl text-[var(--lp-muted)]">{taka(oldPrice)}</s> : null}
                  {off ? <span className="rounded-md bg-[#DC2626] px-2 py-0.5 text-sm font-bold text-white">{bnNum(off)}% কম</span> : null}
                </div>
              ) : null}
              {c.badges.length > 1 ? (
                <ul className="mt-3 flex flex-wrap gap-2">
                  {c.badges.slice(1).map((b) => (
                    <li key={b} className="rounded-full bg-[color-mix(in_srgb,var(--lp-a)_12%,white)] px-3 py-1 text-sm font-semibold text-[color-mix(in_srgb,var(--lp-a)_70%,black)]">
                      ✓ {b}
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
            <OrderLink className={`${btn} w-full md:w-auto`}>
              <ShoppingCart className="h-5 w-5" aria-hidden /> {c.cta}
            </OrderLink>
          </div>
          {photos.length > 1 ? (
            <div className="mt-4 grid grid-cols-3 gap-3">
              {photos.slice(1, 4).map((id) => (
                <Pic key={id} id={id} alt="" preview={preview} className="aspect-square w-full rounded-xl object-cover" />
              ))}
            </div>
          ) : null}
        </div>
      </section>

      <ProductPicks
        props={props}
        s={{ section: "py-10 md:py-14", title: `${h2} text-center`, wrap }}
        card="flex flex-col overflow-hidden rounded-2xl border-2 border-[#F1DFC0] bg-white"
        img="aspect-[4/3] w-full object-cover"
        price="text-xl text-[var(--lp-p)]"
        btn="flex w-full items-center justify-center rounded-lg bg-[var(--lp-p)] py-2.5 font-bold text-white"
      />

      {on(props, "features") && c.features.length ? (
        <section className={`${paper} py-12 md:py-16`}>
          <div className={wrap}>
            <h2 className={`${h2} text-center`}>{c.featuresTitle}</h2>
            <div className={`mt-8 grid gap-4 sm:grid-cols-2 ${c.features.length >= 4 ? "lg:grid-cols-4" : "lg:grid-cols-3"}`}>
              {c.features.map((f, i) => {
                const Icon = ICONS[i % ICONS.length];
                return (
                  <div key={f.title} className="rounded-2xl bg-white p-5 shadow-sm">
                    <span className="grid h-12 w-12 place-items-center rounded-full bg-[color-mix(in_srgb,var(--lp-a)_15%,white)] text-[var(--lp-a)]">
                      <Icon className="h-6 w-6" aria-hidden />
                    </span>
                    <h3 className="mt-3 text-lg font-bold">{f.title}</h3>
                    {f.text ? <p className="mt-1.5 text-[15px] leading-relaxed text-[var(--lp-muted)]">{f.text}</p> : null}
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      ) : null}

      {/* From the garden to the door: the steps as a road */}
      {on(props, "steps") && c.steps.length ? (
        <section className="py-12 md:py-16">
          <div className={wrap}>
            {c.stepsTitle ? <h2 className={`${h2} text-center`}>{c.stepsTitle}</h2> : null}
            <ol className={`relative mt-10 grid gap-6 ${c.steps.length >= 4 ? "md:grid-cols-4" : "md:grid-cols-3"}`}>
              <span className="absolute left-6 top-6 hidden h-0 w-[calc(100%-3rem)] border-t-2 border-dashed border-[var(--lp-a)] md:block" aria-hidden />
              {c.steps.map((x, i) => (
                <li key={x} className="relative flex items-center gap-4 md:flex-col md:text-center">
                  <span className="relative grid h-12 w-12 shrink-0 place-items-center rounded-full bg-[var(--lp-p)] text-lg font-extrabold text-white ring-4 ring-[#FFFBF3]">{bnNum(i + 1)}</span>
                  <span className="text-[17px] font-semibold">{x}</span>
                </li>
              ))}
            </ol>
          </div>
        </section>
      ) : null}

      {on(props, "stories") && c.stories.length ? (
        <section className={`${paper} py-12 md:py-16`}>
          <div className={wrap}>
            <Stories
              content={c}
              preview={preview}
              imageClass="rounded-2xl"
              titleClass="font-[family-name:var(--lp-display)] text-2xl font-extrabold text-[var(--lp-p)] md:text-3xl"
              textClass="mt-3 text-[17px] leading-relaxed text-[var(--lp-muted)]"
            />
          </div>
        </section>
      ) : null}

      <BenefitsBlock
        props={props}
        s={{ section: "py-12 md:py-16", title: h2, wrap }}
        li="flex items-start gap-2.5 rounded-xl bg-white px-4 py-3 text-[17px] shadow-sm"
        icon="text-[var(--lp-a)]"
        img="aspect-square w-full rounded-2xl object-cover"
      />

      <OfferBlock
        props={props}
        s={{ section: "py-10 md:py-14" }}
        box="overflow-hidden rounded-2xl border-2 border-dashed border-[var(--lp-p)] bg-white"
        head="bg-[var(--lp-p)] px-4 py-3 text-center font-[family-name:var(--lp-display)] text-xl font-extrabold text-white md:text-2xl"
        priceText="mt-1 font-[family-name:var(--lp-display)] text-3xl font-extrabold text-[var(--lp-p)] md:text-4xl"
        btn={btn}
        timer="w-[70px] rounded-lg bg-[var(--lp-a)] py-2.5 text-white"
      />

      <CompareBlock
        props={props}
        s={{ section: `${paper} py-12 md:py-16`, title: `${h2} text-center` }}
        ours="rounded-2xl border-2 border-[var(--lp-a)] bg-white p-5"
        others="rounded-2xl bg-white/70 p-5"
        oursHead="mb-3 text-lg font-bold text-[var(--lp-a)]"
        check="text-[var(--lp-a)]"
      />

      <SpecsBlock props={props} s={{ section: "py-12" }} table="rounded-xl border border-[var(--lp-line)] bg-white" th="bg-[#FBF1DE]" />

      <GalleryBlock props={props} s={{ section: "py-12 md:py-16", title: `${h2} text-center` }} grid="columns-2 gap-3 md:columns-3 [&>*]:mb-3" img="w-full break-inside-avoid rounded-xl object-cover" />

      <VideoBlock props={props} s={{ section: "pb-12" }} frame="rounded-2xl shadow-lg" />

      <ReviewsBlock
        props={props}
        s={{ section: `${paper} py-12 md:py-16`, title: `${h2} text-center` }}
        card="rounded-2xl bg-white p-5 shadow-sm"
        stars="text-lg text-[#E3A008]"
      />

      <FaqBlock props={props} s={{ section: "py-12 md:py-16", title: `${h2} text-center` }} item="rounded-xl border-2 border-[#F1DFC0] bg-white px-4 py-3.5" sign="text-[var(--lp-p)]" />

      <ContactBlock
        props={props}
        s={{ section: "border-t border-[#F1DFC0] py-10", title: "font-[family-name:var(--lp-display)] text-2xl font-extrabold text-[var(--lp-p)] md:text-3xl" }}
        text="mb-5 mt-2 text-[var(--lp-muted)]"
        button="inline-flex items-center gap-2 rounded-xl px-5 py-3 font-bold text-white"
      />

      <OrderBlock
        props={props}
        section="bg-[var(--lp-p)] pb-14 pt-10"
        title="mb-6 text-center font-[family-name:var(--lp-display)] text-2xl font-extrabold text-white md:text-3xl"
        card="rounded-2xl bg-white p-4 shadow-xl md:p-7"
      />

      <FooterBlock props={props} className="bg-[color-mix(in_srgb,var(--lp-p)_80%,black)] text-white/80" />
    </div>
  );
}
