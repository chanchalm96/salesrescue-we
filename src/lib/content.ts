import type { LeadStatus } from "@/lib/content-types";

export type { Lead, LeadFilter, LeadSource, LeadStatus } from "@/lib/content-types";

export const platforms = [
  "WooCommerce",
  "Shopify",
  "Custom Website",
  "Facebook Page",
] as const;

export const navLinks = [
  { href: "#how", label: "কীভাবে কাজ করে", en: "How it works" },
  { href: "#features", label: "ফিচার", en: "Features" },
  { href: "#landing", label: "ল্যান্ডিং পেজ", en: "Landing pages" },
  { href: "#pricing", label: "প্রাইসিং", en: "Pricing" },
  { href: "/fraud-check", label: "ফ্রড চেকার", en: "Fraud checker" },
  { href: "#support", label: "সাপোর্ট", en: "Support" },
  { href: "/blog", label: "ব্লগ", en: "Blog" },
] as const;

/**
 * Fictional sample leads. Phone numbers use an obvious 000 block.
 * Nothing here is a customer record.
 */
export const initialLeads = [
  {
    id: "lead-rafi",
    name: "রাফি আহমেদ",
    phone: "01711-000412",
    source: "Facebook Form" as const,
    cart: 2450,
    minutesAgo: 12,
    status: "পেন্ডিং" as const,
  },
  {
    id: "lead-nusrat",
    name: "Nusrat Jahan",
    phone: "01819-000390",
    source: "WooCommerce" as const,
    cart: 1890,
    minutesAgo: 28,
    status: "পেন্ডিং" as const,
  },
  {
    id: "lead-kamrul",
    name: "কামরুল হাসান",
    phone: "০১৯১২-০০০৬৭৮",
    source: "Shopify" as const,
    cart: 3200,
    minutesAgo: 41,
    status: "SMS পাঠানো হয়েছে" as const,
  },
  {
    id: "lead-mitu",
    name: "Mitu Akter",
    phone: "01611-000209",
    source: "Facebook Form" as const,
    cart: 980,
    minutesAgo: 55,
    status: "উদ্ধার হয়েছে" as const,
  },
  {
    id: "lead-shahriar",
    name: "শাহরিয়ার রহমান",
    phone: "01311-000812",
    source: "WooCommerce" as const,
    cart: 4150,
    minutesAgo: 73,
    status: "পেন্ডিং" as const,
  },
];

export const leadFilters = ["সবগুলো", "পেন্ডিং", "উদ্ধার হয়েছে"] as const;

export const heroEvents = [
  {
    phone: "017XX-XXX412",
    tone: "safe" as const,
    detailLead: "Steadfast",
    detailFigure: "94%",
    detailTail: "Full COD অনুমোদিত",
  },
  {
    phone: "019XX-XXX889",
    tone: "risk" as const,
    detailLead: "রেশিও",
    detailFigure: "৩১%",
    detailTail: "৳১৩০ অগ্রিম চাওয়া হয়েছে",
  },
];

export const flows = {
  website: {
    id: "website",
    label: "ওয়েবসাইট আছে",
    labelEn: "I have a website",
    steps: [
      {
        title: "১-লাইন স্ক্রিপ্ট বা প্লাগইন যুক্ত করুন",
        titleEn: "Add a 1-line script or plugin",
        body: "WooCommerce, Shopify বা কাস্টম সাইট — একবার যুক্ত করলেই অসম্পূর্ণ চেকআউট ড্যাশবোর্ডে আসে।",
        bodyEn: "WooCommerce, Shopify or a custom site. Add it once and abandoned checkouts show up in the dashboard.",
      },
      {
        title: "অসম্পূর্ণ চেকআউট ও কুরিয়ার রেশিও অটো-চেক",
        titleEn: "Auto-check abandoned checkouts and courier ratios",
        body: "নম্বর পড়লে Steadfast, Pathao, RedX, Paperfly ও Carrybee-এর ডেলিভারি রেশিও এক জায়গায় দেখা যায়।",
        bodyEn: "Once a number comes in, you see delivery ratios from Steadfast, Pathao, RedX, Paperfly and Carrybee in one place.",
      },
      {
        title: "স্মার্ট আংশিক COD ও SMS ফলো-আপ",
        titleEn: "Smart partial COD and SMS follow-up",
        body: "ভালো কাস্টমার পায় সম্পূর্ণ COD। ঝুঁকিপূর্ণ অর্ডারে অগ্রিম, সাথে ৩০ মিনিটের বাংলা SMS।",
        bodyEn: "Good customers get full COD. Risky orders pay an advance, plus a Bangla SMS after 30 minutes.",
      },
      {
        title: "প্রতি সপ্তাহে Telegram-এ টাকার হিসাব",
        titleEn: "Weekly money report on Telegram",
        body: "উদ্ধারকৃত সেলস, ব্লক করা অর্ডার ও বাঁচানো রিটার্ন খরচ — এক বার্তায়।",
        bodyEn: "Recovered sales, blocked orders and return costs saved, in one message.",
      },
    ],
  },
  facebook: {
    id: "facebook",
    label: "শুধু Facebook পেজ",
    labelEn: "Facebook page only",
    steps: [
      {
        title: "রেডি ১-পেজ অর্ডার লিংক শেয়ার করুন",
        titleEn: "Share a ready 1-page order link",
        body: "লিংকটি নিজের Facebook পেজে দিলেই অর্ডার আসে। আলাদা ওয়েবসাইট লাগে না।",
        bodyEn: "Post the link on your Facebook page and orders come in. No separate website needed.",
      },
      {
        title: "কাস্টমারের নম্বর দিলেই ৫ কুরিয়ারের রেশিও দেখুন",
        titleEn: "Enter a customer's number to see 5 courier ratios",
        body: "একই পাঁচ কুরিয়ার: Steadfast, Pathao, RedX, Paperfly, Carrybee।",
        bodyEn: "The same five couriers: Steadfast, Pathao, RedX, Paperfly, Carrybee.",
      },
      {
        title: "ঝুঁকিপূর্ণ নম্বরে bKash/Nagad অগ্রিম লিংক ও ১-ট্যাপ ফলো-আপ",
        titleEn: "bKash/Nagad advance link for risky numbers, plus 1-tap follow-up",
        body: "ভালো কাস্টমারকে অগ্রিম দিয়ে বিরক্ত করা হয় না। ঝুঁকিতে ৳৭০ (ঢাকা) বা ৳১৩০ (ঢাকার বাইরে)।",
        bodyEn: "Good customers are never bothered with an advance. Risky ones pay ৳70 (Dhaka) or ৳130 (outside Dhaka).",
      },
      {
        title: "সাপ্তাহিক Telegram রিপোর্ট",
        titleEn: "Weekly Telegram report",
        body: "পেজের উদ্ধার, ব্লক ও বাঁচানো খরচের হিসাব সপ্তাহে একবার Telegram-এ।",
        bodyEn: "Your page's recovered, blocked and saved amounts, once a week on Telegram.",
      },
    ],
  },
} as const;

export type FlowId = keyof typeof flows;

export const stepMarks = ["১", "২", "৩", "৪"] as const;

export const roiReports = {
  week: {
    id: "week" as const,
    toggle: "গত সপ্তাহ (স্যাম্পল)",
    toggleEn: "Last week (sample)",
    heading: "গত সপ্তাহের সারাংশ",
    headingEn: "Last week's summary",
    incomplete: 86,
    rescuedCount: 21,
    rescuedAmount: 48600,
    blocked: 14,
    shippingSaved: 3080,
    net: 51680,
  },
  month: {
    id: "month" as const,
    toggle: "এই মাস (স্যাম্পল)",
    toggleEn: "This month (sample)",
    heading: "এই মাসের সারাংশ",
    headingEn: "This month's summary",
    incomplete: 348,
    rescuedCount: 74,
    rescuedAmount: 178400,
    blocked: 46,
    shippingSaved: 10120,
    net: 188520,
  },
};

export type ReportId = keyof typeof roiReports;

export const faqs = [
  {
    q: "আমার ওয়েবসাইট নেই, শুধু Facebook পেজ আছে—আমি কি ব্যবহার করতে পারব?",
    a: "হ্যাঁ। শুধু Facebook পেজ থাকলে একটি রেডি ১-পেজ অর্ডার লিংক পেজে শেয়ার করলেই চলে। কাস্টমার নম্বর দিলে Steadfast, Pathao, RedX, Paperfly ও Carrybee-এর ডেলিভারি রেশিও দেখা যায়, ঝুঁকিপূর্ণ নম্বরে bKash/Nagad অগ্রিম লিংক যায়, এবং ১-ট্যাপে ফলো-আপ করা যায়।",
  },
  {
    q: "SMS পাঠানোর খরচ কে দেবে?",
    a: "SMS-এর খরচ আপনার নিজস্ব গেটওয়ে থেকে যাবে। SalesRescue-এর মাসিক ফিতে SMS ক্রেডিট ধরা নেই। হট-লিডের ফোন কলও আপনার নিজের টিম থেকেই করতে হবে।",
  },
  {
    q: "ভালো কাস্টমার কি অগ্রিম পেমেন্টের কারণে অর্ডার বাতিল করবে?",
    a: "না। স্মার্ট আংশিক COD ভালো কাস্টমারকে অগ্রিম পেমেন্টে বিরক্ত করে না। ঢাকার ভেতরে হোক বা বাইরে, ভালো রেশিওর নম্বর আর একদম নতুন নম্বর সম্পূর্ণ COD-ই পায়। অগ্রিম চাওয়া হয় শুধু সেই নম্বরে, যার ডেলিভারি রেশিও আপনার ঠিক করা সীমার নিচে: ঢাকায় ৳৭০, ঢাকার বাইরে ৳১৩০। আংশিক COD চালু করা আর টাকার অঙ্ক বদলানো আপনার হাতে।",
  },
  {
    q: "সেটআপ করতে কত সময় লাগে?",
    a: "অ্যাকাউন্ট খুলতে ২ মিনিট, খুললেই ১৪ দিনের ফ্রি ট্রায়াল শুরু হয়। এরপর WooCommerce plugin বা ১-লাইন স্ক্রিপ্ট বসাতে ৫ মিনিটের মতো লাগে, আর শুধু Facebook পেজ হলে অর্ডার লিংক শেয়ার করলেই চলে। কোথাও আটকালে WhatsApp-এ আমরা সাহায্য করি।",
  },
  {
    q: "কোন কোন কুরিয়ারের ডেটা চেক করা যাবে?",
    a: "পাঁচটি কুরিয়ার: Steadfast, Pathao, RedX, Paperfly এবং Carrybee। এই পেজের নমুনা ড্যাশবোর্ড একটি সিমুলেশন — এখানে আসল কুরিয়ার API কল হয় না।",
  },
  {
    q: "অর্ডার কি সরাসরি কুরিয়ারে পাঠানো যায়?",
    a: "হ্যাঁ। কানেকশন হাবে নিজের Steadfast, Pathao বা Carrybee অ্যাকাউন্ট যুক্ত করলে প্রতিটা লিডে \"কুরিয়ারে পাঠান\" বোতাম আসে। নাম, নম্বর, ঠিকানা আর COD টাকা আগে থেকে ভরা থাকে, চাইলে কনফার্ম হওয়া সব লিড একসাথে পাঠানো যায় বা কল কনফার্ম হলেই নিজে থেকে বুক হয়। লেবেল প্রিন্ট করা যায়, আর ডেলিভারি বা ফেরতের খবর প্যানেলে নিজে থেকে আসে।",
  },
  {
    q: "মোবাইল অ্যাপ আছে?",
    a: "হ্যাঁ, Android অ্যাপ আছে। salesrescue.com/app থেকে নামিয়ে লগইন করলেই নতুন বা অসম্পূর্ণ অর্ডার এলে ফোনে notification যায়, অ্যাপ বন্ধ থাকলেও।",
  },
  {
    q: "ওয়েবসাইট ছাড়াই কি অর্ডার নেওয়ার পেজ বানানো যায়?",
    a: "হ্যাঁ। প্যানেলের \"ল্যান্ডিং পেজ\" থেকে ১২টা তৈরি ডিজাইনের একটা বেছে নিন, নিজের ছবি, দাম আর লেখা বসান, তারপর প্রকাশ করুন। পেজ থেকে আসা অর্ডারে ঝুঁকি চেক, অগ্রিম আর SMS কোড যাচাই সব চলে। কত মানুষ পেজ দেখল আর কতজন অর্ডার দিল, সেটাও দেখা যায়। Facebook অ্যাডের লিংক হিসেবে সরাসরি দিতে পারবেন।",
  },
  {
    q: "নিজের ডোমেইনে ল্যান্ডিং পেজ চালানো যায়?",
    a: "হ্যাঁ। ডোমেইনের DNS-এ আমাদের দেখানো A রেকর্ডটা বসিয়ে প্যানেলে \"চেক করুন\" চাপলেই হয়। এটা গ্রোথ আর প্রো প্যাকেজে আছে। সাবডোমেইন (order.myshop.com) বা মূল ডোমেইন (myshop.com) দুটোই চলে, তালা (https) নিজে থেকে বসে যায়। ডোমেইনে শুধু আপনার ল্যান্ডিং পেজ খুলবে, প্যানেল নয়।",
  },
  {
    q: "টিমের লোকদের আলাদা লগইন দেওয়া যায়?",
    a: "হ্যাঁ, গ্রোথ আর প্রো প্যাকেজে। মালিক মডারেটরদের আলাদা লগইন বানিয়ে দিতে পারেন। কোন অর্ডার কে দেখবে ভাগ করে দেওয়া যায়, আর কে কত কল করল ও কত অর্ডার কনফার্ম করল তার রিপোর্ট পাওয়া যায়। মডারেটররা শুধু অর্ডার আর ঝুঁকি চেক দেখেন, টাকার হিসাব আর সেটিংস দেখেন না।",
  },
  {
    q: "Facebook বিজ্ঞাপনে এটা কীভাবে সাহায্য করে?",
    a: "গ্রোথ আর প্রো প্যাকেজে Facebook CAPI আছে: শুধু যে অর্ডার আসলে ডেলিভারি হয়েছে সেটাই Facebook-এ Purchase হিসেবে যায়। ফলে Facebook ফেক অর্ডার করা লোকদের বদলে আসল ক্রেতা খোঁজে। সব প্যাকেজেই খরচ লিখলে কোন ক্যাম্পেইন থেকে কত বিক্রি আর ROAS দেখা যায়।",
  },
  {
    q: "একাধিক পেজ বা দোকান থাকলে কী করব?",
    a: "প্রো প্যাকেজে একাধিক দোকান এক লগইনে রাখা যায়, এক চাপে দোকান বদলানো যায়। প্রতিটা দোকানের অর্ডার, টাকা আর সেটিংস আলাদা থাকে।",
  },
] as const;

export const faqsEn = [
  {
    q: "I don't have a website, only a Facebook page. Can I use it?",
    a: "Yes. With just a Facebook page, share a ready 1-page order link on your page. When a customer enters a number you see delivery ratios from Steadfast, Pathao, RedX, Paperfly and Carrybee, risky numbers get a bKash/Nagad advance link, and you can follow up in 1 tap.",
  },
  {
    q: "Who pays for the SMS?",
    a: "SMS costs come from your own gateway. SalesRescue's monthly fee does not include SMS credit. Phone calls to hot leads are made by your own team.",
  },
  {
    q: "Will good customers cancel because of an advance payment?",
    a: "No. Smart partial COD does not bother good customers with an advance. Inside Dhaka or outside, numbers with a good ratio and brand-new numbers stay full COD. An advance is asked only from numbers whose delivery ratio is below the limit you set: ৳70 in Dhaka, ৳130 outside Dhaka. You choose whether partial COD is on and can change the amounts.",
  },
  {
    q: "How long does setup take?",
    a: "Opening an account takes 2 minutes, and your 14-day free trial starts right away. Adding the WooCommerce plugin or the 1-line script then takes about 5 minutes, and a Facebook-only shop just shares its order link. If you get stuck, we help on WhatsApp.",
  },
  {
    q: "Which couriers can be checked?",
    a: "Five couriers: Steadfast, Pathao, RedX, Paperfly and Carrybee. The live demo on this page is a simulation; no real courier API is called here.",
  },
  {
    q: "Can I send orders straight to the courier?",
    a: "Yes. Connect your own Steadfast, Pathao or Carrybee account in Connections and every lead gets a \"Send to courier\" button, with the name, number, address and COD amount filled in. You can also send all confirmed leads at once, or have a lead booked as soon as the call confirms it. Labels print from the panel. Delivery and return updates arrive in the panel on their own.",
  },
  {
    q: "Is there a mobile app?",
    a: "Yes, an Android app. Download it from salesrescue.com/app and log in, and your phone is notified whenever a new or abandoned order arrives, even when the app is closed.",
  },
  {
    q: "Can I make an order page without a website?",
    a: "Yes. In the panel's Landing pages, pick one of 12 ready designs, add your own photos, price and text, and publish. Orders from the page get the risk check, advance payment and SMS code check, and you can see how many people viewed the page and how many ordered. You can use it directly as your Facebook ad link.",
  },
  {
    q: "Can landing pages run on my own domain?",
    a: "Yes. Add the A record we show to your domain's DNS and press Check in the panel. This is part of the Growth and Pro plans. A subdomain (order.myshop.com) or the main domain (myshop.com) both work, and the https lock is set up for you. Only your landing pages open on that domain, never the panel.",
  },
  {
    q: "Can my team have their own logins?",
    a: "Yes, on the Growth and Pro plans. The owner can create separate logins for moderators, share out which orders each person handles, and get a report of how many calls and confirmations each person made. Moderators see only orders and the risk check, never the money or settings.",
  },
  {
    q: "How does it help my Facebook ads?",
    a: "Growth and Pro include Facebook CAPI: only orders that were actually delivered go to Facebook as Purchase, so Facebook looks for real buyers instead of people who place fake orders. On every plan, if you enter your ad spend you see sales and ROAS per campaign.",
  },
  {
    q: "I have several pages or shops. What then?",
    a: "On Pro you can keep several shops under one login and switch with a tap. Each shop's orders, money and settings stay separate.",
  },
] as const;

export const pilotBullets = [
  "সম্পূর্ণ সেটআপ (ওয়েবসাইট বা Facebook অর্ডার পেজ)",
  "৫-কুরিয়ার রেশিও ও স্মার্ট COD রুল",
  "অসম্পূর্ণ অর্ডার ফলো-আপ ড্যাশবোর্ড",
  "সাপ্তাহিক Telegram ROI রিপোর্ট",
] as const;

export const standardBullets = [
  "পাইলটের সব সুবিধা",
  "আনলিমিটেড অর্ডার ও লিড ট্র্যাকিং",
  "প্রায়োরিটি সাপোর্ট ও কাস্টম রুল টিউনিং",
  "ক্লায়েন্টের নিজস্ব SMS গেটওয়ে ইন্টিগ্রেশন",
] as const;

export const pilotBulletsEn = [
  "Full setup (website or Facebook order page)",
  "5-courier ratio and smart COD rules",
  "Abandoned order follow-up dashboard",
  "Weekly Telegram ROI report",
] as const;

export const standardBulletsEn = [
  "Everything in the pilot",
  "Unlimited order and lead tracking",
  "Priority support and custom rule tuning",
  "Integration with your own SMS gateway",
] as const;

export const pricingNoteEn =
  "SMS costs come from your own gateway, and your own team makes the hot-lead phone calls.";

export const pricingNote =
  "SMS খরচ ক্লায়েন্টের নিজস্ব গেটওয়ে থেকে এবং হট-লিড ফোন কল আপনার নিজের টিম থেকেই করবেন।";

export const calculatorDisclaimer =
  "এটি একটি আনুমানিক হিসাব — আপনার স্টোরের আসল রিটার্ন হার অনুযায়ী ফল ভিন্ন হতে পারে।";

export const calculatorDisclaimerEn =
  "This is an estimate. Results can differ with your store's real return rate.";

export function statusTone(status: LeadStatus): "pending" | "sent" | "rescued" {
  if (status === "উদ্ধার হয়েছে") return "rescued";
  if (status === "SMS পাঠানো হয়েছে") return "sent";
  return "pending";
}
