import { connection } from "next/server";
import { requireOwner, requireStore } from "@/lib/auth";
import { hasFeature, storePlanLimits, UPGRADE_MESSAGE } from "@/lib/billing";
import { HttpError, json, readJson, textField, toErrorResponse } from "@/lib/http";
import { createMember, listMembers, removeMember, setTeamAutoAssign, teamReport, updateMember } from "@/lib/team";

function memberIdFrom(value: unknown): string {
  const id = textField(value, 40);
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw new HttpError(404, "মডারেটর পাওয়া যায়নি।");
  return id;
}

async function requireTeamOwner() {
  const store = await requireOwner();
  if (!hasFeature(await storePlanLimits(store), "team")) throw new HttpError(402, UPGRADE_MESSAGE);
  return store;
}

/**
 * Owner: members, auto-sharing and the work report (?days=1|7|30).
 * Moderator: only the names of active members, to show who an order belongs to.
 */
export async function GET(request: Request) {
  await connection();
  try {
    const store = await requireStore();
    const members = await listMembers(store.id);
    if (store.memberId) {
      return json({ ok: true, members: members.filter((m) => m.active).map((m) => ({ id: m.id, name: m.name })) });
    }
    const days = Number(new URL(request.url).searchParams.get("days"));
    const range = days === 1 || days === 30 ? days : 7;
    const allowed = hasFeature(await storePlanLimits(store), "team");
    return json({
      ok: true,
      allowed,
      members,
      autoAssign: store.teamAutoAssign,
      days: range,
      report: allowed ? await teamReport(store.id, range) : [],
    });
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function POST(request: Request) {
  await connection();
  try {
    const store = await requireTeamOwner();
    const body = await readJson(request);
    const member = await createMember(store, { name: body.name, phone: body.phone, password: body.password });
    return json({ ok: true, member });
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function PATCH(request: Request) {
  await connection();
  try {
    const store = await requireTeamOwner();
    const body = await readJson(request);
    if (typeof body.autoAssign === "boolean") {
      await setTeamAutoAssign(store.id, body.autoAssign);
      return json({ ok: true, autoAssign: body.autoAssign });
    }
    const member = await updateMember(store.id, memberIdFrom(body.id), {
      name: body.name,
      active: body.active,
      password: body.password,
    });
    return json({ ok: true, member });
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function DELETE(request: Request) {
  await connection();
  try {
    const store = await requireOwner();
    await removeMember(store.id, memberIdFrom(new URL(request.url).searchParams.get("id")));
    return json({ ok: true });
  } catch (error) {
    return toErrorResponse(error);
  }
}
