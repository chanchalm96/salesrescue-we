import { connection } from "next/server";
import { OWNER_ONLY_MESSAGE, requireStore } from "@/lib/auth";
import { assignLead } from "@/lib/team";
import { getSql } from "@/lib/db";
import { boolField, HttpError, json, moneyField, optionalText, readJson, textField, toErrorResponse } from "@/lib/http";
import { dhakaFromText } from "@/lib/message-parse";
import {
  CALL_STATUSES,
  deleteLead,
  findLead,
  LEAD_STATUSES,
  readCartItems,
  updateLeadCall,
  updateLeadDetails,
  updateLeadStatus,
  type CallStatus,
  type LeadStatus,
} from "@/lib/leads";
import { normalizeBdPhone } from "@/lib/phone";
import { requestWooOrder, wooOrderBlocker } from "@/lib/woo-orders";
import { bookLeadCourier, courierBlocker, markSentElsewhere } from "@/lib/courier-booking";
import { parcelPrefs } from "@/lib/parcel-notify";
import { addressNeedsDetail } from "@/lib/place-suggest";

function assertId(id: string) {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
    throw new HttpError(404, "লিড পাওয়া যায়নি।");
  }
}

/** One lead, e.g. opened from a notification when it isn't in the loaded list. */
export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  await connection();
  try {
    const store = await requireStore();
    const { id } = await context.params;
    assertId(id);
    const lead = await findLead(store.id, id);
    if (!lead) throw new HttpError(404, "লিড পাওয়া যায়নি।");
    const addressIncomplete = !lead.courierConsignmentId && lead.status !== "closed" && lead.status !== "blocked" && addressNeedsDetail(lead.address);
    return json({ ok: true, lead: { ...lead, addressIncomplete } });
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  await connection();
  try {
    const store = await requireStore();
    const { id } = await context.params;
    assertId(id);
    const body = await readJson(request);
    const lead = await findLead(store.id, id);
    if (!lead) throw new HttpError(404, "লিড পাওয়া যায়নি।");

    if (body.blacklist === true) {
      const phone = lead.phoneNormalized ? normalizeBdPhone(lead.phoneNormalized) : null;
      if (!phone?.ok) throw new HttpError(400, "এই লিডে সঠিক ফোন নম্বর নেই।");
      const sql = getSql();
      // "Block the IP too" copies the order's hashed IP onto the entry; the IP part lasts 7 days.
      await sql.query(
        `INSERT INTO blacklist (store_id, phone_normalized, reason, ip_hash)
         SELECT $1, $2, $3, CASE WHEN $4::boolean THEN l.ip_hash END FROM leads l WHERE l.store_id = $1 AND l.id = $5
         ON CONFLICT (store_id, phone_normalized) DO UPDATE
           SET ip_hash = COALESCE(EXCLUDED.ip_hash, blacklist.ip_hash),
               created_at = CASE WHEN EXCLUDED.ip_hash IS NOT NULL THEN now() ELSE blacklist.created_at END`,
        [store.id, phone.phone, textField(body.reason, 200) || "ড্যাশবোর্ড থেকে যোগ করা", body.blockIp === true, id],
      );
      const updated = await updateLeadStatus(store.id, id, "blocked");
      return json({ ok: true, lead: updated });
    }

    // "অর্ডারের তথ্য বসান": name, address, area, product and price, e.g. on a Messenger lead that came without them.
    if (body.details && typeof body.details === "object") {
      const d = body.details as Record<string, unknown>;
      const lead = await findLead(store.id, id);
      if (!lead) throw new HttpError(404, "লিডটি পাওয়া যায়নি।");
      if (lead.courierConsignmentId) throw new HttpError(409, "পার্সেল কুরিয়ারে চলে গেছে, এখন তথ্য বদলালে কুরিয়ারে যাবে না। কুরিয়ারের প্যানেল থেকে বদলান।");
      const items = "items" in d ? readCartItems(d.items) : undefined;
      if (items !== undefined && lead.wcOrderState && lead.wcOrderState !== "failed") {
        throw new HttpError(409, "এই লিডের WooCommerce অর্ডার আগেই বানানো হয়েছে। পণ্য বদলাতে সাইটের অর্ডারে বদলান।");
      }
      const address = "address" in d ? optionalText(d.address, 500) : undefined;
      const district = "district" in d ? optionalText(d.district, 80) : undefined;
      const updated = await updateLeadDetails(store.id, id, {
        customerName: "customerName" in d ? optionalText(d.customerName, 120) : undefined,
        address,
        district,
        isDhaka:
          "isDhaka" in d && d.isDhaka !== null && d.isDhaka !== ""
            ? boolField(d.isDhaka, true)
            : address !== undefined || district !== undefined
              ? dhakaFromText(district ?? lead.district, address ?? lead.address)
              : undefined,
        productSummary: "productSummary" in d ? optionalText(d.productSummary, 300) : undefined,
        cartValue: "cartValue" in d ? moneyField(d.cartValue) : undefined,
        cartItems: items,
      });
      const addressIncomplete = updated ? !updated.courierConsignmentId && updated.status !== "closed" && updated.status !== "blocked" && addressNeedsDetail(updated.address) : false;
      return json({ ok: true, lead: updated ? { ...updated, addressIncomplete } : null });
    }

    if ("assignedMemberId" in body) {
      // Only the owner gives orders to team members.
      if (store.memberId) throw new HttpError(403, OWNER_ONLY_MESSAGE);
      const memberId = body.assignedMemberId === null || body.assignedMemberId === "" ? null : textField(body.assignedMemberId, 40);
      if (memberId && !/^[0-9a-f-]{36}$/i.test(memberId)) throw new HttpError(400, "মডারেটর সঠিক নয়।");
      await assignLead(store.id, id, memberId);
      return json({ ok: true, lead: await findLead(store.id, id) });
    }

    if (typeof body.courierSentElsewhere === "boolean") {
      // "Already sent to the courier" from the lead card, or its undo.
      const updated = await markSentElsewhere(store.id, id, body.courierSentElsewhere);
      return json({ ok: true, lead: updated });
    }

    if ("callStatus" in body || "callNote" in body || "callbackAt" in body) {
      let callStatus: CallStatus | undefined;
      if ("callStatus" in body) {
        const value = textField(body.callStatus, 20);
        if (!CALL_STATUSES.includes(value as CallStatus)) throw new HttpError(400, "কলের অবস্থা সঠিক নয়।");
        callStatus = value as CallStatus;
      }
      const callNote = "callNote" in body ? optionalText(body.callNote, 500) : undefined;
      let callbackAt: string | null | undefined;
      if ("callbackAt" in body) {
        if (body.callbackAt === null || body.callbackAt === "") {
          callbackAt = null;
        } else {
          const when = new Date(textField(body.callbackAt, 40));
          const now = Date.now();
          if (Number.isNaN(when.getTime()) || when.getTime() < now - 60_000 || when.getTime() > now + 30 * 86_400_000) {
            throw new HttpError(400, "কল করার সময় সঠিক নয়।");
          }
          callbackAt = when.toISOString();
        }
      }
      let updated = await updateLeadCall(store.id, id, { callStatus, callNote, callbackAt }, store.memberId);
      let wooOrder: string | null = null;
      // "Create the Woo order when a call confirms it" is on: do it now, quietly skipping leads that can't.
      if (callStatus === "confirmed" && lead.callStatus !== "confirmed" && store.autoWcOrder && updated && !updated.wcOrderState) {
        if (!wooOrderBlocker(store, updated)) {
          const result = await requestWooOrder(store, id).catch(() => null);
          if (result) {
            wooOrder = result.state;
            updated = result.lead ?? updated;
          }
        }
      }
      // "Book the parcel when a call confirms it" is on: send it to the courier now.
      let courier: { booked: boolean; error?: string } | null = null;
      if (callStatus === "confirmed" && lead.callStatus !== "confirmed" && store.courierBooking && updated && !updated.courierConsignmentId) {
        const prefs = await parcelPrefs(store.id).catch(() => null);
        if (prefs?.autoBook) {
          const blocker = courierBlocker(updated);
          if (blocker) {
            courier = { booked: false, error: blocker };
          } else {
            try {
              const booked = await bookLeadCourier(store, id);
              if (booked) updated = booked;
              courier = { booked: true };
            } catch (caught) {
              courier = { booked: false, error: caught instanceof Error ? caught.message : "কুরিয়ারে পাঠানো যায়নি।" };
            }
          }
        }
      }
      return json({ ok: true, lead: updated, wooOrder, courier });
    }

    const status = textField(body.status, 40);
    if (!LEAD_STATUSES.includes(status as LeadStatus)) throw new HttpError(400, "স্ট্যাটাস সঠিক নয়।");
    const updated = await updateLeadStatus(store.id, id, status as LeadStatus);
    return json({ ok: true, lead: updated });
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function DELETE(_request: Request, context: { params: Promise<{ id: string }> }) {
  await connection();
  try {
    const store = await requireStore();
    if (store.memberId) throw new HttpError(403, "অর্ডার মুছতে পারেন শুধু দোকানের মালিক।");
    const { id } = await context.params;
    assertId(id);
    const removed = await deleteLead(store.id, id);
    if (!removed) throw new HttpError(404, "লিড পাওয়া যায়নি।");
    return json({ ok: true });
  } catch (error) {
    return toErrorResponse(error);
  }
}
