import { Countdown, OrderLink } from "@/components/landing/bits";
import { OrderBox } from "@/components/landing/order-box";
import { ContactButtons, Headline, heroPhotos, lowestPrice, on, Pic, ReviewShots, Stars, Stories, Video, type DesignProps } from "@/components/landing/parts";
import { bnNum, imageUrl, taka } from "@/lib/landing/content";
import { CheckCircle2, MessageCircle, ShoppingCart } from "lucide-react";

function waLink(n: string) {
  const d = n.replace(/\D/g, "");
  return `https://wa.me/${d.startsWith("880") ? d : `88${d}`}`;
}

/** Clothing (three-piece, saree, panjabi): photos first in a grid, a design to pick, a plain price box. */
export function NakshiDesign(props: DesignProps) {
  const c = props.content;
  const { preview } = props;
  const { price, oldPrice } = lowestPrice(c);
  const photos = heroPhotos(c);
  const big = photos.slice(0, 2);
  const small = photos.slice(2, 6);
  const tint = "bg-[color-mix(in_srgb,var(--lp-p)_7%,white)]";
  const h2 = "font-[family-name:var(--lp-display)] text-[26px] font-bold leading-tight text-[var(--lp-p)] md:text-[34px]";
  const btn =
    "inline-flex items-center justify-center gap-2 rounded-lg border-2 border-[var(--lp-p)] bg-[var(--lp-p)] px-6 py-3 text-[17px] font-bold text-white shadow-[0_4px_0_color-mix(in_srgb,var(--lp-p)_60%,black)] transition active:translate-y-0.5";
  const designs = c.products.filter((p) => p.image);

  return (
    <div className="bg-white text-[var(--lp-ink)]">
      {c.announcement ? <div className="bg-[color-mix(in_srgb,var(--lp-p)_85%,black)] px-3 py-1.5 text-center text-[13px] text-white">{c.announcement}</div> : null}

      <section className="px-4 pb-10 pt-5 text-center md:pt-8">
        <div className="mx-auto max-w-3xl">
          {c.logo || props.logoUrl || c.brand ? (
            <div className="mb-4 flex items-center justify-center gap-2">
              {c.logo || props.logoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={c.logo ? imageUrl(c.logo) : props.logoUrl!} alt="" className="h-10 w-10 rounded-full object-cover" />
              ) : null}
              <span className="text-lg font-bold">{c.brand}</span>
            </div>
          ) : null}
          <h1 className="rounded-xl bg-gradient-to-b from-[var(--lp-p)] to-[color-mix(in_srgb,var(--lp-p)_70%,black)] px-4 py-3.5 font-[family-name:var(--lp-display)] text-[24px] font-bold leading-snug text-white shadow-md md:text-[34px]">
            <Headline text={c.headline} highlight={c.highlight} mark={(t) => <span className="text-[var(--lp-a)]">{t}</span>} />
          </h1>
          {c.subheadline ? <p className="mt-3 text-[17px] font-semibold text-[var(--lp-p)] md:text-lg">{c.subheadline}</p> : null}
        </div>

        <div className="mx-auto mt-6 max-w-2xl">
          {big.length ? (
            <div className={`grid gap-2.5 ${big.length > 1 ? "grid-cols-2" : ""}`}>
              {big.map((id, i) => (
                <Pic key={`${id}-${i}`} id={id} alt={c.headline} preview={preview} className="aspect-[3/4] w-full rounded-xl object-cover shadow-sm" />
              ))}
            </div>
          ) : (
            <Pic id="" alt="" preview={preview} className="aspect-[3/4] w-full rounded-xl" />
          )}
          {small.length ? (
            <div className={`mt-2.5 grid gap-2.5 ${small.length === 4 ? "grid-cols-4" : small.length === 3 ? "grid-cols-3" : "grid-cols-2"}`}>
              {small.map((id, i) => (
                <Pic key={`${id}-${i}`} id={id} alt="" preview={preview} className="aspect-square w-full rounded-lg object-cover" />
              ))}
            </div>
          ) : null}
        </div>

        {price ? (
          <p className="mt-5 text-lg">
            দাম: <b className="text-2xl text-[var(--lp-p)]">{taka(price)}</b>
            {oldPrice > price ? <s className="ml-2 text-[var(--lp-muted)]">{taka(oldPrice)}</s> : null}
          </p>
        ) : null}
        <div className="mt-4 flex flex-col items-center gap-3">
          <OrderLink className={btn}>
            <ShoppingCart className="h-5 w-5" aria-hidden /> {c.cta}
          </OrderLink>
          {c.whatsapp ? (
            <>
              <p className="mt-2 font-bold">WhatsApp-এ অর্ডার করতে</p>
              <a href={waLink(c.whatsapp)} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-md bg-[#1DA851] px-5 py-2.5 font-bold text-white">
                <MessageCircle className="h-5 w-5" aria-hidden /> মেসেজ করুন
              </a>
            </>
          ) : null}
        </div>
      </section>

      {on(props, "features") && (c.features.length || c.badges.length) ? (
        <section className={`${tint} px-4 py-12`}>
          <div className="mx-auto max-w-2xl">
            <h2 className={`${h2} text-center`}>{c.featuresTitle}</h2>
            <ul className="mt-6 divide-y divide-[color-mix(in_srgb,var(--lp-p)_15%,white)] rounded-lg border-2 border-dashed border-[color-mix(in_srgb,var(--lp-p)_45%,white)] bg-white px-5 py-2">
              {[...c.features.map((f) => (f.text ? `${f.title} — ${f.text}` : f.title)), ...c.badges].map((line) => (
                <li key={line} className="flex items-start gap-2.5 py-3 text-[16px]">
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[var(--lp-p)]" aria-hidden /> {line}
                </li>
              ))}
            </ul>
          </div>
        </section>
      ) : null}

      {designs.length > 1 ? (
        <section className="px-4 py-12">
          <div className="mx-auto max-w-5xl">
            <h2 className={`${h2} mb-8 text-center`}>{c.galleryTitle || "আমাদের ডিজাইনগুলো দেখুন"}</h2>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {designs.map((p) => (
                <div key={p.id} className={`rounded-xl border border-[color-mix(in_srgb,var(--lp-p)_20%,white)] ${tint} p-2 text-center`}>
                  <Pic id={p.image} alt={p.name} preview={preview} className="aspect-[3/4] w-full rounded-lg object-cover" />
                  <p className="mt-2 line-clamp-2 text-[15px] font-semibold leading-snug">{p.name}</p>
                  <p className="text-[15px] font-bold text-[var(--lp-p)]">{taka(p.price)}</p>
                  <OrderLink productId={p.id} className="mt-2 inline-flex w-full items-center justify-center gap-1.5 rounded-md bg-[var(--lp-p)] py-2 text-sm font-bold text-white">
                    <ShoppingCart className="h-4 w-4" aria-hidden /> অর্ডার করুন
                  </OrderLink>
                </div>
              ))}
            </div>
          </div>
        </section>
      ) : null}

      {on(props, "stories") && c.stories.length ? (
        <section className="px-4 py-12">
          <div className="mx-auto max-w-5xl">
            <Stories
              content={c}
              preview={preview}
              imageClass="rounded-xl"
              titleClass="font-[family-name:var(--lp-display)] text-2xl font-bold text-[var(--lp-p)] md:text-3xl"
              textClass="mt-3 text-[17px] leading-relaxed text-[var(--lp-muted)]"
            />
          </div>
        </section>
      ) : null}

      {on(props, "gallery") && c.gallery.length ? (
        <section className="px-4 pb-12">
          <div className="mx-auto max-w-5xl">
            {designs.length > 1 || !c.galleryTitle ? null : <h2 className={`${h2} mb-8 text-center`}>{c.galleryTitle}</h2>}
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              {c.gallery.map((id) => (
                <Pic key={id} id={id} alt="" preview={preview} className="aspect-[3/4] w-full rounded-lg object-cover" />
              ))}
            </div>
          </div>
        </section>
      ) : null}

      {on(props, "specs") && c.specs.some((s) => s.value) ? (
        <section className="px-4 pb-12">
          <div className="mx-auto max-w-xl">
            <h2 className={`${h2} mb-5 text-center`}>পণ্যের বিবরণ</h2>
            <table className="w-full text-[16px]">
              <tbody>
                {c.specs
                  .filter((s) => s.value)
                  .map((s) => (
                    <tr key={s.label} className="border-b border-[color-mix(in_srgb,var(--lp-p)_15%,white)]">
                      <th className="py-3 pr-4 text-left font-semibold text-[var(--lp-muted)]">{s.label}</th>
                      <td className="py-3 text-right font-semibold">{s.value}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      {on(props, "benefits") && c.benefits.length ? (
        <section className={`${tint} px-4 py-12`}>
          <div className={`mx-auto grid items-center gap-8 ${c.benefitsImage ? "max-w-5xl md:grid-cols-2" : "max-w-2xl"}`}>
            <div>
              <h2 className={h2}>{c.benefitsTitle}</h2>
              <ul className="mt-5 space-y-2.5">
                {c.benefits.map((b) => (
                  <li key={b} className="flex items-start gap-2.5 text-[17px]">
                    <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[var(--lp-p)]" aria-hidden /> {b}
                  </li>
                ))}
              </ul>
            </div>
            {c.benefitsImage ? <Pic id={c.benefitsImage} alt="" preview={preview} className="aspect-[4/5] w-full rounded-xl object-cover" /> : null}
          </div>
        </section>
      ) : null}

      {on(props, "video") && c.video ? (
        <section className="px-4 py-12">
          <Video url={c.video} className="mx-auto max-w-3xl rounded-xl" />
        </section>
      ) : null}

      {price ? (
        <section className="bg-gradient-to-r from-[color-mix(in_srgb,var(--lp-p)_8%,white)] to-[color-mix(in_srgb,var(--lp-a)_14%,white)] px-4 py-10">
          <div className="mx-auto max-w-3xl rounded-lg border-2 border-dashed border-[color-mix(in_srgb,var(--lp-p)_50%,white)] px-4 py-7 text-center">
            {oldPrice > price ? (
              <p className="font-[family-name:var(--lp-display)] text-xl font-bold md:text-2xl">
                নিয়মিত দাম <s className="text-[#DC2626]">{taka(oldPrice)}</s>
              </p>
            ) : null}
            <p className="mt-2 font-[family-name:var(--lp-display)] text-[28px] font-bold text-[var(--lp-p)] md:text-4xl">
              অফারে এখন দাম <span className="underline decoration-[var(--lp-a)] decoration-4 underline-offset-8">{taka(price)}</span>
            </p>
            {props.offerLive && c.offerText ? <p className="mt-4 font-semibold">{c.offerText}</p> : null}
            {on(props, "countdown") && props.offerLive ? (
              <Countdown endsAt={c.offerEndsAt} className="mt-3 flex justify-center gap-2" boxClass="w-[66px] rounded-md bg-[var(--lp-p)] py-2 text-white" />
            ) : null}
          </div>
        </section>
      ) : null}

      {on(props, "reviews") && (c.reviewShots.length || c.reviews.length || preview) ? (
        <section className="px-4 py-12">
          <div className="mx-auto max-w-5xl">
            <h2 className={`${h2} mb-8 text-center`}>{c.reviewsTitle}</h2>
            <ReviewShots content={c} preview={preview && !c.reviews.length} cardClass="border border-[color-mix(in_srgb,var(--lp-p)_20%,white)] bg-white shadow-sm" />
            {c.reviews.length ? (
              <div className="mt-6 grid gap-3 md:grid-cols-3">
                {c.reviews.map((r, i) => (
                  <div key={i} className={`rounded-lg ${tint} p-4`}>
                    <Stars n={r.rating} className="text-[#E3A008]" />
                    <p className="mt-1.5">{r.text}</p>
                    {r.name ? <p className="mt-2 text-sm font-bold text-[var(--lp-p)]">{r.name}</p> : null}
                  </div>
                ))}
              </div>
            ) : null}
          </div>
        </section>
      ) : null}

      {on(props, "faq") && c.faq.length ? (
        <section className={`${tint} px-4 py-12`}>
          <div className="mx-auto max-w-2xl">
            <h2 className={`${h2} mb-6 text-center`}>যা জানতে চান</h2>
            {c.faq.map((f) => (
              <details key={f.q} className="mb-2.5 rounded-lg bg-white px-4 py-3.5 shadow-sm">
                <summary className="cursor-pointer font-bold">{f.q}</summary>
                {f.a ? <p className="mt-2 leading-relaxed text-[var(--lp-muted)]">{f.a}</p> : null}
              </details>
            ))}
          </div>
        </section>
      ) : null}

      {on(props, "contact") ? (
        <section className="px-4 py-8">
          <ContactButtons content={c} buttonClass="inline-flex items-center gap-2 rounded-md px-5 py-3 font-bold text-white" />
        </section>
      ) : null}

      <section id="order" className="scroll-mt-4 px-3 pb-14 pt-4">
        <div className="mx-auto max-w-5xl rounded-xl border-2 border-[var(--lp-p)] bg-white p-4 shadow-[0_10px_40px_-15px_rgba(0,0,0,0.25)] md:p-7">
          <p className="mx-auto mb-6 max-w-2xl rounded-md border-2 border-[var(--lp-p)] px-4 py-3 text-center text-[17px] font-semibold leading-relaxed">
            অর্ডার করতে চাইলে পণ্য বেছে নিন, তারপর আপনার নাম, ঠিকানা ও মোবাইল নম্বর লিখে অর্ডার কনফার্ম করুন।
          </p>
          <OrderBox pageId={props.pageId} design={props.design} content={c} stock={props.stock} preview={preview} />
        </div>
      </section>

      <footer className="border-t border-[color-mix(in_srgb,var(--lp-p)_15%,white)] px-4 py-5 pb-24 text-center text-sm text-[var(--lp-muted)] md:pb-5">
        {c.footer || `© ${c.brand}`}
        {c.phone ? ` · ${bnNum(c.phone)}` : ""}
      </footer>
    </div>
  );
}
