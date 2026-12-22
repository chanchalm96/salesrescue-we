# SalesRescue অ্যাপ: Play Store আর Firebase-এর কাজ

## ১. Firebase (অ্যাপ বন্ধ থাকলেও নতুন অর্ডারের নোটিফিকেশন)

মালিককে যা করতে হবে (একবারই, ফ্রি):

1. https://console.firebase.google.com এ গিয়ে **Add project** → নাম `SalesRescue` → Google Analytics বন্ধ রাখলেও চলবে।
2. প্রজেক্ট খুললে **Android** আইকন চাপুন।
   - Package name: `com.salesrescue.app` (হুবহু এটাই)
   - App nickname: SalesRescue
   - **Register app** চাপুন।
3. **google-services.json** ডাউনলোড হবে। এই ফাইলটা Claude-কে চ্যাটে ফাইল হিসেবে পাঠান। এটা অ্যাপের ভেতরে বসে, পাসওয়ার্ডের মতো গোপন নয়।
4. বাম পাশে ⚙️ **Project settings** → **Service accounts** → **Generate new private key** → একটা JSON ফাইল নামবে।
   - **এই ফাইলটা গোপন। চ্যাটে পাঠাবেন না।**
   - hPanel → Node.js → Environment variables-এ নতুন variable:
     নাম `FCM_SERVICE_ACCOUNT`, মান = ফাইলের পুরো লেখা (Notepad-এ খুলে সব কপি করে বসান)।
   - তারপর সাইট আবার deploy/restart করুন।

এরপর Claude নতুন APK বানাবে। লগইন করলে অ্যাপ একবার নোটিফিকেশনের অনুমতি চাইবে।

## ২. Play Store

### অ্যাকাউন্ট
- https://play.google.com/console → $25 একবার।
- ব্যক্তিগত অ্যাকাউন্ট হলে: প্রথমে **Closed testing**-এ অন্তত **১২ জন টেস্টার** টানা **১৪ দিন** অ্যাপ চালু রাখতে হয়, তারপর Production-এর আবেদন।
- প্রতিষ্ঠানের অ্যাকাউন্ট হলে (D-U-N-S নম্বর লাগে) এই ১৪ দিনের নিয়ম নেই। Business Verification ("Sales Rescue") আগে থেকেই আছে, তাই প্রতিষ্ঠান হিসেবে খোলা ভালো হতে পারে।

### আপলোড
- Play Store **AAB** ফাইল চায় (APK নয়)। Claude একই চাবি দিয়ে `bundleRelease` বানিয়ে দেবে।
- **Play App Signing** চালু করার সময় "Use my own key" / বর্তমান চাবি ব্যবহার করুন, যাতে সরাসরি APK আর Play Store-এর অ্যাপ একই থাকে।

### দোকানের পাতা (Store listing)

**App name:** SalesRescue – অর্ডার ও COD রক্ষা

**Short description (বাংলা, ৮০ অক্ষরের মধ্যে):**
অসম্পূর্ণ অর্ডার ফেরান, ভুয়া COD ধরুন, Steadfast-এ এক চাপে পার্সেল পাঠান।

**Short description (English):**
Recover lost orders, catch fake COD, book Steadfast parcels in one tap.

**Full description (বাংলা):**

SalesRescue বাংলাদেশের অনলাইন আর Facebook পেজের বিক্রেতাদের জন্য। হারানো অর্ডার ফেরানো, ভুয়া অর্ডার আটকানো আর পার্সেলের টাকার হিসাব, সব এক অ্যাপে।

• নতুন অর্ডার আর অসম্পূর্ণ চেকআউট সাথে সাথে দেখুন
• কুরিয়ার রেশিও দেখে ঝুঁকিপূর্ণ কাস্টমার চিনুন (Steadfast, Pathao, RedX ও অন্যান্য)
• এক চাপে কল, WhatsApp আর তৈরি মেসেজ
• কল কনফার্ম হলে Steadfast-এ পার্সেল বুক, একসাথে অনেকগুলো
• বারকোডসহ পার্সেলের লেবেল প্রিন্ট
• কুরিয়ারের COD টাকা আর মাসের আসল লাভের হিসাব
• পুরনো কাস্টমারকে আবার কেনার SMS, রিভিউ চাওয়া
• ব্ল্যাকলিস্ট, আংশিক COD (bKash/Nagad অগ্রিম)
• আঙুলের ছাপ দিয়ে অ্যাপ লক
• বাংলা আর English, লাইট আর ডার্ক মোড

অ্যাকাউন্ট খুলতে salesrescue.com — ১৪ দিন ফ্রি।

**Full description (English):**

SalesRescue is built for Bangladeshi online and Facebook-page sellers: recover lost orders, stop fake COD orders and keep track of courier money, all in one app.

• See new orders and incomplete checkouts as they happen
• Spot risky customers by courier delivery ratio (Steadfast, Pathao, RedX and more)
• One-tap call, WhatsApp and ready messages
• Book Steadfast parcels when a call is confirmed, many at once
• Print parcel labels with barcodes
• Courier COD money and real monthly profit
• Win-back and review SMS to past customers
• Blacklist, partial COD with bKash/Nagad advance
• Fingerprint app lock
• Bangla and English, light and dark mode

Create an account at salesrescue.com — 14 days free.

**Category:** Business · **Contact email:** support@salesrescue.com · **Website:** https://salesrescue.com
**Privacy policy:** https://salesrescue.com/privacy

### ছবি যা লাগবে
- অ্যাপ আইকন 512×512 (আছে)
- Feature graphic 1024×500
- ফোনের স্ক্রিনশট অন্তত ২টা (ভালো হয় ৪–৬টা): হোম, অর্ডারের তালিকা, অর্ডারের বিস্তারিত, ঝুঁকি চেক, পার্সেল ও লেবেল, টাকার হিসাব।
  মালিক নিজের ফোনে টেস্ট দোকানে লগইন করে স্ক্রিনশট নেবেন (আসল কাস্টমারের নাম-নম্বর যেন না থাকে)।

### Data safety ফর্মের উত্তর
- **Data collected:**
  - Personal info → Name, Email, Phone number (দোকান মালিকের অ্যাকাউন্টের জন্য) — App functionality, Account management
  - Photos → দোকানের লোগো (মালিক নিজে দিলে) — App functionality
  - App info → Crash/diagnostics: না
  - দোকানের কাস্টমারদের নাম, ফোন, ঠিকানা অ্যাপে দেখানো হয়; এগুলো মালিকের নিজের ব্যবসার তথ্য, সার্ভারে রাখা — "Personal info: Name, Phone, Address" হিসেবে উল্লেখ করুন, উদ্দেশ্য App functionality
- **Shared with third parties:** কুরিয়ার (Steadfast) — শুধু মালিক পার্সেল পাঠালে, পার্সেলের জন্য দরকারি তথ্য
- **Encrypted in transit:** হ্যাঁ (HTTPS)
- **Users can request deletion:** হ্যাঁ — অ্যাপের অ্যাকাউন্ট পাতা থেকে, আর https://salesrescue.com/data-deletion
- **Ads:** নেই

### অনুমতি (Permissions) কেন লাগে
- ইন্টারনেট — সার্ভারের সাথে কথা বলতে
- নোটিফিকেশন — নতুন অর্ডারের খবর
- আঙুলের ছাপ — অ্যাপ লক (মালিক চালু করলে)
- ভাইব্রেশন — নতুন অর্ডারের সতর্কতা
- ছবি বাছাই — শুধু লোগো দেওয়ার সময়, Android-এর নিজের ছবি বাছাইয়ের পাতা দিয়ে
- ক্যামেরা, মাইক্রোফোন, SMS, কল লগ, লোকেশন — **কোনোটাই নেয় না**

### Content rating
প্রশ্নাবলিতে সব "No" (হিংসা, জুয়া, প্রাপ্তবয়স্ক বিষয় নেই) → Everyone।

### Target audience
18+ (ব্যবসায়ীদের জন্য)।

### টেস্টার পাওয়ার উপায়
- নিজের পরিচিত ১২+ জন বিক্রেতা বা বন্ধু, যাদের Gmail আছে।
- Play Console → Testing → Closed testing → Testers-এ তাদের Gmail দিন, লিংক পাঠান।
- ১৪ দিন অ্যাপ ইনস্টল রাখতে হবে; মাঝে মাঝে খুললে ভালো।
