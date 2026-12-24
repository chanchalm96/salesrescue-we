import { imageUrl, youtubeId, type LandingContent } from "@/lib/landing/content";
import { ImagePlus, MessageCircle, Phone } from "lucide-react";
import type { ReactNode } from "react";

/** Everything a design needs to draw a page. */
export type DesignProps = {
  pageId: string;
  design: string;
  content: LandingContent;
  stock: Record<string, number>;
  preview: boolean;
  logoUrl: string | null;
  /** The offer timer has a real end that is still ahead (worked out once on the server). */
  offerLive: boolean;
};

export function on(props: DesignProps, key: keyof LandingContent["sections"]): boolean {
  return props.content.sections[key] !== false;
}

/** A picture, or (only in the shop's preview) an empty box saying where a picture goes. */
export function Pic({ id, alt, className, preview, label = "এখানে পণ্যের ছবি দিন" }: { id: string; alt: string; className?: string; preview: boolean; label?: string }) {
  if (id) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={imageUrl(id)} alt={alt} className={className} loading="lazy" decoding="async" />;
  }
  if (!preview) return null;
  return (
    <div className={`${className ?? ""} flex flex-col items-center justify-center gap-2 border-2 border-dashed border-current/25 bg-black/[0.03] text-center text-sm opacity-70`}>
      <ImagePlus className="h-8 w-8" aria-hidden />
      <span>{label}</span>
    </div>
  );
}

/** The headline, with the shop's chosen words drawn by `mark`. */
export function Headline({ text, highlight, mark }: { text: string; highlight: string; mark: (part: string) => ReactNode }) {
  const at = highlight ? text.indexOf(highlight) : -1;
  if (at < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, at)}
      {mark(highlight)}
      {text.slice(at + highlight.length)}
    </>
  );
}

export function Video({ url, className }: { url: string; className?: string }) {
  const id = youtubeId(url);
  if (!id) return null;
  return (
    <div className={`relative aspect-video overflow-hidden ${className ?? ""}`}>
      <iframe
        src={`https://www.youtube-nocookie.com/embed/${id}?rel=0`}
        title="পণ্যের ভিডিও"
        loading="lazy"
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; picture-in-picture"
        allowFullScreen
        className="absolute inset-0 h-full w-full"
      />
    </div>
  );
}

function waLink(n: string) {
  const digits = n.replace(/\D/g, "");
  return `https://wa.me/${digits.startsWith("880") ? digits : `88${digits}`}`;
}

/** Call / WhatsApp / Messenger buttons for buyers who'd rather talk first. */
export function ContactButtons({ content, className, buttonClass }: { content: LandingContent; className?: string; buttonClass?: string }) {
  if (!content.phone && !content.whatsapp && !content.messenger) return null;
  const base = buttonClass ?? "inline-flex items-center gap-2 rounded-lg px-4 py-2.5 font-semibold text-white";
  return (
    <div className={className ?? "flex flex-wrap justify-center gap-2.5"}>
      {content.phone ? (
        <a href={`tel:${content.phone}`} className={`${base} bg-[#1E3A5F]`}>
          <Phone className="h-4 w-4" aria-hidden /> কল করুন
        </a>
      ) : null}
      {content.whatsapp ? (
        <a href={waLink(content.whatsapp)} target="_blank" rel="noopener noreferrer" className={`${base} bg-[#1DA851]`}>
          <MessageCircle className="h-4 w-4" aria-hidden /> WhatsApp
        </a>
      ) : null}
      {content.messenger ? (
        <a href={content.messenger} target="_blank" rel="noopener noreferrer" className={`${base} bg-[#0866FF]`}>
          <MessageCircle className="h-4 w-4" aria-hidden /> Messenger
        </a>
      ) : null}
    </div>
  );
}

export function Stars({ n, className }: { n: number; className?: string }) {
  return (
    <span className={className} aria-label={`${n} তারা`}>
      {"★★★★★".slice(0, n)}
      <span className="opacity-25">{"★★★★★".slice(n)}</span>
    </span>
  );
}

export function lowestPrice(content: LandingContent): { price: number; oldPrice: number } {
  const ps = content.products.filter((p) => p.price > 0);
  if (!ps.length) return { price: 0, oldPrice: 0 };
  const p = ps.reduce((a, b) => (b.price < a.price ? b : a));
  return { price: p.price, oldPrice: p.oldPrice };
}
