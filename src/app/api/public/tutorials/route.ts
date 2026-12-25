import { connection } from "next/server";
import { json, toErrorResponse } from "@/lib/http";
import { listTutorials, YOUTUBE_CHANNEL } from "@/lib/tutorials";

/** The how-to videos for the shop panel and the app. Public: they are on YouTube anyway. */
export async function GET() {
  await connection();
  try {
    const tutorials = await listTutorials(true);
    return json({ ok: true, channel: YOUTUBE_CHANNEL, tutorials: tutorials.map(({ id, youtubeId, titleBn, titleEn }) => ({ id, youtubeId, titleBn, titleEn })) });
  } catch (error) {
    return toErrorResponse(error);
  }
}
