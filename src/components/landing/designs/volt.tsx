import { Countdown, OrderLink } from "@/components/landing/bits";
import { OrderBox } from "@/components/landing/order-box";
import { ContactButtons, Headline, lowestPrice, on, Pic, Stars, Video, type DesignProps } from "@/components/landing/parts";
import { bnNum, discountPercent, imageUrl, taka } from "@/lib/landing/content";
import { ArrowRight, Check, Phone } from "lucide-react";

/** Gadgets and electronics: near-black, sharp lime, big numbers. */
export function VoltDesign(props: DesignProps) {
  const { content: c, preview } = props;
  const { price, oldPrice } = lowestPrice(c);
  const off = discountPercent(price, oldPrice);
  const display = "font-[family-name:var(--lp-display)] font-extrabold leading-[1.15] tracking-[-0.01em]";
  const cta = (
    <OrderLink className="group inline-flex items-center justify-center gap-2 rounded-lg bg-[var(--lp-a)] px-7 py-3.5 text-lg font-bold text-[#0B0D10] transition hover:brightness-110">
      {c.cta} <ArrowRight className="h-5 w-5 transition group-hover:translate-x-1" aria-hidden />
    </OrderLink>
  );

  return (
    <div className="bg-[#0E1013] text-[#E7EAEE]">
      {c.announcement ? (
        <p className="bg-[var(--lp-a)] px-4 py-2 text-center text-[14px] font-bold text-[#0B0D10]">{c.announcement}</p>
      ) : null}

      <header className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-4">
        <div className="flex items-center gap-2.5">
          {c.logo || props.logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={c.logo ? imageUrl(c.logo) : (props.logoUrl ?? "")} alt="" className="h-9 w-9 rounded-md object-cover" />
          ) : null}
          <span className={`${display} text-xl`}>{c.brand}</span>
        </div>
        {c.phone ? (
          <a href={`tel:${c.phone}`} className="inline-flex items-center gap-1.5 rounded-md border border-white/15 px-3 py-1.5 text-sm font-semibold">
            <Phone className="h-4 w-4 text-[var(--lp-a)]" aria-hidden /> {bnNum(c.phone)}
          </a>
        ) : null}
      </header>

      {/* hero */}
      <section className="mx-auto grid max-w-6xl items-center gap-8 px-4 pb-14 pt-6 md:grid-cols-2 md:pt-12">
        <div>
          {off ? (
            <span className="inline-block rounded-md border border-[var(--lp-a)]/50 px-2.5 py-1 text-sm font-semibold text-[var(--lp-a)]">
              আজকের দামে {bnNum(off)}% কম
            </span>
          ) : null}
          <h1 className={`${display} mt-4 text-[36px] md:text-[56px]`}>
            <Headline text={c.headline} highlight={c.highlight} mark={(part) => <span className="text-[var(--lp-a)]">{part}</span>} />
          </h1>
          {c.subheadline ? <p className="mt-5 max-w-lg text-[17px] leading-relaxed text-[#A9B0BA]">{c.subheadline}</p> : null}
          {price > 0 ? (
            <div className="mt-7 flex items-end gap-4">
              <span className={`${display} text-5xl text-white`}>{taka(price)}</span>
              {oldPrice > price ? <s className="mb-1.5 text-xl text-[#6B7380]">{taka(oldPrice)}</s> : null}
            </div>
          ) : null}
          <div className="mt-7 flex flex-wrap items-center gap-4">
            {cta}
            {c.stockLeft > 0 ? <span className="text-sm text-[#FBBF24]">● স্টকে আছে মাত্র {bnNum(c.stockLeft)}টা</span> : null}
          </div>
          {c.badges.length ? (
            <ul className="mt-8 flex max-w-lg flex-wrap gap-2">
              {c.badges.map((b) => (
                <li key={b} className="inline-flex items-center gap-1.5 rounded-md border border-white/10 bg-white/[0.03] px-3 py-2 text-[14px] font-semibold">
                  <Check className="h-4 w-4 shrink-0 text-[var(--lp-a)]" aria-hidden />
                  {b}
                </li>
              ))}
            </ul>
          ) : null}
        </div>
        <div
          className="relative rounded-2xl border border-white/10 p-6"
          style={{
            backgroundColor: "#15181D",
            backgroundImage: "linear-gradient(rgba(255,255,255,0.04) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.04) 1px, transparent 1px)",
            backgroundSize: "28px 28px",
          }}
        >
          <Pic id={c.heroImage} alt={c.headline} preview={preview} className="mx-auto aspect-square w-full max-w-sm object-contain" />
        </div>
      </section>

      {/* features as a numbered grid */}
      {on(props, "features") && c.features.length ? (
        <section className="border-y border-white/10 px-4 py-14">
          <div className="mx-auto max-w-6xl">
            <h2 className={`${display} text-3xl md:text-4xl`}>{c.featuresTitle}</h2>
            <div className="mt-8 grid gap-px overflow-hidden rounded-xl border border-white/10 bg-white/10 sm:grid-cols-2 lg:grid-cols-4">
              {c.features.map((f, i) => (
                <div key={f.title} className="bg-[#0E1013] p-6">
                  <span className={`${display} text-5xl text-transparent [-webkit-text-stroke:1.5px_var(--lp-a)]`}>{bnNum(String(i + 1).padStart(2, "0"))}</span>
                  <h3 className="mt-3 text-lg font-bold text-white">{f.title}</h3>
                  {f.text ? <p className="mt-1.5 text-[15px] leading-relaxed text-[#A9B0BA]">{f.text}</p> : null}
                </div>
              ))}
            </div>
          </div>
        </section>
      ) : null}

      {on(props, "video") && c.video ? (
        <section className="mx-auto max-w-4xl px-4 py-14">
          <Video url={c.video} className="rounded-xl border border-white/10" />
        </section>
      ) : null}

      {on(props, "gallery") && c.gallery.length ? (
        <section className="mx-auto max-w-6xl px-4 py-14">
          {c.galleryTitle ? <h2 className={`${display} mb-8 text-3xl`}>{c.galleryTitle}</h2> : null}
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {c.gallery.map((g, i) => (
              <Pic key={g} id={g} alt="" preview={false} className={`w-full rounded-xl bg-[#15181D] object-cover ${i === 0 ? "col-span-2 row-span-2 aspect-square" : "aspect-square"}`} />
            ))}
          </div>
        </section>
      ) : null}

      {/* how to use */}
      {on(props, "steps") && c.steps.length ? (
        <section className="mx-auto max-w-6xl px-4 py-14">
          <h2 className={`${display} text-3xl md:text-4xl`}>{c.stepsTitle}</h2>
          <ol className="mt-8 grid gap-4 md:grid-cols-3">
            {c.steps.map((s, i) => (
              <li key={s} className="flex items-center gap-4 rounded-xl bg-[#15181D] p-5">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-md bg-[var(--lp-a)] font-bold text-[#0B0D10]">{bnNum(i + 1)}</span>
                <p className="font-semibold">{s}</p>
              </li>
            ))}
          </ol>
        </section>
      ) : null}

      {/* specs */}
      {on(props, "specs") && c.specs.some((s) => s.value) ? (
        <section className="mx-auto max-w-3xl px-4 py-14">
          <h2 className={`${display} text-3xl`}>স্পেসিফিকেশন</h2>
          <dl className="mt-6 overflow-hidden rounded-xl border border-white/10">
            {c.specs.filter((s) => s.value).map((s, i) => (
              <div key={s.label} className={`grid grid-cols-[40%_1fr] gap-3 px-5 py-3.5 ${i % 2 ? "bg-white/[0.02]" : "bg-white/[0.05]"}`}>
                <dt className="text-[#A9B0BA]">{s.label}</dt>
                <dd className="font-semibold text-white">{s.value}</dd>
              </div>
            ))}
          </dl>
        </section>
      ) : null}

      {on(props, "benefits") && c.benefits.length ? (
        <section className="mx-auto max-w-4xl px-4 py-14">
          {c.benefitsTitle ? <h2 className={`${display} text-3xl`}>{c.benefitsTitle}</h2> : null}
          <ul className="mt-6 grid gap-3 sm:grid-cols-2">
            {c.benefits.map((b) => (
              <li key={b} className="flex gap-3 rounded-lg border border-white/10 p-4">
                <Check className="mt-0.5 h-5 w-5 shrink-0 text-[var(--lp-a)]" aria-hidden /> {b}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {/* warranty strip */}
      {c.badges.length ? (
        <div className="overflow-hidden bg-[var(--lp-a)] py-3 text-[#0B0D10]">
          <p className="whitespace-nowrap text-center text-[15px] font-bold">{c.badges.join("   ✦   ")}</p>
        </div>
      ) : null}

      {on(props, "reviews") && (c.reviews.length || c.reviewShots.length) ? (
        <section className="mx-auto max-w-6xl px-4 py-14">
          <h2 className={`${display} text-3xl md:text-4xl`}>{c.reviewsTitle}</h2>
          {c.reviews.length ? (
            <div className="mt-8 grid gap-4 md:grid-cols-3">
              {c.reviews.map((r) => (
                <figure key={r.text} className="rounded-xl border border-white/10 bg-[#15181D] p-5">
                  <Stars n={r.rating} className="text-[var(--lp-a)]" />
                  <blockquote className="mt-2 leading-relaxed text-[#D3D8DE]">{r.text}</blockquote>
                  {r.name ? <figcaption className="mt-3 text-sm font-semibold text-white">{r.name}</figcaption> : null}
                </figure>
              ))}
            </div>
          ) : null}
          {c.reviewShots.length ? (
            <div className="mt-8 columns-2 gap-3 md:columns-3">
              {c.reviewShots.map((r) => (
                <Pic key={r} id={r} alt="ক্রেতার মেসেজ" preview={false} className="mb-3 w-full break-inside-avoid rounded-lg" />
              ))}
            </div>
          ) : null}
        </section>
      ) : null}

      {on(props, "countdown") && props.offerLive ? (
        <section className="mx-auto max-w-6xl px-4 py-6">
          <div className="flex flex-col items-center gap-5 rounded-2xl border border-[var(--lp-a)]/40 bg-[#15181D] p-7 md:flex-row md:justify-between">
            <p className={`${display} text-2xl`}>{c.offerText || "এই দামে পাবেন আর"}</p>
            <Countdown endsAt={c.offerEndsAt} className="flex gap-2" boxClass="w-16 rounded-md bg-black/40 py-2.5 text-center text-white" />
            {cta}
          </div>
        </section>
      ) : null}

      {on(props, "faq") && c.faq.length ? (
        <section className="mx-auto max-w-3xl px-4 py-14">
          <h2 className={`${display} text-3xl md:text-4xl`}>প্রশ্ন ও উত্তর</h2>
          <div className="mt-6 space-y-2">
            {c.faq.map((f) => (
              <details key={f.q} className="group rounded-lg border border-white/10 bg-[#15181D] px-5 py-4">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 font-semibold text-white">
                  {f.q}
                  <span className="text-xl text-[var(--lp-a)] transition group-open:rotate-45">+</span>
                </summary>
                <p className="mt-2 leading-relaxed text-[#A9B0BA]">{f.a}</p>
              </details>
            ))}
          </div>
        </section>
      ) : null}

      {on(props, "contact") ? <ContactButtons content={c} className="flex flex-wrap justify-center gap-2.5 px-4 pb-4" /> : null}

      <section id="order" className="scroll-mt-4 px-4 py-14">
        <div className="mx-auto max-w-5xl rounded-2xl border border-white/10 bg-[#13161A] p-4 md:p-8">
          <h2 className={`${display} mb-1 text-2xl md:text-3xl`}>অর্ডার করুন</h2>
          <p className="mb-7 text-[#A9B0BA]">হাতে পেয়ে, চালিয়ে দেখে টাকা দিন</p>
          <OrderBox pageId={props.pageId} design={props.design} content={c} stock={props.stock} preview={preview} />
        </div>
      </section>

      <footer className="border-t border-white/10 px-4 py-6 text-center text-sm text-[#6B7380]">{c.footer || `© ${c.brand}`}</footer>
    </div>
  );
}
