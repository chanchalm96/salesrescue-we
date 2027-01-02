import { RED_ACTIONS } from "@/lib/cod-decision";
import { connection } from "next/server";
import { requireOwner, requireStore } from "@/lib/auth";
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
import { parseAllowedDomains } from "@/lib/allowed-domains";
import { isMonitorableUrl } from "@/lib/checkout-monitor";
import { normalizeWaTemplates } from "@/lib/wa-templates";
import { storePlanLimits } from "@/lib/billing";
import { getCourierPlan } from "@/lib/courier-access";
import { rerateOpenRiskLeads } from "@/lib/leads";
import {
  COURIER_PROVIDERS,
  PLATFORMS,
  cleanPlatforms,
  settingsStore,
  SMS_PROVIDERS,
  updateStoreSettings,
  type SettingsPatch,
} from "@/lib/stores";

export async function GET() {
  await connection();
  try {
    const store = await requireStore();
    const [courierPlan, limits] = await Promise.all([getCourierPlan(store), storePlanLimits(store)]);
    const settings = settingsStore(store);
    // A moderator sees what the order pages need (templates, advances), never keys or tokens.
    if (store.memberId) {
      settings.smsApiKey = "";
      settings.courierApiKey = "";
      settings.telegramBotToken = "";
      settings.telegramChatId = "";
    }
    return json({ ok: true, settings, courierPlan, features: limits.features });
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function PATCH(request: Request) {
  await connection();
  try {
    const store = await requireOwner();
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
      // An older client set one platform: drop the saved list so it is worked out again.
      if (!("platforms" in body)) patch.platforms = null;
    }
    if ("platforms" in body) {
      const list = Array.isArray(body.platforms) ? cleanPlatforms(body.platforms) : [];
      if (!list.length) throw new HttpError(400, "অন্তত একটা প্ল্যাটফর্ম বাছাই করুন।");
      patch.platforms = list.join(",");
      // Keep the older single-platform fields in step for code that still reads them.
      const site = list.find((p) => p !== "facebook");
      patch.platform = site ?? "facebook";
      patch.also_facebook = Boolean(site) && list.includes("facebook");
    }
    if ("partialCodEnabled" in body) patch.partial_cod_enabled = boolField(body.partialCodEnabled, true);
    if ("autoWcOrder" in body) patch.auto_wc_order = boolField(body.autoWcOrder, false);
    if ("wcOrderOnSave" in body) patch.wc_order_on_save = boolField(body.wcOrderOnSave, false);
    if ("alsoFacebook" in body) {
      patch.also_facebook = boolField(body.alsoFacebook, false);
      if (!("platforms" in body)) patch.platforms = null;
    }
    if ("riskThreshold" in body) patch.risk_threshold = intField(body.riskThreshold, 60, 0, 100);
    if ("dhakaAdvance" in body) patch.dhaka_advance = intField(body.dhakaAdvance, 70, 0, 100000);
    if ("outsideDhakaAdvance" in body) {
      patch.outside_dhaka_advance = intField(body.outsideDhakaAdvance, 130, 0, 100000);
    }
    if ("redThreshold" in body) patch.red_threshold = intField(body.redThreshold, 30, 0, 100);
    if ("otpRisky" in body) patch.otp_risky = boolField(body.otpRisky, false);
    if ("vpnCheck" in body) patch.vpn_check = boolField(body.vpnCheck, false);
    if ("duplicateWindowMinutes" in body) {
      const minutes = intField(body.duplicateWindowMinutes, 30, 5, 1440);
      patch.duplicate_window_minutes = [30, 360, 1440].includes(minutes) ? minutes : 30;
    }
    if ("confirmSms" in body) patch.confirm_sms = boolField(body.confirmSms, false);
    if ("redAction" in body) {
      const action = textField(body.redAction, 20);
      if (!(RED_ACTIONS as readonly string[]).includes(action)) throw new HttpError(400, "খুব ঝুঁকির অর্ডারের নিয়ম সঠিক নয়।");
      patch.red_action = action;
    }
    if ("bkashNumber" in body) patch.bkash_number = optionalText(body.bkashNumber, 30);
    if ("payMode" in body) patch.pay_mode = body.payMode === "payment" ? "payment" : "send_money";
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
    if ("followupEnabled" in body) patch.followup_enabled = boolField(body.followupEnabled, false);
    if ("followupMinCart" in body) patch.followup_min_cart = intField(body.followupMinCart, 1500, 0, 1000000);
    if ("followupDelayHours" in body) patch.followup_delay_hours = intField(body.followupDelayHours, 8, 1, 72);
    if ("followupTemplateBn" in body) patch.followup_template_bn = optionalText(body.followupTemplateBn, 500);
    if ("waTemplates" in body) {
      if (body.waTemplates === null) {
        patch.wa_templates = null;
      } else {
        if (!Array.isArray(body.waTemplates)) throw new HttpError(400, "WhatsApp টেমপ্লেট সঠিক নয়।");
        const list = normalizeWaTemplates(body.waTemplates);
        patch.wa_templates = JSON.stringify(list);
      }
    }
    if ("reviewLink" in body) {
      const raw = optionalText(body.reviewLink, 500);
      if (raw) {
        let parsed: URL;
        try {
          parsed = new URL(raw);
        } catch {
          throw new HttpError(400, "রিভিউ পেজের পূর্ণ লিংক দিন (https://...)।");
        }
        if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
          throw new HttpError(400, "রিভিউ পেজের পূর্ণ লিংক দিন (https://...)।");
        }
        patch.review_link = parsed.toString();
      } else {
        patch.review_link = null;
      }
    }
    if ("allowedDomains" in body) {
      const list = parseAllowedDomains(optionalText(body.allowedDomains, 1000));
      patch.allowed_domains = list.length > 0 ? list.join(", ") : null;
    }
    if ("checkoutUrl" in body) {
      const raw = optionalText(body.checkoutUrl, 500);
      if (raw) {
        let parsed: URL;
        try {
          parsed = new URL(raw);
        } catch {
          throw new HttpError(400, "চেকআউট পেজের পূর্ণ লিংক দিন (https://...)।");
        }
        if (!isMonitorableUrl(parsed.toString())) {
          throw new HttpError(400, "চেকআউট পেজের পূর্ণ লিংক দিন (https://...)।");
        }
        patch.checkout_url = parsed.toString();
      } else {
        patch.checkout_url = null;
      }
      if ((patch.checkout_url ?? null) !== store.checkoutUrl) {
        patch.checkout_fail_count = 0;
        patch.checkout_alert_open = false;
      }
    }

    const updated = await updateStoreSettings(store.id, patch);
    if (!updated) throw new HttpError(404, "স্টোর পাওয়া যায়নি।");
    if (typeof patch.risk_threshold === "number" && patch.risk_threshold !== store.riskThreshold) {
      await rerateOpenRiskLeads(store.id, patch.risk_threshold);
    }
    const courierPlan = await getCourierPlan(updated);
    return json({ ok: true, settings: settingsStore(updated), courierPlan });
  } catch (error) {
    return toErrorResponse(error);
  }
}
