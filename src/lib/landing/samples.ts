import { emptyContent, type LandingContent } from "@/lib/landing/content";

/**
 * Starter text for a new page, in the way shops here actually write. The shop changes it to fit its
 * product. No reviews or offer timers are filled in: those must come from the shop's real buyers and real offers.
 */
export function sampleContent(design: string, productName: string, price: number, oldPrice: number): LandingContent {
  const c = emptyContent();
  const name = productName.trim() || "পণ্যের নাম";
  const product = (options: string[] = []) => [
    { id: "p1", name, price, oldPrice, image: "", options, stockProductId: "" },
  ];

  if (design === "nakshi") {
    return {
      ...c,
      announcement: "ঈদ কালেকশন চলছে — সারা দেশে ক্যাশ অন ডেলিভারি",
      headline: `${name} — উৎসবে আপনার সেরা সাজ`,
      highlight: "সেরা সাজ",
      subheadline: "আরামদায়ক কাপড়, নিখুঁত সেলাই আর মাপমতো ফিটিং। ছবিতে যা দেখছেন, হাতে ঠিক তা-ই পাবেন।",
      badges: ["প্রিমিয়াম কাপড়", "মাপ না মিললে বদলে দেব", "হাতে পেয়ে টাকা"],
      cta: "এখনই অর্ডার করুন",
      products: product(["M", "L", "XL", "XXL"]),
      featuresTitle: "কেন এটা আলাদা",
      features: [
        { title: "আরামদায়ক কাপড়", text: "গরমেও সারাদিন পরে থাকা যায়, গায়ে লাগে না।" },
        { title: "পাকা রং", text: "ধোয়ার পরেও রং ওঠে না, ফ্যাকাশে হয় না।" },
        { title: "নিখুঁত সেলাই", text: "প্রতিটা পিস হাতে দেখে তারপর প্যাক করা হয়।" },
      ],
      specs: [
        { label: "কাপড়", value: "" },
        { label: "রং", value: "" },
        { label: "সাইজ", value: "M, L, XL, XXL" },
      ],
      galleryTitle: "সব রং আর ডিজাইন দেখুন",
      reviewsTitle: "যারা আগে নিয়েছেন",
      faq: [
        { q: "মাপ না মিললে কী করব?", a: "ডেলিভারির সময় রাইডারের সামনে পরে দেখুন। মাপ না মিললে ফেরত দিন, শুধু ডেলিভারি চার্জ দিতে হবে।" },
        { q: "কত দিনে হাতে পাব?", a: "ঢাকার ভেতরে ১-২ দিন, ঢাকার বাইরে ২-৪ দিন।" },
        { q: "টাকা কখন দেব?", a: "পণ্য হাতে পেয়ে, দেখে তারপর টাকা দেবেন।" },
      ],
      sections: { ...c.sections, comparison: false, steps: false, benefits: false },
    };
  }

  if (design === "volt") {
    return {
      ...c,
      announcement: "স্টক সীমিত — আজ অর্ডার করলে কাল পাঠানো হবে",
      headline: `${name} — কাজ হবে আরও সহজে`,
      highlight: "আরও সহজে",
      subheadline: "ছোট, হালকা আর শক্তপোক্ত। বাসা, অফিস বা ভ্রমণ — সব জায়গায় সাথে রাখুন।",
      badges: ["৭ দিনের রিপ্লেসমেন্ট", "চেক করে নিন", "সারা দেশে ডেলিভারি"],
      cta: "অর্ডার করতে চাই",
      products: product(),
      featuresTitle: "যা যা পাচ্ছেন",
      features: [
        { title: "লম্বা চার্জ", text: "একবার চার্জে অনেকক্ষণ চলে।" },
        { title: "সহজ ব্যবহার", text: "এক বাটনেই চালু, কোনো ঝামেলা নেই।" },
        { title: "মজবুত বডি", text: "হাত থেকে পড়লেও সহজে কিছু হয় না।" },
        { title: "সাথে রাখা সহজ", text: "ব্যাগে বা পকেটে এঁটে যায়।" },
      ],
      stepsTitle: "কীভাবে ব্যবহার করবেন",
      steps: ["বক্স খুলে পুরো চার্জ দিন", "পাওয়ার বাটন ২ সেকেন্ড চেপে ধরুন", "ব্যবহার শুরু করুন"],
      specs: [
        { label: "ব্যাটারি", value: "" },
        { label: "চার্জিং", value: "Type-C" },
        { label: "ওজন", value: "" },
        { label: "ওয়ারেন্টি", value: "৭ দিনের রিপ্লেসমেন্ট" },
      ],
      galleryTitle: "কাছ থেকে দেখুন",
      faq: [
        { q: "নষ্ট পেলে কী হবে?", a: "রাইডারের সামনে চালিয়ে দেখে নিন। ৭ দিনের মধ্যে কোনো সমস্যা হলে বদলে দেব।" },
        { q: "অগ্রিম টাকা দিতে হবে?", a: "না। হাতে পেয়ে টাকা দেবেন।" },
        { q: "কত দিনে পাব?", a: "ঢাকার ভেতরে ১-২ দিন, বাইরে ২-৪ দিন।" },
      ],
      sections: { ...c.sections, comparison: false, benefits: false },
    };
  }

  // khati: food
  return {
    ...c,
    announcement: "সারা দেশে ক্যাশ অন ডেলিভারি — হাতে পেয়ে, খেয়ে দেখে টাকা দিন",
    headline: `খাঁটি ${name} — স্বাদে আর মানে আপস নেই`,
    highlight: "আপস নেই",
    subheadline: "কোনো ভেজাল, রং বা কেমিক্যাল ছাড়া। পরিবারের সবার জন্য নিশ্চিন্তে খাওয়ানো যায়।",
    badges: ["১০০% খাঁটি", "ভেজাল প্রমাণে টাকা ফেরত", "হাতে পেয়ে টাকা"],
    cta: "অর্ডার করতে চাই",
    products: product(),
    featuresTitle: "কেন আমাদের থেকে নেবেন",
    features: [
      { title: "সরাসরি উৎস থেকে", text: "মাঝে কোনো হাতবদল নেই, তাই মান ঠিক থাকে।" },
      { title: "ভেজালমুক্ত", text: "কোনো রং, চিনি বা কেমিক্যাল মেশানো হয় না।" },
      { title: "যত্নে প্যাকিং", text: "ফুড-গ্রেড বয়ামে ভালো করে সিল করে পাঠানো হয়।" },
    ],
    benefitsTitle: "নিয়মিত খেলে যা পাবেন",
    benefits: ["শরীরে শক্তি জোগায়", "হজমে সাহায্য করে", "রোগ প্রতিরোধ ক্ষমতা বাড়ায়", "বাচ্চা থেকে বড় সবাই খেতে পারে"],
    comparisonTitle: "আমাদেরটা আর বাজারেরটা",
    ours: ["সরাসরি উৎস থেকে সংগ্রহ", "কোনো কেমিক্যাল নেই", "আসল স্বাদ ও ঘ্রাণ", "ভেজাল প্রমাণে টাকা ফেরত"],
    others: ["কয়েক হাত ঘুরে আসে", "রং ও চিনি মেশানো থাকতে পারে", "স্বাদ-ঘ্রাণ কম", "কোনো গ্যারান্টি নেই"],
    stepsTitle: "কীভাবে খাবেন",
    steps: ["সকালে খালি পেটে এক চামচ", "গরম ভাত বা রুটির সাথে", "রান্নায় স্বাদ বাড়াতে"],
    specs: [],
    galleryTitle: "",
    faq: [
      { q: "খাঁটি কিনা বুঝব কীভাবে?", a: "হাতে পেয়ে খেয়ে দেখুন। ভেজাল প্রমাণ করতে পারলে পুরো টাকা ফেরত।" },
      { q: "কত দিনে হাতে পাব?", a: "ঢাকার ভেতরে ১-২ দিন, ঢাকার বাইরে ২-৪ দিন।" },
      { q: "অগ্রিম টাকা দিতে হবে?", a: "না। পণ্য হাতে পেয়ে টাকা দেবেন।" },
    ],
    sections: { ...c.sections, specs: false, gallery: false },
  };
}
