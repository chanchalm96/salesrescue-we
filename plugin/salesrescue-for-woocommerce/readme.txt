=== SalesRescue for WooCommerce ===
Contributors: salesrescue
Tags: abandoned cart, cash on delivery, fraud, courier, bangladesh
Requires at least: 6.2
Tested up to: 7.2
Requires PHP: 7.4
Stable tag: 2.4.1
License: GPLv2 or later
License URI: https://www.gnu.org/licenses/gpl-2.0.html

Recover abandoned checkouts, check courier delivery history before cash on delivery orders and stop fake orders. Made for shops in Bangladesh.

== Description ==

SalesRescue for WooCommerce connects your shop to [SalesRescue](https://salesrescue.com), a service for online shops in Bangladesh that sell with cash on delivery (COD).

**What it does**

* **Abandoned checkout recovery.** When a customer types their phone number at checkout but doesn't finish, the checkout is saved in your SalesRescue panel, so you can call them or send a reminder SMS.
* **Courier risk check before the order.** Checks the customer's delivery history with Bangladeshi couriers (delivered vs. returned parcels) before a COD order is placed.
* **Fake order blocking.** Numbers you blocked in your panel can't place orders.
* **Partial COD.** Risky numbers are asked to send the delivery charge (or, if you choose, the full amount) by bKash or Nagad and enter the TrxID.
* **Risky orders On hold.** A COD order from a risky number starts On hold, so nobody ships it before a confirmation call.
* **Order sync.** New orders and status changes (Completed, Cancelled, Refunded…) appear in your panel, and a lead confirmed on a call can become a WooCommerce order in one click.
* **Risk column** in the orders list and a short courier note on each order.

If SalesRescue can't be reached for any reason, checkout works as normal. Your sales never stop.

The plugin is in English. Bangla and other languages come from translate.wordpress.org.

**You need a SalesRescue account.** The plugin is free; SalesRescue is a paid service with a free trial. Sign up at [salesrescue.com](https://salesrescue.com/signup).

== External services ==

This plugin connects to the SalesRescue service at https://salesrescue.com. It does nothing until you paste your SalesRescue API key in WooCommerce → SalesRescue. Each feature can be turned off separately on that page.

What is sent, and when:

* **On the checkout page** (feature "Abandoned checkout capture"): when the customer types a phone number, the plugin's script sends the phone number, name, address, cart items, delivery charge and cart total to salesrescue.com, so an unfinished checkout can be followed up.
* **When the customer places an order** (feature "Courier risk check"): the phone number, district/city, address and order total are sent to salesrescue.com, which answers whether the order may go ahead, needs an advance payment, or is blocked.
* **When an order is created or its status changes** (feature "Order sync"): the order number, status, customer phone, name, address, products, total, payment method and any advance-payment TrxID are sent to salesrescue.com.
* **In the WordPress admin**: your site address is sent when you test the connection, and the plugin asks salesrescue.com for orders you created from your panel and for the current status of orders shown in the orders list.

The service is provided by SalesRescue. [Terms of Service](https://salesrescue.com/terms) · [Privacy Policy](https://salesrescue.com/privacy) · [Data deletion](https://salesrescue.com/data-deletion)

== Installation ==

1. In WordPress, go to Plugins → Add New, search for "SalesRescue" and click Install, then Activate. (WooCommerce must be active.)
2. Log in to your [SalesRescue panel](https://salesrescue.com/dashboard), open Connection hub and copy the API key from the WordPress plugin card.
3. Go to WooCommerce → SalesRescue, paste the API key and click Save. You'll see a green "Connected" message.

Every setting has a short step-by-step guide beside it.

**Moving from the older SalesRescue plugin** (downloaded from salesrescue.com): install and activate this one. The old plugin is turned off automatically, and your settings and API key carry over. Then delete the old plugin.

== Frequently Asked Questions ==

= Will my checkout stop if SalesRescue is down? =

No. If SalesRescue doesn't answer within a few seconds, the order goes through as normal.

= Does it work with the new block checkout? =

Yes. It works with both the classic checkout and the block checkout, and with High-Performance Order Storage (HPOS).

= Which couriers are checked? =

Delivery history from Steadfast, Pathao, RedX, Paperfly and other Bangladeshi couriers, through the SalesRescue service.

= Is the customer's data safe? =

Data is sent over HTTPS only to salesrescue.com and is used only to run the features you turned on. See the [Privacy Policy](https://salesrescue.com/privacy).

== Screenshots ==

1. Settings page with a step-by-step guide beside each option.
2. SalesRescue risk column in the WooCommerce orders list.
3. A risky number is asked for an advance payment at checkout.

== Changelog ==

= 2.4.1 =
* When you fix a buyer's name or address in a WooCommerce order, SalesRescue now updates the same order automatically (until a parcel is booked).

= 2.4.0 =
* Checkout messages for buyers (advance, SMS code, blocked number) are now in Bangla by default, even on an English site. You can switch back to the site's language in the settings.
* The advance message says why it is asked and that the advance is taken off the total, without showing the buyer's delivery ratio.
* Uses Payment or Send Money as the shop chose in its SalesRescue panel.
* A blocked number is asked to contact the shop instead of trying another number.

= 2.3.1 =
* Updates now come from wordpress.org: when a new version is out, click “update now” on the Plugins page. Your API key and settings stay.

= 2.3.0 =
* Security: the checkout page no longer contains your API key. The typed checkout details go to your own site, which passes them to SalesRescue from the server.
* Styles and scripts are now loaded the WordPress way, only on the SalesRescue page and the orders list.
* Setup reminders show only on the Dashboard and Plugins pages.
* Translations now come from translate.wordpress.org.

= 2.2.1 =
* Orders from a SalesRescue landing page that uses your WooCommerce products now keep the page's own offer price in the WooCommerce order.

= 2.2.0 =
* Stock sync: once you say OK in your SalesRescue panel (new shops: right away), orders that came from Facebook, Messenger, WhatsApp or were typed in take their products out of WooCommerce stock once the parcel is booked, and a returned parcel puts them back. Your WooCommerce stock stays the one stock. Only products with "Manage stock" are touched.

= 2.1.0 =
* SMS code at checkout: when you turn on "SMS code for risky numbers" in your SalesRescue panel, a risky number that isn't paying an advance gets a 6-digit code and enters it before the order goes through. If SalesRescue can't be reached, the order goes ahead as usual.

= 2.0.1 =
* The orders list says "Confirmed" when you mark an order confirmed in SalesRescue (it no longer assumes a call; website orders can be confirmed too).

= 2.0.0 =
* Now named "SalesRescue for WooCommerce" and published on WordPress.org.
* The checkout script ships with the plugin.
* Translations use WordPress language files (Bangla included).
* Replaces the older download; settings carry over and the old plugin is turned off on activation.

= 1.4.0 =
* Risky cash on delivery orders start On hold until you confirm them on a call (can be turned off).
* Very risky numbers can be asked to pay the whole order in advance, if you choose that in your panel.

= 1.3.0 =
* Abandoned checkouts carry the real cart (products, quantities, delivery charge).
* Create the WooCommerce order from a lead the customer confirmed on a call.

== Upgrade Notice ==

= 2.4.1 =
Name and address changes in WooCommerce orders now reach SalesRescue automatically.

= 2.4.0 =
Buyers now see checkout messages in Bangla, with the reason for an advance.

= 2.3.1 =
Future updates come straight from wordpress.org with one click.

= 2.0.0 =
Published on WordPress.org. If you used the older SalesRescue download, this replaces it and keeps your settings.
