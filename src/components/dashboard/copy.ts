import type { DashboardLocale } from "@/lib/locale-format";
import { toBanglaDigits } from "@/lib/locale-format";

export type DashboardCopy = {
  themeGroup: string;
  languageGroup: string;
  dark: string;
  light: string;
  nav: string;
  groups: { home: string; recovery: string; system: string };
  tabs: { overview: string; leads: string; risk: string; campaigns: string; money: string; stock: string; landing: string; connections: string; team: string; tutorials: string; settings: string; billing: string };
  pages: {
    overview: { title: string; subtitle: string };
    leads: { title: string; subtitle: string };
    risk: { title: string; subtitle: string };
    campaigns: { title: string; subtitle: string };
    money: { title: string; subtitle: string };
    connections: { title: string; subtitle: string };
    team: { title: string; subtitle: string };
    tutorials: { title: string; subtitle: string };
    stock: { title: string; subtitle: string };
    landing: { title: string; subtitle: string };
    settings: { title: string; subtitle: string };
    billing: { title: string; subtitle: string };
  };
  logout: string;
  loggingOut: string;
  facebookOrder: string;
  homepage: string;
  crumbHome: string;
  newLead: string;
  openPreview: string;
  connectionHub: string;
  platforms: { woocommerce: string; shopify: string; custom: string; facebook: string };
  weekdays: [string, string, string, string, string, string, string];
  support: {
    menu: string;
    title: string;
    body: string;
    whatsapp: string;
    whatsappHint: string;
    message: string;
    phone: string;
    phoneHint: string;
    call: string;
    email: string;
    hours: string;
    close: string;
  };
  courierPlan: {
    byok: string;
    builtin: (left: string) => string;
    none: string;
    byokHelp: string;
    builtinHelp: string;
    noneHelp: string;
    keyHint: string;
    keyPlaceholder: string;
    builtinOption: string;
    ownOption: string;
    ownPending: string;
  };
  overview: {
    loading: string;
    loadFail: string;
    incomplete: string;
    incompleteNote: string;
    recovered: string;
    recoveredNote: string;
    risk: string;
    riskNote: string;
    savings: string;
    savingsNote: (count: string, cost: string) => string;
    totals: (leads: string, value: string) => string;
    health: string;
    cod: string;
    facebook: string;
    courier: string;
    sms: string;
    telegram: string;
    payment: string;
    activity: string;
    activityHint: string;
    activityAria: string;
    barTip: (day: string, date: string, count: string) => string;
    activityEmpty: string;
    guard: string;
    guardCod: string;
    on: string;
    off: string;
    guardCourier: string;
    live: string;
    unverified: string;
    guardSms: string;
    set: string;
    notSet: string;
    guardTelegram: string;
    guardNote: string;
    guardCta: string;
    funnel: string;
    last30: string;
    funnelTotal: string;
    funnelContact: string;
    funnelRecovered: string;
    funnelOrdered: string;
    blocked: string;
    heat: string;
    heatHint: string;
    heatEmpty: string;
    heatNone: string;
    heatLow: string;
    heatMid: string;
    heatHigh: string;
    heatTip: (day: string, slot: string, count: string) => string;
    setupTitle: string;
    setupBody: string;
    setup1: string;
    setup2: string;
    setup3: string;
  };
  leads: {
    all: string;
    incomplete: string;
    recovered: string;
    ordered: string;
    blocked: string;
    filterAria: string;
    sendSms: string;
    sending: string;
    smsResult: (sent: string, failed: string, skipped: string) => string;
    searchLabel: string;
    search: string;
    loading: string;
    loadFail: string;
    updateFail: string;
    smsFail: string;
    emptyTitle: string;
    emptyBody: string;
    noName: string;
    noPhone: string;
    noProduct: string;
    inside: string;
    outside: string;
    unknownSource: string;
    advance: string;
    smsSent: string;
    call: string;
    whatsapp: string;
    markRecovered: string;
    markOrdered: string;
    blacklist: string;
    unverified: string;
    ratio: (value: string) => string;
    history: (value: string) => string;
    sources: { manual: string; paste: string; messenger: string; whatsapp: string; woocommerce: string; shopify: string; snippet: string; facebook: string; order: string; webhook: string; test: string; landing: string; extension: string };
    testBadge: string;
    deleteTest: string;
    deleting: string;
    manualTitle: string;
    manualBody: string;
    close: string;
    name: string;
    phone: string;
    phonePh: string;
    product: string;
    price: string;
    add: string;
    saving: string;
    saveFail: string;
  };
  risk: {
    title: string;
    body: string;
    phone: string;
    phonePh: string;
    area: string;
    inside: string;
    outside: string;
    check: string;
    checking: string;
    checkFail: string;
    cod: string;
    blockedTitle: string;
    blockedDetail: string;
    partialTitle: string;
    partialDetail: string;
    advanceBoth: (dhaka: string, outside: string) => string;
    fullTitle: string;
    fullDetail: string;
    ratio: string;
    none: string;
    advance: string;
    total: string;
    delivered: string;
    cancelled: string;
    duplicate: string;
    store: string;
    listTitle: string;
    listBody: string;
    reason: string;
    reasonPh: string;
    add: string;
    willAdd: string;
    needPhone: string;
    empty: string;
    noReason: string;
    remove: string;
    listFail: string;
    addFail: string;
    removeFail: string;
    gaugeIdle: string;
    gaugeUnverified: string;
    gaugeBlocked: string;
    gaugeTrust: string;
    gaugeHistory: string;
    gaugeAriaScore: (value: string) => string;
    gaugeAriaBlocked: string;
    gaugeAriaUnverified: string;
    gaugeAriaIdle: string;
    reportsTitle: string;
  };
  connections: {
    step: (index: string) => string;
    snippetTitle: string;
    snippetBody: string;
    orderTitle: string;
    orderBody: string;
    hookTitle: string;
    hookBody: string;
    preview: string;
    copy: string;
    copied: string;
    copyFail: string;
    copyHint: string;
    loading: string;
    show: string;
    hide: string;
    keyCaption: string;
    regenerate: string;
    rotateWarn: string;
    rotateConfirm: string;
    rotateCancel: string;
    rotating: string;
    rotated: string;
    rotateFail: string;
    testTitle: string;
    testBody: (phone: string) => string;
    testAction: string;
    testing: string;
    testPass: string;
    testBlocked: string;
    testFail: string;
    viewLeads: string;
    deleteTest: string;
    deleted: string;
    deleteFail: string;
  };
  settings: {
    loading: string;
    loadFail: string;
    saved: string;
    saveFail: string;
    testSent: string;
    testFail: string;
    sending: string;
    test: string;
    save: string;
    saving: string;
    profileTitle: string;
    profileSub: string;
    storeName: string;
    ownerName: string;
    phone: string;
    email: string;
    platform: string;
    returnCost: string;
    codTitle: string;
    codSub: string;
    codOn: string;
    threshold: string;
    dhakaAdvance: string;
    outsideAdvance: string;
    bkash: string;
    nagad: string;
    courierTitle: string;
    courierSub: string;
    provider: string;
    manual: string;
    apiKey: string;
    smsTitle: string;
    smsSub: string;
    smsNone: string;
    smsCustom: string;
    smsDelay: string;
    smsKey: string;
    smsSender: string;
    smsTemplate: string;
    smsTokens: string;
    tgTitle: string;
    tgSub: string;
    tgToken: string;
    tgChat: string;
  };
};

const errorEn: Record<string, string> = {
  "এই অংশটা শুধু দোকানের মালিক দেখতে পারেন।": "Only the shop owner can see this part.",
  "অর্ডার মুছতে পারেন শুধু দোকানের মালিক।": "Only the shop owner can delete orders.",
  "এই নম্বরে আগেই একজন মডারেটর আছেন।": "There is already a moderator with this number.",
  "পণ্যের নাম লিখুন।": "Enter the product name.",
  "সর্বোচ্চ ৩০০টা পণ্য রাখা যায়।": "You can keep up to 300 products.",
  "এই নামে পণ্য আগেই আছে।": "A product with this name already exists.",
  "সংখ্যাটা ঠিক করে লিখুন।": "Please enter a valid number.",
  "পণ্যটা পাওয়া যায়নি।": "Product not found.",
  "এই মডারেটর এখন টিমে নেই বা বন্ধ আছেন।": "This moderator is no longer on the team or is turned off.",
  "এটা দোকানের মালিকের নম্বর। মডারেটরের নিজের নম্বর দিন।": "This is the shop owner's number. Use the moderator's own number.",
  "মডারেটর পাওয়া যায়নি।": "Moderator not found.",
  "মডারেটর সঠিক নয়।": "That moderator isn't valid.",
  "পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের দিন।": "Use a password of at least 6 characters.",
  "পাসওয়ার্ড বেশি লম্বা।": "The password is too long.",
  "সর্বোচ্চ ২০ জন মডারেটর রাখা যায়।": "You can have at most 20 moderators.",
  "এই WhatsApp নম্বর অন্য একটা দোকানে চালু আছে। সেখান থেকে বন্ধ করে আবার চেষ্টা করুন।": "This WhatsApp number is on in another shop. Turn it off there and try again.",
  "WhatsApp সংযোগ এখনো চালু হয়নি।": "WhatsApp isn't switched on yet.",
  "WhatsApp থেকে পুরো তথ্য আসেনি। আবার চেষ্টা করুন।": "WhatsApp didn't send all the details. Please try again.",
  "WhatsApp নম্বরটি যুক্ত করা গেল না। একটু পরে আবার চেষ্টা করুন।": "Couldn't connect the WhatsApp number. Please try again in a bit.",
  "নম্বরটি পাওয়া যায়নি। আবার যুক্ত করুন।": "Number not found. Please connect it again.",
  "ছবিটা JPG বা PNG হতে হবে।": "The picture must be JPG or PNG.",
  "ছবিটা খালি।": "The picture is empty.",
  "ছবিটা অনেক বড়। ছোট ছবি দিন।": "The picture is too big. Use a smaller one.",
  "ছবি দিন।": "Add a picture.",
  "এই লিড আগেই কুরিয়ারে পাঠানো বলে চিহ্ন দেওয়া আছে।": "This lead is marked as already sent to the courier.",
  "আপনার সাইটে এই অর্ডার আগেই কুরিয়ারে পাঠানো দেখাচ্ছে।": "Your site shows this order as already sent to the courier.",
  "হিসাব মেলানোর মতো কোনো পার্সেল নেই। ডেলিভারি বা ফেরত হলে এখানে আসবে।": "No parcels to settle yet. Delivered or returned parcels show up here.",
  "শুধু সবশেষ হিসাবটা ২৪ ঘণ্টার মধ্যে বাতিল করা যায়।": "Only the latest payout can be undone, within 24 hours.",
  "হিসাবটি পাওয়া যায়নি।": "Payout not found.",

  "টেলিগ্রাম টোকেন গ্রহণ করেনি।": "Telegram didn't accept the token.",
  "টেলিগ্রাম বট টোকেনটি সঠিক ফরম্যাটে নেই।": "The Telegram bot token isn't in the right format.",
  "টেলিগ্রামের সাথে যোগাযোগ করা যায়নি। একটু পরে আবার চেষ্টা করুন।": "Couldn't reach Telegram. Try again in a moment.",
  "টেলিগ্রাম থেকে চ্যাট আনা যায়নি।": "Couldn't fetch chats from Telegram.",
  "এই বটে অন্য কোনো সার্ভিসের webhook চালু আছে। নতুন একটা বট বানিয়ে নিন।": "This bot has another service's webhook turned on. Create a new bot.",
  "খুব ঝুঁকির অর্ডারের নিয়ম সঠিক নয়।": "The rule for very risky orders isn't valid.",
  "Carrybee-র সার্ভারে পৌঁছানো যায়নি। একটু পরে আবার চেষ্টা করুন।": "Couldn't reach Carrybee. Please try again shortly.",
  "Carrybee আপনার Client ID, Client Secret বা Client Context গ্রহণ করেনি। কানেকশন হাবে আবার বসান।": "Carrybee didn't accept your Client ID, Client Secret or Client Context. Enter them again in the connections hub.",
  "Carrybee-র কোন স্টোর থেকে পাঠাবেন সেটা কানেকশন হাবে বাছাই করুন।": "Choose the Carrybee store to send from in the connections hub.",
  "Carrybee অর্ডার নিয়েছে কিনা বোঝা যায়নি। Carrybee প্যানেলে একবার দেখে নিন।": "Couldn't tell whether Carrybee took the order. Please check the Carrybee panel.",
  "Carrybee অ্যাকাউন্টে কোনো চালু স্টোর নেই। আগে Carrybee প্যানেলে একটা স্টোর বানান।": "Your Carrybee account has no active store. Create one in the Carrybee panel first.",
  "এই স্টোরটা Carrybee-তে চালু নেই।": "This store isn't active in Carrybee.",
  "Pathao বা Carrybee যুক্ত নেই।": "Neither Pathao nor Carrybee is connected.",
  "Carrybee-র Client ID, Client Secret আর Client Context তিনটাই দিন।": "Enter Carrybee's Client ID, Client Secret and Client Context.",
  "Carrybee-র স্টোর আনা যায়নি।": "Couldn't load your Carrybee stores.",
  "বিকল্প নম্বরটা ঠিক নেই। ১১ সংখ্যার মোবাইল নম্বর দিন, অথবা খালি রাখুন।": "The second number isn't valid. Enter an 11-digit mobile number, or leave it empty.",
  "রাইডার ডাকা এখন শুধু Steadfast-এর জন্য। কানেকশন হাবে Steadfast যুক্ত করুন।": "Calling a rider works with Steadfast only for now. Connect Steadfast in the Connection hub.",
  "পিকআপের পুরো ঠিকানা দিন (বাসা/দোকান, রাস্তা, এলাকা)।": "Enter the full pickup address (house/shop, road, area).",
  "রাইডার যে নম্বরে কল দেবে, সেটা ঠিক নেই। ১১ সংখ্যার মোবাইল নম্বর দিন।": "The number for the rider isn't valid. Enter an 11-digit mobile number.",
  "থানা বাছাই করুন।": "Choose a police station.",
  "এই ঠিকানায় আগের রাইডার রিকোয়েস্ট এখনো চালু আছে, রাইডার আসবে। নতুন করে ডাকার দরকার নেই।": "A rider request for this address is still open, so a rider is on the way. No need to call again.",
  "আগে পিকআপের ঠিকানা, থানা আর ফোন নম্বর সেভ করুন।": "Save the pickup address, police station and phone number first.",
  "Steadfast এখন পিকআপ ঠিকানার আইডি চায়। \"বদলান\" চেপে Steadfast প্যানেলের পিকআপ ঠিকানার আইডি নম্বরটা বসিয়ে সেভ করুন।": "Steadfast now needs the pickup address ID. Tap \"Change\", enter the pickup address ID from your Steadfast panel and save.",
  "এইমাত্র রাইডার ডাকা হয়েছে। এক মিনিট পরে আবার চেষ্টা করুন।": "A rider was just called. Try again in a minute.",
  "আজ একবার রাইডার ডাকা হয়েছে। আবার ডাকলে আরেকজন রাইডার আসতে পারে।": "A rider was already called today. Calling again may bring a second rider.",
  "কয়টা পার্সেল, সংখ্যাটা দিন (১–৫০০)।": "Enter how many parcels (1–500).",
  "থানার তালিকা আনা যায়নি।": "Couldn't load the police stations.",
  "রাইডার ডাকা যায়নি।": "Couldn't call a rider.",
  "খরচের তারিখ ঠিক নেই।": "The expense date isn't valid.",
  "ভবিষ্যতের বা অনেক পুরনো তারিখে খরচ লেখা যায় না।": "Expenses can't be dated in the future or too far back.",
  "খরচের টাকার পরিমাণ দিন।": "Enter the expense amount.",
  "খরচটি পাওয়া যায়নি।": "That expense wasn't found.",
  "কনসাইনমেন্ট আইডিটা ঠিক নেই। কুরিয়ারের অ্যাপে যেভাবে আছে, সেভাবে লিখুন।": "That consignment ID isn't valid. Type it exactly as the courier's app shows it.",
  "এই কনসাইনমেন্ট আইডি আরেকটা লিডে আগেই বসানো আছে।": "This consignment ID is already on another lead.",
  "চার্জের পরিমাণ ঠিক নেই।": "The charge amount isn't valid.",
  "পার্সেল বুক হওয়ার পরে চার্জ লেখা যায়।": "The charge can be set once a parcel is booked.",
  "সাপ্লায়ারের দামটা ঠিক নেই।": "The supplier price isn't valid.",
  "কুরিয়ার অ্যাকাউন্ট যুক্ত নেই। কানেকশন হাবে Steadfast-এর API Key বসান।": "No courier account is connected. Add your Steadfast API Key in the connections hub.",
  "এই লিড আগেই কুরিয়ারে পাঠানো হয়েছে।": "This lead was already sent to the courier.",
  "ব্লক করা লিড কুরিয়ারে পাঠানো যায় না।": "A blocked lead can't be sent to the courier.",
  "লিডে পুরো ঠিকানা নেই। আগে ঠিকানা বসান।": "The lead has no full address. Add the address first.",
  "সঠিক ১১ সংখ্যার মোবাইল নম্বর দিন।": "Enter a valid 11-digit mobile number.",
  "পুরো ঠিকানা দিন (এলাকা, থানা, জেলা)।": "Enter the full address (area, thana, district).",
  "COD টাকার পরিমাণ ঠিক নেই।": "The COD amount isn't valid.",
  "এই লিড এখন কুরিয়ারে পাঠানো হচ্ছে। একটু পর রিফ্রেশ করুন।": "This lead is being sent to the courier right now. Refresh in a moment.",
  "Steadfast-এর সার্ভারে পৌঁছানো যায়নি। একটু পরে আবার চেষ্টা করুন।": "Couldn't reach Steadfast. Try again in a moment.",
  "Steadfast আপনার API Key বা Secret Key গ্রহণ করেনি। কানেকশন হাবে আবার বসান।": "Steadfast didn't accept your API Key or Secret Key. Enter them again in the connections hub.",
  "Steadfast অর্ডার নিয়েছে কিনা বোঝা যায়নি। Steadfast প্যানেলে একবার দেখে নিন।": "Couldn't tell whether Steadfast took the order. Check your Steadfast panel.",
  "Steadfast-এর API Key আর Secret Key দুটোই দিন।": "Enter both the Steadfast API Key and Secret Key.",
  "কুরিয়ার অ্যাকাউন্ট যুক্ত নেই। কানেকশন হাবে Steadfast, Pathao বা Carrybee যুক্ত করুন।": "No courier account is connected. Connect Steadfast, Pathao or Carrybee in the connections hub.",
  "Pathao-র সার্ভারে পৌঁছানো যায়নি। একটু পরে আবার চেষ্টা করুন।": "Couldn't reach Pathao. Please try again in a little while.",
  "Pathao আপনার Client ID, Client Secret, ইমেইল বা পাসওয়ার্ড গ্রহণ করেনি। কানেকশন হাবে আবার বসান।": "Pathao didn't accept your Client ID, Client Secret, email or password. Enter them again in the connections hub.",
  "Pathao আপনার অ্যাকাউন্টের অনুমতি দেয়নি। কানেকশন হাবে আবার যুক্ত করুন।": "Pathao refused access to your account. Connect it again in the connections hub.",
  "Pathao-র কোন স্টোর থেকে পাঠাবেন সেটা কানেকশন হাবে বাছাই করুন।": "Choose which Pathao store to send from in the connections hub.",
  "Pathao অর্ডার নিয়েছে কিনা বোঝা যায়নি। Pathao প্যানেলে একবার দেখে নিন।": "Couldn't tell whether Pathao took the order. Please check your Pathao panel.",
  "Pathao অ্যাকাউন্টে কোনো চালু স্টোর নেই। আগে Pathao প্যানেলে একটা স্টোর বানান।": "Your Pathao account has no active store. Create one in your Pathao panel first.",
  "Pathao যুক্ত নেই।": "Pathao isn't connected.",
  "এই স্টোরটা Pathao-তে চালু নেই।": "This store isn't active in Pathao.",
  "একটা স্টোর বাছাই করুন।": "Choose a store.",
  "Pathao-র Client ID, Client Secret, লগইন ইমেইল আর পাসওয়ার্ড চারটাই দিন।": "Enter all four: Pathao Client ID, Client Secret, login email and password.",
  "Pathao-র স্টোর আনা যায়নি।": "Couldn't load your Pathao stores.",
  "তালিকা আনা যায়নি।": "Couldn't load the list.",
  "কুরিয়ারে পাঠানো যায়নি।": "Couldn't send to the courier.",
  "ব্যালান্স আনা যায়নি।": "Couldn't load the balance.",
  "কলের অবস্থা সঠিক নয়।": "That call status isn't valid.",
  "WhatsApp টেমপ্লেট সঠিক নয়।": "Those WhatsApp templates aren't valid.",
  "রিভিউ পেজের পূর্ণ লিংক দিন (https://...)।": "Enter the full review page link (https://...).",
  "এই ওয়েবসাইট থেকে লিড নেওয়ার অনুমতি নেই।": "Leads from this website are not allowed.",
  "অনেক বেশি অনুরোধ। কিছুক্ষণ পরে আবার চেষ্টা করুন।": "Too many requests. Please try again shortly.",
  "আগে সেটিংসে SMS কোম্পানি আর API কী সেট করুন।": "Set your SMS company and API key in Settings first.",
  "মেসেজ লিখুন।": "Write a message.",
  "আগে সেটিংসে রিভিউ লিংক দিন।": "Add your review link in Settings first.",
  "মেসেজে {link} রাখুন, সেখানে রিভিউ লিংক বসবে।": "Keep {link} in the message; the review link goes there.",
  "২৪ ঘণ্টায় সর্বোচ্চ ৩টি ক্যাম্পেইন পাঠানো যায়। কাল আবার চেষ্টা করুন।": "You can send at most 3 campaigns in 24 hours. Try again tomorrow.",
  "এই সময়ের মধ্যে পাঠানোর মতো কোনো কাস্টমার নেই।": "There are no customers to send to in this period.",
  "ক্যাম্পেইনের ধরন সঠিক নয়।": "That campaign type isn't valid.",
  "ক্যাম্পেইন লোড করা যায়নি।": "Couldn't load campaigns.",
  "পাঠানো যায়নি।": "Couldn't send.",
  "প্রোমো কোডটি সঠিক নয় বা মেয়াদ শেষ।": "That promo code isn't valid or has expired.",
  "কোড অন্তত ৩ অক্ষরের দিন।": "Use at least 3 characters for the code.",
  "ছাড় ১ থেকে ১০০%-এর মধ্যে দিন।": "Set a discount between 1 and 100%.",
  "এই কোড আগেই আছে।": "That code already exists.",
  "কতবার ব্যবহার করা যাবে, সঠিক সংখ্যা দিন।": "Enter a valid number of uses.",
  "মেয়াদের তারিখ সঠিক নয়।": "That end date isn't valid.",
  "কোড পাওয়া যায়নি।": "Code not found.",
  "ঘোষণার বাংলা লেখা দিন।": "Write the Bangla text for the notice.",
  "অনুরোধ পাঠানো যায়নি।": "Couldn't send the request.",
  "অনুরোধ এখন সেভ করা যাচ্ছে না।": "The request can't be saved right now.",
  "আজ অনেকবার অনুরোধ পাঠানো হয়েছে। সরাসরি WhatsApp-এ লিখুন।": "Too many requests today. Please message us on WhatsApp.",
  "নাম লিখুন।": "Enter your name.",
  "স্টোর বা পেজের লিংক দিন।": "Enter your store or page link.",
  "দৈনিক অর্ডার সংখ্যা দিন।": "Enter your daily order count.",
  "bKash/Nagad এর সঠিক TrxID দিন।": "Enter a valid bKash/Nagad TrxID.",
  "দুঃখিত, এই নম্বরে এই মুহূর্তে অর্ডার নেওয়া যাচ্ছে না। অন্য নম্বর দিয়ে চেষ্টা করুন।": "Sorry, orders can't be taken from this number right now. Please try another number.",
  "দুঃখিত, এই নম্বরে অনলাইনে অর্ডার নেওয়া যাচ্ছে না। অর্ডার করতে আমাদের সাথে সরাসরি যোগাযোগ করুন।": "Sorry, we can't take an online order from this number. Please contact us directly to order.",
  "ঝুঁকিপূর্ণ অর্ডার: কনফার্ম করতে ৳৭০ (ঢাকা) বা ৳১৩০ (ঢাকার বাইরে) bKash/Nagad ডেলিভারি চার্জ অগ্রিম প্রয়োজন": "Risky order: a ৳70 (Dhaka) or ৳130 (outside Dhaka) bKash/Nagad delivery advance is needed to confirm",
  "রিস্ক চেক করা যায়নি।": "Couldn't run the risk check.",
  "অর্ডার সেভ করা যায়নি।": "Couldn't save the order.",
  "অ্যাকাউন্ট তৈরি করা যায়নি।": "Couldn't create the account.",
  "লগইন করা যায়নি।": "Couldn't log in.",
  "অর্ডার সেভ হয়েছে। স্টোর শীঘ্রই যোগাযোগ করবে।": "Order saved. The store will contact you soon.",
  "স্টোর ঠিকানা তৈরি করা যায়নি।": "Couldn't create the store address.",
  "সঠিক ইমেইল দিন।": "Enter a valid email.",
  "পাসওয়ার্ড অন্তত ৮ অক্ষরের হতে হবে।": "Password must be at least 8 characters.",
  "পণ্যের নাম দিন।": "Enter the product name.",
  "পণ্যের দাম দিন।": "Enter the product price.",
  "ঠিকানা দিন।": "Enter your address.",
  "এই স্টোরের অর্ডার পেজ পাওয়া যায়নি।": "This store's order page was not found.",
  "এই ইমেইলে আগেই অ্যাকাউন্ট আছে। লগইন করুন।": "An account with this email already exists. Please log in.",
  "বর্তমান পাসওয়ার্ড সঠিক নয়।": "Your current password is wrong.",
  "নতুন পাসওয়ার্ড আগেরটার চেয়ে আলাদা দিন।": "Choose a new password different from the old one.",
  "Super Admin হিসেবে দেখার সময় পাসওয়ার্ড বদলানো যায় না।": "You can't change the password while viewing as Super Admin.",
  "ইমেইল বা পাসওয়ার্ড সঠিক নয়।": "Incorrect email or password.",
  "সঠিক ইমেইল বা মোবাইল নম্বর দিন।": "Enter a valid email or mobile number.",
  "ইমেইল বা মোবাইল নম্বর দিন।": "Enter your email or mobile number.",
  "এই মুহূর্তে ইমেইলে কোড পাঠানো যাচ্ছে না। মোবাইল নম্বর দিয়ে চেষ্টা করুন বা সাপোর্টে যোগাযোগ করুন।": "Codes can't be sent by email right now. Try your mobile number or contact support.",
  "এই মুহূর্তে SMS-এ কোড পাঠানো যাচ্ছে না। ইমেইল দিয়ে চেষ্টা করুন বা সাপোর্টে যোগাযোগ করুন।": "Codes can't be sent by SMS right now. Try your email or contact support.",
  "আজ অনেকবার চেষ্টা হয়েছে। কিছুক্ষণ পরে আবার চেষ্টা করুন।": "Too many tries today. Please try again later.",
  "অনেকবার কোড চাওয়া হয়েছে। এক ঘণ্টা পরে আবার চেষ্টা করুন।": "Too many codes requested. Try again in an hour.",
  "কোড পাঠানো যায়নি। একটু পরে আবার চেষ্টা করুন।": "Couldn't send the code. Please try again shortly.",
  "কোড সঠিক নয় বা মেয়াদ শেষ। নতুন কোড চেয়ে নিন।": "The code is wrong or has expired. Ask for a new one.",
  "আপনার নম্বরে একটি ৬ সংখ্যার কোড পাঠানো হয়েছে। কোডটি দিয়ে অর্ডার নিশ্চিত করুন।": "We sent a 6-digit code to your number. Enter it to confirm the order.",
  "কোড একটু আগেই পাঠানো হয়েছে। SMS দেখে কোডটি দিন।": "A code was sent a moment ago. Check your SMS and enter it.",
  "কোডের মেয়াদ শেষ। নতুন কোড চেয়ে নিন।": "The code has expired. Ask for a new one.",
  "কোড মেলেনি। SMS-এ আসা ৬ সংখ্যার কোডটি আবার দেখে দিন।": "That code doesn't match. Check the 6-digit code in the SMS.",
  "অনেকবার কোড চাওয়া হয়েছে। দোকানে সরাসরি ফোন করে অর্ডার দিন।": "Too many codes requested. Please call the shop to order.",
  "অনেকবার ভুল কোড দেওয়া হয়েছে। নতুন কোড চেয়ে নিন।": "Too many wrong codes. Ask for a new one.",
  "কোড সঠিক নয়। আবার দেখে লিখুন।": "That code isn't right. Check it and try again.",
  "কোড আর নতুন পাসওয়ার্ড দিন।": "Enter the code and a new password.",
  "কোড পাঠানো যায়নি।": "Couldn't send the code.",
  "পাসওয়ার্ড বদলানো যায়নি।": "Couldn't change the password.",
  "কোনো সঠিক মোবাইল নম্বর পাওয়া যায়নি। প্রতি লাইনে একজন কাস্টমারের নাম আর নম্বর দিন।": "No valid mobile number found. Put one customer's name and number on each line.",
  "একবারে সর্বোচ্চ ৫০০০ জন যোগ করা যায়। তালিকা ভাগ করে কয়েকবারে দিন।": "Up to 5000 people at a time. Split the list and add it in parts.",
  "সর্বোচ্চ ২০০০০ জন পুরনো কাস্টমার রাখা যায়।": "You can keep up to 20000 past customers.",
  "কাস্টমারের তালিকা দিন।": "Paste your customer list.",
  "সঠিক মোবাইল নম্বর দিন।": "Enter a valid mobile number.",
  "সরানো যায়নি।": "Couldn't remove them.",
  "মোছা যায়নি।": "Couldn't remove them.",
  "ইমেইল/মোবাইল নম্বর বা পাসওয়ার্ড সঠিক নয়।": "Incorrect email/mobile number or password.",
  "ইমেইল/মোবাইল নম্বর ও পাসওয়ার্ড দিন।": "Enter your email or mobile number and password.",
  "ইমেইল ও পাসওয়ার্ড দিন।": "Enter your email and password.",
  "অ্যাকাউন্ট তৈরি হয়েছে, কিন্তু স্টোর পড়া যায়নি।": "Account created, but the store could not be loaded.",
  "অনুরোধটি সম্পন্ন হয়নি।": "The request could not be completed.",
  "অনুরোধের ডেটা পড়া যায়নি।": "The request data could not be read.",
  "ডেটা লোড করা যায়নি।": "Couldn't load data.",
  "লিড লোড করা যায়নি।": "Couldn't load leads.",
  "আপডেট করা যায়নি।": "Couldn't update.",
  "সমস্যাটা এক লাইনে লিখুন।": "Describe the problem in one line.",
  "কী হয়েছে একটু বিস্তারিত লিখুন।": "Please add a few more details.",
  "আজ অনেক রিপোর্ট পাঠানো হয়েছে। জরুরি হলে WhatsApp-এ লিখুন।": "Too many reports today. For anything urgent, message us on WhatsApp.",
  "রিপোর্ট পাওয়া যায়নি।": "Report not found.",
  "অবস্থা সঠিক নয়।": "Invalid status.",
  "কিছু বদলানো হয়নি।": "Nothing changed.",
  "কল করার সময় সঠিক নয়।": "That callback time isn't valid.",
  "তথ্য আনা যায়নি।": "Couldn't load the details.",
  "SMS পাঠানো যায়নি।": "Couldn't send SMS.",
  "লিড সেভ করা যায়নি।": "Couldn't save the lead.",
  "লিড পাওয়া যায়নি।": "Lead not found.",
  "এই লিডে সঠিক ফোন নম্বর নেই।": "This lead does not have a valid phone number.",
  "স্ট্যাটাস সঠিক নয়।": "That status is not valid.",
  "সঠিক বাংলাদেশি মোবাইল নম্বর দিন।": "Enter a valid Bangladeshi mobile number.",
  "এই নম্বর আগেই ব্ল্যাকলিস্টে আছে।": "This number is already on the blacklist.",
  "নম্বরটি পাওয়া যায়নি।": "That number was not found.",
  "ব্ল্যাকলিস্ট লোড করা যায়নি।": "Couldn't load the blacklist.",
  "চেক করা যায়নি।": "Couldn't run the check.",
  "যোগ করা যায়নি।": "Couldn't add it.",
  "মুছে ফেলা যায়নি।": "Couldn't remove it.",
  "সেটিংস লোড করা যায়নি।": "Couldn't load settings.",
  "সেভ করা যায়নি।": "Couldn't save.",
  "রিপোর্ট পাঠানো যায়নি।": "Couldn't send the report.",
  "স্টোরের নাম দিন।": "Enter the store name.",
  "স্টোর বা পেজের নাম দিন।": "Enter the store or page name.",
  "আপনার নাম দিন।": "Enter your name.",
  "প্ল্যাটফর্ম সঠিক নয়।": "That platform is not valid.",
  "অন্তত একটা প্ল্যাটফর্ম বাছাই করুন।": "Pick at least one platform.",
  "এই লিডে কোন পণ্য সেটা লেখা নেই, তাই WooCommerce অর্ডার বানানো যাবে না। শুধু ওয়েবসাইটের চেকআউট থেকে আসা লিডে পণ্যসহ আসে।": "This lead doesn't say which products, so a WooCommerce order can't be made. Only leads from your website checkout come with products.",
  "WooCommerce সাইট যুক্ত নেই। কানেকশন হাব থেকে আমাদের প্লাগইন লাগান।": "No WooCommerce site is linked. Install our plugin from the Connection hub.",
  "আপনার ওয়েবসাইট থেকে পণ্যের তালিকা আনা গেল না। সাইট চালু আছে কিনা দেখে আবার চেষ্টা করুন।": "Couldn't get the product list from your website. Check the site is up and try again.",
  "পণ্যটা পাওয়া যায়নি। পণ্যটা কি প্রকাশ (publish) করা আছে?": "Product not found. Is it published?",
  "পণ্য বেছে নিন।": "Pick a product.",
  "Shopify যুক্ত নেই। স্টক ট্যাব থেকে Shopify যুক্ত করুন।": "Shopify isn't connected. Connect it from the Stock tab.",
  "Shopify থেকে পণ্যের তালিকা আনা গেল না।": "Couldn't get the product list from Shopify.",
  "Shopify অর্ডার বানানো যায়নি।": "Couldn't create the Shopify order.",
  "Shopify অ্যাপে write_orders অনুমতি দিন, তারপর আবার চেষ্টা করুন।": "Give the Shopify app the write_orders scope, then try again.",
  "SMS প্রোভাইডার সঠিক নয়।": "That SMS provider is not valid.",
  "কুরিয়ার প্রোভাইডার সঠিক নয়।": "That courier provider is not valid.",
  "স্টোর পাওয়া যায়নি।": "Store not found.",
  "কোনো স্টোরে টেলিগ্রাম সেট করা নেই।": "Telegram is not set up on any store.",
  "সেশন কনফিগার করা হয়নি। SESSION_SECRET সেট করুন।": "Session is not configured. Set SESSION_SECRET.",
  "ডাটাবেস এখনো সংযুক্ত নয়। DATABASE_URL সেট করুন।": "The database is not connected yet. Set DATABASE_URL.",
  "সার্ভারে সমস্যা হয়েছে। একটু পরে আবার চেষ্টা করুন।": "Something went wrong on the server. Try again in a moment.",
  "সেটিংস সেভ হয়েছে।": "Settings saved.",
  "টেস্ট রিপোর্ট পাঠানো হয়েছে।": "Test report sent.",
  "লগইন করা নেই।": "You are not signed in.",
  "API কী সঠিক নয়।": "The API key is not valid.",
  "নতুন API কী তৈরি করা যায়নি।": "Couldn't create a new API key.",
  "টেস্ট লিড পাঠানো যায়নি।": "Couldn't send the test lead.",
  "টেস্ট লিড মুছা যায়নি।": "Couldn't delete the test lead.",
  "কুরিয়ার API সাড়া দেয়নি।": "The courier API did not respond.",
  "কুরিয়ার API কী গ্রহণ করেনি।": "The courier API rejected the key.",
  "কুরিয়ার API-এর উত্তর পড়া যায়নি।": "The courier API response could not be read.",
  "আজকের বিল্ট-ইন কুরিয়ার চেক শেষ। আরও চেকের জন্য প্যাকেজ আপগ্রেড করুন, অথবা Settings-এ নিজের BD Courier API কী বসান।":
    "Today's built-in courier checks are used up. Upgrade your plan for more, or paste your own BD Courier API key in Settings.",
  "এই ফিচারটি আপনার প্যাকেজে নেই। বিল ও প্যাকেজ পেজ থেকে আপগ্রেড করুন।": "This feature isn't in your plan. Upgrade from Billing.",
  "ফ্রড চেকার এখন সেটআপ করা হচ্ছে। একটু পর আবার চেষ্টা করুন।": "The fraud checker is being set up. Try again in a little while.",
  "আজকের ৫টি ফ্রি চেক শেষ হয়ে গেছে। আনলিমিটেড চেক ও অটো ফেক-অর্ডার প্রটেকশনের জন্য ফ্রি অ্যাকাউন্ট খুলুন।":
    "Today's 5 free checks are used up. Open a free account for unlimited checks and automatic fake-order protection.",
};

export function translateMessage(message: string, locale: DashboardLocale): string {
  if (locale === "bn") return message;
  const known = errorEn[message];
  if (known) return known;
  const courier = /^(Steadfast|Pathao): (.+)$/.exec(message);
  if (courier) return `${courier[1]}: ${courier[2]}`;
  const notFound = /^এই আইডির পার্সেল আপনার (\S+) অ্যাকাউন্টে পাওয়া যায়নি।/.exec(message);
  if (notFound) return `No parcel with this ID on your ${notFound[1]} account. Check the ID, and that the parcel was booked from this account.`;
  const refused = /^(Steadfast|Pathao) অর্ডার নেয়নি \(কোড (\d+)\)।$/.exec(message);
  if (refused) return `${refused[1]} didn't take the order (code ${refused[2]}).`;
  const onSite = /^এই অর্ডারটা আগে থেকেই আপনার ওয়েবসাইটে আছে \(#([^)]+)\)/.exec(message);
  if (onSite) return `This order is already on your website (#${onSite[1]}), no need to make it again.`;
  const fraud = /^এই নম্বরে মার্চেন্টরা (\d+)টি ফ্রড রিপোর্ট দিয়েছেন।$/.exec(message);
  if (fraud) {
    const count = Number(fraud[1]);
    return count === 1
      ? "Merchants filed 1 fraud report on this number."
      : `Merchants filed ${fraud[1]} fraud reports on this number.`;
  }
  return message;
}

export function localizeCourierLabel(label: string, locale: DashboardLocale): string {
  if (locale === "bn") return toBanglaDigits(label);
  if (label === "স্টোর হিস্ট্রি / আনভেরিফায়েড") return "Store History / Unverified";
  if (label === "ব্ল্যাকলিস্ট") return "Blacklist";
  if (label === "কুরিয়ার API — কোনো রেশিও পাওয়া যায়নি") return "Courier API — no ratio returned";
  const live = /^লাইভ কুরিয়ার রেশিও (\d+)%$/.exec(label);
  if (live) return `Live courier ratio ${live[1]}%`;
  return label;
}

const bn: DashboardCopy = {
  themeGroup: "থিম",
  languageGroup: "ভাষা",
  dark: "ডার্ক",
  light: "লাইট",
  nav: "ড্যাশবোর্ড",
  groups: { home: "হোম", recovery: "রিকভারি", system: "সিস্টেম" },
  tabs: {
    overview: "ওভারভিউ",
    leads: "লিড ও অর্ডার",
    risk: "রিস্ক গার্ড ও ব্ল্যাকলিস্ট",
    campaigns: "ক্যাম্পেইন",
    money: "টাকার হিসাব",
    connections: "কানেকশন হাব",
    team: "টিম",
    tutorials: "টিউটোরিয়াল",
    stock: "স্টক",
    landing: "ল্যান্ডিং পেজ",
    settings: "সেটিংস",
    billing: "বিল ও প্যাকেজ",
  },
  pages: {
    overview: { title: "ওভারভিউ", subtitle: "আসল স্টোর হিসাব — খালি থাকলে সংখ্যা ০" },
    leads: { title: "লিড ও অর্ডার", subtitle: "অসম্পূর্ণ লিড, উদ্ধার ও কনফার্ম করা অর্ডার" },
    risk: { title: "রিস্ক গার্ড ও ব্ল্যাকলিস্ট", subtitle: "রেশিও না থাকলে আনভেরিফায়েড। নকল স্কোর নেই" },
    campaigns: { title: "ক্যাম্পেইন", subtitle: "পুরনো কাস্টমারকে ফিরিয়ে আনা আর রিভিউ চাওয়ার SMS" },
    money: { title: "টাকার হিসাব", subtitle: "কুরিয়ারের কাছে জমা COD, পেমেন্টের খাতা আর মাসের আসল লাভ" },
    connections: { title: "কানেকশন হাব", subtitle: "স্নিপেট, ফেসবুক অর্ডার লিংক ও ওয়েবহুক" },
    team: { title: "টিম", subtitle: "মডারেটর যোগ করুন, অর্ডার ভাগ করে দিন, কে কতটা কাজ করল দেখুন" },
    tutorials: { title: "টিউটোরিয়াল", subtitle: "কোন কাজ কীভাবে করবেন, ছোট ছোট ভিডিওতে দেখে নিন" },
    stock: { title: "স্টক", subtitle: "কোন পণ্য কতগুলো আছে, কতগুলো বিক্রি হলো, কোনটা ফুরিয়ে আসছে" },
    landing: { title: "ল্যান্ডিং পেজ", subtitle: "পণ্যের জন্য আলাদা অর্ডার পেজ — ফেসবুক বিজ্ঞাপনে লিংক দিন" },
    settings: { title: "সেটিংস", subtitle: "স্টোর, আংশিক COD, কুরিয়ার, SMS ও টেলিগ্রাম" },
    billing: { title: "বিল ও প্যাকেজ", subtitle: "আপনার প্যাকেজ, মেয়াদ আর bKash/Nagad পেমেন্ট" },
  },
  logout: "লগআউট",
  loggingOut: "বের হচ্ছি…",
  facebookOrder: "ফেসবুক অর্ডার পেজ",
  homepage: "হোমপেজ",
  crumbHome: "হোম",
  newLead: "নতুন লিড যোগ করুন",
  openPreview: "প্রিভিউ খুলুন",
  connectionHub: "কানেকশন হাব",
  platforms: {
    woocommerce: "WooCommerce",
    shopify: "Shopify",
    custom: "কাস্টম ওয়েবসাইট",
    facebook: "Facebook পেজ",
  },
  weekdays: ["রবি", "সোম", "মঙ্গল", "বুধ", "বৃহ", "শুক্র", "শনি"],
  support: {
    menu: "সাপোর্ট",
    title: "যোগাযোগ করুন",
    body: "সেটআপ বা রিকভারি নিয়ে আটকে গেলে এই নম্বরেই যোগাযোগ করুন।",
    whatsapp: "WhatsApp",
    whatsappHint: "সবচেয়ে দ্রুত রেসপন্স",
    message: "মেসেজ করুন",
    phone: "ফোন",
    phoneHint: "সরাসরি কথা বলুন",
    call: "কল করুন",
    email: "ইমেইল",
    hours: "সাপোর্ট সময়",
    close: "বন্ধ করুন",
  },
  courierPlan: {
    byok: "নিজের BD Courier API কী (আনলিমিটেড)",
    builtin: (left) => `বিল্ট-ইন BD Courier (আজ ${left}/১০ বাকি)`,
    none: "স্টোর হিস্ট্রি / আনভেরিফায়েড",
    byokHelp: "এই স্টোরের নিজের কী চলছে। দৈনিক সীমা নেই।",
    builtinHelp: "SalesRescue-এর বিল্ট-ইন কী চলছে। একই নম্বর ২৪ ঘণ্টা ক্যাশে থাকলে নতুন API কল হয় না। নতুন চেক দিনে ১০টি।",
    noneHelp: "বিল্ট-ইন কী এখনো সেট হয়নি। চেক স্টোর হিস্ট্রি / আনভেরিফায়েড থাকবে।",
    keyHint: "আনলিমিটেড চেক চাইলে নিজের BD Courier API কী এখানে বসান। খালি রাখলে দিনে ১০টি বিল্ট-ইন চেক।",
    keyPlaceholder: "নিজের কী পেস্ট করুন",
    builtinOption: "বিল্ট-ইন BD Courier (দিনে ১০টি)",
    ownOption: "নিজের BD Courier API কী (আনলিমিটেড)",
    ownPending: "কী বসানোর আগে চেক বিল্ট-ইনই থাকবে।",
  },
  overview: {
    loading: "আসল হিসাব লোড হচ্ছে…",
    loadFail: "ডেটা লোড করা যায়নি।",
    incomplete: "অসম্পূর্ণ লিড",
    incompleteNote: "এখনো খোলা লিড",
    recovered: "উদ্ধারকৃত সেলস",
    recoveredNote: "গত ৭ দিনের আসল যোগফল",
    risk: "উচ্চ ঝুঁকি / ব্লক",
    riskNote: "গত ৭ দিন",
    savings: "আনুমানিক রিটার্ন সাশ্রয়",
    savingsNote: (count, cost) => `${count}টি × ${cost} গড় খরচ। আনুমানিক হিসাব, মাপা সাশ্রয় নয়।`,
    totals: (leads, value) => `সব মিলিয়ে ${leads}টি লিড · উদ্ধার ${value}`,
    health: "সিস্টেম হেলথ",
    cod: "স্মার্ট আংশিক COD",
    facebook: "Facebook অর্ডার পেজ",
    courier: "কুরিয়ার API",
    sms: "বাংলা SMS গেটওয়ে",
    telegram: "Telegram রিপোর্ট",
    payment: "bKash/Nagad নম্বর",
    activity: "গত ৭ দিনের অ্যাক্টিভিটি",
    activityHint: "ঢাকার তারিখ · নতুন লিড",
    activityAria: "সাত দিনের লিড",
    barTip: (day, date, count) => `${day} ${date} · ${count}টি লিড`,
    activityEmpty: "এই সাত দিনে নতুন লিড নেই। কানেকশন সেট করলে এখানে আসল বার আসবে।",
    guard: "গার্ড স্ট্যাটাস",
    guardCod: "স্মার্ট COD",
    on: "চালু",
    off: "বন্ধ",
    guardCourier: "কুরিয়ার চেক",
    live: "লাইভ",
    unverified: "আনভেরিফায়েড",
    guardSms: "SMS অটোমেশন",
    set: "সেট করা",
    notSet: "সেট হয়নি",
    guardTelegram: "Telegram রিপোর্ট",
    guardNote: "লাইভ কী না থাকলে চেক স্টোর হিস্ট্রি / আনভেরিফায়েড থাকে। নকল রেশিও দেখানো হয় না।",
    guardCta: "সেটিংস কনফিগার করুন",
    funnel: "রিকভারি ফানেল",
    last30: "গত ৩০ দিন",
    funnelTotal: "মোট লিড",
    funnelContact: "SMS / যোগাযোগ",
    funnelRecovered: "উদ্ধারকৃত",
    funnelOrdered: "কনফার্ম অর্ডার",
    blocked: "ব্লকড",
    heat: "পিক আওয়ার হিটম্যাপ",
    heatHint: "গত ৩০ দিন · ঢাকার সময়",
    heatEmpty: "এই ৩০ দিনে কোনো লিড নেই, তাই ঘরগুলো খালি।",
    heatNone: "খালি",
    heatLow: "কম",
    heatMid: "মাঝারি",
    heatHigh: "বেশি",
    heatTip: (day, slot, count) => `${day} · ${slot} · ${count}টি লিড`,
    setupTitle: "৩-ধাপের কুইক সেটআপ",
    setupBody: "নতুন স্টোর ০ থেকে শুরু হয়। নমুনা অর্ডার যোগ করা হয় না।",
    setup1: "১. স্নিপেট বা অর্ডার লিংক",
    setup2: "২. bKash/Nagad ও স্মার্ট COD",
    setup3: "৩. Telegram রিপোর্ট",
  },
  leads: {
    all: "সব",
    incomplete: "অসম্পূর্ণ",
    recovered: "উদ্ধার হয়েছে",
    ordered: "অর্ডার",
    blocked: "ব্লকড",
    filterAria: "লিড ফিল্টার",
    sendSms: "পেন্ডিং SMS পাঠান",
    sending: "পাঠানো হচ্ছে…",
    smsResult: (sent, failed, skipped) => `পাঠানো ${sent}টি, ব্যর্থ ${failed}টি, এড়ানো ${skipped}টি।`,
    searchLabel: "নাম বা ফোন",
    search: "খুঁজুন",
    loading: "লিড লোড হচ্ছে…",
    loadFail: "লিড লোড করা যায়নি।",
    updateFail: "আপডেট করা যায়নি।",
    smsFail: "SMS পাঠানো যায়নি।",
    emptyTitle: "কোনো লিড নেই",
    emptyBody: "এই ফিল্টারে এখনো কিছু আসেনি। নতুন স্টোরে সংখ্যা ০ থাকে — নমুনা লিড যোগ করা হয় না।",
    noName: "নাম নেই",
    noPhone: "ফোন নেই",
    noProduct: "পণ্য লেখা নেই",
    inside: "ঢাকার ভেতরে",
    outside: "ঢাকার বাইরে",
    unknownSource: "অজানা সোর্স",
    advance: "অগ্রিম",
    smsSent: "SMS পাঠানো হয়েছে",
    call: "কল",
    whatsapp: "WhatsApp",
    markRecovered: "উদ্ধার হয়েছে",
    markOrdered: "অর্ডার কনফার্ম",
    blacklist: "ব্ল্যাকলিস্ট",
    unverified: "আনভেরিফায়েড",
    ratio: (value) => `রেশিও ${value}%`,
    history: (value) => `স্টোর হিস্ট্রি ${value}%`,
    sources: { manual: "ম্যানুয়াল", paste: "মেসেজ থেকে", messenger: "Messenger", whatsapp: "WhatsApp", woocommerce: "WooCommerce", shopify: "Shopify", snippet: "ওয়েবসাইট", facebook: "ফেসবুক", order: "ফেসবুক", webhook: "ওয়েবহুক", test: "টেস্ট", landing: "ল্যান্ডিং পেজ", extension: "ক্রোম এক্সটেনশন" },
    testBadge: "টেস্ট",
    deleteTest: "টেস্ট লিড মুছুন",
    deleting: "মুছছি…",
    manualTitle: "নতুন লিড যোগ করুন",
    manualBody: "ঢাকার ভেতরে, অসম্পূর্ণ লিড হিসেবে সেভ হবে।",
    close: "বন্ধ করুন",
    name: "নাম",
    phone: "ফোন",
    phonePh: "০১৭… বা 017…",
    product: "পণ্য",
    price: "দাম",
    add: "লিড যোগ করুন",
    saving: "সেভ হচ্ছে…",
    saveFail: "লিড সেভ করা যায়নি।",
  },
  risk: {
    title: "ইনস্ট্যান্ট রিস্ক চেক",
    body: "বিল্ট-ইন BD Courier দিনে ১০টি। নিজের কী থাকলে আনলিমিটেড। রেশিও না থাকলে আনভেরিফায়েড। নকল রেশিও নেই।",
    phone: "ফোন",
    phonePh: "০১৭… বা 017…",
    area: "ডেলিভারি এলাকা",
    inside: "ঢাকার ভেতরে",
    outside: "ঢাকার বাইরে",
    check: "রিস্ক চেক করুন",
    checking: "চেক হচ্ছে…",
    checkFail: "চেক করা যায়নি।",
    cod: "স্মার্ট আংশিক COD",
    blockedTitle: "অর্ডার ব্লকড",
    blockedDetail: "এই নম্বর ব্ল্যাকলিস্টে আছে। নতুন অর্ডার নেওয়া হবে না।",
    partialTitle: "আংশিক COD",
    partialDetail: "bKash বা Nagad-এ এই অগ্রিম না দিলে ফুল COD যাবে না।",
    advanceBoth: (dhaka, outside) => `অ্যাডভান্স নিন: ঢাকা ${dhaka} / ঢাকার বাইরে ${outside}`,
    fullTitle: "ফুল COD অনুমোদিত",
    fullDetail: "এই চেক অনুযায়ী সম্পূর্ণ ক্যাশ অন ডেলিভারি প্রযোজ্য।",
    ratio: "রেশিও",
    none: "নেই",
    advance: "অগ্রিম",
    total: "মোট",
    delivered: "ডেলিভার্ড",
    cancelled: "বাতিল",
    duplicate: "অল্প সময়ের মধ্যে একই নম্বরে আরেকটি লিড আছে।",
    store: "স্টোর হিস্ট্রি",
    listTitle: "ব্ল্যাকলিস্ট",
    listBody: "এই নম্বরগুলোতে নতুন অর্ডার ব্লক হবে। যোগ করতে ওপরের ফোন নম্বর ব্যবহার হয়।",
    reason: "কারণ (ঐচ্ছিক)",
    reasonPh: "যেমন: বারবার রিটার্ন",
    add: "নম্বর যোগ করুন",
    willAdd: "যোগ হবে",
    needPhone: "আগে ফোন নম্বর লিখুন",
    empty: "ব্ল্যাকলিস্ট খালি। এখনো কোনো নম্বর যোগ হয়নি।",
    noReason: "কারণ লেখা নেই",
    remove: "সরান",
    listFail: "ব্ল্যাকলিস্ট লোড করা যায়নি।",
    addFail: "যোগ করা যায়নি।",
    removeFail: "মুছে ফেলা যায়নি।",
    gaugeIdle: "চেক বাকি",
    gaugeUnverified: "আনভেরিফায়েড",
    gaugeBlocked: "ব্লকড",
    gaugeTrust: "ট্রাস্ট স্কোর",
    gaugeHistory: "স্টোর হিস্ট্রি",
    gaugeAriaScore: (value) => `ট্রাস্ট স্কোর ${value} শতাংশ`,
    gaugeAriaBlocked: "ট্রাস্ট স্কোর ০ শতাংশ, ব্লকড",
    gaugeAriaUnverified: "ট্রাস্ট স্কোর আনভেরিফায়েড",
    gaugeAriaIdle: "ট্রাস্ট স্কোর এখনো চেক হয়নি",
    reportsTitle: "মার্চেন্ট ফ্রড রিপোর্ট",
  },
  connections: {
    step: (index) => `ধাপ ${index}`,
    snippetTitle: "ওয়েবসাইট ১-লাইন JS স্নিপেট",
    snippetBody: "WooCommerce, Shopify বা কাস্টম সাইটের এক লাইনে এই স্ক্রিপ্ট বসান। ফোন নম্বর পেলে অসম্পূর্ণ লিড সেভ হবে।",
    orderTitle: "Facebook ১-পেজ অর্ডার লিংক",
    orderBody: "পেজ বা ইনবক্সে এই এক পাতার অর্ডার লিংক দিন। আলাদা ওয়েবসাইট লাগে না।",
    hookTitle: "অর্ডার কমপ্লিট Webhook URL ও API কী",
    hookBody: "অর্ডার সম্পন্ন হলে এই ঠিকানায় POST করুন। বডিতে apiKey, phone এবং চাইলে externalOrderId পাঠান। এই কী স্নিপেট ও ওয়েবহুকের জন্য — ড্যাশবোর্ড লগইন নয়।",
    preview: "প্রিভিউ খুলুন",
    copy: "কপি করুন",
    copied: "কপি হয়েছে ✓",
    copyFail: "কপি করা যায়নি। টেক্সটটি নিজে সিলেক্ট করুন।",
    copyHint: "কপি করুন সবসময় আসল কী বা স্নিপেট কপি করে — স্ক্রিনে লুকানো থাকলেও।",
    loading: "ঠিকানা লোড হচ্ছে…",
    show: "দেখুন",
    hide: "লুকান",
    keyCaption: "API কী",
    regenerate: "নতুন কী তৈরি",
    rotateWarn: "নতুন কী তৈরি করলে আগের স্নিপেট URL ও ওয়েবহুক কী সাথে সাথে বাতিল হবে। ওয়েবসাইটে নতুন স্নিপেট বসানো না পর্যন্ত পুরনো কী দিয়ে লিড আসবে না।",
    rotateConfirm: "হ্যাঁ, নতুন কী তৈরি করুন",
    rotateCancel: "বাতিল",
    rotating: "তৈরি হচ্ছে…",
    rotated: "নতুন কী তৈরি হয়েছে। ওয়েবসাইটে স্নিপেট আপডেট করুন।",
    rotateFail: "নতুন কী তৈরি করা যায়নি।",
    testTitle: "কানেকশন টেস্ট",
    testBody: (phone) =>
      `একটি স্পষ্ট টেস্ট লিড পাঠান। নাম «টেস্ট লিড (SalesRescue)», ফোন ${phone}। লিড তালিকা ও ওভারভিউতে যোগ হবে। নতুন স্টোরে নিজে থেকে কোনো লিড যোগ হয় না।`,
    testAction: "টেস্ট লিড পাঠান",
    testing: "পাঠানো হচ্ছে…",
    testPass: "টেস্ট লিড সেভ হয়েছে। লিড তালিকা ও ওভারভিউতে এখন এই লিড দেখা যাবে।",
    testBlocked: "টেস্ট লিড সেভ হয়েছে, কিন্তু রিস্ক গার্ড এই নম্বর ব্লক করেছে। লিড তালিকায় ব্লকড হিসেবে দেখা যাবে।",
    testFail: "টেস্ট লিড পাঠানো যায়নি।",
    viewLeads: "লিড দেখুন",
    deleteTest: "টেস্ট লিড মুছুন",
    deleted: "টেস্ট লিড মুছে ফেলা হয়েছে।",
    deleteFail: "টেস্ট লিড মুছা যায়নি।",
  },
  settings: {
    loading: "সেটিংস লোড হচ্ছে…",
    loadFail: "সেটিংস লোড করা যায়নি।",
    saved: "সেটিংস সেভ হয়েছে।",
    saveFail: "সেভ করা যায়নি।",
    testSent: "টেস্ট রিপোর্ট পাঠানো হয়েছে।",
    testFail: "রিপোর্ট পাঠানো যায়নি।",
    sending: "পাঠানো হচ্ছে…",
    test: "টেস্ট রিপোর্ট পাঠান",
    save: "সেটিংস সেভ করুন",
    saving: "সেভ হচ্ছে…",
    profileTitle: "স্টোর প্রোফাইল",
    profileSub: "নাম, মালিক ও যে প্ল্যাটফর্মে বিক্রি করেন",
    storeName: "স্টোরের নাম",
    ownerName: "আপনার নাম",
    phone: "ফোন",
    email: "ইমেইল",
    platform: "প্ল্যাটফর্ম",
    returnCost: "গড় রিটার্ন খরচ (৳)",
    codTitle: "স্মার্ট আংশিক COD ও bKash/Nagad",
    codSub: "ঝুঁকিপূর্ণ অর্ডারে কত অগ্রিম লাগবে",
    codOn: "আংশিক COD চালু",
    threshold: "রিস্ক থ্রেশহোল্ড (%)",
    dhakaAdvance: "ঢাকার অগ্রিম (৳)",
    outsideAdvance: "ঢাকার বাইরের অগ্রিম (৳)",
    bkash: "bKash নম্বর",
    nagad: "Nagad নম্বর",
    courierTitle: "কুরিয়ার রেশিও API",
    courierSub: "নতুন স্টোরে বিল্ট-ইন BD Courier চালু। নিজের কী বসালে আনলিমিটেড।",
    provider: "প্রোভাইডার",
    manual: "ম্যানুয়াল / স্টোর হিস্ট্রি",
    apiKey: "API কী",
    smsTitle: "৩০-মিনিট বাংলা SMS গেটওয়ে",
    smsSub: "অসম্পূর্ণ লিডে বাংলা বার্তা",
    smsNone: "কোনোটি নয়",
    smsCustom: "কাস্টম HTTP",
    smsDelay: "কত মিনিট পর SMS",
    smsKey: "API কী বা কাস্টম URL",
    smsSender: "সেন্ডার আইডি",
    smsTemplate: "বাংলা টেমপ্লেট",
    smsTokens: "{name}, {store} ও {amount} বসবে।",
    tgTitle: "সাপ্তাহিক Telegram ROI রিপোর্ট",
    tgSub: "আসল সংখ্যা পাঠায়, নমুনা নয়",
    tgToken: "বট টোকেন",
    tgChat: "চ্যাট আইডি",
  },
};

const en: DashboardCopy = {
  themeGroup: "Theme",
  languageGroup: "Language",
  dark: "Dark",
  light: "Light",
  nav: "Dashboard",
  groups: { home: "Home", recovery: "Recovery", system: "System" },
  tabs: {
    overview: "Overview",
    leads: "Leads & orders",
    risk: "Risk Guard & blacklist",
    campaigns: "Campaigns",
    money: "Money",
    connections: "Connection hub",
    team: "Team",
    tutorials: "Tutorials",
    stock: "Stock",
    landing: "Landing pages",
    settings: "Settings",
    billing: "Billing & plan",
  },
  pages: {
    overview: { title: "Overview", subtitle: "Real store totals — empty stores stay at 0" },
    leads: { title: "Leads & orders", subtitle: "Incomplete leads, recoveries, and confirmed orders" },
    risk: { title: "Risk Guard & blacklist", subtitle: "No ratio means Unverified. No fake scores" },
    campaigns: { title: "Campaigns", subtitle: "Win back past customers and ask for reviews by SMS" },
    money: { title: "Money", subtitle: "COD held by the courier, payout record and real monthly profit" },
    connections: { title: "Connection hub", subtitle: "Snippet, Facebook order link, and webhook" },
    team: { title: "Team", subtitle: "Add moderators, share orders and see who did how much" },
    tutorials: { title: "Tutorials", subtitle: "Short videos showing how to do each job" },
    stock: { title: "Stock", subtitle: "How many of each product you have, how many sold, and what is running out" },
    landing: { title: "Landing pages", subtitle: "A separate order page for each product — use the link in your Facebook ads" },
    settings: { title: "Settings", subtitle: "Store, partial COD, courier, SMS, and Telegram" },
    billing: { title: "Billing & plan", subtitle: "Your plan, paid period and bKash/Nagad payments" },
  },
  logout: "Log out",
  loggingOut: "Signing out…",
  facebookOrder: "Facebook order page",
  homepage: "Homepage",
  crumbHome: "Home",
  newLead: "Add a lead",
  openPreview: "Open preview",
  connectionHub: "Connection hub",
  platforms: {
    woocommerce: "WooCommerce",
    shopify: "Shopify",
    custom: "Custom website",
    facebook: "Facebook page",
  },
  weekdays: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
  support: {
    menu: "Support",
    title: "Contact support",
    body: "Stuck on setup or recovery? These are the real lines to reach us.",
    whatsapp: "WhatsApp",
    whatsappHint: "Fastest response",
    message: "Message us",
    phone: "Phone",
    phoneHint: "Talk to us directly",
    call: "Call",
    email: "Email",
    hours: "Support hours",
    close: "Close",
  },
  courierPlan: {
    byok: "Your own BD Courier API key (unlimited)",
    builtin: (left) => `Built-in BD Courier (${left} of 10 left today)`,
    none: "Store History / Unverified",
    byokHelp: "Checks use this store's own key. There is no daily cap.",
    builtinHelp: "SalesRescue's built-in key is on. A number checked in the last 24 hours does not spend a new API call. New checks are limited to 10 a day.",
    noneHelp: "The built-in key is not configured yet. Checks stay Store History / Unverified.",
    keyHint: "Paste your own BD Courier API key for unlimited checks. Leave it empty to keep 10 built-in checks a day.",
    keyPlaceholder: "Paste your own key",
    builtinOption: "Built-in BD Courier (10/day)",
    ownOption: "Your own BD Courier API key (unlimited)",
    ownPending: "Until you paste a key, checks stay on the built-in plan.",
  },
  overview: {
    loading: "Loading real totals…",
    loadFail: "Couldn't load data.",
    incomplete: "Incomplete leads",
    incompleteNote: "Still open",
    recovered: "Recovered sales",
    recoveredNote: "Real total from the last 7 days",
    risk: "High risk / blocked",
    riskNote: "Last 7 days",
    savings: "Estimated return savings",
    savingsNote: (count, cost) => `${count} × ${cost} average return cost. An estimate, not measured savings.`,
    totals: (leads, value) => `${leads} leads in total · ${value} recovered`,
    health: "System health",
    cod: "Smart partial COD",
    facebook: "Facebook order page",
    courier: "Courier API",
    sms: "Bangla SMS gateway",
    telegram: "Telegram report",
    payment: "bKash/Nagad number",
    activity: "Last 7 days of activity",
    activityHint: "Dhaka dates · new leads",
    activityAria: "Leads over seven days",
    barTip: (day, date, count) => `${day} ${date} · ${count} leads`,
    activityEmpty: "No new leads in these seven days. Connect the store and real bars will show up here.",
    guard: "Guard status",
    guardCod: "Smart COD",
    on: "On",
    off: "Off",
    guardCourier: "Courier check",
    live: "Live",
    unverified: "Unverified",
    guardSms: "SMS automation",
    set: "Set up",
    notSet: "Not set",
    guardTelegram: "Telegram report",
    guardNote: "Without a live key, checks stay on Store History / Unverified. Fake ratios are never shown.",
    guardCta: "Configure settings",
    funnel: "Recovery funnel",
    last30: "Last 30 days",
    funnelTotal: "Total leads",
    funnelContact: "SMS / contact",
    funnelRecovered: "Recovered",
    funnelOrdered: "Confirmed orders",
    blocked: "Blocked",
    heat: "Peak-hour heatmap",
    heatHint: "Last 30 days · Dhaka time",
    heatEmpty: "No leads in these 30 days, so the cells are empty.",
    heatNone: "None",
    heatLow: "Low",
    heatMid: "Medium",
    heatHigh: "High",
    heatTip: (day, slot, count) => `${day} · ${slot} · ${count} leads`,
    setupTitle: "3-step quick setup",
    setupBody: "A new store starts at 0. Sample orders are not added.",
    setup1: "1. Snippet or order link",
    setup2: "2. bKash/Nagad and smart COD",
    setup3: "3. Telegram report",
  },
  leads: {
    all: "All",
    incomplete: "Incomplete",
    recovered: "Recovered",
    ordered: "Ordered",
    blocked: "Blocked",
    filterAria: "Lead filters",
    sendSms: "Send pending SMS",
    sending: "Sending…",
    smsResult: (sent, failed, skipped) => `Sent ${sent}, failed ${failed}, skipped ${skipped}.`,
    searchLabel: "Name or phone",
    search: "Search",
    loading: "Loading leads…",
    loadFail: "Couldn't load leads.",
    updateFail: "Couldn't update.",
    smsFail: "Couldn't send SMS.",
    emptyTitle: "No leads",
    emptyBody: "Nothing in this filter yet. A new store stays at 0 — sample leads are not added.",
    noName: "No name",
    noPhone: "No phone",
    noProduct: "No product written",
    inside: "Inside Dhaka",
    outside: "Outside Dhaka",
    unknownSource: "Unknown source",
    advance: "Advance",
    smsSent: "SMS sent",
    call: "Call",
    whatsapp: "WhatsApp",
    markRecovered: "Mark recovered",
    markOrdered: "Confirm order",
    blacklist: "Blacklist",
    unverified: "Unverified",
    ratio: (value) => `Ratio ${value}%`,
    history: (value) => `Store history ${value}%`,
    sources: { manual: "Manual", paste: "From a message", messenger: "Messenger", whatsapp: "WhatsApp", woocommerce: "WooCommerce", shopify: "Shopify", snippet: "Website", facebook: "Facebook", order: "Facebook", webhook: "Webhook", test: "Test", landing: "Landing page", extension: "Chrome extension" },
    testBadge: "Test",
    deleteTest: "Delete test lead",
    deleting: "Deleting…",
    manualTitle: "Add a lead",
    manualBody: "Saved as an incomplete lead inside Dhaka.",
    close: "Close",
    name: "Name",
    phone: "Phone",
    phonePh: "017… or ০১৭…",
    product: "Product",
    price: "Price",
    add: "Add lead",
    saving: "Saving…",
    saveFail: "Couldn't save the lead.",
  },
  risk: {
    title: "Instant risk check",
    body: "Built-in BD Courier includes 10 checks a day. Your own key is unlimited. No ratio means Unverified. No fake ratios.",
    phone: "Phone",
    phonePh: "017… or ০১৭…",
    area: "Delivery area",
    inside: "Inside Dhaka",
    outside: "Outside Dhaka",
    check: "Check risk",
    checking: "Checking…",
    checkFail: "Couldn't run the check.",
    cod: "Smart partial COD",
    blockedTitle: "Order blocked",
    blockedDetail: "This number is blacklisted. New orders will not be accepted.",
    partialTitle: "Partial COD",
    partialDetail: "Full COD is not offered unless this advance is paid by bKash or Nagad.",
    advanceBoth: (dhaka, outside) => `Collect advance: Inside Dhaka ${dhaka} / Outside Dhaka ${outside}`,
    fullTitle: "Full COD approved",
    fullDetail: "This check allows full cash on delivery.",
    ratio: "Ratio",
    none: "None",
    advance: "Advance",
    total: "Total",
    delivered: "Delivered",
    cancelled: "Cancelled",
    duplicate: "Another lead from this number arrived a short while ago.",
    store: "Store history",
    listTitle: "Blacklist",
    listBody: "New orders from these numbers are blocked. Adding uses the phone number above.",
    reason: "Reason (optional)",
    reasonPh: "Example: repeated returns",
    add: "Add number",
    willAdd: "Will add",
    needPhone: "Enter a phone number first",
    empty: "The blacklist is empty. No numbers have been added.",
    noReason: "No reason written",
    remove: "Remove",
    listFail: "Couldn't load the blacklist.",
    addFail: "Couldn't add it.",
    removeFail: "Couldn't remove it.",
    gaugeIdle: "Not checked yet",
    gaugeUnverified: "Unverified",
    gaugeBlocked: "Blocked",
    gaugeTrust: "Trust score",
    gaugeHistory: "Store history",
    gaugeAriaScore: (value) => `Trust score ${value} percent`,
    gaugeAriaBlocked: "Trust score 0 percent, blocked",
    gaugeAriaUnverified: "Trust score unverified",
    gaugeAriaIdle: "Trust score has not been checked yet",
    reportsTitle: "Merchant fraud reports",
  },
  connections: {
    step: (index) => `Step ${index}`,
    snippetTitle: "Website 1-line JS snippet",
    snippetBody: "Paste this script on one line of a WooCommerce, Shopify, or custom site. A phone number saves an incomplete lead.",
    orderTitle: "Facebook 1-page order link",
    orderBody: "Share this single-page order link on your page or in inbox. No separate website required.",
    hookTitle: "Order-complete webhook URL and API key",
    hookBody: "POST here when an order is completed. Send apiKey, phone, and optionally externalOrderId. This key is for the snippet and webhook — not dashboard login.",
    preview: "Open preview",
    copy: "Copy",
    copied: "Copied ✓",
    copyFail: "Couldn't copy. Select the text yourself.",
    copyHint: "Copy always copies the real key or snippet, even while it is hidden on screen.",
    loading: "Loading address…",
    show: "Show",
    hide: "Hide",
    keyCaption: "API key",
    regenerate: "Regenerate Key",
    rotateWarn: "Regenerating immediately invalidates the previous snippet URL and webhook key. Leads stop arriving on the old key until you update it on your website.",
    rotateConfirm: "Yes, regenerate key",
    rotateCancel: "Cancel",
    rotating: "Regenerating…",
    rotated: "New key created. Update the snippet on your website.",
    rotateFail: "Couldn't create a new API key.",
    testTitle: "Test connection",
    testBody: (phone) =>
      `Send one clearly labeled test lead. The name is “Test Lead (SalesRescue)” and the phone is ${phone}. It shows in Leads and Overview. A new store stays at 0 until you click this or real traffic arrives.`,
    testAction: "Send Test Lead",
    testing: "Sending…",
    testPass: "Test lead saved. It now shows in your leads list and overview.",
    testBlocked: "Test lead saved, but Risk Guard blocked this number. It shows as blocked in your leads list.",
    testFail: "Couldn't send the test lead.",
    viewLeads: "View leads",
    deleteTest: "Delete test lead",
    deleted: "Test lead deleted.",
    deleteFail: "Couldn't delete the test lead.",
  },
  settings: {
    loading: "Loading settings…",
    loadFail: "Couldn't load settings.",
    saved: "Settings saved.",
    saveFail: "Couldn't save.",
    testSent: "Test report sent.",
    testFail: "Couldn't send the report.",
    sending: "Sending…",
    test: "Send test report",
    save: "Save settings",
    saving: "Saving…",
    profileTitle: "Store profile",
    profileSub: "Name, owner, and where you sell",
    storeName: "Store name",
    ownerName: "Your name",
    phone: "Phone",
    email: "Email",
    platform: "Platform",
    returnCost: "Average return cost (৳)",
    codTitle: "Smart partial COD and bKash/Nagad",
    codSub: "How much advance a risky order needs",
    codOn: "Partial COD on",
    threshold: "Risk threshold (%)",
    dhakaAdvance: "Dhaka advance (৳)",
    outsideAdvance: "Outside Dhaka advance (৳)",
    bkash: "bKash number",
    nagad: "Nagad number",
    courierTitle: "Courier ratio API",
    courierSub: "New stores start on built-in BD Courier. Paste your own key for unlimited checks.",
    provider: "Provider",
    manual: "Manual / store history",
    apiKey: "API key",
    smsTitle: "30-minute Bangla SMS gateway",
    smsSub: "Bangla message for incomplete leads",
    smsNone: "None",
    smsCustom: "Custom HTTP",
    smsDelay: "Minutes before SMS",
    smsKey: "API key or custom URL",
    smsSender: "Sender ID",
    smsTemplate: "Bangla template",
    smsTokens: "{name}, {store}, and {amount} are filled in.",
    tgTitle: "Weekly Telegram ROI report",
    tgSub: "Sends real numbers, not samples",
    tgToken: "Bot token",
    tgChat: "Chat ID",
  },
};

export const copy: Record<DashboardLocale, DashboardCopy> = { bn, en };
