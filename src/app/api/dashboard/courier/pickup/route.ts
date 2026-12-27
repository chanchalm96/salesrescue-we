import { connection } from "next/server";
import { audit } from "@/lib/audit";
import { requireStore } from "@/lib/auth";
import { notePickupOutside, pickupStations, pickupView, requestPickup, savePickupPlace } from "@/lib/courier-pickup";
import { HttpError, intField, json, readJson, textField, toErrorResponse } from "@/lib/http";

/** Today's booked parcels, the saved pickup place and today's rider requests; ?stations=1 lists thanas. */
export async function GET(request: Request) {
  await connection();
  try {
    const store = await requireStore();
    if (new URL(request.url).searchParams.get("stations") === "1") {
      return json({ ok: true, stations: await pickupStations(store.id) });
    }
    return json(await pickupView(store.id));
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function POST(request: Request) {
  await connection();
  try {
    const store = await requireStore();
    const body = await readJson(request);
    const action = textField(body.action, 20);
    if (action === "place") {
      await savePickupPlace(store.id, {
        address: textField(body.address, 300),
        phone: textField(body.phone, 20),
        stationId: intField(body.stationId, 0, 0, 1_000_000),
        addressId: intField(body.addressId, 0, 0, 2_000_000_000),
      });
    } else if (action === "request") {
      const note = textField(body.note, 200).trim() || null;
      await requestPickup(store.id, { quantity: intField(body.quantity, 0, 0, 1000), note, again: body.again === true });
      await audit({
        actor: { type: "store", id: store.id, label: store.name },
        action: "courier.pickup",
        storeId: store.id,
        targetType: "store",
        targetId: store.id,
        details: { quantity: body.quantity },
      }).catch(() => undefined);
    } else if (action === "outside") {
      await notePickupOutside(store.id, intField(body.quantity, 1, 1, 500));
    } else {
      throw new HttpError(400, "অনুরোধটি বোঝা যায়নি।");
    }
    return json(await pickupView(store.id));
  } catch (error) {
    return toErrorResponse(error);
  }
}
