=== SalesRescue for WooCommerce ===
Contributors: salesrescue
Tags: woocommerce, abandoned cart, cod, fraud, bangladesh
Requires at least: 6.0
Tested up to: 6.8
Requires PHP: 7.4
Stable tag: 1.4.0
License: GPLv2 or later

Abandoned checkout recovery, courier risk check, fake order blocking, partial COD and order sync for Bangladeshi WooCommerce shops.

== Description ==

* অসম্পূর্ণ চেকআউট ধরে SalesRescue প্যানেলে পাঠায়, সময়মতো বাংলা SMS যায়।
* অর্ডারের আগে কুরিয়ার ডেলিভারি রেশিও দেখে; ব্লকলিস্টের নম্বর আটকায়।
* ঝুঁকির COD অর্ডারে bKash/Nagad-এ অগ্রিম ডেলিভারি চার্জ আর TrxID চায়।
* প্রতিটা অর্ডার আর তার অবস্থা (Completed, Cancelled, Refunded…) প্যানেলে সিঙ্ক করে।
* অর্ডার তালিকায় রিস্ক ব্যাজ আর অর্ডার নোটে কুরিয়ার রেশিও দেখায়।

SalesRescue সাড়া না দিলে অর্ডার কখনো আটকায় না।

== Installation ==

1. Plugins → Add New → Upload Plugin → এই zip বেছে Install → Activate।
2. WooCommerce → SalesRescue → API key পেস্ট করে Save।
3. "সংযোগ পরীক্ষা করুন" চাপুন।

== Changelog ==

= 1.4.0 =
* Risky cash on delivery orders start On hold until you confirm them on a call (can be turned off).
* Very risky numbers can be asked to pay the whole order in advance, if you choose that in your panel.

= 1.3.0 =
* Abandoned checkouts now carry the real cart (products, quantities, delivery charge).
* Create the WooCommerce order from a lead the customer confirmed on a call, with one click in SalesRescue (or automatically, if turned on).

= 1.2.0 =
* The SalesRescue column in the orders list follows your panel: new threshold, confirmed, fake, blocked, cancelled.

= 1.1.0 =
* Step-by-step guide beside every setting.
* English by default; Bangla when WordPress is set to Bangla.
* Connection is checked automatically when you save the API key.

= 1.0.0 =
* প্রথম সংস্করণ।
