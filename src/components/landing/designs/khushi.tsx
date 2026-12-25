import { OrderLink } from "@/components/landing/bits";
import { CompareBlock, ContactBlock, FaqBlock, FooterBlock, GalleryBlock, Logo, OfferBlock, OrderBlock, ProductPicks, ReviewsBlock, SpecsBlock, VideoBlock } from "@/components/landing/designs/blocks";
import { Headline, heroPhotos, lowestPrice, on, Pic, Stories, type DesignProps } from "@/components/landing/parts";
import { bnNum, discountPercent, taka } from "@/lib/landing/content";
import { Phone, ShoppingCart, Star } from "lucide-react";

const PASTELS = ["#FEF3C7", "#DBEAFE", "#FCE7F3", "#DCFCE7"];

function Wave({ fill, flip }: { fill: string; flip?: boolean }) {
  return (
    <svg viewBox="0 0 1440 60" preserveAspectRatio="none" className={`block h-8 w-full md:h-12 ${flip ? "rotate-180" : ""}`} aria-hidden>
      <path d="M0 30 C 240 0 480 60 720 30 S 1200 0 1440 30 V60 H0 Z" style={{ fill }} />
    </svg>
  );
}

/** Kids and baby: cream page, wavy edges between parts, a tilted frame behind the photo, every card a different soft colour. */
export function KhushiDesign(props: DesignProps) {
  const c = props.content;
  const { preview } = props;
  const { price, oldPrice } = lowestPrice(c);
  const off = discountPercent(price, oldPrice);
  const photos = heroPhotos(c);
  const wrap = "mx-auto max-w-6xl px-4";
  const h2 = "font-[family-name:var(--lp-display)] text-[28px] font-extrabold leading-tight text-[var(--lp-p)] md:text-[38px]";
  const btn =
    "inline-flex items-center justify-center gap-2 rounded-full bg-[var(--lp-p)] px-8 py-4 text-[17px] font-bold text-white shadow-[0_6px_0_0_color-mix(in_srgb,var(--lp-p)_55%,black)] transition active:translate-y-0.5";

  return (
    <div className="bg-[#FFF8EC] text-[var(--lp-ink)]">
      {c.announcement ? <div className="bg-[var(--lp-a)] px-3 py-2 text-center text-sm font-bold text-[#3B2600]">{c.announcement}</div> : null}

      <header className={`${wrap} flex items-center justify-between gap-3 py-3`}>
        <div className="flex items-center gap-2.5">
          <Logo props={props} className="h-11 w-11 rounded-2xl object-cover" />
          <span className="font-[family-name:var(--lp-display)] text-xl font-extrabold text-[var(--lp-p)]">{c.brand}</span>
        </div>
        {c.phone ? (
          <a href={`tel:${c.phone}`} className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-2 text-sm font-bold text-[var(--lp-p)] shadow-sm">
            <Phone className="h-4 w-4" aria-hidden /> {bnNum(c.phone)}
          </a>
        ) : null}
      </header>

      <section className="pb-10 pt-4 md:pb-16 md:pt-8">
        <div className={`${wrap} grid items-center gap-10 md:grid-cols-2`}>
          <div className="relative mx-auto w-full max-w-md md:order-2">
            <div className="absolute inset-0 rotate-3 rounded-[40px] bg-[var(--lp-a)]" aria-hidden />
            <Pic id={photos[0] ?? ""} alt={c.headline} preview={preview} className="relative aspect-square w-full -rotate-1 rounded-[40px] border-4 border-white object-cover" />
            {off ? (
              <span className="absolute -left-3 -top-3 rounded-full bg-[var(--lp-p)] px-4 py-2 font-[family-name:var(--lp-display)] text-lg font-extrabold text-white shadow-lg">{bnNum(off)}% ছাড়</span>
            ) : null}
          </div>
          <div className="md:order-1">
            <h1 className="font-[family-name:var(--lp-display)] text-[34px] font-extrabold leading-[1.2] md:text-[50px]">
              <Headline
                text={c.headline}
                highlight={c.highlight}
                mark={(t) => <span className="bg-[linear-gradient(transparent_55%,color-mix(in_srgb,var(--lp-a)_70%,white)_55%)] px-1 text-[var(--lp-p)]">{t}</span>}
              />
            </h1>
            {c.subheadline ? <p className="mt-4 text-[17px] leading-relaxed text-[var(--lp-muted)]">{c.subheadline}</p> : null}
            {c.badges.length ? (
              <ul className="mt-5 flex flex-wrap gap-2">
                {c.badges.map((b, i) => (
                  <li key={b} className="rounded-full px-3.5 py-1.5 text-sm font-bold" style={{ background: PASTELS[i % PASTELS.length] }}>
                    {b}
                  </li>
                ))}
              </ul>
            ) : null}
            {price ? (
              <div className="mt-6 flex items-baseline gap-3">
                <span className="font-[family-name:var(--lp-display)] text-4xl font-extrabold text-[var(--lp-p)]">{taka(price)}</span>
                {oldPrice > price ? <s className="text-xl text-[var(--lp-muted)]">{taka(oldPrice)}</s> : null}
              </div>
            ) : null}
            <OrderLink className={`${btn} mt-6 w-full sm:w-auto`}>
              <ShoppingCart className="h-5 w-5" aria-hidden /> {c.cta}
            </OrderLink>
          </div>
        </div>
        {photos.length > 1 ? (
          <div className={`${wrap} mt-8 flex justify-center gap-3`}>
            {photos.slice(1, 4).map((id, i) => (
              <Pic key={id} id={id} alt="" preview={preview} className={`h-24 w-24 rounded-3xl border-4 border-white object-cover shadow md:h-32 md:w-32 ${i % 2 ? "rotate-2" : "-rotate-2"}`} />
            ))}
          </div>
        ) : null}
      </section>

      {on(props, "features") && c.features.length ? (
        <section>
          <Wave fill="#FFFFFF" />
          <div className="bg-white py-10 md:py-14">
            <div className={wrap}>
              <h2 className={`${h2} text-center`}>{c.featuresTitle}</h2>
              <div className={`mt-8 grid gap-4 sm:grid-cols-2 ${c.features.length >= 4 ? "lg:grid-cols-4" : "lg:grid-cols-3"}`}>
                {c.features.map((f, i) => (
                  <div key={f.title} className="rounded-3xl p-6" style={{ background: PASTELS[i % PASTELS.length] }}>
                    <Star className="h-8 w-8 fill-white text-white" aria-hidden />
                    <h3 className="mt-3 text-lg font-extrabold">{f.title}</h3>
                    {f.text ? <p className="mt-1.5 text-[15px] leading-relaxed text-[var(--lp-muted)]">{f.text}</p> : null}
                  </div>
                ))}
              </div>
            </div>
          </div>
          <Wave fill="#FFFFFF" flip />
        </section>
      ) : null}

      <ProductPicks
        props={props}
        s={{ section: "py-10 md:py-14", title: `${h2} text-center`, wrap }}
        card="flex flex-col overflow-hidden rounded-3xl bg-white shadow-sm"
        img="aspect-square w-full object-cover"
        price="text-xl text-[var(--lp-p)]"
        btn="flex w-full items-center justify-center rounded-full bg-[var(--lp-p)] py-2.5 font-bold text-white"
      />

      {/* What the child learns / gets */}
      {on(props, "benefits") && c.benefits.length ? (
        <section className="py-10 md:py-14">
          <div className={`${wrap} grid items-center gap-10 ${c.benefitsImage ? "md:grid-cols-2" : ""}`}>
            {c.benefitsImage ? <Pic id={c.benefitsImage} alt={c.benefitsTitle} preview={preview} className="aspect-square w-full rounded-[40px] border-4 border-white object-cover shadow" /> : null}
            <div>
              {c.benefitsTitle ? <h2 className={h2}>{c.benefitsTitle}</h2> : null}
              <ul className="mt-6 grid gap-3 sm:grid-cols-2">
                {c.benefits.map((b, i) => (
                  <li key={b} className="flex items-center gap-3 rounded-2xl bg-white p-3.5 text-[16px] font-semibold shadow-sm">
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full font-extrabold" style={{ background: PASTELS[i % PASTELS.length] }}>
                      ✓
                    </span>
                    {b}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>
      ) : null}

      {on(props, "stories") && c.stories.length ? (
        <section className="py-10 md:py-14">
          <div className={wrap}>
            <Stories
              content={c}
              preview={preview}
              imageClass="rounded-[32px] border-4 border-white shadow"
              titleClass="font-[family-name:var(--lp-display)] text-2xl font-extrabold text-[var(--lp-p)] md:text-3xl"
              textClass="mt-3 text-[17px] leading-relaxed text-[var(--lp-muted)]"
            />
          </div>
        </section>
      ) : null}

      <SpecsBlock props={props} s={{ section: "py-10" }} table="rounded-3xl bg-white shadow-sm" th="text-[var(--lp-p)]" />

      {on(props, "steps") && c.steps.length ? (
        <section className="py-10 md:py-14">
          <div className={wrap}>
            {c.stepsTitle ? <h2 className={`${h2} text-center`}>{c.stepsTitle}</h2> : null}
            <ol className={`mt-8 grid gap-4 ${c.steps.length >= 4 ? "sm:grid-cols-2 md:grid-cols-4" : "md:grid-cols-3"}`}>
              {c.steps.map((x, i) => (
                <li key={x} className="rounded-3xl bg-white p-5 text-center shadow-sm">
                  <span className="mx-auto grid h-12 w-12 place-items-center rounded-full font-[family-name:var(--lp-display)] text-xl font-extrabold" style={{ background: PASTELS[i % PASTELS.length] }}>
                    {bnNum(i + 1)}
                  </span>
                  <p className="mt-3 text-[17px] font-semibold">{x}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>
      ) : null}

      <CompareBlock
        props={props}
        s={{ section: "py-10 md:py-14", title: `${h2} text-center` }}
        ours="rounded-3xl border-4 border-[var(--lp-p)] bg-white p-5"
        others="rounded-3xl bg-white/70 p-5"
        oursHead="mb-3 text-lg font-extrabold text-[var(--lp-p)]"
        check="text-[var(--lp-p)]"
      />

      <OfferBlock
        props={props}
        s={{ section: "py-10 md:py-14" }}
        box="overflow-hidden rounded-[32px] border-4 border-dashed border-[var(--lp-p)] bg-white"
        head="px-4 pt-7 text-center font-[family-name:var(--lp-display)] text-xl font-extrabold text-[var(--lp-p)] md:text-2xl"
        priceText="mt-1 font-[family-name:var(--lp-display)] text-3xl font-extrabold text-[var(--lp-p)] md:text-4xl"
        btn={btn}
        timer="w-[70px] rounded-2xl bg-[var(--lp-a)] py-2.5 text-[#3B2600]"
      />

      <GalleryBlock props={props} s={{ section: "py-10 md:py-14", title: `${h2} text-center` }} img="aspect-square w-full rounded-3xl border-4 border-white object-cover shadow-sm" />

      <VideoBlock props={props} s={{ section: "pb-12" }} frame="rounded-[32px] border-4 border-white shadow-lg" />

      <ReviewsBlock props={props} s={{ section: "py-10 md:py-14", title: `${h2} text-center` }} card="rounded-3xl bg-white p-5 shadow-sm" stars="text-lg text-[#F59E0B]" />

      <FaqBlock props={props} s={{ section: "py-10 md:py-14", title: `${h2} text-center` }} item="rounded-2xl bg-white px-5 py-4 shadow-sm" sign="text-[var(--lp-p)]" />

      <ContactBlock
        props={props}
        s={{ section: "py-10", title: "font-[family-name:var(--lp-display)] text-2xl font-extrabold text-[var(--lp-p)] md:text-3xl" }}
        text="mb-5 mt-2 text-[var(--lp-muted)]"
        button="inline-flex items-center gap-2 rounded-full px-5 py-3 font-bold text-white"
      />

      <Wave fill="var(--lp-p)" />
      <OrderBlock
        props={props}
        section="bg-[var(--lp-p)] pb-14 pt-6"
        title="mb-6 text-center font-[family-name:var(--lp-display)] text-2xl font-extrabold text-white md:text-3xl"
        card="rounded-[32px] bg-white p-4 shadow-xl md:p-7"
      />

      <FooterBlock props={props} className="bg-[color-mix(in_srgb,var(--lp-p)_80%,black)] text-white/80" />
    </div>
  );
}
