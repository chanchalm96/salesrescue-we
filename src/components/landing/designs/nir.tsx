import { OrderLink } from "@/components/landing/bits";
import {
  CompareBlock,
  ContactBlock,
  FaqBlock,
  FooterBlock,
  GalleryBlock,
  Logo,
  OfferBlock,
  OrderBlock,
  ProductPicks,
  ReviewsBlock,
  SpecsBlock,
  VideoBlock,
} from "@/components/landing/designs/blocks";
import {
  Headline,
  heroPhotos,
  lowestPrice,
  on,
  Pic,
  Stories,
  type DesignProps,
} from "@/components/landing/parts";
import { bnNum, discountPercent, taka } from "@/lib/landing/content";
import {
  BedDouble,
  Check,
  Droplets,
  Phone,
  Ruler,
  Scissors,
  ShoppingBag,
  Sparkles,
} from "lucide-react";

const ICONS = [Sparkles, Droplets, Ruler, Scissors];

/** Fabric-swatch colours for the feature tiles, picked from the page's own colours. */
const SWATCHES = [
  "color-mix(in srgb, var(--lp-p) 12%, white)",
  "color-mix(in srgb, var(--lp-a) 18%, white)",
  "#EEF1EA",
  "#F5ECE4",
];

/** Bedsheets and home textiles: a wide room photo with a card over it, swatch tiles, a clear size table. */
export function NirDesign(props: DesignProps) {
  const c = props.content;
  const { preview } = props;
  const { price, oldPrice } = lowestPrice(c);
  const off = discountPercent(price, oldPrice);
  const photos = heroPhotos(c);
  const wrap = "mx-auto max-w-6xl px-4";
  const h2 =
    "font-[family-name:var(--lp-display)] text-[27px] font-bold leading-tight text-[var(--lp-ink)] md:text-[36px]";
  const btn =
    "inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--lp-a)] px-8 py-4 text-[17px] font-bold text-white shadow-[0_10px_24px_-10px_var(--lp-a)] transition hover:brightness-105";
  const sizes = Array.from(new Set(c.products.flatMap((p) => p.options))).slice(
    0,
    4,
  );

  return (
    <div className="bg-[#F7F5F2] text-[var(--lp-ink)]">
      {c.announcement ? (
        <div className="bg-[var(--lp-p)] px-3 py-2 text-center text-sm font-medium text-white">
          {c.announcement}
        </div>
      ) : null}

      <header className="bg-white">
        <div className={`${wrap} flex items-center justify-between gap-3 py-3`}>
          <div className="flex items-center gap-2.5">
            <Logo props={props} className="h-10 w-10 rounded-xl object-cover" />
            <span className="font-[family-name:var(--lp-display)] text-xl font-bold text-[var(--lp-p)]">
              {c.brand}
            </span>
          </div>
          {c.phone ? (
            <a
              href={`tel:${c.phone}`}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--lp-line)] px-3 py-2 text-sm font-semibold"
            >
              <Phone className="h-4 w-4 text-[var(--lp-p)]" aria-hidden />{" "}
              {bnNum(c.phone)}
            </a>
          ) : null}
        </div>
      </header>

      {/* Wide room photo, with the offer card over its lower edge */}
      <section className="pb-10 md:pb-16">
        <div className="relative">
          <Pic
            id={photos[0] ?? ""}
            alt={c.headline}
            preview={preview}
            className="h-[300px] w-full object-cover md:h-[520px]"
          />
          {off ? (
            <span className="absolute right-4 top-4 rounded-xl bg-white/95 px-3 py-2 text-center text-sm font-bold text-[var(--lp-a)] shadow md:right-10 md:top-8">
              {bnNum(off)}% ছাড়
            </span>
          ) : null}
        </div>
        <div className={`${wrap} relative -mt-16 md:-mt-40`}>
          <div className="max-w-xl rounded-2xl bg-white p-6 shadow-[0_24px_60px_-30px_rgba(30,40,80,0.45)] md:p-9">
            <h1 className="font-[family-name:var(--lp-display)] text-[30px] font-bold leading-[1.25] md:text-[42px]">
              <Headline
                text={c.headline}
                highlight={c.highlight}
                mark={(t) => <span className="text-[var(--lp-p)]">{t}</span>}
              />
            </h1>
            {c.subheadline ? (
              <p className="mt-4 text-[16px] leading-relaxed text-[var(--lp-muted)] md:text-[17px]">
                {c.subheadline}
              </p>
            ) : null}
            {sizes.length ? (
              <div className="mt-5">
                <p className="text-xs font-semibold text-[var(--lp-muted)]">
                  মাপ পাওয়া যাচ্ছে
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {sizes.map((s) => (
                    <span
                      key={s}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--lp-line)] px-3 py-1.5 text-sm font-semibold"
                    >
                      <BedDouble
                        className="h-4 w-4 text-[var(--lp-p)]"
                        aria-hidden
                      />{" "}
                      {s}
                    </span>
                  ))}
                </div>
              </div>
            ) : null}
            <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-4">
              {price ? (
                <div className="flex items-baseline gap-2.5">
                  <span className="font-[family-name:var(--lp-display)] text-[34px] font-bold text-[var(--lp-p)]">
                    {taka(price)}
                  </span>
                  {oldPrice > price ? (
                    <s className="text-lg text-[var(--lp-muted)]">
                      {taka(oldPrice)}
                    </s>
                  ) : null}
                </div>
              ) : null}
              <OrderLink className={`${btn} w-full sm:w-auto`}>
                <ShoppingBag className="h-5 w-5" aria-hidden /> {c.cta}
              </OrderLink>
            </div>
          </div>
        </div>
        {c.badges.length ? (
          <ul className={`${wrap} mt-8 grid grid-cols-2 gap-3 md:grid-cols-4`}>
            {c.badges.map((b) => (
              <li
                key={b}
                className="flex items-center gap-2 rounded-xl bg-white px-3 py-3 text-sm font-semibold"
              >
                <Check
                  className="h-4 w-4 shrink-0 text-[var(--lp-p)]"
                  aria-hidden
                />{" "}
                {b}
              </li>
            ))}
          </ul>
        ) : null}
        {photos.length > 1 ? (
          <div className={`${wrap} mt-6 grid grid-cols-3 gap-3`}>
            {photos.slice(1, 4).map((id) => (
              <Pic
                key={id}
                id={id}
                alt=""
                preview={preview}
                className="aspect-[4/3] w-full rounded-xl object-cover"
              />
            ))}
          </div>
        ) : null}
      </section>

      <ProductPicks
        props={props}
        s={{ section: "py-10 md:py-14", title: `${h2} text-center`, wrap }}
        card="flex flex-col overflow-hidden rounded-2xl bg-white"
        img="aspect-[4/3] w-full object-cover"
        price="text-xl text-[var(--lp-p)]"
        btn="flex w-full items-center justify-center rounded-xl bg-[var(--lp-a)] py-2.5 font-bold text-white"
        label="এই রংটা নেব"
      />

      {on(props, "features") && c.features.length ? (
        <section className="bg-white py-12 md:py-16">
          <div className={wrap}>
            <h2 className={`${h2} text-center`}>{c.featuresTitle}</h2>
            <div className="mt-10 grid gap-4 sm:grid-cols-2">
              {c.features.map((f, i) => {
                const Icon = ICONS[i % ICONS.length];
                return (
                  <div
                    key={f.title}
                    className="flex gap-4 rounded-2xl p-5"
                    style={{ background: SWATCHES[i % SWATCHES.length] }}
                  >
                    {/* a stitched square, like a fabric sample */}
                    <span
                      className="mt-0.5 grid h-12 w-12 shrink-0 place-items-center rounded-lg border-2 border-dashed border-[color-mix(in_srgb,var(--lp-p)_40%,transparent)] bg-white text-[var(--lp-p)]"
                      aria-hidden
                    >
                      <Icon className="h-5 w-5" />
                    </span>
                    <div>
                      <h3 className="text-lg font-bold">{f.title}</h3>
                      {f.text ? (
                        <p className="mt-1 text-[15px] leading-relaxed text-[var(--lp-muted)]">
                          {f.text}
                        </p>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      ) : null}

      {/* The size table matters most for sheets, so it comes early and big */}
      <SpecsBlock
        props={props}
        s={{ section: "py-12", title: `${h2} mb-6 text-center` }}
        table="overflow-hidden rounded-2xl bg-white"
        th="text-[var(--lp-p)]"
      />

      {on(props, "benefits") && c.benefits.length ? (
        <section className="py-12 md:py-16">
          <div
            className={`${wrap} grid items-center gap-10 ${c.benefitsImage ? "md:grid-cols-2" : ""}`}
          >
            {c.benefitsImage ? (
              <Pic
                id={c.benefitsImage}
                alt={c.benefitsTitle}
                preview={preview}
                className="aspect-[4/3] w-full rounded-2xl object-cover"
              />
            ) : null}
            <div>
              {c.benefitsTitle ? (
                <h2 className={h2}>{c.benefitsTitle}</h2>
              ) : null}
              <ul className="mt-6 space-y-3">
                {c.benefits.map((b) => (
                  <li key={b} className="flex items-start gap-3 text-[17px]">
                    <span className="mt-1 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-[var(--lp-p)] text-white">
                      <Check className="h-3.5 w-3.5" aria-hidden />
                    </span>
                    {b}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>
      ) : null}

      <CompareBlock
        props={props}
        s={{ section: "bg-white py-12 md:py-16", title: `${h2} text-center` }}
        ours="rounded-2xl border-2 border-[var(--lp-p)] bg-white p-5"
        others="rounded-2xl bg-[#F7F5F2] p-5"
        oursHead="mb-3 text-lg font-bold text-[var(--lp-p)]"
        check="text-[var(--lp-p)]"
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

      <GalleryBlock
        props={props}
        s={{ section: "py-12 md:py-16", title: `${h2} text-center` }}
        img="aspect-[4/3] w-full rounded-xl object-cover"
      />

      {on(props, "steps") && c.steps.length ? (
        <section className="py-12 md:py-16">
          <div className={wrap}>
            {c.stepsTitle ? (
              <h2 className={`${h2} text-center`}>{c.stepsTitle}</h2>
            ) : null}
            <ol
              className={`mt-8 grid gap-4 ${c.steps.length >= 4 ? "sm:grid-cols-2 md:grid-cols-4" : "md:grid-cols-3"}`}
            >
              {c.steps.map((x, i) => (
                <li key={x} className="rounded-2xl bg-white p-5">
                  <span className="font-[family-name:var(--lp-display)] text-sm font-bold text-[var(--lp-a)]">
                    ধাপ {bnNum(i + 1)}
                  </span>
                  <p className="mt-2 text-[17px] font-semibold">{x}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>
      ) : null}

      <OfferBlock
        props={props}
        s={{ section: "py-12 md:py-16" }}
        box="overflow-hidden rounded-2xl bg-[var(--lp-p)] text-white"
        head="px-4 pt-8 text-center font-[family-name:var(--lp-display)] text-xl font-bold md:text-2xl"
        priceText="mt-1 font-[family-name:var(--lp-display)] text-3xl font-bold md:text-4xl"
        btn={btn}
        timer="w-[70px] rounded-xl bg-white/15 py-2.5 text-white"
      />

      <VideoBlock props={props} s={{ section: "pb-12" }} frame="rounded-2xl" />

      <ReviewsBlock
        props={props}
        s={{ section: "py-12 md:py-16", title: `${h2} text-center` }}
        card="rounded-2xl bg-white p-5"
        stars="text-lg text-[#F59E0B]"
      />

      <FaqBlock
        props={props}
        s={{ section: "py-12 md:py-16", title: `${h2} text-center` }}
        item="rounded-xl bg-white px-5 py-4"
        sign="text-[var(--lp-p)]"
      />

      <ContactBlock
        props={props}
        s={{
          section: "py-10",
          title:
            "font-[family-name:var(--lp-display)] text-2xl font-bold md:text-3xl",
        }}
        text="mb-5 mt-2 text-[var(--lp-muted)]"
        button="inline-flex items-center gap-2 rounded-xl px-5 py-3 font-bold text-white"
      />

      <OrderBlock
        props={props}
        section="bg-[color-mix(in_srgb,var(--lp-p)_8%,white)] py-12 md:py-16"
        title="mb-6 text-center font-[family-name:var(--lp-display)] text-2xl font-bold md:text-3xl"
        card="rounded-2xl bg-white p-4 shadow-[0_24px_60px_-30px_rgba(30,40,80,0.35)] md:p-7"
      />

      <FooterBlock props={props} className="bg-[var(--lp-ink)] text-white/75" />
    </div>
  );
}
