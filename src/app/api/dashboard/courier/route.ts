import { connection } from "next/server";
import { audit } from "@/lib/audit";
import { requireStore } from "@/lib/auth";
import { confirmedWaiting, connectSteadfast, courierSettings, disconnectCourier } from "@/lib/courier-booking";
import { appOrigin, HttpError, json, readJson, textField, toErrorResponse } from "@/lib/http";
import { parcelPrefs, saveParcelPrefs } from "@/lib/parcel-notify";

/** The shop's courier account for booking parcels (Steadfast). */
export async function GET(request: Request) {
  await connection();
  try {
    const store = await requireStore();
    const withBalance = new URL(request.url).searchParams.get("balance") === "1";
    const [settings, waiting, prefs] = await Promise.all([
      courierSettings(store.id, appOrigin(request), withBalance),
      confirmedWaiting(store.id),
      parcelPrefs(store.id),
    ]);
    return json({ ok: true, ...settings, waiting, ...prefs });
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
    if (action === "prefs") {
      await saveParcelPrefs(store.id, {
        parcelSms: typeof body.parcelSms === "boolean" ? body.parcelSms : undefined,
        ndrSms: typeof body.ndrSms === "boolean" ? body.ndrSms : undefined,
        autoBook: typeof body.autoBook === "boolean" ? body.autoBook : undefined,
      });
      return json({ ok: true, ...(await parcelPrefs(store.id)) });
    }
    if (action === "disconnect") {
      await disconnectCourier(store.id);
      await audit({ actor: { type: "store", id: store.id, label: store.name }, action: "courier.disconnect", storeId: store.id }).catch(() => undefined);
    } else {
      const apiKey = textField(body.apiKey, 200).trim();
      const secretKey = textField(body.secretKey, 200).trim();
      if (apiKey.length < 8 || secretKey.length < 8) throw new HttpError(400, "Steadfast-এর API Key আর Secret Key দুটোই দিন।");
      await connectSteadfast(store.id, { apiKey, secretKey });
      await audit({ actor: { type: "store", id: store.id, label: store.name }, action: "courier.connect", storeId: store.id, details: { provider: "steadfast" } }).catch(() => undefined);
    }
    const settings = await courierSettings(store.id, appOrigin(request), action !== "disconnect");
    return json({ ok: true, ...settings, waiting: await confirmedWaiting(store.id), ...(await parcelPrefs(store.id)) });
  } catch (error) {
    return toErrorResponse(error);
  }
}
