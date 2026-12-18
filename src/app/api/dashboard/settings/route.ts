import { connection } from "next/server";
import { requireStore } from "@/lib/auth";
import {
  HttpError,
  boolField,
  intField,
  json,
  optionalText,
  readJson,
  textField,
  toErrorResponse,
} from "@/lib/http";
import { getCourierPlan } from "@/lib/courier-access";
import {
  COURIER_PROVIDERS,
  PLATFORMS,
  settingsStore,
  SMS_PROVIDERS,
  updateStoreSettings,
  type SettingsPatch,
} from "@/lib/stores";

export async function GET() {
  await connection();
  try {
    const store = await requireStore();
    const courierPlan = await getCourierPlan(store);
    return json({ ok: true, settings: settingsStore(store), courierPlan });
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function PATCH(request: Request) {
  await connection();
  try {
    const store = await requireStore();
    const body = await readJson(request);
    const patch: SettingsPatch = {};

    if ("name" in body) {
      const name = textField(body.name, 80);
      if (name.length < 2) throw new HttpError(400, "স্টোরের নাম দিন।");
      patch.name = name;
    }
    if ("ownerName" in body) {
      const ownerName = textField(body.ownerName, 80);
      if (ownerName.length < 2) throw new HttpError(400, "আপনার নাম দিন।");
      patch.owner_name = ownerName;
    }
    if ("phone" in body) patch.phone = optionalText(body.phone, 30);
    if ("platform" in body) {
      const platform = textField(body.platform, 40);
      if (!PLATFORMS.includes(platform as (typeof PLATFORMS)[number])) {
        throw new HttpError(400, "প্ল্যাটফর্ম সঠিক নয়।");
      }
      patch.platform = platform;
    }
    if ("partialCodEnabled" in body) patch.partial_cod_enabled = boolField(body.partialCodEnabled, true);
    if ("riskThreshold" in body) patch.risk_threshold = intField(body.riskThreshold, 60, 0, 100);
    if ("dhakaAdvance" in body) patch.dhaka_advance = intField(body.dhakaAdvance, 70, 0, 100000);
    if ("outsideDhakaAdvance" in body) {
      patch.outside_dhaka_advance = intField(body.outsideDhakaAdvance, 130, 0, 100000);
    }
    if ("bkashNumber" in body) patch.bkash_number = optionalText(body.bkashNumber, 30);
    if ("nagadNumber" in body) patch.nagad_number = optionalText(body.nagadNumber, 30);
    if ("smsProvider" in body) {
      const provider = textField(body.smsProvider, 40);
      if (!SMS_PROVIDERS.includes(provider as (typeof SMS_PROVIDERS)[number])) {
        throw new HttpError(400, "SMS প্রোভাইডার সঠিক নয়।");
      }
      patch.sms_provider = provider;
    }
    if ("smsApiKey" in body) patch.sms_api_key = optionalText(body.smsApiKey, 300);
    if ("smsSenderId" in body) patch.sms_sender_id = optionalText(body.smsSenderId, 40);
    if ("smsDelayMinutes" in body) patch.sms_delay_minutes = intField(body.smsDelayMinutes, 30, 1, 1440);
    if ("smsTemplateBn" in body) patch.sms_template_bn = optionalText(body.smsTemplateBn, 500);
    if ("courierApiProvider" in body || "courierApiKey" in body) {
      const requested = textField(
        "courierApiProvider" in body ? body.courierApiProvider : store.courierApiProvider,
        40,
      );
      if (!COURIER_PROVIDERS.includes(requested as (typeof COURIER_PROVIDERS)[number])) {
        throw new HttpError(400, "কুরিয়ার প্রোভাইডার সঠিক নয়।");
      }
      const key = optionalText("courierApiKey" in body ? body.courierApiKey : store.courierApiKey, 300);
      patch.courier_api_key = key;
      patch.courier_api_provider = key ? "bdcourier" : requested === "bdcourier" ? "bdcourier" : "manual";
    }
    if ("telegramBotToken" in body) patch.telegram_bot_token = optionalText(body.telegramBotToken, 200);
    if ("telegramChatId" in body) patch.telegram_chat_id = optionalText(body.telegramChatId, 64);
    if ("avgReturnCost" in body) patch.avg_return_cost = intField(body.avgReturnCost, 130, 0, 100000);

    const updated = await updateStoreSettings(store.id, patch);
    if (!updated) throw new HttpError(404, "স্টোর পাওয়া যায়নি।");
    const courierPlan = await getCourierPlan(updated);
    return json({ ok: true, settings: settingsStore(updated), courierPlan });
  } catch (error) {
    return toErrorResponse(error);
  }
}
