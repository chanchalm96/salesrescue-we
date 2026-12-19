# SalesRescue অ্যাপ Google Play Store-এ তোলার গাইড

অ্যাপটা salesrescue.com-এর শপ প্যানেলকেই পুরো স্ক্রিনে খোলে (Trusted Web Activity)।
তাই সাইটে কোনো ফিচার বদলালে অ্যাপেও সাথে সাথে বদলে যায়। Play Store-এ নতুন আপডেট
দিতে হয় শুধু অ্যাপের নাম, আইকন বা প্যাকেজের তথ্য বদলালে।

সময় লাগবে: প্রথমবার প্রায় ১–২ ঘণ্টা, তারপর Google-এর রিভিউয়ের অপেক্ষা।

---

## ধাপ ০: আগে যা লাগবে

- সাইটে অ্যাপের নতুন ভার্সন live থাকতে হবে। `https://salesrescue.com/manifest.webmanifest` খুললে
  `"name": "SalesRescue"` দেখা গেলেই হবে।
- একটা **Google Play Console** অ্যাকাউন্ট: <https://play.google.com/console> → একবারই **$25**।
  - **ব্যক্তিগত (Personal)** অ্যাকাউন্ট: খোলা সহজ। তবে Google-এর নিয়মে নতুন ব্যক্তিগত অ্যাকাউন্টে
    অ্যাপ সবার জন্য ছাড়ার আগে **কমপক্ষে ১২ জন টেস্টার ১৪ দিন** "Closed testing"-এ অ্যাপ চালাতে হয়।
    পরিচিত দোকান মালিক, বন্ধু বা পরিবারের ১২ জনের Gmail ঠিকানা জোগাড় করে রাখুন।
  - **প্রতিষ্ঠান (Organization)** অ্যাকাউন্ট: ১২ জন টেস্টারের শর্ত নেই, কিন্তু ব্যবসার
    D-U-N-S নম্বর লাগে (বিনামূল্যে পাওয়া যায়, কয়েক দিন থেকে কয়েক সপ্তাহ লাগে)।

## ধাপ ১: অ্যাপের ফাইল বানানো (PWABuilder দিয়ে, কোনো সফটওয়্যার লাগে না)

1. কম্পিউটারের ব্রাউজারে খুলুন: <https://www.pwabuilder.com>
2. ঘরে লিখুন `https://salesrescue.com/dashboard` → **Start**।
3. স্কোর দেখাবে। তারপর **Package for stores** → **Android** → **Generate Package**।
4. অপশনে এগুলো দিন (বাকিগুলো যেমন আছে থাকুক):
   | ঘর | যা লিখবেন |
   |---|---|
   | Package ID | `com.salesrescue.app` |
   | App name | `SalesRescue` |
   | Launcher name | `SalesRescue` |
   | Start URL | `/dashboard?source=app` |
   | Theme / Background color | `#080C0B` |
   | Signing key | **Create new** (নিজের নাম আর একটা শক্ত পাসওয়ার্ড দিন) |
5. **Download** চাপুন। একটা zip ফাইল নামবে। এর ভেতরে থাকবে:
   - `*.aab`: এটাই Play Store-এ আপলোড করবেন।
   - `signing.keystore` আর `signing-key-info.txt`: **খুব যত্নে রাখুন** (Google Drive আর পেনড্রাইভ
     দুই জায়গায়)। হারালে পরে আর অ্যাপ আপডেট করা যাবে না। কাউকে দেবেন না, চ্যাটেও পাঠাবেন না।
   - `assetlinks.json`: এর ভেতরে `sha256_cert_fingerprints`-এর মানটা পরের ধাপে লাগবে।

## ধাপ ২: সাইটকে অ্যাপ চিনিয়ে দেওয়া (ব্রাউজারের বার লুকাতে)

এটা না করলে অ্যাপের ওপরে ব্রাউজারের মতো ঠিকানার বার দেখাবে।

1. Hostinger → Websites → salesrescue.com → **Node.js** → **Environment variables**।
2. নতুন ভ্যারিয়েবল যোগ করুন:
   - নাম: `ANDROID_CERT_SHA256`
   - মান: `assetlinks.json`-এর `sha256_cert_fingerprints`-এর ভেতরের লেখাটা।
     দেখতে এমন: `AB:12:CD:...` (৩২ জোড়া অক্ষর, মাঝে কোলন)।
3. সেভ করে **Redeploy** করুন।
4. যাচাই: `https://salesrescue.com/.well-known/assetlinks.json` খুললে আপনার fingerprint দেখাবে।

> ধাপ ৪-এ Google আরেকটা fingerprint দেবে ("App signing key")। সেটাও একই ভ্যারিয়েবলে কমা দিয়ে
> যোগ করতে হবে: `প্রথমটা,দ্বিতীয়টা`। তারপর আবার Redeploy।

## ধাপ ৩: Play Console-এ অ্যাপ বানানো

1. Play Console → **Create app**।
   - App name: `SalesRescue`, Default language: বাংলা (বা English)
   - App or game: **App**, Free or paid: **Free**
2. **Store listing** (দোকানের পাতা):
   - ছোট বিবরণ (৮০ অক্ষর): `অসম্পূর্ণ অর্ডার রিকভারি, কুরিয়ার রেশিও চেক আর ফেক অর্ডার ঠেকান`
   - পূর্ণ বিবরণ: হোমপেজের লেখা থেকে নিন। কী কী করে, কাদের জন্য, ট্রায়াল আছে।
   - অ্যাপ আইকন: `https://salesrescue.com/icons/icon-512.png` নামিয়ে আপলোড করুন।
   - Feature graphic (1024×500): Facebook কভারটা ছোট করে ব্যবহার করা যায়।
   - ফোনের স্ক্রিনশট: কমপক্ষে ২টা (ওভারভিউ, লিডের তালিকা, Ratio উইন্ডো ভালো দেখায়)।
3. **App content** (সব ঘর পূরণ করতে হয়):
   - Privacy policy: `https://salesrescue.com/privacy`
   - App access: "All or some functionality is restricted" → রিভিউয়ারের জন্য একটা **ডেমো দোকানের
     ইমেইল আর পাসওয়ার্ড** দিন (Super Admin থেকে একটা টেস্ট দোকান খুলে নিন)।
   - Ads: **No**
   - Content rating: প্রশ্নগুলোর উত্তর দিন (ব্যবসার টুল, কোনো সহিংসতা নেই) → সাধারণত "Everyone"।
   - Target audience: **18+**
   - Data safety:
     - সংগ্রহ করা তথ্য: নাম, ইমেইল, ফোন নম্বর (দোকানের অ্যাকাউন্ট আর কাস্টমারের লিড), অ্যাপের
       কার্যকলাপ।
     - তথ্য encrypt করে পাঠানো হয় (HTTPS): **Yes**
     - তথ্য মোছার উপায় আছে: **Yes** → URL `https://salesrescue.com/data-deletion`
       (অ্যাপের সেটিংসেও "অ্যাকাউন্ট মুছে ফেলা" অপশন আছে)।
   - Government app / Financial features / Health: সবগুলো **No**।

## ধাপ ৪: অ্যাপ আপলোড

1. **Testing → Closed testing** → নতুন ট্র্যাক → **Create release**।
2. **Play App Signing** চালু রাখুন (ডিফল্ট)। ধাপ ১-এর `.aab` ফাইল আপলোড করুন।
3. Release name: `1.0.0`, নোট: `প্রথম ভার্সন`।
4. Testers: ১২ জনের Gmail দিন। তাদের কাছে যোগ দেওয়ার লিংক যাবে।
5. **Setup → App signing** পেজে "App signing key certificate"-এর **SHA-256** কপি করুন।
   সেটা ধাপ ২-এর মতো `ANDROID_CERT_SHA256`-এ কমা দিয়ে যোগ করে Redeploy করুন।
6. ১৪ দিন পর (ব্যক্তিগত অ্যাকাউন্টে) **Production**-এ release চেয়ে আবেদন করুন। Google সাধারণত
   কয়েক দিনের মধ্যে রিভিউ শেষ করে।

## ধাপ ৫: ফোনে যাচাই

- অ্যাপ খুললে ওপরে ব্রাউজারের ঠিকানার বার **থাকবে না**। থাকলে ধাপ ২ আর ধাপ ৪.৫ আবার দেখুন।
  fingerprint ঠিক থাকলে Google-এর ক্যাশ মুছতে ২৪ ঘণ্টা পর্যন্ত লাগতে পারে।
- লগইন করে 🔔 বেল → **ফোন ও কম্পিউটারে নোটিফিকেশন** → চালু করুন। সাথে সাথে একটা "নোটিফিকেশন
  চালু হয়েছে ✓" আসবে।
- অ্যাপ বন্ধ করে নিজের দোকানের চেকআউটে একটা নম্বর দিয়ে বেরিয়ে যান। কয়েক সেকেন্ডের মধ্যে ফোনে
  "নতুন অসম্পূর্ণ অর্ডার" নোটিফিকেশন আসার কথা।

## পরে আপডেট দিতে

সাইটের সব বদল নিজে থেকে অ্যাপে চলে আসে। নতুন `.aab` লাগবে শুধু অ্যাপের নাম, আইকন বা প্যাকেজ
বদলালে। তখন PWABuilder-এ **একই** `signing.keystore` দিয়ে (Signing key → Use mine) নতুন ফাইল
বানিয়ে Version code এক বাড়িয়ে আপলোড করবেন।
