import { useCallback, useState } from "react";
import { Alert, KeyboardAvoidingView, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect } from "expo-router";
import { Button, Card } from "@/components/ui";
import { api, errorText } from "@/lib/api";
import { bn, taka, timeAgo } from "@/lib/format";
import { currentLocale } from "@/lib/prefs";
import { colors, themed } from "@/lib/theme";
import { tr } from "@/lib/prefs";

type Summary = { due: number; dueDelivered: number; dueReturned: number; dueEstimated: number; transitCount: number; transitCod: number; lastSettledAt: string | null };
type Settlement = { id: string; expected: number; received: number; parcels: number; note: string | null; createdAt: string; undoable: boolean };
type Profit = {
  month: string;
  delivered: number;
  returned: number;
  sales: number;
  deliveryCost: number;
  returnCost: number;
  productCost: number;
  packCost: number;
  adSpend: number;
  otherCost: number;
  expenses?: Expense[];
  profit: number;
  returnRate: number | null;
};
type Expense = { id: string; date: string; kind: "ad" | "other"; amount: number; note: string | null };
type Costs = { productCostPct: number; packCost: number; chargeDhaka: number; chargeOutside: number };
type Money = {
  connected: boolean;
  balance: number | null;
  balanceError: string | null;
  summary: Summary;
  settlements: Settlement[];
  profit: Profit;
  costs: Costs;
  currentMonth: string;
};

const MONTHS = ["জানুয়ারি", "ফেব্রুয়ারি", "মার্চ", "এপ্রিল", "মে", "জুন", "জুলাই", "আগস্ট", "সেপ্টেম্বর", "অক্টোবর", "নভেম্বর", "ডিসেম্বর"];

const MONTHS_EN = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

function monthName(m: string) {
  const [y, mo] = m.split("-").map(Number);
  return currentLocale() === "en" ? `${MONTHS_EN[(mo || 1) - 1]} ${y}` : `${MONTHS[(mo || 1) - 1]} ${bn(y)}`;
}

function shiftMonth(m: string, by: number) {
  const [y, mo] = m.split("-").map(Number);
  const d = new Date(Date.UTC(y, mo - 1 + by, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

export default function MoneyScreen() {
  const [data, setData] = useState<Money | null>(null);
  const [month, setMonth] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [busy, setBusy] = useState("");
  const [settleOpen, setSettleOpen] = useState(false);
  const [received, setReceived] = useState("");
  const [note, setNote] = useState("");
  const [kind, setKind] = useState<"ad" | "other">("ad");
  const [amount, setAmount] = useState("");
  const [day, setDay] = useState("");
  const [costNote, setCostNote] = useState("");
  const [costs, setCosts] = useState<Costs | null>(null);
  const [costsOpen, setCostsOpen] = useState(false);

  const take = useCallback((next: Money) => {
    setData((prev) => (prev && next.balance === null ? { ...next, balance: prev.balance, balanceError: prev.balanceError } : next));
    setCosts(next.costs);
  }, []);

  const load = useCallback(
    async (m?: string, withBalance = false) => {
      try {
        const q = new URLSearchParams();
        if (m) q.set("month", m);
        if (withBalance) q.set("balance", "1");
        const next = await api<Money>(`/api/dashboard/money${q.toString() ? "?" + q : ""}`);
        take(next);
        setMonth(next.profit.month);
      } catch (e) {
        Alert.alert(tr("লোড হয়নি", "Couldn't load"), errorText(e));
      } finally {
        setRefreshing(false);
      }
    },
    [take],
  );

  useFocusEffect(
    useCallback(() => {
      void load(undefined, true);
    }, [load]),
  );

  async function post(action: string, body: Record<string, unknown>) {
    setBusy(action);
    try {
      const next = await api<Money>("/api/dashboard/money", { body: { action, month, ...body } });
      take(next);
      return true;
    } catch (e) {
      Alert.alert(tr("হয়নি", "Failed"), errorText(e));
      return false;
    } finally {
      setBusy("");
    }
  }

  if (!data) {
    return <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} refreshControl={<RefreshControl refreshing onRefresh={() => undefined} />} />;
  }

  const s = data.summary;
  const p = data.profit;
  const canSettle = s.dueDelivered + s.dueReturned > 0;
  const isCurrent = month === data.currentMonth;
  // Expenses go on a day of the shown month: today for this month, else its last day.
  const today = new Date(Date.now() + 6 * 3600 * 1000).toISOString().slice(0, 10);
  const lastDay = (() => {
    const [y, m] = month.split("-").map(Number);
    const last = new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
    return Number((last < today ? last : today).slice(8, 10));
  })();
  const dayNum = Math.min(lastDay, Math.max(1, Number(day || lastDay)));
  const expenses = p.expenses ?? [];

  async function addExpense() {
    const value = Number(amount || 0);
    if (value <= 0) return;
    const ok = await post("expense-add", { date: `${month}-${String(dayNum).padStart(2, "0")}`, kind, amount: value, note: costNote.trim() });
    if (ok) {
      setAmount("");
      setCostNote("");
      setDay("");
    }
  }

  function removeExpense(e: Expense) {
    Alert.alert(tr("খরচটা মুছবেন?", "Delete this expense?"), `${taka(e.amount)} · ${dayText(e.date)}`, [
      { text: tr("না", "No"), style: "cancel" },
      { text: tr("মুছুন", "Delete"), style: "destructive", onPress: () => void post("expense-delete", { id: e.id }) },
    ]);
  }

  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }} keyboardVerticalOffset={90}>
      <ScrollView
        style={{ flex: 1, backgroundColor: colors.bg }}
        contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 40 }}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); void load(month, true); }} />}
      >
        {!data.connected ? (
          <Card style={{ gap: 8 }}>
            <Text style={styles.section}>{tr("কুরিয়ার যুক্ত করুন", "Connect a courier")}</Text>
            <Text style={styles.muted}>{tr("কুরিয়ারের কাছে কত টাকা আছে, তা দেখতে Steadfast বা Pathao অ্যাকাউন্ট যুক্ত করতে হবে।", "Connect Steadfast or Pathao to see how much money the courier holds.")}</Text>
            <Button label={tr("কানেকশনে যান", "Go to Connections")} tone="outline" onPress={() => router.push("/connections")} />
          </Card>
        ) : null}

        {/* COD due */}
        <View style={styles.hero}>
          <Text style={{ color: "#d1fae5", fontSize: 14 }}>{tr("কুরিয়ারের কাছে আপনার টাকা", "Your money with the courier")}</Text>
          <Text style={{ color: "#fff", fontSize: 34, fontWeight: "800" }}>{taka(s.due)}</Text>
          <Text style={{ color: "#d1fae5", fontSize: 13.5 }}>
            {tr(
              `${bn(s.dueDelivered)}টি ডেলিভারির টাকা, ${bn(s.dueReturned)}টি ফেরতের চার্জ বাদ দিয়ে`,
              `Money for ${s.dueDelivered} deliveries, minus charges for ${s.dueReturned} returns`,
            )}
          </Text>
          {s.dueEstimated > 0 ? <Text style={{ color: "#a7f3d0", fontSize: 12.5 }}>{tr(`${bn(s.dueEstimated)}টি পার্সেলের চার্জ আনুমানিক`, `Charges estimated for ${s.dueEstimated} parcels`)}</Text> : null}
          {data.balance !== null ? <Text style={{ color: "#fff", fontSize: 13.5, marginTop: 4 }}>{tr("Steadfast প্যানেলে এখন ব্যালান্স", "Balance in Steadfast now")}: {taka(data.balance)}</Text> : null}
          <View style={styles.heroRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.heroLabel}>{tr("পথে আছে", "On the way")}</Text>
              <Text style={styles.heroValue}>{tr(`${bn(s.transitCount)}টি`, `${s.transitCount}`)} · {taka(s.transitCod)}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.heroLabel}>{tr("শেষ পেমেন্ট", "Last payout")}</Text>
              <Text style={styles.heroValue}>{s.lastSettledAt ? timeAgo(s.lastSettledAt) : tr("এখনো নেই", "None yet")}</Text>
            </View>
          </View>
        </View>

        <Card style={{ gap: 10 }}>
          {!settleOpen ? (
            <>
              <Button
                label={tr("কুরিয়ার থেকে টাকা পেয়েছি", "I got money from the courier")}
                icon="cash"
                disabled={!canSettle}
                onPress={() => {
                  setReceived(String(s.due));
                  setNote("");
                  setSettleOpen(true);
                }}
              />
              {!canSettle ? <Text style={styles.muted}>{tr("নতুন পার্সেল ডেলিভারি বা ফেরত হলে বোতামটা চালু হবে।", "The button turns on when new parcels are delivered or returned.")}</Text> : null}
            </>
          ) : (
            <>
              <Field label={tr("কত টাকা হাতে পেলেন?", "How much did you receive?")} value={received} onChange={(v) => setReceived(v.replace(/[^0-9-]/g, ""))} numeric />
              <Field label={tr("নোট (ঐচ্ছিক)", "Note (optional)")} value={note} onChange={setNote} placeholder={tr("যেমন: bKash এ পেয়েছি", "e.g. got it by bKash")} />
              {received && Number(received) !== s.due ? (
                <Text style={styles.warn}>{tr(
                    `হিসাবে ${taka(s.due)} পাওয়ার কথা, পেয়েছেন ${taka(Number(received) || 0)}। পার্থক্য: ${taka((Number(received) || 0) - s.due)}`,
                    `Expected ${taka(s.due)}, received ${taka(Number(received) || 0)}. Difference: ${taka((Number(received) || 0) - s.due)}`,
                  )}</Text>
              ) : null}
              <View style={{ flexDirection: "row", gap: 8 }}>
                <Button
                  label={tr("হিসাব মেলান", "Settle")}
                  style={{ flex: 1 }}
                  loading={busy === "settle"}
                  onPress={async () => {
                    if (await post("settle", { received, note })) setSettleOpen(false);
                  }}
                />
                <Button label={tr("থাক", "Cancel")} tone="soft" style={{ flex: 1 }} onPress={() => setSettleOpen(false)} />
              </View>
            </>
          )}
          {data.settlements.length ? <Text style={[styles.label, { marginTop: 6 }]}>{tr("আগের পেমেন্ট", "Earlier payouts")}</Text> : null}
          {data.settlements.slice(0, 10).map((t) => (
            <View key={t.id} style={styles.row}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontWeight: "700", color: colors.text, fontSize: 15 }}>
                  {taka(t.received)} <Text style={styles.muted}>· {tr(`${bn(t.parcels)}টি পার্সেল`, `${t.parcels} parcels`)}</Text>
                </Text>
                <Text style={styles.muted}>
                  {timeAgo(t.createdAt)}
                  {t.received !== t.expected ? tr(` · হিসাবে ছিল ${taka(t.expected)}`, ` · expected ${taka(t.expected)}`) : ""}
                  {t.note ? ` · ${t.note}` : ""}
                </Text>
              </View>
              {t.undoable ? (
                <Pressable
                  hitSlop={8}
                  onPress={() =>
                    Alert.alert(tr("এই পেমেন্ট বাতিল করবেন?", "Undo this payout?"), tr("পার্সেলগুলো আবার পাওনার হিসাবে ফিরে আসবে।", "The parcels go back into what's due."), [
                      { text: tr("না", "No"), style: "cancel" },
                      { text: tr("বাতিল করুন", "Undo"), style: "destructive", onPress: () => void post("undo", { id: t.id }) },
                    ])
                  }
                >
                  <Text style={{ color: colors.red, fontWeight: "700" }}>{tr("বাতিল", "Undo")}</Text>
                </Pressable>
              ) : null}
            </View>
          ))}
        </Card>

        <SteadfastPayouts onSettled={() => void load()} />

        {/* Month profit */}
        <Card style={{ gap: 10 }}>
          <View style={{ flexDirection: "row", alignItems: "center" }}>
            <Pressable hitSlop={10} onPress={() => void load(shiftMonth(month, -1))} style={styles.arrow}>
              <Ionicons name="chevron-back" size={20} color={colors.brand} />
            </Pressable>
            <Text style={[styles.section, { flex: 1, textAlign: "center" }]}>{tr(`${monthName(month)}-এর আসল লাভ`, `Real profit, ${monthName(month)}`)}</Text>
            <Pressable hitSlop={10} disabled={isCurrent} onPress={() => void load(shiftMonth(month, 1))} style={[styles.arrow, isCurrent && { opacity: 0.3 }]}>
              <Ionicons name="chevron-forward" size={20} color={colors.brand} />
            </Pressable>
          </View>
          <Text style={{ fontSize: 30, fontWeight: "800", textAlign: "center", color: p.profit >= 0 ? colors.green : colors.red }}>{taka(p.profit)}</Text>
          <Text style={[styles.muted, { textAlign: "center" }]}>
            {tr(`${bn(p.delivered)}টি ডেলিভারি · ${bn(p.returned)}টি ফেরত`, `${p.delivered} delivered · ${p.returned} returned`)}
            {p.returnRate !== null ? tr(` · ফেরতের হার ${bn(Math.round(p.returnRate))}%`, ` · return rate ${Math.round(p.returnRate)}%`) : ""}
          </Text>
          <Line label={tr("বিক্রি", "Sales")} value={p.sales} plus />
          <Line label={tr("পণ্যের খরচ", "Product cost")} value={p.productCost} />
          <Line label={tr("ডেলিভারি চার্জ", "Delivery charge")} value={p.deliveryCost} />
          <Line label={tr("ফেরতের চার্জ", "Return charge")} value={p.returnCost} />
          <Line label={tr("প্যাকেজিং", "Packaging")} value={p.packCost} />
          <Line label={tr("বিজ্ঞাপন", "Ads")} value={p.adSpend} />
          <Line label={tr("অন্যান্য খরচ", "Other costs")} value={p.otherCost} />
          <View style={{ height: 1, backgroundColor: colors.divider, marginVertical: 4 }} />
          <Text style={styles.label}>{tr(`${monthName(month)}-এর খরচ লিখুন`, `Add a cost for ${monthName(month)}`)}</Text>
          <Text style={styles.muted}>{tr("যতবার খরচ হয় ততবার লিখুন, মাসের মোট নিজে থেকে যোগ হবে।", "Add each cost as it happens; the month's total adds up by itself.")}</Text>
          <View style={{ flexDirection: "row", gap: 8 }}>
            <Chip label={tr("বিজ্ঞাপন", "Ads")} active={kind === "ad"} onPress={() => setKind("ad")} />
            <Chip label={tr("অন্যান্য", "Other")} active={kind === "other"} onPress={() => setKind("other")} />
          </View>
          <View style={{ flexDirection: "row", gap: 10 }}>
            <View style={{ flex: 3 }}>
              <Field label={tr("টাকা (৳)", "Amount (৳)")} value={amount} placeholder="3000" onChange={(v) => setAmount(v.replace(/[^0-9]/g, ""))} numeric />
            </View>
            <View style={{ flex: 2 }}>
              <Field label={tr(`তারিখ (১–${bn(lastDay)})`, `Day (1–${lastDay})`)} value={day} placeholder={currentLocale() === "en" ? String(lastDay) : bn(lastDay)} onChange={(v) => setDay(v.replace(/[^0-9]/g, "").slice(0, 2))} numeric />
            </View>
          </View>
          <Field label={tr("নোট (ঐচ্ছিক)", "Note (optional)")} value={costNote} placeholder={kind === "ad" ? tr("যেমন: Facebook boost", "e.g. Facebook boost") : tr("যেমন: দোকান ভাড়া", "e.g. shop rent")} onChange={(v) => setCostNote(v.slice(0, 120))} />
          <Button label={tr(`${dayText(`${month}-${String(dayNum).padStart(2, "0")}`)}-এ খরচ যোগ করুন`, `Add cost on ${dayText(`${month}-${String(dayNum).padStart(2, "0")}`)}`)} small icon="add" loading={busy === "expense-add"} disabled={Number(amount || 0) <= 0} onPress={() => void addExpense()} />
          {expenses.length ? (
            <View style={{ gap: 8, marginTop: 4 }}>
              {expenses.map((e) => (
                <View key={e.id} style={styles.row}>
                  <Text style={[styles.muted, { width: 64 }]}>{dayText(e.date)}</Text>
                  <Text style={{ flex: 1, fontSize: 14.5, color: colors.text }} numberOfLines={1}>
                    {e.kind === "ad" ? tr("বিজ্ঞাপন", "Ads") : tr("অন্যান্য", "Other")}
                    {e.note ? <Text style={styles.muted}> · {e.note}</Text> : null}
                  </Text>
                  <Text style={{ fontSize: 14.5, fontWeight: "700", color: colors.text }}>{taka(e.amount)}</Text>
                  <Pressable hitSlop={10} onPress={() => removeExpense(e)} disabled={busy !== ""}>
                    <Ionicons name="trash-outline" size={18} color={colors.muted} />
                  </Pressable>
                </View>
              ))}
              <View style={styles.row}>
                <Text style={[styles.label, { flex: 1 }]}>{tr("এই মাসে মোট", "Total this month")}</Text>
                <Text style={styles.label}>{taka(p.adSpend + p.otherCost)}</Text>
              </View>
            </View>
          ) : null}
        </Card>

        {/* Rates */}
        {costs ? (
          <Card style={{ gap: 10 }}>
            <Pressable onPress={() => setCostsOpen(!costsOpen)} style={{ flexDirection: "row", alignItems: "center" }}>
              <View style={{ flex: 1 }}>
                <Text style={styles.section}>{tr("খরচের হার", "Cost rates")}</Text>
                <Text style={styles.muted}>{tr("লাভ হিসাবের জন্য পণ্যের খরচ আর ডেলিভারি চার্জ", "Product cost and delivery charges for the profit sum")}</Text>
              </View>
              <Ionicons name={costsOpen ? "chevron-up" : "chevron-down"} size={20} color={colors.muted} />
            </Pressable>
            {costsOpen ? (
              <>
                <Field label={tr("পণ্যের খরচ (দামের %)", "Product cost (% of price)")} value={String(costs.productCostPct)} onChange={(v) => setCosts({ ...costs, productCostPct: Math.min(95, Number(v.replace(/[^0-9]/g, "")) || 0) })} numeric />
                <Field label={tr("প্রতি পার্সেলে প্যাকেজিং (৳)", "Packaging per parcel (৳)")} value={String(costs.packCost)} onChange={(v) => setCosts({ ...costs, packCost: Number(v.replace(/[^0-9]/g, "")) || 0 })} numeric />
                <View style={{ flexDirection: "row", gap: 10 }}>
                  <View style={{ flex: 1 }}>
                    <Field label={tr("ঢাকায় চার্জ (৳)", "Dhaka charge (৳)")} value={String(costs.chargeDhaka)} onChange={(v) => setCosts({ ...costs, chargeDhaka: Number(v.replace(/[^0-9]/g, "")) || 0 })} numeric />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Field label={tr("ঢাকার বাইরে (৳)", "Outside Dhaka (৳)")} value={String(costs.chargeOutside)} onChange={(v) => setCosts({ ...costs, chargeOutside: Number(v.replace(/[^0-9]/g, "")) || 0 })} numeric />
                  </View>
                </View>
                <Button label={tr("হার সেভ করুন", "Save rates")} small loading={busy === "costs"} onPress={() => void post("costs", costs)} />
              </>
            ) : null}
          </Card>
        ) : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

type SfPayout = { id: string; amount: number; method: string; createdAt: string | null; paidAt: string | null; matched: boolean };
type SfCheck = { matched: { settled: boolean; diff: number | null }[]; unknown: string[]; fileNet: number; expected: number; shortCount: number };

/** Steadfast's own payouts: check one against the orders and mark its parcels paid, no file needed. */
function SteadfastPayouts({ onSettled }: { onSettled: () => void }) {
  const [payouts, setPayouts] = useState<SfPayout[] | null>(null);
  const [busy, setBusy] = useState("");

  useFocusEffect(
    useCallback(() => {
      api<{ connected: boolean; payouts: SfPayout[] }>("/api/dashboard/money/steadfast-payouts")
        .then((d) => setPayouts(d.connected ? d.payouts : null))
        .catch(() => setPayouts(null));
    }, []),
  );

  async function check(id: string) {
    setBusy(id);
    try {
      const { check: c } = await api<{ check: SfCheck }>("/api/dashboard/money/steadfast-payouts", { body: { payoutId: id } });
      const open = c.matched.filter((m) => !m.settled).length;
      const lines = [
        tr(`মিলেছে ${bn(c.matched.length)}টা পার্সেল।`, `${c.matched.length} parcels matched.`),
        tr(`Steadfast দিয়েছে ${taka(c.fileNet)}, আপনার হিসাবে ${taka(c.expected)}।`, `Steadfast paid ${taka(c.fileNet)}, your numbers say ${taka(c.expected)}.`),
        c.shortCount ? tr(`${bn(c.shortCount)}টা পার্সেলে টাকা কম এসেছে, ওয়েব প্যানেলে বিস্তারিত দেখুন।`, `${c.shortCount} parcels came short; see details on the web panel.`) : "",
        c.unknown.length ? tr(`${bn(c.unknown.length)}টা পার্সেল আপনার অর্ডারে পাওয়া যায়নি।`, `${c.unknown.length} parcels weren't found in your orders.`) : "",
      ].filter(Boolean);
      if (!open) {
        Alert.alert(tr("সব আগেই মেলানো", "All matched already"), lines.join("\n"));
        return;
      }
      Alert.alert(tr("পেমেন্ট মেলানো হলো", "Payout checked"), lines.join("\n"), [
        { text: tr("থাক", "Not now"), style: "cancel" },
        {
          text: tr(`${bn(open)}টা "টাকা পেয়েছি" করুন`, `Mark ${open} paid`),
          onPress: async () => {
            try {
              const r = await api<{ settled: { parcels: number; received: number } }>("/api/dashboard/money/steadfast-payouts", { body: { payoutId: id, confirm: true } });
              setPayouts((list) => list?.map((p) => (p.id === id ? { ...p, matched: true } : p)) ?? list);
              Alert.alert(tr("হয়ে গেছে", "Done"), tr(`${bn(r.settled.parcels)}টা পার্সেলের ${taka(r.settled.received)} পেয়েছি হিসেবে চিহ্ন দেওয়া হলো।`, `Marked ${r.settled.parcels} parcels (${taka(r.settled.received)}) as paid.`));
              onSettled();
            } catch (e) {
              Alert.alert(tr("চিহ্ন দেওয়া যায়নি", "Couldn't mark them"), errorText(e));
            }
          },
        },
      ]);
    } catch (e) {
      Alert.alert(tr("মেলানো যায়নি", "Couldn't check"), errorText(e));
    } finally {
      setBusy("");
    }
  }

  if (!payouts) return null;
  return (
    <Card style={{ gap: 10 }}>
      <Text style={styles.section}>{tr("Steadfast-এর পেমেন্ট মেলান", "Check Steadfast payouts")}</Text>
      <Text style={styles.muted}>{tr("Steadfast যে টাকা পাঠিয়েছে, প্রতিটা পার্সেল আপনার হিসাবের সাথে মিলিয়ে দেখুন। ফাইল লাগবে না।", "Check each Steadfast payout against your orders. No file needed.")}</Text>
      {payouts.length ? (
        payouts.slice(0, 5).map((p) => (
          <View key={p.id} style={styles.row}>
            <View style={{ flex: 1 }}>
              <Text style={{ fontWeight: "700", color: colors.text, fontSize: 15 }}>{taka(p.amount)}</Text>
              <Text style={styles.muted}>{[`#${p.id}`, (p.paidAt || p.createdAt || "").slice(0, 10), p.method].filter(Boolean).join(" · ")}</Text>
            </View>
            {p.matched ? (
              <Text style={{ color: colors.green, fontWeight: "700" }}>{tr("মেলানো হয়েছে", "Matched")}</Text>
            ) : (
              <Pressable hitSlop={8} disabled={Boolean(busy)} onPress={() => void check(p.id)}>
                <Text style={{ color: colors.brand, fontWeight: "700" }}>{busy === p.id ? tr("মেলানো হচ্ছে…", "Checking…") : tr("মিলিয়ে দেখুন", "Check")}</Text>
              </Pressable>
            )}
          </View>
        ))
      ) : (
        <Text style={styles.muted}>{tr("Steadfast এখনো কোনো পেমেন্ট দেয়নি।", "Steadfast hasn't made a payout yet.")}</Text>
      )}
    </Card>
  );
}

function dayText(date: string): string {
  const [, m, d] = date.split("-").map(Number);
  return currentLocale() === "en" ? `${d} ${EN_SHORT[m - 1]}` : `${bn(d)} ${MONTHS[m - 1]}`;
}
const EN_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function Chip({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      style={{ paddingHorizontal: 16, paddingVertical: 8, borderRadius: 999, borderWidth: 1, borderColor: active ? colors.brand : colors.divider, backgroundColor: active ? colors.brand : "transparent" }}
    >
      <Text style={{ fontWeight: "700", color: active ? "#fff" : colors.text }}>{label}</Text>
    </Pressable>
  );
}

function Line({ label, value, plus }: { label: string; value: number; plus?: boolean }) {
  if (!value && !plus) return null;
  return (
    <View style={{ flexDirection: "row" }}>
      <Text style={{ flex: 1, fontSize: 15, color: colors.muted }}>{label}</Text>
      <Text style={{ fontSize: 15, fontWeight: "700", color: plus ? colors.text : colors.red }}>
        {plus ? "" : "− "}
        {taka(value)}
      </Text>
    </View>
  );
}

function Field({ label, value, onChange, placeholder, numeric }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string; numeric?: boolean }) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={colors.placeholder}
        keyboardType={numeric ? "numeric" : undefined}
        style={styles.input}
      />
    </View>
  );
}

const styles = themed(() =>
  StyleSheet.create({
  hero: { backgroundColor: colors.hero, borderRadius: 22, padding: 18, gap: 4 },
  heroRow: { flexDirection: "row", marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: "rgba(255,255,255,0.2)" },
  heroLabel: { color: "#a7f3d0", fontSize: 12.5 },
  heroValue: { color: "#fff", fontSize: 15, fontWeight: "700" },
  section: { fontSize: 17, fontWeight: "800", color: colors.text },
  label: { fontSize: 14, fontWeight: "700", color: colors.text },
  muted: { fontSize: 13.5, color: colors.muted, fontWeight: "400" },
  warn: { fontSize: 13.5, color: colors.amber, backgroundColor: colors.amberSoft, borderRadius: 12, padding: 10 },
  row: { flexDirection: "row", alignItems: "center", gap: 8, borderTopWidth: 1, borderTopColor: colors.divider, paddingTop: 10 },
  arrow: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.brandSoft, alignItems: "center", justifyContent: "center" },
  input: { borderWidth: 1, borderColor: colors.border, borderRadius: 14, padding: 12, fontSize: 15.5, color: colors.text, backgroundColor: colors.card },
  }),
);
