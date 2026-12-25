import { connection } from "next/server";
import { requireStore } from "@/lib/auth";
import { HttpError, json, readJson, textField, toErrorResponse } from "@/lib/http";
import { listReturns, setReturnState } from "@/lib/returns";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET() {
  await connection();
  try {
    const store = await requireStore();
    return json({ ok: true, ...(await listReturns(store.id)) });
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function POST(request: Request) {
  await connection();
  try {
    const store = await requireStore();
    const body = await readJson(request);
    const id = textField(body.id, 40);
    if (!UUID.test(id)) throw new HttpError(400, "পার্সেল বাছুন।");
    const state = body.state === "received" || body.state === "lost" ? body.state : null;
    await setReturnState(store.id, id, state);
    return json({ ok: true, ...(await listReturns(store.id)) });
  } catch (error) {
    return toErrorResponse(error);
  }
}
