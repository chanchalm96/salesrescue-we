import { OrderLink, PhotoGallery } from "@/components/landing/bits";
import { BenefitsBlock, CompareBlock, ContactBlock, FaqBlock, FooterBlock, GalleryBlock, Logo, OfferBlock, OrderBlock, ProductPicks, ReviewsBlock, SpecsBlock } from "@/components/landing/designs/blocks";
import { Headline, heroPhotos, lowestPrice, on, Pic, Stories, Video, type DesignProps } from "@/components/landing/parts";
import { bnNum, discountPercent, taka } from "@/lib/landing/content";
import { BadgeCheck, CheckCircle2, Phone, RotateCcw, ShieldCheck, ShoppingCart, Truck } from "lucide-react";

const TRUST = [Truck, ShieldCheck, RotateCcw, BadgeCheck];

/** Kitchen and home goods: bright and practical, a round price sticker, the video near the top, "what's in the box". */
export function GhorowaDesign(props: DesignProps) {
  const c = props.content;
  const { preview } = props;
  const { price, oldPrice } = lowestPrice(c);
  const off = discountPercent(price, oldPrice);
  const photos = heroPhotos(c);
  const wrap = "mx-auto max-w-6xl px-4";
  const h2 = "font-[family-name:var(--lp-display)] text-[27px] font-bold leading-tight md:text-[36px]";
  const btn =
    "inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--lp-a)] px-7 py-4 text-[17px] font-bold text-[#1F1400] shadow-[0_5px_0_0_color-mix(in_srgb,var(--lp-a)_60%,black)] transition active:translate-y-0.5";
  const soft = "bg-[color-mix(in_srgb,var(--lp-p)_6%,white)]";

  return (
    <div className="bg-white text-[var(--lp-ink)]">
      {c.announcement ? <div className="bg-[var(--lp-p)] px-3 py-2 text-center text-sm font-semibold text-white">{c.announcement}</div> : null}

      <header className="border-b border-[var(--lp-line)]">
        <div className={`${wrap} flex items-center justify-between gap-3 py-3`}>
          <div className="flex items-center gap-2.5">
            <Logo props={props} className="h-10 w-10 rounded-xl object-cover" />
            <span className="font-[family-name:var(--lp-display)] text-xl font-bold text-[var(--lp-p)]">{c.brand}</span>
          </div>
          {c.phone ? (
            <a href={`tel:${c.phone}`} className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--lp-p)] px-3 py-2 text-sm font-bold text-white">
              <Phone className="h-4 w-4" aria-hidden /> {bnNum(c.phone)}
            </a>
          ) : null}
        </div>
      </header>

      <section className={`${soft} pb-12 pt-8 md:pb-16 md:pt-12`}>
        <div className={`${wrap} grid items-center gap-10 md:grid-cols-2`}>
          <div>
            <h1 className="font-[family-name:var(--lp-display)] text-[32px] font-bold leading-[1.2] md:text-[46px]">
              <Headline text={c.headline} highlight={c.highlight} mark={(t) => <span className="text-[var(--lp-p)]">{t}</span>} />
            </h1>
            {c.subheadline ? <p className="mt-4 text-[17px] leading-relaxed text-[var(--lp-muted)]">{c.subheadline}</p> : null}
            {c.features.length && on(props, "features") ? (
              <ul className="mt-5 space-y-2">
                {c.features.slice(0, 3).map((f) => (
                  <li key={f.title} className="flex items-start gap-2 text-[16px] font-semibold">
                    <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[var(--lp-p)]" aria-hidden /> {f.title}
                  </li>
                ))}
              </ul>
            ) : null}
            {price ? (
              <div className="mt-6 flex items-baseline gap-3">
                <span className="font-[family-name:var(--lp-display)] text-4xl font-bold text-[var(--lp-p)]">{taka(price)}</span>
                {oldPrice > price ? <s className="text-xl text-[var(--lp-muted)]">{taka(oldPrice)}</s> : null}
              </div>
            ) : null}
            <OrderLink className={`${btn} mt-5 w-full sm:w-auto`}>
              <ShoppingCart className="h-5 w-5" aria-hidden /> {c.cta}
            </OrderLink>
          </div>
          <div className="relative">
            <div className="absolute inset-6 rounded-full bg-[color-mix(in_srgb,var(--lp-a)_22%,white)]" aria-hidden />
            <div className="relative">
              {photos.length ? (
                <PhotoGallery ids={photos} alt={c.headline} frameClass="rounded-3xl bg-white shadow-xl" thumbClass="rounded-xl" />
              ) : (
                <Pic id="" alt="" preview={preview} className="aspect-square w-full rounded-3xl" />
              )}
            </div>
            {off ? (
              <span className="absolute -right-1 -top-3 grid h-24 w-24 -rotate-12 place-items-center rounded-full bg-[#DC2626] text-center font-[family-name:var(--lp-display)] text-lg font-bold leading-tight text-white shadow-lg">
                {bnNum(off)}%
                <br />
                ছাড়
              </span>
            ) : null}
          </div>
        </div>
      </section>

      {c.badges.length ? (
        <section className="border-b border-[var(--lp-line)]">
          <div className={`${wrap} grid grid-cols-2 gap-4 py-6 ${c.badges.length >= 4 ? "md:grid-cols-4" : "md:grid-cols-3"}`}>
            {c.badges.slice(0, 4).map((b, i) => {
              const Icon = TRUST[i % TRUST.length];
              return (
                <div key={b} className="flex items-center gap-2.5">
                  <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl ${soft} text-[var(--lp-p)]`}>
                    <Icon className="h-5 w-5" aria-hidden />
                  </span>
                  <span className="text-[15px] font-semibold leading-snug">{b}</span>
                </div>
              );
            })}
          </div>
        </section>
      ) : null}

      {/* Kitchen things sell by being seen working: the video comes early */}
      {on(props, "video") && c.video ? (
        <section className="py-12 md:py-16">
          <div className="mx-auto max-w-3xl px-4">
            <h2 className={`${h2} mb-6 text-center`}>কীভাবে কাজ করে, দেখে নিন</h2>
            <Video url={c.video} className="rounded-2xl shadow-lg" />
          </div>
        </section>
      ) : null}

      <CompareBlock
        props={props}
        s={{ section: "py-12 md:py-16", title: `${h2} text-center` }}
        ours="rounded-2xl border-2 border-[var(--lp-p)] bg-white p-5"
        others="rounded-2xl bg-[#F8FAFC] p-5"
        oursHead="mb-3 text-lg font-bold text-[var(--lp-p)]"
        check="text-[var(--lp-p)]"
      />

      {on(props, "features") && c.features.length ? (
        <section className={`${soft} py-12 md:py-16`}>
          <div className={wrap}>
            <h2 className={`${h2} text-center`}>{c.featuresTitle}</h2>
            <div className="mt-8 grid gap-4 md:grid-cols-2">
              {c.features.map((f, i) => (
                <div key={f.title} className="flex gap-4 rounded-2xl bg-white p-5 shadow-sm">
                  <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-[var(--lp-p)] font-[family-name:var(--lp-display)] text-xl font-bold text-white">{bnNum(i + 1)}</span>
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
        card="flex flex-col overflow-hidden rounded-2xl border border-[var(--lp-line)] bg-white"
        img="aspect-square w-full object-cover"
        price="text-xl text-[var(--lp-p)]"
        btn="flex w-full items-center justify-center rounded-xl bg-[var(--lp-p)] py-2.5 font-bold text-white"
      />

      {on(props, "stories") && c.stories.length ? (
        <section className="py-12 md:py-16">
          <div className={wrap}>
            <Stories
              content={c}
              preview={preview}
              imageClass="rounded-2xl"
              titleClass="font-[family-name:var(--lp-display)] text-2xl font-bold md:text-3xl"
              textClass="mt-3 text-[17px] leading-relaxed text-[var(--lp-muted)]"
            />
          </div>
        </section>
      ) : null}

      {/* What's in the box */}
      <SpecsBlock props={props} s={{ section: "py-12 md:py-16", title: `${h2} mb-6 text-center` }} table="rounded-2xl border border-[var(--lp-line)] [&_tr:nth-child(odd)]:bg-[#F8FAFC]" th="" />

      {on(props, "steps") && c.steps.length ? (
        <section className={`${soft} py-12 md:py-16`}>
          <div className={wrap}>
            {c.stepsTitle ? <h2 className={`${h2} text-center`}>{c.stepsTitle}</h2> : null}
            <ol className={`mt-8 grid gap-4 ${c.steps.length >= 4 ? "md:grid-cols-4" : "md:grid-cols-3"}`}>
              {c.steps.map((x, i) => (
                <li key={x} className="rounded-2xl bg-white p-5">
                  <span className="font-[family-name:var(--lp-display)] text-4xl font-bold text-[color-mix(in_srgb,var(--lp-p)_35%,white)]">{bnNum(i + 1)}</span>
                  <p className="mt-1 text-[17px] font-semibold">{x}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>
      ) : null}

      <BenefitsBlock
        props={props}
        s={{ section: "py-12 md:py-16", title: h2, wrap }}
        li="flex items-start gap-2.5 text-[17px]"
        icon="text-[var(--lp-p)]"
        img="aspect-square w-full rounded-2xl object-cover"
      />

      <OfferBlock
        props={props}
        s={{ section: "py-10 md:py-14" }}
        box="overflow-hidden rounded-2xl bg-[var(--lp-p)] text-white"
        head="px-4 pt-7 text-center font-[family-name:var(--lp-display)] text-xl font-bold md:text-2xl"
        priceText="mt-1 font-[family-name:var(--lp-display)] text-3xl font-bold md:text-4xl"
        btn={btn}
        timer="w-[70px] rounded-lg bg-white/15 py-2.5"
      />

      <GalleryBlock props={props} s={{ section: "py-12 md:py-16", title: `${h2} text-center` }} img="aspect-square w-full rounded-xl object-cover" />

      <ReviewsBlock props={props} s={{ section: `${soft} py-12 md:py-16`, title: `${h2} text-center` }} card="rounded-2xl bg-white p-5 shadow-sm" stars="text-lg text-[#E3A008]" />

      <FaqBlock props={props} s={{ section: "py-12 md:py-16", title: `${h2} text-center` }} item="rounded-xl border border-[var(--lp-line)] px-4 py-3.5" sign="text-[var(--lp-p)]" />

      <ContactBlock
        props={props}
        s={{ section: "border-t border-[var(--lp-line)] py-10", title: "font-[family-name:var(--lp-display)] text-2xl font-bold md:text-3xl" }}
        text="mb-5 mt-2 text-[var(--lp-muted)]"
        button="inline-flex items-center gap-2 rounded-xl px-5 py-3 font-bold text-white"
      />

      <OrderBlock
        props={props}
        section="bg-[var(--lp-p)] pb-14 pt-10"
        title="mb-6 text-center font-[family-name:var(--lp-display)] text-2xl font-bold text-white md:text-3xl"
        card="rounded-2xl bg-white p-4 shadow-xl md:p-7"
      />

      <FooterBlock props={props} className="bg-[color-mix(in_srgb,var(--lp-p)_80%,black)] text-white/80" />
    </div>
  );
}
