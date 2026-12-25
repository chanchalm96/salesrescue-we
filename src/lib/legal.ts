/**
 * Plain-language legal pages. Written to match what the product actually does today; update
 * them whenever a new data processor, payment method or retention rule is added.
 */
export type LegalText = { bn: string; en: string };
export type LegalSection = { heading: LegalText; body: LegalText[]; list?: LegalText[] };
export type LegalDoc = {
  slug: "privacy" | "terms" | "data-deletion";
  title: LegalText;
  summary: LegalText;
  updated: string;
  sections: LegalSection[];
};

const UPDATED = "2026-12-24";
/** Terms changed on Dec 21: grace period now says 2 days, as billing.ts does. */
const TERMS_UPDATED = "2026-12-21";

export const privacyPolicy: LegalDoc = {
  slug: "privacy",
  title: { bn: "প্রাইভেসি পলিসি", en: "Privacy Policy" },
  summary: {
    bn: "SalesRescue.com কোন তথ্য রাখে, কেন রাখে, কার সাথে শেয়ার করে আর আপনি কীভাবে তা মুছতে পারেন।",
    en: "What SalesRescue.com stores, why, who it is shared with, and how you can delete it.",
  },
  updated: UPDATED,
  sections: [
    {
      heading: { bn: "আমরা কারা", en: "Who we are" },
      body: [
        {
          bn: "SalesRescue.com বাংলাদেশের অনলাইন দোকানের জন্য একটি সফটওয়্যার। এটা অসম্পূর্ণ অর্ডার ফেরাতে, কুরিয়ার রিস্ক দেখতে আর ঝুঁকিপূর্ণ ক্যাশ-অন-ডেলিভারি অর্ডার কমাতে সাহায্য করে। এই পলিসিতে \"আমরা\" মানে SalesRescue.com, আর \"দোকান\" মানে যে ব্যবসা আমাদের সফটওয়্যার ব্যবহার করে।",
          en: "SalesRescue.com is software for Bangladeshi online shops. It helps recover unfinished orders, check courier risk and cut risky cash-on-delivery orders. In this policy \"we\" means SalesRescue.com and \"shop\" means a business that uses our software.",
        },
      ],
    },
    {
      heading: { bn: "কোন তথ্য রাখি", en: "What we store" },
      body: [{ bn: "আমরা শুধু সেবা চালাতে যা দরকার তা-ই রাখি:", en: "We keep only what the service needs:" }],
      list: [
        {
          bn: "দোকানের অ্যাকাউন্ট: দোকানের নাম, মালিকের নাম, ইমেইল, ফোন, ওয়েবসাইট আর পাসওয়ার্ড (পাসওয়ার্ড এনক্রিপ্ট করে রাখা হয়, আমরা পড়তে পারি না)।",
          en: "Shop accounts: shop name, owner name, email, phone, website and password (stored as a one-way hash we cannot read).",
        },
        {
          bn: "দোকানের কাস্টমারের অর্ডার তথ্য: নাম, মোবাইল নম্বর, ঠিকানা, জেলা, পণ্যের নাম আর কার্টের দাম। দোকানের চেকআউট পেজ বা অর্ডার লিংক থেকে এগুলো আসে।",
          en: "Order details of the shop's customers: name, mobile number, address, district, products and cart value. These come from the shop's checkout page or order link.",
        },
        {
          bn: "কুরিয়ার রিস্ক চেকের ফল: একটি নম্বরে আগে কতটা পার্সেল ডেলিভারি হয়েছে বা ফেরত এসেছে।",
          en: "Courier risk results: how many parcels to a number were delivered or returned before.",
        },
        {
          bn: "SMS, WhatsApp ফলো-আপ আর কল স্ট্যাটাসের রেকর্ড, যাতে দোকান দেখতে পারে কাকে কী পাঠানো হয়েছে।",
          en: "Records of SMS, WhatsApp follow-ups and call status, so the shop can see who was contacted.",
        },
        {
          bn: "Facebook Messenger (দোকান নিজের পেজ যুক্ত করলে): পেজের নাম ও আইডি, পেজের অ্যাক্সেস টোকেন (এনক্রিপ্ট করে রাখা), আর কাস্টমারের পাঠানো মেসেজের লেখা ও নাম। মেসেজের লেখা শুধু ফোন নম্বর, ঠিকানা আর পণ্য খুঁজে লিড বানাতে ব্যবহার হয়, ৪৮ ঘণ্টা পর আর রাখা হয় না।",
          en: "Facebook Messenger (if a shop connects its page): page name and ID, the page access token (stored encrypted), and the text and name in customer messages. Message text is used only to find the phone number, address and product to make a lead, and is not kept beyond 48 hours.",
        },
        {
          bn: "WhatsApp Business (দোকান নিজের নম্বর যুক্ত করলে): নম্বর, নম্বরের আইডি, অ্যাক্সেস টোকেন (এনক্রিপ্ট করে রাখা), আর কাস্টমারের পাঠানো মেসেজের লেখা ও নাম। Messenger-এর মতোই মেসেজের লেখা শুধু লিড বানাতে ব্যবহার হয়, ৪৮ ঘণ্টা পর আর রাখা হয় না।",
          en: "WhatsApp Business (if a shop connects its number): the number, its ID, the access token (stored encrypted), and the text and name in customer messages. As with Messenger, message text is used only to make a lead and is not kept beyond 48 hours.",
        },
        {
          bn: "টিম (দোকান মডারেটর যোগ করলে): মডারেটরের নাম, মোবাইল নম্বর, পাসওয়ার্ড (এনক্রিপ্ট করে, আসল পাসওয়ার্ড কেউ দেখতে পায় না), শেষ লগইনের সময়, আর কোন অর্ডার কাকে দেওয়া হয়েছে ও কে কল বা বুকিং করেছেন। মালিক মডারেটর সরালে তাঁর লগইন বন্ধ হয়ে যায়।",
          en: "Team (if a shop adds moderators): the moderator's name, mobile number, password (stored hashed; nobody can see the real one), last login time, and which orders were given to whom and who called or booked them. When the owner removes a moderator, their login stops working.",
        },
        {
          bn: "নোটিফিকেশন (দোকান চালু করলে): ফোন বা কম্পিউটারের ব্রাউজারের দেওয়া নোটিফিকেশন ঠিকানা আর তার এনক্রিপশন কী। এগুলো শুধু নতুন অর্ডারের খবর পাঠাতে ব্যবহার হয়, বন্ধ করলেই মুছে যায়।",
          en: "Notifications (if a shop turns them on): the notification address and encryption keys the phone or computer browser gives us. Used only to send new-order alerts, and deleted when turned off.",
        },
        {
          bn: "পেমেন্টের তথ্য: প্যাকেজ, মাস, টাকার অঙ্ক, bKash বা Nagad-এর TrxID আর পাঠানো নম্বর। কার্ড বা পিন আমরা কখনো নিই না।",
          en: "Payment details: plan, months, amount, bKash or Nagad TrxID and sender number. We never take card details or PINs.",
        },
        {
          bn: "নিরাপত্তার জন্য লগ: লগইন, পাসওয়ার্ড বদল আর অ্যাডমিনের কাজের সময় ও ডিভাইসের ধরন।",
          en: "Security logs: logins, password changes and admin actions, with time and device type.",
        },
      ],
    },
    {
      heading: { bn: "তথ্য কেন ব্যবহার করি", en: "Why we use it" },
      body: [
        {
          bn: "অসম্পূর্ণ অর্ডারের কাস্টমারকে দোকানের নামে SMS পাঠাতে, ফেক বা ঝুঁকিপূর্ণ অর্ডার চিনতে, দোকানকে রিপোর্ট দেখাতে, বিল নিতে আর সাপোর্ট দিতে। আমরা কোনো তথ্য বিক্রি করি না, আর বিজ্ঞাপনের জন্য ব্যবহার করি না।",
          en: "To send SMS to unfinished-order customers in the shop's name, spot fake or risky orders, show the shop its reports, bill for the service and give support. We never sell data or use it for advertising.",
        },
        {
          bn: "SalesRescue নেটওয়ার্ক: কোনো নম্বরে ঝুঁকি চেক করলে দোকান দেখে, SalesRescue-এর সব দোকান মিলিয়ে ঐ নম্বরে কতটা পার্সেল ডেলিভারি হয়েছে, কতটা ফেরত এসেছে, কতবার ফেক মার্ক হয়েছে আর কতগুলো দোকান ব্লক করেছে। শুধু মোট সংখ্যা দেখানো হয়; কোন দোকানের তথ্য, কাস্টমারের নাম, ঠিকানা বা অর্ডারের বিবরণ কখনো অন্য দোকানকে দেখানো হয় না। কোনো ক্রেতা ভুল রেকর্ডের অভিযোগ জানালে আমরা যাচাই করে ঠিক করে দিই।",
          en: "SalesRescue network: when a shop checks a number, it sees how many parcels to that number were delivered or returned across all SalesRescue shops, how often it was marked fake and how many shops blocked it. Only totals are shown; which shop, the customer's name, address or order details are never shown to another shop. If a buyer reports a wrong record, we check and correct it.",
        },
      ],
    },
    {
      heading: { bn: "কার সাথে শেয়ার হয়", en: "Who it is shared with" },
      body: [{ bn: "সেবা চালাতে কিছু তথ্য এই প্রতিষ্ঠানগুলোর কাছে যায়:", en: "To run the service, some data goes to these providers:" }],
      list: [
        { bn: "Neon: আমাদের ডাটাবেস (সিঙ্গাপুরের সার্ভারে)।", en: "Neon: our database (servers in Singapore)." },
        { bn: "Hostinger: ওয়েবসাইট আর সার্ভার হোস্টিং।", en: "Hostinger: website and server hosting." },
        {
          bn: "দোকানের বাছাই করা SMS কোম্পানি (যেমন BulkSMSBD বা GreenWeb): শুধু যে নম্বরে SMS যাবে আর মেসেজের লেখা।",
          en: "The SMS company the shop picks (such as BulkSMSBD or GreenWeb): only the number and the message text.",
        },
        { bn: "BD Courier: কুরিয়ার রিস্ক চেকের জন্য শুধু মোবাইল নম্বর।", en: "BD Courier: only the mobile number, for the courier risk check." },
        { bn: "proxycheck.io: দোকান VPN যাচাই চালু করলে, অর্ডার পেজে ক্রেতার IP ঠিকানা (শুধু VPN/প্রক্সি কিনা জানতে)।", en: "proxycheck.io: if a shop turns on the VPN check, the buyer's IP address on the order page (only to tell whether it is a VPN/proxy)." },
        { bn: "Telegram: দোকান চালু করলে শুধু সেই দোকানের সাপ্তাহিক সারাংশ।", en: "Telegram: only the shop's weekly summary, if the shop turns it on." },
        { bn: "Meta (Facebook ও WhatsApp): দোকান Messenger বা WhatsApp যুক্ত করলে, অটো-রিপ্লাই পাঠাতে আর কাস্টমারের নাম জানতে।", en: "Meta (Facebook and WhatsApp): if a shop connects Messenger or WhatsApp, to send the auto-reply and read the customer's name." },
        { bn: "Google বা ব্রাউজারের নোটিফিকেশন সার্ভিস: নোটিফিকেশন চালু থাকলে, এনক্রিপ্ট করা নতুন অর্ডারের খবর ফোনে পৌঁছাতে।", en: "Google or the browser's push service: if notifications are on, to deliver encrypted new-order alerts to the phone." },
      ],
    },
    {
      heading: { bn: "তথ্য কতদিন রাখি", en: "How long we keep it" },
      body: [
        {
          bn: "দোকানের অ্যাকাউন্ট চালু থাকা পর্যন্ত তথ্য থাকে। দোকান যেকোনো সময় ড্যাশবোর্ড থেকে নিজের লিড মুছতে পারে। অ্যাকাউন্ট মুছতে চাইলে আমরা ৩০ দিনের মধ্যে সব তথ্য মুছে দিই। আইনে রাখা বাধ্যতামূলক এমন পেমেন্টের রেকর্ড শুধু প্রয়োজনীয় সময় পর্যন্ত থাকে।",
          en: "Data stays while the shop's account is active. A shop can delete its own leads from the dashboard at any time. If an account is deleted, we erase its data within 30 days. Payment records the law requires us to keep are kept only as long as needed.",
        },
      ],
    },
    {
      heading: { bn: "নিরাপত্তা", en: "Security" },
      body: [
        {
          bn: "সব তথ্য HTTPS দিয়ে আসা-যাওয়া করে। প্রতিটা দোকান শুধু নিজের তথ্য দেখতে পায়। মূল অ্যাডমিন প্যানেলে 2-ধাপের যাচাই বাধ্যতামূলক, আর অ্যাডমিন কোনো দোকানের ড্যাশবোর্ডে ঢুকলে কারণসহ অডিট লগে লেখা থাকে।",
          en: "All data travels over HTTPS. Each shop sees only its own data. The main admin panel requires two-step verification, and every time an admin opens a shop's dashboard the reason is written to an audit log.",
        },
      ],
    },
    {
      heading: { bn: "দোকানের কাস্টমারদের জন্য", en: "For the shops' customers" },
      body: [
        {
          bn: "আপনি কোনো দোকানে অর্ডার করতে গিয়ে নম্বর দিলে সেই দোকান আপনার তথ্যের মালিক, আমরা শুধু তাদের হয়ে তথ্য রাখি। SMS বন্ধ করতে বা তথ্য মুছতে সেই দোকানকে বলুন, অথবা সরাসরি আমাদের লিখুন। আমরা দোকানকে জানিয়ে তথ্য মুছে দেব।",
          en: "If you gave your number while ordering from a shop, that shop owns your data and we only store it for them. To stop SMS or delete your data, ask the shop, or write to us directly and we will remove it after letting the shop know.",
        },
      ],
    },
    {
      heading: { bn: "যোগাযোগ", en: "Contact" },
      body: [
        {
          bn: "প্রাইভেসি নিয়ে যেকোনো প্রশ্নে support@salesrescue.com-এ ইমেইল করুন, অথবা WhatsApp করুন +88 01830 848339 নম্বরে। এই পলিসি বদলালে এই পেজে নতুন তারিখ দেওয়া থাকবে।",
          en: "For any privacy question, email support@salesrescue.com or WhatsApp +88 01830 848339. If this policy changes, the new date will be shown on this page.",
        },
      ],
    },
  ],
};

export const termsOfService: LegalDoc = {
  slug: "terms",
  title: { bn: "ব্যবহারের শর্তাবলি", en: "Terms of Service" },
  summary: {
    bn: "SalesRescue.com ব্যবহারের নিয়ম: ট্রায়াল, প্যাকেজ, পেমেন্ট, সীমা আর দায়িত্ব।",
    en: "The rules for using SalesRescue.com: trial, plans, payment, limits and responsibilities.",
  },
  updated: TERMS_UPDATED,
  sections: [
    {
      heading: { bn: "শর্ত মেনে নেওয়া", en: "Accepting these terms" },
      body: [
        {
          bn: "অ্যাকাউন্ট খুললে বা SalesRescue.com ব্যবহার করলে আপনি এই শর্তগুলো মেনে নিচ্ছেন। ব্যবসার পক্ষ থেকে অ্যাকাউন্ট খুললে আপনি নিশ্চিত করছেন যে সেই ব্যবসার হয়ে এটা করার অধিকার আপনার আছে।",
          en: "By creating an account or using SalesRescue.com you accept these terms. If you sign up for a business, you confirm you are allowed to act for it.",
        },
      ],
    },
    {
      heading: { bn: "ফ্রি ট্রায়াল", en: "Free trial" },
      body: [
        {
          bn: "নতুন দোকান সাইনআপ করলে ১৪ দিনের ফ্রি ট্রায়াল পায়, কার্ড বা আগাম টাকা ছাড়া। ট্রায়ালে সব ফিচার চালু থাকে, তবে লিড আর কুরিয়ার চেকের সীমা কম। একই মোবাইল নম্বর দিয়ে একবারই ট্রায়াল নেওয়া যায়।",
          en: "New shops get a 14-day free trial on sign-up, with no card or prepayment. All features are on during the trial, with lower lead and courier-check limits. One trial per mobile number.",
        },
      ],
    },
    {
      heading: { bn: "প্যাকেজ আর পেমেন্ট", en: "Plans and payment" },
      body: [
        {
          bn: "প্যাকেজের দাম মাসিক, টাকায়। এখন bKash বা Nagad-এ Send Money করে TrxID দিতে হয়, যাচাইয়ের পর প্যাকেজ চালু হয়। ১২ মাস একসাথে দিলে ১০ মাসের দাম লাগে। দাম বদলালে অন্তত ৭ দিন আগে জানানো হবে, আর আগেই দেওয়া মেয়াদ পর্যন্ত পুরনো দাম থাকবে।",
          en: "Plan prices are monthly, in taka. Payment is by bKash or Nagad Send Money with a TrxID; the plan starts once we check it. Paying 12 months at once costs 10. We give at least 7 days' notice before a price change, and prepaid time keeps the old price.",
        },
      ],
    },
    {
      heading: { bn: "মেয়াদ শেষ হলে", en: "When the plan runs out" },
      body: [
        {
          bn: "মেয়াদ শেষ হওয়ার পর ২ দিন সময় থাকে। এরপর SMS, রিস্ক চেক আর অ্যালার্ট বন্ধ হয়ে যায়, তবে আপনি লগইন করে পুরনো তথ্য দেখতে আর টাকা দিতে পারবেন। টাকা দিলেই আবার সব চালু হয়।",
          en: "After the plan ends there is a 2-day grace period. Then SMS, risk checks and alerts pause, but you can still log in, see your data and pay. Everything resumes as soon as you pay.",
        },
      ],
    },
    {
      heading: { bn: "রিফান্ড", en: "Refunds" },
      body: [
        {
          bn: "ট্রায়ালে আগে দেখে নেওয়ার সুযোগ থাকায় সাধারণত দেওয়া টাকা ফেরত হয় না। ভুল করে দুবার টাকা দিলে, বা আমাদের দিক থেকে সেবা টানা ৭২ ঘণ্টার বেশি বন্ধ থাকলে, যোগাযোগ করুন। আমরা টাকা ফেরত দেব বা মেয়াদ বাড়িয়ে দেব।",
          en: "Because the trial lets you try first, payments are normally not refunded. If you paid twice by mistake, or the service was down on our side for more than 72 hours in a row, contact us and we will refund or extend your plan.",
        },
      ],
    },
    {
      heading: { bn: "আপনার দায়িত্ব", en: "Your responsibilities" },
      list: [
        {
          bn: "কাস্টমারকে SMS বা WhatsApp পাঠানোর আগে নিশ্চিত হোন যে তারা আপনার দোকানে অর্ডার করতে গিয়ে নম্বর দিয়েছে। স্প্যাম বা বিরক্তিকর মেসেজ পাঠাবেন না।",
          en: "Only message customers who gave their number while ordering from your shop. Do not send spam or harassing messages.",
        },
        { bn: "আপনার পাসওয়ার্ড আর API কী গোপন রাখুন।", en: "Keep your password and API key secret." },
        {
          bn: "SMS কোম্পানি, কুরিয়ার API বা Telegram-এর নিজস্ব নিয়ম আর খরচ আপনার। SMS-এর টাকা SMS কোম্পানিকে আলাদা দিতে হয়।",
          en: "The rules and costs of your SMS company, courier API or Telegram are yours. SMS credit is paid to the SMS company separately.",
        },
        { bn: "বাংলাদেশের আইন মেনে ব্যবসা চালান।", en: "Run your business within Bangladeshi law." },
      ],
      body: [],
    },
    {
      heading: { bn: "রিস্ক স্কোর সম্পর্কে", en: "About risk scores" },
      body: [
        {
          bn: "কুরিয়ার রিস্ক স্কোর আর ফেক অর্ডার সতর্কতা আগের ডেলিভারির তথ্য থেকে আনুমানিক হিসাব। এগুলো ১০০% নির্ভুল নয়। শেষ সিদ্ধান্ত আপনার। কাউকে অপমান বা হয়রানি করতে এই তথ্য ব্যবহার করবেন না।",
          en: "Courier risk scores and fake-order warnings are estimates from past delivery data. They are not 100% accurate, and the final decision is yours. Do not use them to shame or harass anyone.",
        },
      ],
    },
    {
      heading: { bn: "অ্যাকাউন্ট বন্ধ করা", en: "Closing an account" },
      body: [
        {
          bn: "আপনি যেকোনো সময় অ্যাকাউন্ট বন্ধ করতে পারেন। স্প্যাম, প্রতারণা বা এই শর্ত ভাঙলে আমরা অ্যাকাউন্ট সাসপেন্ড করতে পারি। সাধারণত আগে জানিয়ে দেব।",
          en: "You can close your account at any time. We may suspend an account for spam, fraud or breaking these terms, normally after telling you first.",
        },
      ],
    },
    {
      heading: { bn: "দায়ের সীমা", en: "Limit of liability" },
      body: [
        {
          bn: "আমরা সেবা ভালো রাখতে চেষ্টা করি, তবে কোনো নির্দিষ্ট বিক্রি বা লাভের নিশ্চয়তা দিই না। আমাদের মোট দায় আপনার গত ৩ মাসে দেওয়া টাকার বেশি হবে না।",
          en: "We work hard to keep the service running, but we do not guarantee any particular sales or profit. Our total liability is limited to what you paid us in the last 3 months.",
        },
      ],
    },
    {
      heading: { bn: "আইন আর যোগাযোগ", en: "Law and contact" },
      body: [
        {
          bn: "এই শর্তাবলি বাংলাদেশের আইন অনুযায়ী চলবে। প্রশ্ন থাকলে support@salesrescue.com বা WhatsApp +88 01830 848339-এ যোগাযোগ করুন।",
          en: "These terms follow the laws of Bangladesh. For questions, contact support@salesrescue.com or WhatsApp +88 01830 848339.",
        },
      ],
    },
    {
      heading: { bn: "ঠিকানার তথ্যের উৎস", en: "Address data sources" },
      body: [
        {
          bn: "ঠিকানা সাজেস্ট করতে আমরা খোলা তথ্য ব্যবহার করি: বাংলাদেশ পরিসংখ্যান ব্যুরোর জিওকোড (UN OCHA COD-AB, CC BY-IGO), GeoNames (CC BY 4.0) আর nuhil/bangladesh-geocode (MIT)।",
          en: "Address suggestions use open data: Bangladesh Bureau of Statistics geocodes (UN OCHA COD-AB, CC BY-IGO), GeoNames (CC BY 4.0) and nuhil/bangladesh-geocode (MIT).",
        },
      ],
    },
  ],
};

export const dataDeletion: LegalDoc = {
  slug: "data-deletion",
  title: { bn: "তথ্য মুছে ফেলার নির্দেশনা", en: "Data Deletion Instructions" },
  summary: {
    bn: "দোকানের অ্যাকাউন্ট বা কাস্টমারের তথ্য কীভাবে মুছবেন।",
    en: "How to delete a shop account or a customer's data.",
  },
  updated: UPDATED,
  sections: [
    {
      heading: { bn: "দোকান নিজে যা মুছতে পারে", en: "What a shop can delete itself" },
      body: [
        {
          bn: "ড্যাশবোর্ডের \"লিড\" পেজে যেকোনো লিডের পাশে মুছে ফেলার বোতাম আছে। মুছলে সেই কাস্টমারের নাম, নম্বর, ঠিকানা আর অর্ডারের তথ্য সাথে সাথে মুছে যায়।",
          en: "On the dashboard's Leads page, every lead has a delete button. Deleting removes that customer's name, number, address and order details right away.",
        },
      ],
    },
    {
      heading: { bn: "পুরো দোকানের অ্যাকাউন্ট মুছতে", en: "To delete a whole shop account" },
      body: [{ bn: "অ্যাকাউন্টে দেওয়া ইমেইল বা ফোন নম্বর থেকে আমাদের লিখুন:", en: "Write to us from the email or phone on the account:" }],
      list: [
        { bn: "ইমেইল: support@salesrescue.com, বিষয়ে লিখুন \"Delete my account\"।", en: "Email: support@salesrescue.com with the subject \"Delete my account\"." },
        { bn: "অথবা WhatsApp: +88 01830 848339।", en: "Or WhatsApp: +88 01830 848339." },
        { bn: "অথবা ড্যাশবোর্ড বা অ্যাপের সেটিংস → \"অ্যাকাউন্ট মুছে ফেলা\" থেকে এক চাপে অনুরোধ পাঠান।", en: "Or send the request in one tap from Settings → \"Delete account\" in the dashboard or app." },
        { bn: "দোকানের নাম আর লগইন ইমেইল লিখুন।", en: "Include the shop name and login email." },
      ],
    },
    {
      heading: { bn: "কী মুছে যাবে", en: "What gets deleted" },
      body: [
        {
          bn: "দোকানের অ্যাকাউন্ট, সব লিড আর কাস্টমারের তথ্য, SMS আর কল স্ট্যাটাসের রেকর্ড, সেটিংস, API কী, SMS আর Telegram-এর কী। আমরা ৩০ দিনের মধ্যে মুছে দিয়ে আপনাকে জানাব।",
          en: "The shop account, all leads and customer details, SMS and call-status records, settings, the API key, and the SMS and Telegram keys. We erase them within 30 days and confirm to you.",
        },
        {
          bn: "আইনে রাখা বাধ্যতামূলক পেমেন্টের রেকর্ড (টাকার অঙ্ক, তারিখ, TrxID) শুধু প্রয়োজনীয় সময় পর্যন্ত থাকে, এর পর মুছে যায়।",
          en: "Payment records the law requires (amount, date, TrxID) are kept only as long as needed, then deleted.",
        },
      ],
    },
    {
      heading: { bn: "আপনি যদি কোনো দোকানের কাস্টমার হন", en: "If you are a shop's customer" },
      body: [
        {
          bn: "SalesRescue ব্যবহার করে এমন কোনো দোকানে অর্ডার করতে গিয়ে নম্বর দিলে, তথ্য মুছতে সেই দোকানকে বলুন। চাইলে সরাসরি আমাদেরও লিখতে পারেন: আপনার মোবাইল নম্বর আর দোকানের নাম দিন। আমরা দোকানকে জানিয়ে ৩০ দিনের মধ্যে আপনার তথ্য মুছে দেব, আর সেই নম্বরে আর SMS যাবে না।",
          en: "If you gave your number while ordering from a shop that uses SalesRescue, ask that shop to delete it. You can also write to us directly with your mobile number and the shop's name. We will let the shop know, delete your data within 30 days, and stop SMS to that number.",
        },
      ],
    },
  ],
};

export const legalDocs = { privacy: privacyPolicy, terms: termsOfService, "data-deletion": dataDeletion } as const;
