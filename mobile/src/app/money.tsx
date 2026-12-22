import { useCallback, useState } from "react";
import { Alert, KeyboardAvoidingView, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect } from "expo-router";
import { Button, Card } from "@/components/ui";
import { api, errorText } from "@/lib/api";
import { bn, taka, timeAgo } from "@/lib/format";
import { colors } from "@/lib/theme";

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
  profit: number;
  returnRate: number | null;
};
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

function monthName(m: string) {
  const [y, mo] = m.split("-").map(Number);
  return `${MONTHS[(mo || 1) - 1]} ${bn(y)}`;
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
  const [adSpend, setAdSpend] = useState("");
  const [otherCost, setOtherCost] = useState("");
  const [costs, setCosts] = useState<Costs | null>(null);
  const [costsOpen, setCostsOpen] = useState(false);

  const take = useCallback((next: Money) => {
    setData((prev) => (prev && next.balance === null ? { ...next, balance: prev.balance, balanceError: prev.balanceError } : next));
    setAdSpend(next.profit.adSpend ? String(next.profit.adSpend) : "");
    setOtherCost(next.profit.otherCost ? String(next.profit.otherCost) : "");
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
        Alert.alert("লোড হয়নি", errorText(e));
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
      Alert.alert("হয়নি", errorText(e));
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
            <Text style={styles.section}>Steadfast যুক্ত করুন</Text>
            <Text style={styles.muted}>কুরিয়ারের কাছে কত টাকা আছে, তা দেখতে Steadfast অ্যাকাউন্ট যুক্ত করতে হবে।</Text>
            <Button label="কানেকশনে যান" tone="outline" onPress={() => router.push({ pathname: "/web", params: { path: "/dashboard?tab=connections", title: "কানেকশন" } })} />
          </Card>
        ) : null}

        {/* COD due */}
        <View style={styles.hero}>
          <Text style={{ color: "#d1fae5", fontSize: 14 }}>কুরিয়ারের কাছে আপনার টাকা</Text>
          <Text style={{ color: "#fff", fontSize: 34, fontWeight: "800" }}>{taka(s.due)}</Text>
          <Text style={{ color: "#d1fae5", fontSize: 13.5 }}>
            {bn(s.dueDelivered)}টি ডেলিভারির টাকা, {bn(s.dueReturned)}টি ফেরতের চার্জ বাদ দিয়ে
          </Text>
          {s.dueEstimated > 0 ? <Text style={{ color: "#a7f3d0", fontSize: 12.5 }}>{bn(s.dueEstimated)}টি পার্সেলের চার্জ আনুমানিক</Text> : null}
          {data.balance !== null ? <Text style={{ color: "#fff", fontSize: 13.5, marginTop: 4 }}>Steadfast প্যানেলে এখন ব্যালান্স: {taka(data.balance)}</Text> : null}
          <View style={styles.heroRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.heroLabel}>পথে আছে</Text>
              <Text style={styles.heroValue}>{bn(s.transitCount)}টি · {taka(s.transitCod)}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.heroLabel}>শেষ পেমেন্ট</Text>
              <Text style={styles.heroValue}>{s.lastSettledAt ? timeAgo(s.lastSettledAt) : "এখনো নেই"}</Text>
            </View>
          </View>
        </View>

        <Card style={{ gap: 10 }}>
          {!settleOpen ? (
            <>
              <Button
                label="কুরিয়ার থেকে টাকা পেয়েছি"
                icon="cash"
                disabled={!canSettle}
                onPress={() => {
                  setReceived(String(s.due));
                  setNote("");
                  setSettleOpen(true);
                }}
              />
              {!canSettle ? <Text style={styles.muted}>নতুন পার্সেল ডেলিভারি বা ফেরত হলে বোতামটা চালু হবে।</Text> : null}
            </>
          ) : (
            <>
              <Field label="কত টাকা হাতে পেলেন?" value={received} onChange={(v) => setReceived(v.replace(/[^0-9-]/g, ""))} numeric />
              <Field label="নোট (ঐচ্ছিক)" value={note} onChange={setNote} placeholder="যেমন: bKash এ পেয়েছি" />
              {received && Number(received) !== s.due ? (
                <Text style={styles.warn}>হিসাবে {taka(s.due)} পাওয়ার কথা, পেয়েছেন {taka(Number(received) || 0)}। পার্থক্য: {taka((Number(received) || 0) - s.due)}</Text>
              ) : null}
              <View style={{ flexDirection: "row", gap: 8 }}>
                <Button
                  label="হিসাব মেলান"
                  style={{ flex: 1 }}
                  loading={busy === "settle"}
                  onPress={async () => {
                    if (await post("settle", { received, note })) setSettleOpen(false);
                  }}
                />
                <Button label="থাক" tone="soft" style={{ flex: 1 }} onPress={() => setSettleOpen(false)} />
              </View>
            </>
          )}
          {data.settlements.length ? <Text style={[styles.label, { marginTop: 6 }]}>আগের পেমেন্ট</Text> : null}
          {data.settlements.slice(0, 10).map((t) => (
            <View key={t.id} style={styles.row}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontWeight: "700", color: colors.text, fontSize: 15 }}>
                  {taka(t.received)} <Text style={styles.muted}>· {bn(t.parcels)}টি পার্সেল</Text>
                </Text>
                <Text style={styles.muted}>
                  {timeAgo(t.createdAt)}
                  {t.received !== t.expected ? ` · হিসাবে ছিল ${taka(t.expected)}` : ""}
                  {t.note ? ` · ${t.note}` : ""}
                </Text>
              </View>
              {t.undoable ? (
                <Pressable
                  hitSlop={8}
                  onPress={() =>
                    Alert.alert("এই পেমেন্ট বাতিল করবেন?", "পার্সেলগুলো আবার পাওনার হিসাবে ফিরে আসবে।", [
                      { text: "না", style: "cancel" },
                      { text: "বাতিল করুন", style: "destructive", onPress: () => void post("undo", { id: t.id }) },
                    ])
                  }
                >
                  <Text style={{ color: colors.red, fontWeight: "700" }}>বাতিল</Text>
                </Pressable>
              ) : null}
            </View>
          ))}
        </Card>

        {/* Month profit */}
        <Card style={{ gap: 10 }}>
          <View style={{ flexDirection: "row", alignItems: "center" }}>
            <Pressable hitSlop={10} onPress={() => void load(shiftMonth(month, -1))} style={styles.arrow}>
              <Ionicons name="chevron-back" size={20} color={colors.brand} />
            </Pressable>
            <Text style={[styles.section, { flex: 1, textAlign: "center" }]}>{monthName(month)}-এর আসল লাভ</Text>
            <Pressable hitSlop={10} disabled={isCurrent} onPress={() => void load(shiftMonth(month, 1))} style={[styles.arrow, isCurrent && { opacity: 0.3 }]}>
              <Ionicons name="chevron-forward" size={20} color={colors.brand} />
            </Pressable>
          </View>
          <Text style={{ fontSize: 30, fontWeight: "800", textAlign: "center", color: p.profit >= 0 ? colors.green : colors.red }}>{taka(p.profit)}</Text>
          <Text style={[styles.muted, { textAlign: "center" }]}>
            {bn(p.delivered)}টি ডেলিভারি · {bn(p.returned)}টি ফেরত{p.returnRate !== null ? ` · ফেরতের হার ${bn(Math.round(p.returnRate))}%` : ""}
          </Text>
          <Line label="বিক্রি" value={p.sales} plus />
          <Line label="পণ্যের খরচ" value={p.productCost} />
          <Line label="ডেলিভারি চার্জ" value={p.deliveryCost} />
          <Line label="ফেরতের চার্জ" value={p.returnCost} />
          <Line label="প্যাকেজিং" value={p.packCost} />
          <Line label="বিজ্ঞাপন" value={p.adSpend} />
          <Line label="অন্যান্য খরচ" value={p.otherCost} />
          <View style={{ flexDirection: "row", gap: 10 }}>
            <View style={{ flex: 1 }}>
              <Field label="এই মাসে বিজ্ঞাপন (৳)" value={adSpend} onChange={(v) => setAdSpend(v.replace(/[^0-9]/g, ""))} numeric />
            </View>
            <View style={{ flex: 1 }}>
              <Field label="অন্যান্য খরচ (৳)" value={otherCost} onChange={(v) => setOtherCost(v.replace(/[^0-9]/g, ""))} numeric />
            </View>
          </View>
          {Number(adSpend || 0) !== p.adSpend || Number(otherCost || 0) !== p.otherCost ? (
            <Button label="খরচ সেভ করুন" small loading={busy === "month"} onPress={() => void post("month", { adSpend: Number(adSpend || 0), otherCost: Number(otherCost || 0) })} />
          ) : null}
        </Card>

        {/* Rates */}
        {costs ? (
          <Card style={{ gap: 10 }}>
            <Pressable onPress={() => setCostsOpen(!costsOpen)} style={{ flexDirection: "row", alignItems: "center" }}>
              <View style={{ flex: 1 }}>
                <Text style={styles.section}>খরচের হার</Text>
                <Text style={styles.muted}>লাভ হিসাবের জন্য পণ্যের খরচ আর ডেলিভারি চার্জ</Text>
              </View>
              <Ionicons name={costsOpen ? "chevron-up" : "chevron-down"} size={20} color={colors.muted} />
            </Pressable>
            {costsOpen ? (
              <>
                <Field label="পণ্যের খরচ (দামের %)" value={String(costs.productCostPct)} onChange={(v) => setCosts({ ...costs, productCostPct: Math.min(95, Number(v.replace(/[^0-9]/g, "")) || 0) })} numeric />
                <Field label="প্রতি পার্সেলে প্যাকেজিং (৳)" value={String(costs.packCost)} onChange={(v) => setCosts({ ...costs, packCost: Number(v.replace(/[^0-9]/g, "")) || 0 })} numeric />
                <View style={{ flexDirection: "row", gap: 10 }}>
                  <View style={{ flex: 1 }}>
                    <Field label="ঢাকায় চার্জ (৳)" value={String(costs.chargeDhaka)} onChange={(v) => setCosts({ ...costs, chargeDhaka: Number(v.replace(/[^0-9]/g, "")) || 0 })} numeric />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Field label="ঢাকার বাইরে (৳)" value={String(costs.chargeOutside)} onChange={(v) => setCosts({ ...costs, chargeOutside: Number(v.replace(/[^0-9]/g, "")) || 0 })} numeric />
                  </View>
                </View>
                <Button label="হার সেভ করুন" small loading={busy === "costs"} onPress={() => void post("costs", costs)} />
              </>
            ) : null}
          </Card>
        ) : null}
      </ScrollView>
    </KeyboardAvoidingView>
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
        placeholderTextColor="#94a3b8"
        keyboardType={numeric ? "numeric" : undefined}
        style={styles.input}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { backgroundColor: colors.brand, borderRadius: 22, padding: 18, gap: 4 },
  heroRow: { flexDirection: "row", marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: "rgba(255,255,255,0.2)" },
  heroLabel: { color: "#a7f3d0", fontSize: 12.5 },
  heroValue: { color: "#fff", fontSize: 15, fontWeight: "700" },
  section: { fontSize: 17, fontWeight: "800", color: colors.text },
  label: { fontSize: 14, fontWeight: "700", color: colors.text },
  muted: { fontSize: 13.5, color: colors.muted, fontWeight: "400" },
  warn: { fontSize: 13.5, color: colors.amber, backgroundColor: colors.amberSoft, borderRadius: 12, padding: 10 },
  row: { flexDirection: "row", alignItems: "center", gap: 8, borderTopWidth: 1, borderTopColor: "#eef2f1", paddingTop: 10 },
  arrow: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.brandSoft, alignItems: "center", justifyContent: "center" },
  input: { borderWidth: 1, borderColor: colors.border, borderRadius: 14, padding: 12, fontSize: 15.5, color: colors.text, backgroundColor: "#fff" },
});
