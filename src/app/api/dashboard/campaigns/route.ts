import { connection } from "next/server";
import { requireStore } from "@/lib/auth";
import { CAMPAIGN_CHANNELS, CAMPAIGN_KINDS, CAMPAIGN_MESSAGE_MAX, type CampaignChannel, type CampaignKind } from "@/lib/campaign-copy";
import { campaignsAllowed, clampDays, countAudience, listCampaigns, sendCampaign, startManualCampaign } from "@/lib/campaigns";
import { HttpError, json, readJson, textField, toErrorResponse } from "@/lib/http";

export async function GET(request: Request) {
  await connection();
  try {
    const store = await requireStore();
    const url = new URL(request.url);
    const winbackDays = clampDays("winback", url.searchParams.get("winback"));
    const reviewDays = clampDays("review", url.searchParams.get("review"));
    const [allowed, winback, review, history] = await Promise.all([
      campaignsAllowed(store),
      countAudience(store.id, "winback", winbackDays),
      countAudience(store.id, "review", reviewDays),
      listCampaigns(store.id),
    ]);
    return json({
      ok: true,
      allowed,
      smsReady: store.smsProvider !== "none" && Boolean(store.smsApiKey),
      reviewLink: store.reviewLink ?? "",
      audience: { winback, review },
      days: { winback: winbackDays, review: reviewDays },
      history,
    });
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function POST(request: Request) {
  await connection();
  try {
    const store = await requireStore();
    const body = await readJson(request);
    const kind = textField(body.kind, 20);
    if (!CAMPAIGN_KINDS.includes(kind as CampaignKind)) throw new HttpError(400, "ক্যাম্পেইনের ধরন সঠিক নয়।");
    const channel = (textField(body.channel, 20) || "sms") as CampaignChannel;
    if (!CAMPAIGN_CHANNELS.includes(channel)) throw new HttpError(400, "কোন পথে পাঠাবেন, সেটা সঠিক নয়।");
    if (channel !== "sms") {
      const manual = await startManualCampaign(store, {
        kind: kind as CampaignKind,
        days: clampDays(kind as CampaignKind, body.days),
        message: textField(body.message, CAMPAIGN_MESSAGE_MAX),
        channel,
      });
      return json({ ok: true, ...manual });
    }
    const campaign = await sendCampaign(store, {
      kind: kind as CampaignKind,
      days: clampDays(kind as CampaignKind, body.days),
      message: textField(body.message, CAMPAIGN_MESSAGE_MAX),
    });
    return json({ ok: true, campaign });
  } catch (error) {
    return toErrorResponse(error);
  }
}
