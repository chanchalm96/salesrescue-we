# Messenger অটো-লিড চালু করার গাইড

এই গাইড একবারই করতে হবে, SalesRescue-এর মালিক হিসেবে আপনাকে। এরপর প্রতিটা দোকান শুধু
শপ প্যানেল → কানেকশন হাব → "Facebook পেজ যুক্ত করুন" চেপে নিজের পেজ যুক্ত করবে।

সময় লাগবে: সেটআপ ২০–৩০ মিনিট। Meta-র অনুমোদন (App Review) ১ থেকে ৪ সপ্তাহ।
অনুমোদনের আগেও আপনার নিজের পেজে (Genuine Bike Parts) পুরোটা চালু করে টেস্ট করা যাবে।

---

## ধাপ ১: Meta App খুলুন

1. https://developers.facebook.com এ যান, আপনার Facebook দিয়ে লগইন করুন।
   প্রথমবার হলে "Get Started" চেপে ডেভেলপার অ্যাকাউন্ট খুলুন (ফ্রি)।
2. **My Apps → Create App**।
3. Use case: **"Engage with customers on Messenger from Meta"** বেছে নিন।
   (এই অপশন না থাকলে "Other" → App type **Business**।)
4. App name: `SalesRescue`, ইমেইল দিন, Business portfolio থাকলে সেটা বেছে নিন। **Create app**।

## ধাপ ২: App-এর তথ্য (App settings → Basic)

| ঘর | কী লিখবেন |
|---|---|
| App domains | `salesrescue.com` |
| Privacy Policy URL | `https://salesrescue.com/privacy` |
| Terms of Service URL | `https://salesrescue.com/terms` |
| User data deletion | "Data deletion instructions URL" → `https://salesrescue.com/data-deletion` |
| App icon | SalesRescue লোগো (১০২৪×১০২৪ PNG) |
| Category | Business and pages |

নিচে **Save changes**।

এই পাতাতেই **App ID** আর **App Secret** (Show চাপলে দেখাবে) আছে। ধাপ ৪-এ লাগবে।
**App Secret কাউকে দেবেন না, চ্যাটেও না।**

## ধাপ ৩: Facebook Login সেট করুন

1. বাম মেনু → **Add product** (বা Use cases → Customize) → **Facebook Login for Business** বা **Facebook Login** → Set up।
2. **Settings** এ গিয়ে **Valid OAuth Redirect URIs** ঘরে লিখুন:
   ```
   https://salesrescue.com/api/dashboard/messenger/callback
   ```
3. "Login with the JavaScript SDK" বন্ধ থাকলেও চলবে। **Save changes**।

## ধাপ ৪: Hostinger-এ ৩টা তথ্য বসান

Hostinger → Websites → salesrescue.com → **Node.js → Environment variables** এ এই তিনটা যোগ করুন
(বাকি যা আছে সেগুলো যেমন আছে রাখুন):

| নাম | মান |
|---|---|
| `META_APP_ID` | ধাপ ২-এর App ID |
| `META_APP_SECRET` | ধাপ ২-এর App Secret |
| `META_WEBHOOK_VERIFY_TOKEN` | নিজে বানানো একটা লম্বা র‍্যান্ডম লেখা, যেমন `sr-msg-7Hq2pX9vLw4e` |

Save করে **Redeploy** করুন। ২–৩ মিনিট পর শপ প্যানেলের কানেকশন হাবে "Facebook পেজ যুক্ত করুন" বাটন দেখা যাবে
(এর আগে সেখানে "শিগগিরই চালু হচ্ছে" দেখায়)।

## ধাপ ৫: Webhook যুক্ত করুন (ধাপ ৪ শেষ হওয়ার পরে)

1. App → **Messenger → Messenger API Settings** (বা Use cases → Engage with customers on Messenger → Customize)।
2. **Configure webhooks**:
   - Callback URL: `https://salesrescue.com/api/messenger/webhook`
   - Verify token: ধাপ ৪-এর `META_WEBHOOK_VERIFY_TOKEN`-এর হুবহু একই লেখা
   - **Verify and save**। ভুল হলে বুঝবেন ধাপ ৪-এর Redeploy এখনো শেষ হয়নি বা টোকেন মেলেনি।
3. Webhook fields-এ **messages** চালু (Subscribe) করুন।

## ধাপ ৬: নিজের পেজে টেস্ট (অনুমোদন ছাড়াই)

App যতক্ষণ **Development** মোডে আছে, শুধু App-এর অ্যাডমিন/টেস্টাররা পেজ যুক্ত করতে পারে।
আপনি নিজে অ্যাডমিন, তাই:

1. SalesRescue শপ প্যানেল (Genuine Bike Parts) → কানেকশন হাব → **Facebook পেজ যুক্ত করুন**।
2. Facebook-এ পেজ বেছে সব অপশনে Allow দিন। ফিরে এলে "যুক্ত হয়েছে" দেখাবে।
3. অন্য কোনো Facebook অ্যাকাউন্ট থেকে পেজে মেসেজ দিন, যেমন: `নাম রহিম, 01712345678, মিরপুর ১০ ঢাকা`।
   কয়েক সেকেন্ডে লিড তালিকায় "Messenger" লিড আসবে, আর কাস্টমার অটো-রিপ্লাই পাবে।

> Development মোডে মেসেজ শুধু App-এর ভূমিকা আছে এমন মানুষের কাছ থেকে আসে। সবার মেসেজের জন্য ধাপ ৭ লাগবে।

## ধাপ ৭: Business Verification আর App Review

অন্য দোকানের পেজে কাজ করাতে এগুলো লাগবে।

**Business Verification:** Meta Business Suite → Settings → Business info → **Start verification**।
ট্রেড লাইসেন্স / ব্যবসার কাগজ, ঠিকানা আর ফোন লাগবে।

**App Review:** App → **App Review → Permissions and Features**। এই তিনটায় **Request advanced access**:

| অনুমতি | কেন লাগে (ফর্মে লিখবেন) |
|---|---|
| `pages_messaging` | কাস্টমারের মেসেজ পড়ে লিড বানানো আর একটা অটো-রিপ্লাই পাঠানো |
| `pages_manage_metadata` | পেজটাকে আমাদের webhook-এ যুক্ত ও বিচ্ছিন্ন করা |
| `pages_show_list` | দোকান মালিককে তার পেজগুলোর তালিকা দেখানো |

### জমা দেওয়ার লেখা (ইংরেজিতে কপি করে দিন)

**pages_messaging**
> SalesRescue is order management software for small online shops in Bangladesh. Shop owners connect their own Facebook Page. When a customer messages the Page with their phone number to place an order, SalesRescue reads that message to create an order lead in the shop's dashboard (name, phone, address, product) and runs a delivery-risk check. If the shop enables it, we send one automatic reply within the 24-hour window confirming the order was received ("Thank you! We got your number. Our team will call to confirm your order."). We never send promotional messages.

**pages_manage_metadata**
> Needed to subscribe our app to the Page's `messages` webhook after the shop owner connects the Page, and to unsubscribe when they disconnect it from the SalesRescue dashboard.

**pages_show_list**
> Needed to show the shop owner the list of Pages they manage, so they can choose which Page to connect to their SalesRescue shop.

### স্ক্রিনকাস্ট (ভিডিও) কী দেখাবে

১–২ মিনিটের একটা স্ক্রিন রেকর্ডিং, ইংরেজি ভাষায় প্যানেল রেখে (শপ প্যানেলে EN চাপুন):

1. salesrescue.com/login এ লগইন → Connections tab।
2. "Connect Facebook page" চাপা → Facebook-এ পেজ বেছে Allow → ফিরে এসে "Connected"।
3. অন্য অ্যাকাউন্ট থেকে পেজে মেসেজ: `Rahim, 01712345678, Mirpur 10 Dhaka`।
4. সেই অ্যাকাউন্টে অটো-রিপ্লাই আসা দেখানো।
5. SalesRescue-এর Leads tab-এ নতুন "Messenger" লিড আর রিস্ক রেজাল্ট দেখানো।
6. Connections tab থেকে "Turn off" চেপে বন্ধ করা দেখানো।

Reviewer-এর জন্য একটা টেস্ট লগইন দিতে হবে: শপ প্যানেলে একটা টেস্ট দোকানের ইমেইল ও পাসওয়ার্ড।

## ধাপ ৮: Live করুন

অনুমোদন পেলে App-এর ওপরে **App Mode: Development → Live** করে দিন।
এখন থেকে যেকোনো দোকান নিজের পেজ যুক্ত করতে পারবে।

---

## সমস্যা হলে

| সমস্যা | কী করবেন |
|---|---|
| কানেকশন হাবে "শিগগিরই চালু হচ্ছে" দেখায় | ধাপ ৪-এর ভ্যারিয়েবল বসিয়ে Redeploy হয়নি |
| Webhook Verify ব্যর্থ | Verify token দুই জায়গায় হুবহু এক কিনা দেখুন, Redeploy শেষ হয়েছে কিনা দেখুন |
| পেজ যুক্ত হয় কিন্তু লিড আসে না | ধাপ ৫-এ `messages` field Subscribe করা আছে কিনা; Development মোডে মেসেজদাতার App-এ ভূমিকা আছে কিনা |
| "শেষবার একটা মেসেজে সমস্যা হয়েছিল" দেখায় | পেজের পাসওয়ার্ড বদলালে বা অনুমতি সরালে টোকেন বাতিল হয়; আবার "Facebook পেজ যুক্ত করুন" চাপুন |
| অটো-রিপ্লাই যায় না | `pages_messaging` অনুমোদন লাগবে (Development মোডে শুধু টেস্টারদের যায়) |

## কারিগরি তথ্য (ডেভেলপারের জন্য)

- Webhook: `GET/POST /api/messenger/webhook` (X-Hub-Signature-256 যাচাই হয়)
- Login: `/api/dashboard/messenger/connect` → Facebook → `/api/dashboard/messenger/callback`
- পেজ টোকেন ডাটাবেসে AES-256-GCM দিয়ে এনক্রিপ্ট করা (`SESSION_SECRET` থেকে কী)।
- চ্যাটের লেখা ৪৮ ঘণ্টা পর মুছে যায় (`pruneMessenger`)।
- Graph API ভার্সন বদলাতে: `META_GRAPH_VERSION` (ডিফল্ট `v24.0`)।
