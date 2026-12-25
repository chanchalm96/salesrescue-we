import { connection } from "next/server";
import { audit } from "@/lib/audit";
import { requireOwner } from "@/lib/auth";
import { courierSettings } from "@/lib/courier-booking";
import { appOrigin, HttpError, intField, json, readJson, textField, toErrorResponse } from "@/lib/http";
import {
  listSettlements,
  moneyCosts,
  moneySummary,
  monthProfit,
  pickMonth,
  saveMoneyCosts,
  saveMonthCosts,
  addExpense,
  deleteExpense,
  adReport,
  settleCod,
  undoSettlement,
} from "@/lib/money";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function payload(storeId: string, month: string, origin: string, withBalance: boolean) {
  const costs = await moneyCosts(storeId);
  const [summary, settlements, profit, courier, ads] = await Promise.all([
    moneySummary(storeId),
    listSettlements(storeId),
    monthProfit(storeId, month, costs),
    courierSettings(storeId, origin, withBalance),
    adReport(storeId, month),
  ]);
  return {
    ok: true,
    connected: courier.connected,
    balance: courier.balance,
    balanceError: courier.balanceError,
    summary,
    settlements,
    profit,
    ads,
    costs,
    currentMonth: pickMonth(null),
  };
}

/** COD money with the courier, payouts, and one month's profit. */
export async function GET(request: Request) {
  await connection();
  try {
    const store = await requireOwner();
    const params = new URL(request.url).searchParams;
    return json(await payload(store.id, pickMonth(params.get("month")), appOrigin(request), params.get("balance") === "1"));
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function POST(request: Request) {
  await connection();
  try {
    const store = await requireOwner();
    const body = await readJson(request);
    const action = textField(body.action, 20);
    const month = pickMonth(textField(body.month, 7));
    if (action === "settle") {
      const raw = body.received;
      const received = raw === null || raw === undefined || raw === "" ? null : intField(raw, 0, -10_000_000, 10_000_000);
      const settlement = await settleCod(store.id, received, textField(body.note, 200));
      await audit({
        actor: { type: "store", id: store.id, label: store.name },
        action: "money.settle",
        storeId: store.id,
        targetType: "settlement",
        targetId: settlement.id,
        details: { expected: settlement.expected, received: settlement.received, parcels: settlement.parcels },
      }).catch(() => undefined);
    } else if (action === "undo") {
      const id = textField(body.id, 40);
      if (!UUID.test(id)) throw new HttpError(400, "হিসাবটি পাওয়া যায়নি।");
      await undoSettlement(store.id, id);
    } else if (action === "costs") {
      await saveMoneyCosts(store.id, {
        productCostPct: intField(body.productCostPct, 0, 0, 95),
        packCost: intField(body.packCost, 0, 0, 5000),
        chargeDhaka: intField(body.chargeDhaka, 60, 0, 2000),
        chargeOutside: intField(body.chargeOutside, 110, 0, 2000),
      });
    } else if (action === "expense-add") {
      const date = textField(body.date, 10);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date))) throw new HttpError(400, "খরচের তারিখ ঠিক নেই।");
      if (pickMonth(date.slice(0, 7)) !== date.slice(0, 7)) throw new HttpError(400, "ভবিষ্যতের বা অনেক পুরনো তারিখে খরচ লেখা যায় না।");
      const amount = intField(body.amount, 0, 0, 100_000_000);
      if (amount <= 0) throw new HttpError(400, "খরচের টাকার পরিমাণ দিন।");
      const kind = body.kind === "ad" ? "ad" : "other";
      const note = textField(body.note, 120).trim() || null;
      const campaign = textField(body.campaign, 120).trim() || null;
      await addExpense(store.id, { date, kind, amount, note, campaign });
      return json(await payload(store.id, date.slice(0, 7), appOrigin(request), false));
    } else if (action === "expense-delete") {
      const id = textField(body.id, 40);
      if (!UUID.test(id)) throw new HttpError(404, "খরচটি পাওয়া যায়নি।");
      await deleteExpense(store.id, id);
    } else if (action === "month") {
      await saveMonthCosts(store.id, month, intField(body.adSpend, 0, 0, 100_000_000), intField(body.otherCost, 0, 0, 100_000_000));
    } else {
      throw new HttpError(400, "অনুরোধটি বোঝা যায়নি।");
    }
    return json(await payload(store.id, month, appOrigin(request), false));
  } catch (error) {
    return toErrorResponse(error);
  }
}
