import { OrderLink, PhotoGallery } from "@/components/landing/bits";
import { CompareBlock, ContactBlock, FaqBlock, FooterBlock, GalleryBlock, Logo, OfferBlock, OrderBlock, ProductPicks, ReviewsBlock, SpecsBlock, VideoBlock } from "@/components/landing/designs/blocks";
import { Headline, heroPhotos, lowestPrice, on, Pic, Stories, type DesignProps } from "@/components/landing/parts";
import { bnNum, discountPercent, taka } from "@/lib/landing/content";
import { Phone } from "lucide-react";

/** A small gold divider: line, diamond, line. */
function Divider({ className = "" }: { className?: string }) {
  return (
    <div className={`flex items-center justify-center gap-3 text-[var(--lp-a)] ${className}`} aria-hidden>
      <span className="h-px w-16 bg-current opacity-60" />
      <span className="text-sm">◆</span>
      <span className="h-px w-16 bg-current opacity-60" />
    </div>
  );
}

/** Corner marks for the photo frame. */
function Corners() {
  const mark = "absolute h-6 w-6 border-[var(--lp-a)]";
  return (
    <>
      <span className={`${mark} left-2 top-2 border-l-2 border-t-2`} aria-hidden />
      <span className={`${mark} right-2 top-2 border-r-2 border-t-2`} aria-hidden />
      <span className={`${mark} bottom-2 left-2 border-b-2 border-l-2`} aria-hidden />
      <span className={`${mark} bottom-2 right-2 border-b-2 border-r-2`} aria-hidden />
    </>
  );
}

/** Jewellery: ivory page, deep maroon with gold lines, photos inside a framed mat like a shop's display box. */
export function OlonkarDesign(props: DesignProps) {
  const c = props.content;
  const { preview } = props;
  const { price, oldPrice } = lowestPrice(c);
  const off = discountPercent(price, oldPrice);
  const photos = heroPhotos(c);
  const wrap = "mx-auto max-w-6xl px-4";
  const h2 = "font-[family-name:var(--lp-display)] text-[27px] font-bold leading-tight text-[var(--lp-p)] md:text-[36px]";
  const btn =
    "inline-flex items-center justify-center gap-2 rounded-[3px] border border-[var(--lp-a)] bg-[var(--lp-p)] px-9 py-4 text-[17px] font-semibold text-white shadow-[0_0_0_4px_color-mix(in_srgb,var(--lp-p)_15%,transparent)] transition hover:brightness-110";

  return (
    <div className="bg-[#FBF6EE] text-[var(--lp-ink)]">
      {c.announcement ? <div className="bg-[var(--lp-p)] px-3 py-2 text-center text-sm text-[color-mix(in_srgb,var(--lp-a)_70%,white)]">{c.announcement}</div> : null}

      <header className="border-b border-[color-mix(in_srgb,var(--lp-a)_35%,transparent)]">
        <div className={`${wrap} flex items-center justify-between gap-3 py-3`}>
          <div className="flex items-center gap-2.5">
            <Logo props={props} className="h-11 w-11 rounded-full border border-[var(--lp-a)] object-cover" />
            <span className="font-[family-name:var(--lp-display)] text-xl font-bold text-[var(--lp-p)]">{c.brand}</span>
          </div>
          {c.phone ? (
            <a href={`tel:${c.phone}`} className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--lp-p)]">
              <Phone className="h-4 w-4" aria-hidden /> {bnNum(c.phone)}
            </a>
          ) : null}
        </div>
      </header>

      <section className="py-10 md:py-16">
        <div className={`${wrap} grid items-center gap-10 md:grid-cols-[1.05fr_1fr]`}>
          <div className="relative bg-white p-4 shadow-[0_20px_50px_-25px_rgba(80,20,30,0.45)] md:p-5">
            <Corners />
            {photos.length ? (
              <PhotoGallery ids={photos} alt={c.headline} thumbClass="rounded-none" />
            ) : (
              <Pic id="" alt={c.headline} preview={preview} className="aspect-square w-full object-cover" />
            )}
          </div>
          <div className="text-center md:text-left">
            {c.badges[0] ? <p className="text-sm font-semibold text-[var(--lp-a)]">{c.badges[0]}</p> : null}
            <h1 className="mt-3 font-[family-name:var(--lp-display)] text-[33px] font-bold leading-[1.25] text-[var(--lp-p)] md:text-[46px]">
              <Headline text={c.headline} highlight={c.highlight} mark={(t) => <span className="text-[color-mix(in_srgb,var(--lp-a)_85%,black)]">{t}</span>} />
            </h1>
            <Divider className="mt-5 md:justify-start" />
            {c.subheadline ? <p className="mt-5 text-[17px] leading-relaxed text-[var(--lp-muted)]">{c.subheadline}</p> : null}
            {price ? (
              <div className="mt-6 flex items-baseline justify-center gap-3 md:justify-start">
                <span className="font-[family-name:var(--lp-display)] text-4xl font-bold text-[var(--lp-p)]">{taka(price)}</span>
                {oldPrice > price ? <s className="text-lg text-[var(--lp-muted)]">{taka(oldPrice)}</s> : null}
                {off ? <span className="border border-[var(--lp-a)] px-2 py-0.5 text-sm font-semibold text-[color-mix(in_srgb,var(--lp-a)_80%,black)]">{bnNum(off)}% কম</span> : null}
              </div>
            ) : null}
            <OrderLink className={`${btn} mt-7 w-full sm:w-auto`}>{c.cta}</OrderLink>
            {c.badges.length > 1 ? (
              <ul className="mt-6 flex flex-wrap justify-center gap-x-5 gap-y-2 text-sm text-[var(--lp-muted)] md:justify-start">
                {c.badges.slice(1).map((b) => (
                  <li key={b} className="flex items-center gap-1.5">
                    <span className="text-[10px] text-[var(--lp-a)]">◆</span> {b}
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        </div>
      </section>

      <ProductPicks
        props={props}
        s={{ section: "bg-white py-12 md:py-16", title: `${h2} text-center`, wrap }}
        card="flex flex-col border border-[color-mix(in_srgb,var(--lp-a)_40%,transparent)] bg-[#FBF6EE] p-3"
        img="aspect-square w-full object-cover"
        price="text-xl text-[var(--lp-p)]"
        btn="flex w-full items-center justify-center rounded-[3px] bg-[var(--lp-p)] py-2.5 font-semibold text-white"
        label="এই ডিজাইনটা নেব"
      />

      {on(props, "features") && c.features.length ? (
        <section className="py-12 md:py-16">
          <div className={wrap}>
            <h2 className={`${h2} text-center`}>{c.featuresTitle}</h2>
            <Divider className="mt-4" />
            <div className={`mt-10 grid gap-8 sm:grid-cols-2 ${c.features.length >= 4 ? "lg:grid-cols-4" : "lg:grid-cols-3"}`}>
              {c.features.map((f) => (
                <div key={f.title} className="text-center">
                  <span className="mx-auto grid h-14 w-14 rotate-45 place-items-center border border-[var(--lp-a)]">
                    <span className="-rotate-45 text-lg text-[var(--lp-p)]">◆</span>
                  </span>
                  <h3 className="mt-5 text-lg font-bold text-[var(--lp-p)]">{f.title}</h3>
                  {f.text ? <p className="mt-1.5 text-[15px] leading-relaxed text-[var(--lp-muted)]">{f.text}</p> : null}
                </div>
              ))}
            </div>
          </div>
        </section>
      ) : null}

      {/* Where to wear it: a maroon band with gold pills */}
      {on(props, "benefits") && c.benefits.length ? (
        <section className="bg-[var(--lp-p)] py-12 text-white md:py-16">
          <div className={`${wrap} grid items-center gap-10 ${c.benefitsImage ? "md:grid-cols-2" : ""}`}>
            <div className={c.benefitsImage ? "" : "text-center"}>
              {c.benefitsTitle ? <h2 className="font-[family-name:var(--lp-display)] text-[27px] font-bold md:text-[36px]">{c.benefitsTitle}</h2> : null}
              <ul className={`mt-7 flex flex-wrap gap-3 ${c.benefitsImage ? "" : "justify-center"}`}>
                {c.benefits.map((b) => (
                  <li key={b} className="rounded-full border border-[var(--lp-a)] px-4 py-2 text-[15px] text-[color-mix(in_srgb,var(--lp-a)_60%,white)]">
                    {b}
                  </li>
                ))}
              </ul>
            </div>
            {c.benefitsImage ? (
              <div className="relative border border-[var(--lp-a)] p-3">
                <Pic id={c.benefitsImage} alt={c.benefitsTitle} preview={preview} className="aspect-[4/3] w-full object-cover" />
              </div>
            ) : null}
          </div>
        </section>
      ) : null}

      {on(props, "stories") && c.stories.length ? (
        <section className="py-12 md:py-16">
          <div className={wrap}>
            <Stories
              content={c}
              preview={preview}
              imageClass="border border-[var(--lp-a)] p-2 bg-white"
              titleClass="font-[family-name:var(--lp-display)] text-2xl font-bold text-[var(--lp-p)] md:text-3xl"
              textClass="mt-3 text-[17px] leading-relaxed text-[var(--lp-muted)]"
            />
          </div>
        </section>
      ) : null}

      <GalleryBlock
        props={props}
        s={{ section: "py-12 md:py-16", title: `${h2} text-center` }}
        img="aspect-square w-full border border-[color-mix(in_srgb,var(--lp-a)_40%,transparent)] bg-white object-cover p-1.5"
      />

      {on(props, "steps") && c.steps.length ? (
        <section className="py-12 md:py-16">
          <div className="mx-auto max-w-3xl px-4">
            {c.stepsTitle ? <h2 className={`${h2} text-center`}>{c.stepsTitle}</h2> : null}
            <Divider className="mt-4" />
            <ol className="mt-8 divide-y divide-[color-mix(in_srgb,var(--lp-a)_35%,transparent)] border-y border-[color-mix(in_srgb,var(--lp-a)_35%,transparent)]">
              {c.steps.map((x, i) => (
                <li key={x} className="flex items-center gap-4 py-4 text-[17px]">
                  <span className="font-[family-name:var(--lp-display)] text-2xl font-bold text-[var(--lp-a)]">{bnNum(i + 1).padStart(2, "০")}</span>
                  <span>{x}</span>
                </li>
              ))}
            </ol>
          </div>
        </section>
      ) : null}

      <SpecsBlock props={props} s={{ section: "py-10" }} table="border border-[color-mix(in_srgb,var(--lp-a)_40%,transparent)] bg-white" th="text-[var(--lp-p)]" />

      <CompareBlock
        props={props}
        s={{ section: "py-12 md:py-16", title: `${h2} text-center` }}
        ours="border border-[var(--lp-p)] bg-white p-5"
        others="border border-[color-mix(in_srgb,var(--lp-a)_30%,transparent)] bg-white/60 p-5"
        oursHead="mb-3 text-lg font-bold text-[var(--lp-p)]"
        check="text-[var(--lp-p)]"
      />

      <OfferBlock
        props={props}
        s={{ section: "py-12 md:py-16" }}
        box="border-2 border-[var(--lp-a)] bg-[var(--lp-p)] text-white outline outline-1 outline-offset-4 outline-[var(--lp-a)]"
        head="px-4 pt-8 text-center font-[family-name:var(--lp-display)] text-xl font-bold text-[color-mix(in_srgb,var(--lp-a)_60%,white)] md:text-2xl"
        priceText="mt-1 font-[family-name:var(--lp-display)] text-3xl font-bold md:text-4xl"
        btn="inline-flex items-center justify-center gap-2 rounded-[3px] bg-[var(--lp-a)] px-9 py-4 text-[17px] font-semibold text-[#2A1406]"
        timer="w-[70px] border border-[var(--lp-a)] py-2.5 text-white"
      />

      <VideoBlock props={props} s={{ section: "pb-12" }} frame="border border-[var(--lp-a)] p-2 bg-white" />

      <ReviewsBlock props={props} s={{ section: "py-12 md:py-16", title: `${h2} text-center` }} card="border border-[color-mix(in_srgb,var(--lp-a)_40%,transparent)] bg-white p-5" stars="text-lg text-[var(--lp-a)]" />

      <FaqBlock
        props={props}
        s={{ section: "py-12 md:py-16", title: `${h2} text-center` }}
        item="border-b border-[color-mix(in_srgb,var(--lp-a)_40%,transparent)] px-1 py-4"
        sign="text-[var(--lp-a)]"
      />

      <ContactBlock
        props={props}
        s={{ section: "py-10", title: "font-[family-name:var(--lp-display)] text-2xl font-bold text-[var(--lp-p)] md:text-3xl" }}
        text="mb-5 mt-2 text-[var(--lp-muted)]"
        button="inline-flex items-center gap-2 rounded-[3px] px-5 py-3 font-semibold text-white"
      />

      <OrderBlock
        props={props}
        section="border-t border-[color-mix(in_srgb,var(--lp-a)_40%,transparent)] bg-[#F5EDE0] py-12 md:py-16"
        title="mb-6 text-center font-[family-name:var(--lp-display)] text-2xl font-bold text-[var(--lp-p)] md:text-3xl"
        card="relative border border-[var(--lp-a)] bg-white p-4 md:p-7"
      />

      <FooterBlock props={props} className="bg-[var(--lp-p)] text-[color-mix(in_srgb,var(--lp-a)_55%,white)]" />
    </div>
  );
}
