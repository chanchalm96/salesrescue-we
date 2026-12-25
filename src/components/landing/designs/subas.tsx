import { OrderLink } from "@/components/landing/bits";
import { CompareBlock, ContactBlock, FaqBlock, FooterBlock, GalleryBlock, Logo, OfferBlock, OrderBlock, ProductPicks, ReviewsBlock, SpecsBlock, VideoBlock } from "@/components/landing/designs/blocks";
import { Headline, heroPhotos, lowestPrice, on, Pic, Stories, type DesignProps } from "@/components/landing/parts";
import { bnNum, discountPercent, taka } from "@/lib/landing/content";
import { Phone, ShoppingCart } from "lucide-react";

/**
 * Perfume and attar: a dark page with gold lines, the bottle in the middle with a soft glow, the scent described
 * in layers. The order form stays on a white card so it is easy to fill in.
 */
export function SubasDesign(props: DesignProps) {
  const c = props.content;
  const { preview } = props;
  const { price, oldPrice } = lowestPrice(c);
  const off = discountPercent(price, oldPrice);
  const photos = heroPhotos(c);
  const wrap = "mx-auto max-w-5xl px-4";
  const gold = "text-[var(--lp-p)]";
  const h2 = `font-[family-name:var(--lp-display)] text-[26px] font-semibold leading-tight md:text-[34px] ${gold}`;
  const btn =
    "inline-flex items-center justify-center gap-2 rounded-sm bg-[var(--lp-p)] px-8 py-3.5 text-[17px] font-bold text-[var(--lp-on-btn)] shadow-[0_0_30px_-6px_color-mix(in_srgb,var(--lp-p)_70%,transparent)] transition hover:brightness-110";
  const line = "border-[color-mix(in_srgb,var(--lp-p)_30%,transparent)]";
  const card = "bg-[#1C1916]";

  return (
    <div className="bg-[#12100E] text-[#ECE5D8]">
      {c.announcement ? <div className={`border-b ${line} px-3 py-2 text-center text-[13px] font-semibold ${gold}`}>{c.announcement}</div> : null}

      <header className={`${wrap} flex items-center justify-between gap-3 py-4`}>
        <div className="flex items-center gap-2.5">
          <Logo props={props} className="h-10 w-10 rounded-full object-cover" />
          <span className={`font-[family-name:var(--lp-display)] text-xl font-semibold ${gold}`}>{c.brand}</span>
        </div>
        {c.phone ? (
          <a href={`tel:${c.phone}`} className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#ECE5D8]/80">
            <Phone className="h-4 w-4" aria-hidden /> {bnNum(c.phone)}
          </a>
        ) : null}
      </header>

      <section className="relative overflow-hidden pb-14 pt-6 text-center md:pb-20">
        <div className="absolute left-1/2 top-24 h-[420px] w-[420px] -translate-x-1/2 rounded-full bg-[radial-gradient(circle,color-mix(in_srgb,var(--lp-p)_28%,transparent),transparent_70%)]" aria-hidden />
        <div className="relative mx-auto max-w-3xl px-4">
          {c.badges[0] ? <p className={`text-[13px] font-semibold ${gold}`}>{c.badges[0]}</p> : null}
          <h1 className="mt-3 font-[family-name:var(--lp-display)] text-[34px] font-semibold leading-[1.2] md:text-[50px]">
            <Headline text={c.headline} highlight={c.highlight} mark={(t) => <span className={gold}>{t}</span>} />
          </h1>
          {c.subheadline ? <p className="mx-auto mt-4 max-w-xl text-[17px] leading-relaxed text-[#ECE5D8]/70">{c.subheadline}</p> : null}
        </div>
        <div className="relative mx-auto mt-8 w-full max-w-sm px-4">
          <div className={`border ${line} p-2`}>
            <Pic id={photos[0] ?? ""} alt={c.headline} preview={preview} className="aspect-[4/5] w-full object-cover" />
          </div>
          {photos.length > 1 ? (
            <div className="mt-3 grid grid-cols-3 gap-2">
              {photos.slice(1, 4).map((id) => (
                <Pic key={id} id={id} alt="" preview={preview} className={`aspect-square w-full border object-cover ${line}`} />
              ))}
            </div>
          ) : null}
        </div>
        <div className="relative mx-auto mt-8 max-w-3xl px-4">
          {price ? (
            <div className="flex flex-wrap items-baseline justify-center gap-3">
              <span className={`font-[family-name:var(--lp-display)] text-4xl font-semibold ${gold}`}>{taka(price)}</span>
              {oldPrice > price ? <s className="text-xl text-[#ECE5D8]/50">{taka(oldPrice)}</s> : null}
              {off ? <span className={`border px-2 py-0.5 text-sm font-semibold ${line} ${gold}`}>{bnNum(off)}% কম</span> : null}
            </div>
          ) : null}
          <OrderLink className={`${btn} mt-5 w-full sm:w-auto`}>
            <ShoppingCart className="h-5 w-5" aria-hidden /> {c.cta}
          </OrderLink>
          {c.badges.length > 1 ? (
            <p className="mt-6 text-[15px] text-[#ECE5D8]/70">{c.badges.slice(1).join("  ✦  ")}</p>
          ) : null}
        </div>
      </section>

      {/* The scent in layers */}
      {on(props, "features") && c.features.length ? (
        <section className={`border-y ${line} py-14 md:py-20`}>
          <div className={wrap}>
            <h2 className={`${h2} text-center`}>{c.featuresTitle}</h2>
            <div className={`mt-10 grid gap-px overflow-hidden ${c.features.length >= 4 ? "sm:grid-cols-2 lg:grid-cols-4" : "md:grid-cols-3"} bg-[color-mix(in_srgb,var(--lp-p)_25%,transparent)]`}>
              {c.features.map((f) => (
                <div key={f.title} className="bg-[#12100E] p-6 text-center">
                  <h3 className={`font-[family-name:var(--lp-display)] text-xl font-semibold ${gold}`}>{f.title}</h3>
                  {f.text ? <p className="mt-2 text-[15px] leading-relaxed text-[#ECE5D8]/70">{f.text}</p> : null}
                </div>
              ))}
            </div>
          </div>
        </section>
      ) : null}

      <ProductPicks
        props={props}
        s={{ section: "py-14 md:py-20", title: `${h2} text-center`, wrap }}
        card={`flex flex-col overflow-hidden border ${line} ${card}`}
        img="aspect-square w-full object-cover"
        price={`text-xl ${gold}`}
        btn="flex w-full items-center justify-center rounded-sm bg-[var(--lp-p)] py-2.5 font-bold text-[var(--lp-on-btn)]"
      />

      {on(props, "stories") && c.stories.length ? (
        <section className="py-14 md:py-20">
          <div className={wrap}>
            <Stories
              content={c}
              preview={preview}
              imageClass={`border ${line}`}
              titleClass={`font-[family-name:var(--lp-display)] text-2xl font-semibold md:text-3xl ${gold}`}
              textClass="mt-3 text-[17px] leading-relaxed text-[#ECE5D8]/75"
            />
          </div>
        </section>
      ) : null}

      {on(props, "benefits") && c.benefits.length ? (
        <section className={`${card} py-14 md:py-20`}>
          <div className={`${wrap} grid items-center gap-10 ${c.benefitsImage ? "md:grid-cols-2" : ""}`}>
            <div>
              {c.benefitsTitle ? <h2 className={h2}>{c.benefitsTitle}</h2> : null}
              <ul className="mt-6 space-y-3">
                {c.benefits.map((b) => (
                  <li key={b} className={`flex items-start gap-3 border-b pb-3 text-[17px] ${line}`}>
                    <span className={`mt-1 ${gold}`}>✦</span> {b}
                  </li>
                ))}
              </ul>
            </div>
            {c.benefitsImage ? <Pic id={c.benefitsImage} alt={c.benefitsTitle} preview={preview} className={`aspect-square w-full border object-cover ${line}`} /> : null}
          </div>
        </section>
      ) : null}

      {on(props, "steps") && c.steps.length ? (
        <section className="py-14 md:py-20">
          <div className="mx-auto max-w-3xl px-4">
            {c.stepsTitle ? <h2 className={`${h2} text-center`}>{c.stepsTitle}</h2> : null}
            <ol className="mt-8 space-y-3">
              {c.steps.map((x, i) => (
                <li key={x} className={`flex items-center gap-4 border p-4 text-[17px] ${line}`}>
                  <span className={`font-[family-name:var(--lp-display)] text-2xl font-semibold ${gold}`}>{bnNum(i + 1)}</span>
                  {x}
                </li>
              ))}
            </ol>
          </div>
        </section>
      ) : null}

      <SpecsBlock props={props} s={{ section: "pb-14" }} table={`border ${line} [&_tr]:border-white/10`} th={`${card} ${gold}`} />

      <CompareBlock
        props={props}
        s={{ section: "py-14 md:py-20", title: `${h2} text-center` }}
        ours={`border p-6 ${line} ${card}`}
        others="border border-white/10 p-6"
        oursHead={`mb-3 text-lg font-semibold ${gold}`}
        check={gold}
      />

      <OfferBlock
        props={props}
        s={{ section: "py-10 md:py-14" }}
        box={`border ${line} ${card}`}
        head={`px-4 pt-7 text-center font-[family-name:var(--lp-display)] text-xl font-semibold md:text-2xl ${gold}`}
        priceText={`mt-1 font-[family-name:var(--lp-display)] text-3xl font-semibold md:text-4xl ${gold}`}
        btn={btn}
        timer={`w-[70px] border py-2.5 ${line}`}
      />

      <GalleryBlock props={props} s={{ section: "py-14 md:py-20", title: `${h2} text-center` }} img={`aspect-square w-full border object-cover ${line}`} />

      <VideoBlock props={props} s={{ section: "pb-14" }} frame={`border ${line}`} />

      <ReviewsBlock props={props} s={{ section: `${card} py-14 md:py-20`, title: `${h2} text-center` }} card="border border-white/10 p-5" stars="text-lg text-[var(--lp-p)]" shot="bg-white" />

      <FaqBlock props={props} s={{ section: "py-14 md:py-20", title: `${h2} text-center` }} item={`border-b py-4 ${line}`} sign={gold} />

      <ContactBlock
        props={props}
        s={{ section: "py-10", title: `font-[family-name:var(--lp-display)] text-2xl font-semibold md:text-3xl ${gold}` }}
        text="mb-5 mt-2 text-[#ECE5D8]/70"
        button="inline-flex items-center gap-2 rounded-sm px-5 py-3 font-bold text-white"
      />

      <OrderBlock
        props={props}
        section={`${card} pb-14 pt-10`}
        title={`mb-6 text-center font-[family-name:var(--lp-display)] text-2xl font-semibold md:text-3xl ${gold}`}
        card="rounded-sm bg-white p-4 text-[var(--lp-ink)] md:p-7"
      />

      <FooterBlock props={props} className={`border-t ${line} text-[#ECE5D8]/60`} />
    </div>
  );
}
