# Meta App Review — SalesRescue (Messenger auto leads)

কপি করে Meta-র ফর্মে বসানোর জন্য। প্রতিটা পারমিশনের "How will your app use this permission?"
ঘরে নিচের ইংরেজি লেখা দিন। সব পারমিশনের জন্য একই ভিডিও দেওয়া যায়।

Permissions to request (Advanced access): `pages_show_list`, `business_management`,
`pages_manage_metadata`, `pages_messaging`, Business Asset User Profile Access.
Do **not** request anything else (`pages_read_engagement`, `email`, Instagram, ads, ...).

---

## 1. pages_show_list

SalesRescue is an order-management tool for small online shops in Bangladesh. When a shop
owner clicks "Connect Facebook Page" in our dashboard (Connection Hub → Messenger), we use
pages_show_list to show the list of Pages they manage, so they can choose which Page to
connect. We only show the Page name to the owner; we do not store the list. Without this
permission the shop owner cannot pick their Page.

## 2. business_management

Many shop owners in Bangladesh manage their Page through a Business portfolio instead of
their personal profile. After the owner logs in with Facebook Login for Business, we use
business_management only to read the Pages owned by or shared with their business
(owned_pages / client_pages), so those Pages also appear in the Page picker. We do not create,
change or delete anything in their Business portfolio.

## 3. pages_manage_metadata

After the shop owner selects a Page, we call POST /{page-id}/subscribed_apps with
subscribed_fields=messages so that our webhook receives new messages sent to that Page.
When the owner clicks "Disconnect", we remove the subscription (DELETE subscribed_apps).
We use this permission only to manage our own app's webhook subscription on Pages the
owner chose to connect.

## 4. pages_messaging

Customers often place orders by sending a Facebook Page a message with their name, phone
number and address. When such a message arrives through the webhook, SalesRescue reads it,
saves the order as a lead in the shop's dashboard (Leads & Orders), and sends the customer
one automatic reply from the Page confirming that the order was received and the shop will
call them. Replies are only sent within the 24-hour standard messaging window, only in
response to a message from the customer, and never as promotional messages. The shop owner
can turn the auto reply off.

## 5. Business Asset User Profile Access

When a customer messages a connected Page, we read the sender's first_name and last_name
(GET /{psid}?fields=first_name,last_name with the Page token) to fill the customer name on
the lead, so the shop knows who placed the order when they call to confirm it. We use the
name only inside that shop's own dashboard and do not share it with anyone else.

---

## Screencast script (একটা ভিডিও, ২–৩ মিনিট)

ভিডিওতে সব লেখা ইংরেজিতে দেখাবেন: প্যানেলের উপরের **EN** বোতাম চাপুন। কম্পিউটারের
স্ক্রিন রেকর্ড করুন (Windows: Xbox Game Bar `Win+Alt+R`, বা OBS)। মাইক না হলেও চলবে, তবে
প্রতিটা ধাপে ১–২ সেকেন্ড থামবেন।

1. Open https://salesrescue.com/login and log in to the test shop.
2. Switch the panel to English (EN at the top).
3. Left menu → **Connection Hub** → Messenger card → **Connect Facebook Page**.
4. The Facebook login dialog opens: show the permission screen and click **Continue / Allow**.
   *(this shows pages_show_list, business_management)*
5. Back in SalesRescue, choose the Page from the list and confirm. The card shows
   "Connected". *(pages_manage_metadata: webhook subscription)*
6. Open Messenger (another account or a phone) and send the Page:
   `Name: Rahim, Phone: 01711000000, Address: Mirpur 10, Dhaka, 1 shirt`
7. Show the automatic reply arriving in that chat. *(pages_messaging)*
8. Back in SalesRescue → **Leads & Orders**: show the new lead with the customer's name,
   phone and address, and the source "Messenger". *(Business Asset User Profile Access)*
9. Optional: Connection Hub → **Disconnect** to show the owner can remove the Page.

## Testing instructions (App settings → Basic → Provide testing instructions)

Use the text already given in chat. Put the test shop's email and password only in Meta's
form, never in code or chat.

## Data use answers (if asked)

- Data stored: Page id and Page access token (encrypted), message text, customer name,
  phone and address extracted from the message.
- Purpose: create order leads for the shop and send one confirmation reply.
- Shared with third parties: No. Sold: No.
- Deletion: https://salesrescue.com/data-deletion — the shop can disconnect the Page and
  delete leads at any time; customers can ask the shop or email support@salesrescue.com.
