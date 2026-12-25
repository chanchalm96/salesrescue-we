import { bnNum, emptyContent, type LandingContent, type LandingProduct } from "@/lib/landing/content";

/**
 * Starter text and sample photos for a new page, written the way shops here actually write. The shop swaps
 * in its own photos (the editor keeps reminding it while samples are in use) and changes the text.
 * No reviews or offer timers are filled in: those must come from the shop's real buyers and real offers.
 */
export function sampleContent(design: string, productName: string, price: number, oldPrice: number): LandingContent {
  const c = emptyContent();
  const name = productName.trim() || "পণ্যের নাম";
  const item = (id: string, label: string, image: string, options: string[] = []): LandingProduct => ({
    id,
    name: label,
    price,
    oldPrice,
    image,
    options,
    stockProductId: "",
    siteSource: "",
    siteProductId: "",
    siteVariants: {},
  });

  if (design === "nakshi") {
    const sizes = ["M", "L", "XL", "XXL"];
    return {
      ...c,
      announcement: "সারা দেশে ক্যাশ অন ডেলিভারি — হাতে পেয়ে, দেখে টাকা দিন",
      headline: `মাত্র ${price ? `${bnNum(price)} টাকায়` : "অল্প দামে"} ${name}`,
      highlight: name,
      subheadline: "স্টাইলে থাকুন সবসময় — নতুন ডিজাইনগুলো এখন আপনার হাতের নাগালে",
      heroImage: "s:dress-1",
      heroPhotos: ["s:dress-2", "s:dress-3", "s:dress-4", "s:dress-5"],
      badges: ["স্টক সীমিত — অর্ডার করতে দেরি করবেন না"],
      cta: "এখনই অর্ডার করুন",
      products: [
        item("p1", `${name} — ডিজাইন ১`, "s:dress-1", sizes),
        item("p2", `${name} — ডিজাইন ২`, "s:dress-2", sizes),
        item("p3", `${name} — ডিজাইন ৩`, "s:dress-3", sizes),
        item("p4", `${name} — ডিজাইন ৪`, "s:dress-4", sizes),
      ],
      featuresTitle: "আমাদের কাছ থেকে কেন কিনবেন?",
      features: [
        { title: "ছবিতে যেমন দেখছেন, হাতে ঠিক তেমনটাই পাবেন", text: "" },
        { title: "আরামদায়ক কাপড়, ধোয়ার পরেও রং ওঠে না", text: "" },
        { title: "ক্যাশ অন ডেলিভারি — আগে টাকা দিতে হবে না", text: "" },
        { title: "মাপ না মিললে রাইডারের সামনেই ফেরত দিতে পারবেন", text: "" },
      ],
      specs: [
        { label: "কাপড়", value: "" },
        { label: "সাইজ", value: sizes.join(", ") },
      ],
      galleryTitle: "আমাদের ডিজাইনগুলো দেখুন",
      reviewsTitle: "যারা আগে নিয়েছেন",
      faq: [
        { q: "মাপ না মিললে কী করব?", a: "ডেলিভারির সময় রাইডারের সামনে দেখে নিন। না মিললে ফেরত দিন, শুধু ডেলিভারি চার্জ দিতে হবে।" },
        { q: "কত দিনে হাতে পাব?", a: "ঢাকার ভেতরে ১-২ দিন, ঢাকার বাইরে ২-৪ দিন।" },
        { q: "টাকা কখন দেব?", a: "পণ্য হাতে পেয়ে, দেখে তারপর টাকা দেবেন।" },
      ],
      sections: { ...c.sections, comparison: false, steps: false, benefits: false, stories: false, gallery: false },
    };
  }

  if (design === "volt") {
    return {
      ...c,
      announcement: "সারা দেশে ক্যাশ অন ডেলিভারি · আজ অর্ডার করলে কাল পাঠানো হবে",
      headline: `${name} — কাজ হবে আরও সহজে`,
      highlight: "আরও সহজে",
      subheadline: "ছোট, হালকা আর মজবুত। বাসা, অফিস বা ভ্রমণ — সব জায়গায় সাথে রাখুন।",
      heroImage: "s:buds-1",
      heroPhotos: ["s:buds-2", "s:buds-4"],
      badges: ["সারা দেশে ক্যাশ অন ডেলিভারি", "৭ দিনের রিপ্লেসমেন্ট", "চেক করে তারপর টাকা"],
      cta: "অর্ডার করতে চাই",
      products: [item("p1", name, "s:buds-1")],
      featuresTitle: "যা যা পাচ্ছেন",
      features: [
        { title: "লম্বা চার্জ", text: "একবার চার্জে অনেকক্ষণ চলে।" },
        { title: "সহজ ব্যবহার", text: "বক্স খুললেই কানেক্ট, কোনো ঝামেলা নেই।" },
        { title: "পরিষ্কার শব্দ", text: "গান, ভিডিও বা কল — সবই স্পষ্ট শোনা যায়।" },
        { title: "সাথে রাখা সহজ", text: "পকেটে বা ব্যাগে সহজেই এঁটে যায়।" },
      ],
      stories: [
        { title: "সারাদিনের সঙ্গী", text: "অফিসে, রাস্তায় বা জিমে — হালকা হওয়ায় কানে পরে থাকলেও টের পাবেন না।", image: "s:buds-3" },
        { title: "ছোট কেস, বড় চার্জ", text: "কেসেই চার্জ হয়ে যায়, তাই বাইরে গেলেও চার্জ শেষ হওয়ার চিন্তা কম।", image: "s:buds-2" },
      ],
      stepsTitle: "কীভাবে ব্যবহার করবেন",
      steps: ["বক্স খুলে পুরো চার্জ দিন", "ফোনের ব্লুটুথ চালু করুন", "তালিকা থেকে নাম বেছে নিন"],
      specs: [
        { label: "ব্যাটারি", value: "" },
        { label: "চার্জিং", value: "Type-C" },
        { label: "ওয়ারেন্টি", value: "৭ দিনের রিপ্লেসমেন্ট" },
      ],
      galleryTitle: "কাছ থেকে দেখুন",
      gallery: ["s:buds-1", "s:buds-2", "s:buds-3", "s:buds-4"],
      faq: [
        { q: "নষ্ট পেলে কী হবে?", a: "রাইডারের সামনে চালিয়ে দেখে নিন। ৭ দিনের মধ্যে কোনো সমস্যা হলে বদলে দেব।" },
        { q: "অগ্রিম টাকা দিতে হবে?", a: "না। হাতে পেয়ে টাকা দেবেন।" },
        { q: "কত দিনে পাব?", a: "ঢাকার ভেতরে ১-২ দিন, বাইরে ২-৪ দিন।" },
      ],
      sections: { ...c.sections, comparison: false, benefits: false, steps: false },
    };
  }

  // khati: food
  return {
    ...c,
    announcement: "সারা দেশে ক্যাশ অন ডেলিভারি — হাতে পেয়ে, খেয়ে দেখে টাকা দিন",
    headline: `খাঁটি ${name} — স্বাদ আর পুষ্টির পরিপূর্ণতা`,
    highlight: "পরিপূর্ণতা",
    subheadline: "কোনো ভেজাল, রং বা কেমিক্যাল ছাড়া। পরিবারের সবার জন্য নিশ্চিন্তে খাওয়ানো যায়।",
    heroImage: "s:honey-1",
    heroPhotos: ["s:honey-2", "s:honey-3"],
    badges: ["১০০% খাঁটি", "হাতে পেয়ে টাকা", "ভেজাল প্রমাণে টাকা ফেরত", "সারা দেশে ডেলিভারি"],
    cta: "অর্ডার করতে চাই",
    products: [item("p1", name, "s:honey-1")],
    featuresTitle: "কেন আমাদের থেকে নেবেন?",
    features: [
      { title: "সরাসরি উৎস থেকে", text: "মাঝে কোনো হাতবদল নেই, তাই মান ঠিক থাকে।" },
      { title: "ভেজালমুক্ত", text: "কোনো রং, চিনি বা কেমিক্যাল মেশানো হয় না।" },
      { title: "যত্নে প্যাকিং", text: "ফুড-গ্রেড বয়ামে ভালো করে সিল করে পাঠানো হয়।" },
      { title: "খেয়ে দেখে টাকা", text: "হাতে পেয়ে খেয়ে দেখুন, তারপর দাম দিন।" },
    ],
    stories: [
      { title: "যেখান থেকে আসে", text: "নিজেরা দাঁড়িয়ে থেকে সংগ্রহ করি, তারপর ছেঁকে সরাসরি বয়ামে ভরি। মাঝে কোনো মিশ্রণ নেই।", image: "s:honey-3" },
    ],
    benefitsTitle: "নিয়মিত খেলে যা পাবেন",
    benefits: ["শরীরে শক্তি জোগায়", "হজমে সাহায্য করে", "ঠান্ডা-কাশিতে আরাম দেয়", "রোগ প্রতিরোধ ক্ষমতা বাড়ায়", "বাচ্চা থেকে বড় সবাই খেতে পারে"],
    benefitsImage: "s:honey-2",
    comparisonTitle: "আমাদেরটা আর বাজারেরটা",
    ours: ["সরাসরি উৎস থেকে সংগ্রহ", "কোনো কেমিক্যাল নেই", "আসল স্বাদ ও ঘ্রাণ", "ভেজাল প্রমাণে টাকা ফেরত"],
    others: ["কয়েক হাত ঘুরে আসে", "রং ও চিনি মেশানো থাকতে পারে", "স্বাদ-ঘ্রাণ কম", "কোনো গ্যারান্টি নেই"],
    stepsTitle: "কীভাবে খাবেন",
    steps: ["সকালে খালি পেটে এক চামচ", "হালকা গরম পানিতে মিশিয়ে", "রুটি বা পিঠার সাথে"],
    galleryTitle: "",
    faq: [
      { q: "খাঁটি কিনা বুঝব কীভাবে?", a: "হাতে পেয়ে খেয়ে দেখুন। ভেজাল প্রমাণ করতে পারলে পুরো টাকা ফেরত।" },
      { q: "কত দিনে হাতে পাব?", a: "ঢাকার ভেতরে ১-২ দিন, ঢাকার বাইরে ২-৪ দিন।" },
      { q: "অগ্রিম টাকা দিতে হবে?", a: "না। পণ্য হাতে পেয়ে টাকা দেবেন।" },
    ],
    sections: { ...c.sections, specs: false, gallery: false, steps: false },
  };
}
