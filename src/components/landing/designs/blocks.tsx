import { Countdown, OrderLink } from "@/components/landing/bits";
import { OrderBox } from "@/components/landing/order-box";
import { ContactButtons, lowestPrice, on, Pic, ReviewShots, Stars, Video, type DesignProps } from "@/components/landing/parts";
import { bnNum, imageUrl, taka } from "@/lib/landing/content";
import { CheckCircle2, ShoppingCart, XCircle } from "lucide-react";

/**
 * Sections that every design has but draws in its own style. Each design passes its own classes, so the
 * pages look different while the behaviour (what shows when, empty states, the order form) stays the same.
 */

export function Logo({ props, className }: { props: DesignProps; className: string }) {
  const c = props.content;
  if (!c.logo && !props.logoUrl) return null;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={c.logo ? imageUrl(c.logo) : props.logoUrl!} alt="" className={className} />;
}

type Box = { section?: string; title?: string; wrap?: string };

export function StepsBlock({ props, s, item, num }: { props: DesignProps; s: Box; item: string; num: string }) {
  const c = props.content;
  if (!on(props, "steps") || !c.steps.length) return null;
  return (
    <section className={s.section}>
      <div className={s.wrap ?? "mx-auto max-w-3xl px-4"}>
        {c.stepsTitle ? <h2 className={s.title}>{c.stepsTitle}</h2> : null}
        <ol className="mt-8 space-y-3">
          {c.steps.map((x, i) => (
            <li key={x} className={item}>
              <span className={num}>{bnNum(i + 1)}</span>
              <span>{x}</span>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

export function CompareBlock({ props, s, ours, others, oursHead, check }: { props: DesignProps; s: Box; ours: string; others: string; oursHead: string; check: string }) {
  const c = props.content;
  if (!on(props, "comparison") || !c.ours.length) return null;
  return (
    <section className={s.section}>
      <div className={s.wrap ?? "mx-auto max-w-4xl px-4"}>
        {c.comparisonTitle ? <h2 className={s.title}>{c.comparisonTitle}</h2> : null}
        <div className="mt-8 grid gap-4 md:grid-cols-2">
          <div className={ours}>
            <p className={oursHead}>{c.brand || "আমাদের পণ্য"}</p>
            {c.ours.map((x) => (
              <p key={x} className="flex items-start gap-2 py-1.5">
                <CheckCircle2 className={`mt-0.5 h-5 w-5 shrink-0 ${check}`} aria-hidden /> {x}
              </p>
            ))}
          </div>
          {c.others.length ? (
            <div className={others}>
              <p className="mb-3 text-lg font-bold opacity-70">বাজারের সাধারণ পণ্য</p>
              {c.others.map((x) => (
                <p key={x} className="flex items-start gap-2 py-1.5 opacity-80">
                  <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#DC2626]" aria-hidden /> {x}
                </p>
              ))}
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}

export function SpecsBlock({ props, s, table, th }: { props: DesignProps; s: Box; table: string; th: string }) {
  const c = props.content;
  const rows = c.specs.filter((x) => x.value);
  if (!on(props, "specs") || !rows.length) return null;
  return (
    <section className={s.section}>
      <div className={s.wrap ?? "mx-auto max-w-2xl px-4"}>
        {s.title ? <h2 className={s.title}>বিস্তারিত তথ্য</h2> : null}
        <table className={`w-full overflow-hidden text-[16px] ${table}`}>
          <tbody>
            {rows.map((x) => (
              <tr key={x.label} className="border-b border-[var(--lp-line)] last:border-0">
                <th className={`w-2/5 px-4 py-3 text-left font-semibold ${th}`}>{x.label}</th>
                <td className="px-4 py-3">{x.value}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export function GalleryBlock({ props, s, img, grid = "grid grid-cols-2 gap-3 md:grid-cols-4" }: { props: DesignProps; s: Box; img: string; grid?: string }) {
  const c = props.content;
  if (!on(props, "gallery") || !c.gallery.length) return null;
  return (
    <section className={s.section}>
      <div className={s.wrap ?? "mx-auto max-w-5xl px-4"}>
        {c.galleryTitle ? <h2 className={s.title}>{c.galleryTitle}</h2> : null}
        <div className={`${c.galleryTitle ? "mt-8" : ""} ${grid}`}>
          {c.gallery.map((id) => (
            <Pic key={id} id={id} alt="" preview={props.preview} className={img} />
          ))}
        </div>
      </div>
    </section>
  );
}

export function VideoBlock({ props, s, frame }: { props: DesignProps; s: Box; frame: string }) {
  const c = props.content;
  if (!on(props, "video") || !c.video) return null;
  return (
    <section className={s.section}>
      <div className={s.wrap ?? "mx-auto max-w-3xl px-4"}>
        <Video url={c.video} className={frame} />
      </div>
    </section>
  );
}

export function ReviewsBlock({ props, s, card, stars, shot }: { props: DesignProps; s: Box; card: string; stars: string; shot?: string }) {
  const c = props.content;
  if (!on(props, "reviews") || !(c.reviewShots.length || c.reviews.length || props.preview)) return null;
  return (
    <section className={s.section}>
      <div className={s.wrap ?? "mx-auto max-w-5xl px-4"}>
        <h2 className={`${s.title ?? ""} mb-8`}>{c.reviewsTitle}</h2>
        <ReviewShots content={c} preview={props.preview && !c.reviews.length} cardClass={shot} />
        {c.reviews.length ? (
          <div className="mt-6 grid gap-4 md:grid-cols-3">
            {c.reviews.map((r, i) => (
              <div key={i} className={card}>
                <Stars n={r.rating} className={stars} />
                <p className="mt-2 leading-relaxed">{r.text}</p>
                {r.name ? <p className="mt-3 text-sm font-bold">{r.name}</p> : null}
              </div>
            ))}
          </div>
        ) : null}
      </div>
    </section>
  );
}

/** The price box in the middle of the page, with the timer only when the shop set a real end. */
export function OfferBlock({ props, s, box, head, priceText, btn, timer, fallback = "আজই অর্ডার করলে পাচ্ছেন বিশেষ দাম" }: { props: DesignProps; s: Box; box: string; head: string; priceText: string; btn: string; timer: string; fallback?: string }) {
  const c = props.content;
  const { price, oldPrice } = lowestPrice(c);
  if (!price) return null;
  return (
    <section className={s.section}>
      <div className={s.wrap ?? "mx-auto max-w-3xl px-4"}>
        <div className={box}>
          <p className={head}>{props.offerLive && c.offerText ? c.offerText : fallback}</p>
          <div className="p-6 text-center">
            {oldPrice > price ? (
              <p className="text-lg opacity-75">
                নিয়মিত দাম: <s>{taka(oldPrice)}</s>
              </p>
            ) : null}
            <p className={priceText}>অফার দাম: মাত্র {taka(price)}</p>
            {on(props, "countdown") && props.offerLive ? <Countdown endsAt={c.offerEndsAt} className="mt-5 flex justify-center gap-2.5" boxClass={timer} /> : null}
            <OrderLink className={`${btn} mt-6`}>
              <ShoppingCart className="h-5 w-5" aria-hidden /> {c.cta}
            </OrderLink>
          </div>
        </div>
      </div>
    </section>
  );
}

export function FaqBlock({ props, s, item, sign, open }: { props: DesignProps; s: Box; item: string; sign: string; open?: string }) {
  const c = props.content;
  if (!on(props, "faq") || !c.faq.length) return null;
  return (
    <section className={s.section}>
      <div className={s.wrap ?? "mx-auto max-w-3xl px-4"}>
        <h2 className={`${s.title ?? ""} mb-6`}>সাধারণ কিছু প্রশ্ন</h2>
        <div className="space-y-2.5">
          {c.faq.map((f) => (
            <details key={f.q} className={`group ${item} ${open ?? ""}`}>
              <summary className="cursor-pointer list-none font-bold marker:hidden">
                <span className={`mr-2 group-open:hidden ${sign}`}>+</span>
                <span className={`mr-2 hidden group-open:inline ${sign}`}>−</span>
                {f.q}
              </summary>
              {f.a ? <p className="mt-2 leading-relaxed opacity-80">{f.a}</p> : null}
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

export function ContactBlock({ props, s, text, button }: { props: DesignProps; s: Box; text: string; button: string }) {
  const c = props.content;
  if (!on(props, "contact") || !(c.phone || c.whatsapp || c.messenger)) return null;
  return (
    <section className={s.section}>
      <div className={s.wrap ?? "mx-auto max-w-3xl px-4 text-center"}>
        <h2 className={s.title}>অর্ডার বা কোনো প্রশ্ন?</h2>
        <p className={text}>সরাসরি কল করুন অথবা মেসেজ দিন, আমরা দ্রুত উত্তর দিই।</p>
        <ContactButtons content={c} buttonClass={button} />
      </div>
    </section>
  );
}

export function OrderBlock({ props, section, title, card, text = "অর্ডার করতে সঠিক তথ্য দিয়ে নিচের ফর্মটি পূরণ করুন" }: { props: DesignProps; section: string; title: string; card: string; text?: string }) {
  return (
    <section id="order" className={`scroll-mt-4 ${section}`}>
      <div className="mx-auto max-w-5xl px-4">
        <h2 className={title}>{text}</h2>
        <div className={card}>
          <OrderBox pageId={props.pageId} design={props.design} content={props.content} stock={props.stock} preview={props.preview} />
        </div>
      </div>
    </section>
  );
}

export function FooterBlock({ props, className }: { props: DesignProps; className: string }) {
  const c = props.content;
  return (
    <footer className={`px-4 py-5 pb-24 text-center text-sm md:pb-5 ${className}`}>
      {c.footer || `© ${c.brand}`}
      {c.phone ? ` · ${bnNum(c.phone)}` : ""}
    </footer>
  );
}

/** The usual check list (benefits) with an optional photo beside it. */
export function BenefitsBlock({ props, s, li, icon, img }: { props: DesignProps; s: Box; li: string; icon: string; img: string }) {
  const c = props.content;
  if (!on(props, "benefits") || !c.benefits.length) return null;
  return (
    <section className={s.section}>
      <div className={`${s.wrap ?? "mx-auto max-w-5xl px-4"} grid items-center gap-8 ${c.benefitsImage ? "md:grid-cols-2" : ""}`}>
        <div>
          {c.benefitsTitle ? <h2 className={s.title}>{c.benefitsTitle}</h2> : null}
          <ul className="mt-6 space-y-2.5">
            {c.benefits.map((b) => (
              <li key={b} className={li}>
                <CheckCircle2 className={`mt-0.5 h-5 w-5 shrink-0 ${icon}`} aria-hidden /> <span>{b}</span>
              </li>
            ))}
          </ul>
        </div>
        {c.benefitsImage ? <Pic id={c.benefitsImage} alt={c.benefitsTitle} preview={props.preview} className={img} /> : null}
      </div>
    </section>
  );
}

/** When a page sells several products (sizes of a box, colours, kinds), each one with its own "take this" button. */
export function ProductPicks({ props, s, card, img, price, btn, label = "এটা নিন" }: { props: DesignProps; s: Box; card: string; img: string; price: string; btn: string; label?: string }) {
  const c = props.content;
  const items = c.products.filter((p) => p.name);
  if (items.length < 2) return null;
  return (
    <section className={s.section}>
      <div className={s.wrap ?? "mx-auto max-w-5xl px-4"}>
        {s.title ? <h2 className={s.title}>পছন্দেরটা বেছে নিন</h2> : null}
        <div className={`mt-8 grid gap-4 ${items.length === 2 ? "sm:grid-cols-2" : items.length === 3 ? "sm:grid-cols-3" : "grid-cols-2 lg:grid-cols-4"}`}>
          {items.map((p) => (
            <div key={p.id} className={card}>
              <Pic id={p.image} alt={p.name} preview={props.preview} className={img} />
              <div className="flex flex-1 flex-col p-4">
                <p className="font-bold leading-snug">{p.name}</p>
                {p.price ? (
                  <p className="mt-1.5">
                    <b className={price}>{taka(p.price)}</b>
                    {p.oldPrice > p.price ? <s className="ml-2 text-sm opacity-60">{taka(p.oldPrice)}</s> : null}
                  </p>
                ) : null}
                <div className="mt-auto pt-3">
                  <OrderLink productId={p.id} className={btn}>
                    {label}
                  </OrderLink>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
