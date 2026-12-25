import { OrderLink } from "@/components/landing/bits";
import { BenefitsBlock, CompareBlock, ContactBlock, FaqBlock, FooterBlock, Logo, OfferBlock, OrderBlock, ReviewsBlock, SpecsBlock, StepsBlock, VideoBlock } from "@/components/landing/designs/blocks";
import { Headline, heroPhotos, lowestPrice, on, Pic, Stories, type DesignProps } from "@/components/landing/parts";
import { bnNum, discountPercent, taka } from "@/lib/landing/content";
import { ArrowRight } from "lucide-react";

/** Bags, shoes, watches: black and white like a fashion magazine, sharp corners, a lookbook grid, colour picks. */
export function BaharDesign(props: DesignProps) {
  const c = props.content;
  const { preview } = props;
  const { price, oldPrice } = lowestPrice(c);
  const off = discountPercent(price, oldPrice);
  const photos = heroPhotos(c);
  const items = c.products.filter((p) => p.name);
  const wrap = "mx-auto max-w-6xl px-4";
  const h2 = "font-[family-name:var(--lp-display)] text-[26px] font-bold leading-tight md:text-[34px]";
  const btn = "inline-flex items-center justify-center gap-2 bg-[var(--lp-p)] px-8 py-4 text-[16px] font-bold text-white transition hover:opacity-90";
  const gray = "bg-[#F4F3F0]";
  const lookbook = c.gallery.length ? c.gallery : photos.slice(1);

  return (
    <div className="bg-white text-[var(--lp-ink)]">
      {c.announcement ? <div className="bg-[var(--lp-p)] px-3 py-2 text-center text-[13px] font-semibold text-white">{c.announcement}</div> : null}

      <header className="border-b border-[var(--lp-line)]">
        <div className={`${wrap} flex items-center justify-center gap-2.5 py-4`}>
          <Logo props={props} className="h-9 w-9 rounded-full object-cover" />
          <span className="font-[family-name:var(--lp-display)] text-2xl font-bold">{c.brand}</span>
        </div>
      </header>

      <section className="md:py-10">
        <div className="mx-auto grid max-w-6xl md:grid-cols-[1.2fr_1fr] md:gap-12 md:px-4">
          <Pic id={photos[0] ?? ""} alt={c.headline} preview={preview} className={`aspect-[4/5] w-full object-cover ${gray}`} />
          <div className="flex flex-col justify-center px-4 py-8 md:px-0">
            {c.badges[0] ? <p className="text-[13px] font-bold text-[var(--lp-a)]">{c.badges[0]}</p> : null}
            <h1 className="mt-3 font-[family-name:var(--lp-display)] text-[32px] font-bold leading-[1.2] md:text-[44px]">
              <Headline text={c.headline} highlight={c.highlight} mark={(t) => <span className="text-[var(--lp-a)]">{t}</span>} />
            </h1>
            {c.subheadline ? <p className="mt-4 text-[17px] leading-relaxed text-[var(--lp-muted)]">{c.subheadline}</p> : null}
            {price ? (
              <div className="mt-6 flex items-baseline gap-3 border-y border-[var(--lp-line)] py-4">
                <span className="font-[family-name:var(--lp-display)] text-3xl font-bold">{taka(price)}</span>
                {oldPrice > price ? <s className="text-lg text-[var(--lp-muted)]">{taka(oldPrice)}</s> : null}
                {off ? <span className="ml-auto bg-[var(--lp-a)] px-2 py-0.5 text-sm font-bold text-white">−{bnNum(off)}%</span> : null}
              </div>
            ) : null}
            {items.length > 1 ? (
              <div className="mt-5">
                <p className="text-sm font-semibold text-[var(--lp-muted)]">রং / ধরন বেছে নিন</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {items.map((p) => (
                    <OrderLink key={p.id} productId={p.id} className="group block w-[72px] text-center">
                      <Pic id={p.image} alt={p.name} preview={preview} className={`aspect-square w-full border border-[var(--lp-line)] object-cover transition group-hover:border-[var(--lp-p)] ${gray}`} />
                      <span className="mt-1 block truncate text-xs">{p.name}</span>
                    </OrderLink>
                  ))}
                </div>
              </div>
            ) : null}
            <OrderLink className={`${btn} mt-6 w-full`}>
              {c.cta} <ArrowRight className="h-5 w-5" aria-hidden />
            </OrderLink>
            {c.phone ? (
              <a href={`tel:${c.phone}`} className="mt-3 text-center text-sm font-semibold text-[var(--lp-muted)] underline underline-offset-4">
                ফোনে অর্ডার: {bnNum(c.phone)}
              </a>
            ) : null}
          </div>
        </div>
      </section>

      {c.badges.length > 1 ? (
        <section className={`${gray} border-y border-[var(--lp-line)]`}>
          <p className={`${wrap} py-3.5 text-center text-[15px] font-semibold`}>{c.badges.slice(1).join("  ·  ")}</p>
        </section>
      ) : null}

      {on(props, "features") && c.features.length ? (
        <section className="py-14 md:py-20">
          <div className={wrap}>
            <h2 className={h2}>{c.featuresTitle}</h2>
            <div className={`mt-8 grid gap-x-8 gap-y-6 sm:grid-cols-2 ${c.features.length >= 4 ? "lg:grid-cols-4" : "lg:grid-cols-3"}`}>
              {c.features.map((f, i) => (
                <div key={f.title} className="border-l-2 border-[var(--lp-p)] pl-4">
                  <p className="text-sm font-bold text-[var(--lp-a)]">{bnNum(String(i + 1).padStart(2, "0"))}</p>
                  <h3 className="mt-1 text-lg font-bold">{f.title}</h3>
                  {f.text ? <p className="mt-1 text-[15px] leading-relaxed text-[var(--lp-muted)]">{f.text}</p> : null}
                </div>
              ))}
            </div>
          </div>
        </section>
      ) : null}

      {/* Lookbook: one big photo and smaller ones */}
      {on(props, "gallery") && lookbook.length ? (
        <section className="pb-14 md:pb-20">
          <div className={wrap}>
            {c.galleryTitle ? <h2 className={`${h2} mb-8`}>{c.galleryTitle}</h2> : null}
            <div className="grid grid-cols-2 gap-2 md:grid-cols-4 md:grid-rows-2">
              {lookbook.slice(0, 5).map((id, i) => (
                <Pic key={id} id={id} alt="" preview={preview} className={`h-full w-full object-cover ${gray} ${i === 0 ? "col-span-2 row-span-2 aspect-square" : "aspect-square"}`} />
              ))}
            </div>
          </div>
        </section>
      ) : null}

      {on(props, "stories") && c.stories.length ? (
        <section className={`${gray} py-14 md:py-20`}>
          <div className={wrap}>
            <Stories
              content={c}
              preview={preview}
              imageClass=""
              titleClass="font-[family-name:var(--lp-display)] text-2xl font-bold md:text-3xl"
              textClass="mt-3 text-[17px] leading-relaxed text-[var(--lp-muted)]"
            />
          </div>
        </section>
      ) : null}

      <SpecsBlock props={props} s={{ section: "py-14 md:py-20", title: `${h2} mb-6` }} table="border-y-2 border-[var(--lp-p)]" th="" />

      <BenefitsBlock
        props={props}
        s={{ section: "pb-14 md:pb-20", title: h2, wrap }}
        li="flex items-start gap-2.5 border-b border-[var(--lp-line)] pb-2.5 text-[17px]"
        icon="text-[var(--lp-p)]"
        img={`aspect-square w-full object-cover ${gray}`}
      />

      <StepsBlock
        props={props}
        s={{ section: `${gray} py-14 md:py-20`, title: h2 }}
        item="flex items-center gap-4 border-b border-[var(--lp-line)] pb-3 text-[17px]"
        num="grid h-9 w-9 shrink-0 place-items-center bg-[var(--lp-p)] text-sm font-bold text-white"
      />

      <CompareBlock
        props={props}
        s={{ section: "py-14 md:py-20", title: h2 }}
        ours="border-2 border-[var(--lp-p)] p-6"
        others="border border-[var(--lp-line)] p-6"
        oursHead="mb-3 text-lg font-bold"
        check="text-[var(--lp-p)]"
      />

      <OfferBlock
        props={props}
        s={{ section: "py-10 md:py-14" }}
        box="bg-[var(--lp-p)] text-white"
        head="px-4 pt-7 text-center font-[family-name:var(--lp-display)] text-xl font-bold md:text-2xl"
        priceText="mt-1 font-[family-name:var(--lp-display)] text-3xl font-bold md:text-4xl"
        btn="inline-flex items-center justify-center gap-2 bg-white px-8 py-4 text-[16px] font-bold text-[var(--lp-p)]"
        timer="w-[70px] border border-white/40 py-2.5"
      />

      <VideoBlock props={props} s={{ section: "py-10" }} frame="" />

      <ReviewsBlock props={props} s={{ section: "py-14 md:py-20", title: h2 }} card={`${gray} p-5`} stars="text-lg text-[var(--lp-a)]" shot="bg-white shadow-md" />

      <FaqBlock props={props} s={{ section: `${gray} py-14 md:py-20`, title: h2 }} item="border-b border-[#D9D6CF] py-4" sign="text-[var(--lp-a)]" />

      <ContactBlock
        props={props}
        s={{ section: "py-10", title: "font-[family-name:var(--lp-display)] text-2xl font-bold md:text-3xl" }}
        text="mb-5 mt-2 text-[var(--lp-muted)]"
        button="inline-flex items-center gap-2 px-5 py-3 font-bold text-white"
      />

      <OrderBlock
        props={props}
        section={`${gray} pb-14 pt-10`}
        title="mb-6 text-center font-[family-name:var(--lp-display)] text-2xl font-bold md:text-3xl"
        card="border border-[var(--lp-line)] bg-white p-4 md:p-7"
      />

      <FooterBlock props={props} className="bg-[var(--lp-p)] text-white/75" />
    </div>
  );
}
