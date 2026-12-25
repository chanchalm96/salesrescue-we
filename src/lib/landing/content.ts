/**
 * What a landing page holds. Every design reads the same content, so a shop can switch design
 * without retyping anything. Images are ids of uploaded pictures (served from /api/public/landing-image/<id>).
 */

export type LandingProduct = {
  id: string;
  name: string;
  price: number;
  oldPrice: number;
  image: string;
  /** Sizes, colours or weights the buyer picks from, e.g. ["M", "L", "XL"]. */
  options: string[];
  /** Linked item in the shop's own stock list: the page shows "stock out" when it runs out. */
  stockProductId: string;
  /** Taken from the shop's WooCommerce site: its product ID, and the variation ID for each option. */
  siteSource: "" | "woo" | "shopify";
  siteProductId: string;
  siteVariants: Record<string, string>;
};

export type LandingFeature = { title: string; text: string };
export type LandingReview = { name: string; text: string; rating: number };
export type LandingFaq = { q: string; a: string };
export type LandingSpec = { label: string; value: string };
/** A photo with a short heading and text beside it; designs alternate left/right. */
export type LandingStory = { title: string; text: string; image: string };

export const SECTION_KEYS = [
  "features",
  "stories",
  "benefits",
  "comparison",
  "steps",
  "specs",
  "gallery",
  "video",
  "reviews",
  "countdown",
  "faq",
  "contact",
] as const;
export type SectionKey = (typeof SECTION_KEYS)[number];

export type LandingContent = {
  brand: string;
  logo: string;
  announcement: string;
  headline: string;
  /** Part of the headline drawn in the accent colour. */
  highlight: string;
  subheadline: string;
  heroImage: string;
  /** More photos shown with the main one (buyers tap to see each). */
  heroPhotos: string[];
  badges: string[];
  cta: string;
  products: LandingProduct[];
  /** "one": buyer takes one product (with quantity); "many": buyer can tick several. */
  pick: "one" | "many";
  featuresTitle: string;
  features: LandingFeature[];
  stories: LandingStory[];
  benefitsTitle: string;
  benefits: string[];
  benefitsImage: string;
  comparisonTitle: string;
  ours: string[];
  others: string[];
  stepsTitle: string;
  steps: string[];
  specs: LandingSpec[];
  galleryTitle: string;
  gallery: string[];
  video: string;
  reviewsTitle: string;
  reviews: LandingReview[];
  /** Screenshots of real buyer messages. */
  reviewShots: string[];
  /** Real end of the offer (ISO date-time). The timer is hidden when it is empty or over. */
  offerEndsAt: string;
  offerText: string;
  faq: LandingFaq[];
  phone: string;
  whatsapp: string;
  messenger: string;
  deliveryInside: number;
  deliveryOutside: number;
  /** Free delivery when the products cost at least this much (0 = never). */
  freeDeliveryFrom: number;
  /** "Take 2, save ৳100": taka off the order when the buyer takes at least this many pieces in all. */
  qtyOffers: { qty: number; off: number }[];
  /** Send each order to the shop's WooCommerce site as soon as it is placed (not only after a call). */
  sendToSite: boolean;
  /** Shown as a stock bar when the products aren't linked to the stock list (0 = hidden). */
  stockLeft: number;
  primary: string;
  accent: string;
  pixelId: string;
  sections: Record<SectionKey, boolean>;
  footer: string;
};

export type LandingDesign = {
  id: string;
  name: [string, string];
  category: [string, string];
  primary: string;
  accent: string;
};

/** The ready designs. Order is the order shown when a shop makes a page. */
export const LANDING_DESIGNS: LandingDesign[] = [
  { id: "khati", name: ["খাঁটি", "Khati"], category: ["মধু, ঘি, আচার, খাবার", "Honey, ghee, pickles, food"], primary: "#1F5135", accent: "#D9911A" },
  { id: "nakshi", name: ["নকশি", "Nakshi"], category: ["থ্রি-পিস, শাড়ি, পাঞ্জাবি, পোশাক", "Three-piece, saree, clothing"], primary: "#B0145F", accent: "#F4B400" },
  { id: "volt", name: ["ভোল্ট", "Volt"], category: ["গ্যাজেট, ইলেকট্রনিক্স", "Gadgets, electronics"], primary: "#1D4ED8", accent: "#F97316" },
  { id: "phol", name: ["ফলবাগান", "Fruit garden"], category: ["আম, লিচু, খেজুর, মৌসুমি ফল", "Mango, lychee, dates, seasonal fruit"], primary: "#C2410C", accent: "#4D7C0F" },
  { id: "rup", name: ["রূপ", "Rup"], category: ["ক্রিম, সিরাম, ফেসওয়াশ, বিউটি", "Cream, serum, face wash, beauty"], primary: "#A8516E", accent: "#D9A066" },
  { id: "shekor", name: ["শেকড়", "Shekor"], category: ["ভেষজ, কালোজিরা, তেল, স্বাস্থ্য", "Herbal, black seed, oils, health"], primary: "#4B5A2A", accent: "#B5562E" },
  { id: "bahar", name: ["বাহার", "Bahar"], category: ["ব্যাগ, জুতা, ঘড়ি, এক্সেসরিজ", "Bags, shoes, watches, accessories"], primary: "#111111", accent: "#B07D48" },
  { id: "subas", name: ["সুবাস", "Subas"], category: ["আতর, পারফিউম, বডি স্প্রে", "Attar, perfume, body spray"], primary: "#C9A24D", accent: "#E7D3A1" },
  { id: "ghorowa", name: ["ঘরোয়া", "Ghorowa"], category: ["রান্নাঘর, ঘরের জিনিস, ইলেকট্রিক", "Kitchen, home, appliances"], primary: "#0F766E", accent: "#F59E0B" },
  { id: "khushi", name: ["খুশি", "Khushi"], category: ["খেলনা, বাচ্চার জিনিস", "Toys, baby and kids"], primary: "#7C3AED", accent: "#FBBF24" },
  { id: "olonkar", name: ["অলংকার", "Olonkar"], category: ["গয়না, ঝুমকা, চুড়ি, ঘড়ি", "Jewellery, earrings, bangles"], primary: "#7A1F2B", accent: "#C8A15A" },
  { id: "nir", name: ["নীড়", "Nir"], category: ["বিছানার চাদর, পর্দা, ঘর সাজানো", "Bedsheets, curtains, home decor"], primary: "#3F4C8C", accent: "#E07A5F" },
];

export const DESIGN_IDS = new Set(LANDING_DESIGNS.map((d) => d.id));

export function designById(id: string): LandingDesign {
  return LANDING_DESIGNS.find((d) => d.id === id) ?? LANDING_DESIGNS[0];
}

const allSections = (on: boolean) => Object.fromEntries(SECTION_KEYS.map((k) => [k, on])) as Record<SectionKey, boolean>;

export function emptyContent(): LandingContent {
  return {
    brand: "",
    logo: "",
    announcement: "সারা দেশে ক্যাশ অন ডেলিভারি — হাতে পেয়ে টাকা দিন",
    headline: "",
    highlight: "",
    subheadline: "",
    heroImage: "",
    heroPhotos: [],
    badges: [],
    cta: "অর্ডার করতে চাই",
    products: [],
    pick: "one",
    featuresTitle: "কেন আমাদের পণ্য নেবেন?",
    features: [],
    stories: [],
    benefitsTitle: "",
    benefits: [],
    benefitsImage: "",
    comparisonTitle: "",
    ours: [],
    others: [],
    stepsTitle: "",
    steps: [],
    specs: [],
    galleryTitle: "",
    gallery: [],
    video: "",
    reviewsTitle: "ক্রেতারা যা বলছেন",
    reviews: [],
    reviewShots: [],
    offerEndsAt: "",
    offerText: "",
    faq: [],
    phone: "",
    whatsapp: "",
    messenger: "",
    deliveryInside: 70,
    deliveryOutside: 130,
    freeDeliveryFrom: 0,
    qtyOffers: [],
    sendToSite: false,
    stockLeft: 0,
    primary: "",
    accent: "",
    pixelId: "",
    sections: allSections(true),
    footer: "",
  };
}

// ---------- cleaning (used on the server for anything a shop saves) ----------

function str(value: unknown, max: number): string {
  return typeof value === "string" ? value.replace(/\u0000/g, "").trim().slice(0, max) : "";
}
function num(value: unknown, max = 10_000_000): number {
  const n = Math.round(Number(value));
  return Number.isFinite(n) && n > 0 ? Math.min(n, max) : 0;
}
function list<T>(value: unknown, max: number, map: (v: unknown) => T | null): T[] {
  if (!Array.isArray(value)) return [];
  const out: T[] = [];
  for (const v of value.slice(0, max)) {
    const item = map(v);
    if (item !== null) out.push(item);
  }
  return out;
}
const IMAGE_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** Ready-made sample photos that come with each design ("s:<name>" → /landing-samples/<name>.jpg). */
const SAMPLE_ID = /^s:[a-z0-9-]{1,30}$/;
function image(value: unknown): string {
  const s = str(value, 40);
  return IMAGE_ID.test(s) ? s.toLowerCase() : SAMPLE_ID.test(s) ? s : "";
}
function obj(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}
function color(value: unknown): string {
  const s = str(value, 9);
  return /^#[0-9a-f]{6}$/i.test(s) ? s : "";
}
function textLine(max: number) {
  return (v: unknown) => str(v, max) || null;
}

function siteLink(p: Record<string, unknown>): Pick<LandingProduct, "siteSource" | "siteProductId" | "siteVariants"> {
  const id = str(p.siteProductId, 20);
  const source = p.siteSource === "woo" || p.siteSource === "shopify" ? p.siteSource : "";
  if (!source || !/^\d{1,16}$/.test(id)) return { siteSource: "", siteProductId: "", siteVariants: {} };
  const variants: Record<string, string> = {};
  for (const [label, value] of Object.entries(obj(p.siteVariants)).slice(0, 20)) {
    const v = str(value, 20);
    if (label && label.length <= 40 && /^\d{1,16}$/.test(v)) variants[label] = v;
  }
  return { siteSource: source, siteProductId: id, siteVariants: variants };
}

export function cleanContent(raw: unknown): LandingContent {
  const r = obj(raw);
  const base = emptyContent();
  const sections = obj(r.sections);
  const products = list(r.products, 12, (v) => {
    const p = obj(v);
    const name = str(p.name, 120);
    if (!name) return null;
    return {
      id: str(p.id, 24) || Math.random().toString(36).slice(2, 10),
      name,
      price: num(p.price),
      oldPrice: num(p.oldPrice),
      image: image(p.image),
      options: list(p.options, 20, textLine(40)),
      stockProductId: IMAGE_ID.test(str(p.stockProductId, 40)) ? str(p.stockProductId, 40) : "",
      ...siteLink(p),
    } satisfies LandingProduct;
  });
  return {
    brand: str(r.brand, 60),
    logo: image(r.logo),
    announcement: str(r.announcement, 140),
    headline: str(r.headline, 140),
    highlight: str(r.highlight, 80),
    subheadline: str(r.subheadline, 400),
    heroImage: image(r.heroImage),
    heroPhotos: list(r.heroPhotos, 8, (v) => image(v) || null),
    badges: list(r.badges, 6, textLine(40)),
    cta: str(r.cta, 40) || base.cta,
    products,
    pick: r.pick === "many" ? "many" : "one",
    featuresTitle: str(r.featuresTitle, 100),
    features: list(r.features, 8, (v) => {
      const f = obj(v);
      const title = str(f.title, 80);
      return title ? { title, text: str(f.text, 300) } : null;
    }),
    stories: list(r.stories, 6, (v) => {
      const x = obj(v);
      const title = str(x.title, 100);
      return title ? { title, text: str(x.text, 500), image: image(x.image) } : null;
    }),
    benefitsTitle: str(r.benefitsTitle, 100),
    benefits: list(r.benefits, 14, textLine(160)),
    benefitsImage: image(r.benefitsImage),
    comparisonTitle: str(r.comparisonTitle, 100),
    ours: list(r.ours, 10, textLine(100)),
    others: list(r.others, 10, textLine(100)),
    stepsTitle: str(r.stepsTitle, 100),
    steps: list(r.steps, 8, textLine(200)),
    specs: list(r.specs, 14, (v) => {
      const s = obj(v);
      const label = str(s.label, 50);
      return label ? { label, value: str(s.value, 120) } : null;
    }),
    galleryTitle: str(r.galleryTitle, 100),
    gallery: list(r.gallery, 12, (v) => image(v) || null),
    video: youtubeId(str(r.video, 200)) ? str(r.video, 200) : "",
    reviewsTitle: str(r.reviewsTitle, 100),
    reviews: list(r.reviews, 12, (v) => {
      const x = obj(v);
      const text = str(x.text, 500);
      if (!text) return null;
      const rating = Math.min(5, Math.max(1, Math.round(Number(x.rating) || 5)));
      return { name: str(x.name, 60), text, rating };
    }),
    reviewShots: list(r.reviewShots, 9, (v) => image(v) || null),
    offerEndsAt: !Number.isNaN(Date.parse(str(r.offerEndsAt, 40))) ? str(r.offerEndsAt, 40) : "",
    offerText: str(r.offerText, 160),
    faq: list(r.faq, 12, (v) => {
      const f = obj(v);
      const q = str(f.q, 160);
      return q ? { q, a: str(f.a, 600) } : null;
    }),
    phone: str(r.phone, 20).replace(/[^\d+]/g, ""),
    whatsapp: str(r.whatsapp, 20).replace(/[^\d+]/g, ""),
    messenger: /^https:\/\/(m\.me|www\.facebook\.com|facebook\.com|m\.facebook\.com)\//.test(str(r.messenger, 200)) ? str(r.messenger, 200) : "",
    deliveryInside: num(r.deliveryInside, 2000),
    deliveryOutside: num(r.deliveryOutside, 2000),
    freeDeliveryFrom: num(r.freeDeliveryFrom),
    qtyOffers: list(r.qtyOffers, 3, (v) => {
      const o = obj(v);
      const qty = Math.round(num(o.qty, 50));
      const off = Math.round(num(o.off, 100000));
      return qty >= 2 && off > 0 ? { qty, off } : null;
    }).sort((a, b) => a.qty - b.qty),
    sendToSite: r.sendToSite === true,
    stockLeft: num(r.stockLeft, 10000),
    primary: color(r.primary),
    accent: color(r.accent),
    pixelId: /^\d{8,20}$/.test(str(r.pixelId, 20)) ? str(r.pixelId, 20) : "",
    sections: Object.fromEntries(SECTION_KEYS.map((k) => [k, sections[k] === undefined ? true : sections[k] !== false])) as Record<
      SectionKey,
      boolean
    >,
    footer: str(r.footer, 200),
  };
}

export function youtubeId(url: string): string {
  const m = /(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/.exec(url);
  return m ? m[1] : "";
}

export function imageUrl(id: string): string {
  if (!id) return "";
  return isSample(id) ? `/landing-samples/${id.slice(2)}.jpg` : `/api/public/landing-image/${id}`;
}

export function isSample(id: string): boolean {
  return id.startsWith("s:");
}

/** Every picture on the page, to warn the shop while sample photos are still in use. */
export function sampleCount(c: LandingContent): number {
  const all = [c.heroImage, ...c.heroPhotos, c.benefitsImage, ...c.gallery, ...c.stories.map((s) => s.image), ...c.products.map((p) => p.image)];
  return all.filter((id) => id && isSample(id)).length;
}

/**
 * The page's link part. Latin letters and digits only: Bangla letters turn into long %E0%A6… codes when a
 * link is copied into Messenger. A name with no Latin letters gets a short random link the shop can rename.
 */
export function slugify(text: string): string {
  const s = text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40)
    .replace(/-+$/g, "");
  return s.length >= 2 ? s : `offer-${Math.random().toString(36).slice(2, 7)}`;
}

export function discountPercent(price: number, oldPrice: number): number {
  return oldPrice > price && price > 0 ? Math.round(((oldPrice - price) / oldPrice) * 100) : 0;
}

/** Bangla digits for prices and numbers on the page. */
export function bnNum(n: number | string): string {
  return String(n).replace(/\d/g, (d) => "০১২৩৪৫৬৭৮৯"[Number(d)]);
}

export function taka(n: number): string {
  return `৳${bnNum(Math.round(n).toLocaleString("en-IN"))}`;
}

/** The biggest "take N, save ৳X" offer the buyer's pieces reach; never more than the products cost. */
export function qtyDiscount(content: Pick<LandingContent, "qtyOffers">, pieces: number, subtotal: number): number {
  let off = 0;
  for (const o of content.qtyOffers ?? []) if (pieces >= o.qty) off = Math.max(off, o.off);
  return Math.min(off, Math.max(0, subtotal));
}
