import { useCallback, useState } from "react";
import { Alert, KeyboardAvoidingView, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import * as Clipboard from "expo-clipboard";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "expo-router";
import { Button, Card, Chip } from "@/components/ui";
import { api, errorText } from "@/lib/api";
import { bn, taka, timeAgo } from "@/lib/format";
import { colors, themed } from "@/lib/theme";
import { tr } from "@/lib/prefs";

type Plan = { id: string; name: string; priceMonthly: number; description: string | null; isTrial: boolean; isPopular: boolean; leadLimit: number | null; courierChecksDay: number; features: string[] };
type Payment = { id: string; planName: string | null; amount: number; months: number; method: string; trxId: string; status: string; note: string | null; createdAt: string };
type Billing = {
  access: { state: string; paidUntil: string | null; daysLeft: number | null; graceDaysLeft: number | null; trial: boolean; planName: string | null };
  usage: { leadsUsed: number; leadLimit: number | null; period: string; courierUsed: number; courierLimit: number };
  plans: Plan[];
  payment: { bkashNumber: string; nagadNumber: string; instructions: string };
  payments: Payment[];
};

function featureLabel(f: string): string {
  const table: Record<string, [string, string]> = {
    followup: ["২-ধাপের স্মার্ট ফলো-আপ SMS", "2-step smart follow-up SMS"],
    loss_report: ["লস রিপোর্ট", "Loss report"],
    checkout_monitor: ["চেকআউট ডাউন অ্যালার্ট", "Checkout down alert"],
    telegram_reports: ["সাপ্তাহিক Telegram রিপোর্ট", "Weekly Telegram report"],
    campaigns: ["পুরনো কাস্টমার ফেরানো ও রিভিউ SMS", "Win-back and review SMS"],
    team: ["টিম: মডারেটর অ্যাকাউন্ট ও কাজের হিসাব", "Team: moderator logins and work report"],
    custom_domain: ["ল্যান্ডিং পেজ নিজের ডোমেইনে", "Landing pages on your own domain"],
    multi_shop: ["একাধিক দোকান এক লগইনে", "Several shops under one login"],
    fb_capi: ["Facebook-এ শুধু ডেলিভারি হওয়া অর্ডার Purchase হিসেবে যায়", "Only delivered orders go to Facebook as Purchase"],
  };
  const row = table[f];
  return row ? tr(row[0], row[1]) : f;
}
const MONTHS = [1, 3, 6, 12];
function payStatus(status: string): { text: string; color: string } | undefined {
  if (status === "pending") return { text: tr("যাচাই চলছে", "Being checked"), color: colors.amber };
  if (status === "approved") return { text: tr("গৃহীত", "Approved"), color: colors.green };
  if (status === "rejected") return { text: tr("বাতিল", "Rejected"), color: colors.red };
  return undefined;
}

export default function BillingScreen() {
  const [data, setData] = useState<Billing | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [planId, setPlanId] = useState("");
  const [months, setMonths] = useState(1);
  const [method, setMethod] = useState<"bkash" | "nagad">("bkash");
  const [trx, setTrx] = useState("");
  const [sender, setSender] = useState("");
  const [promo, setPromo] = useState("");
  const [promoOk, setPromoOk] = useState<{ code: string; percentOff: number } | null>(null);
  const [busy, setBusy] = useState("");

  const load = useCallback(async () => {
    try {
      const d = await api<Billing>("/api/dashboard/billing");
      setData(d);
      setPlanId((cur) => cur || d.plans.find((p) => !p.isTrial && p.name === d.access.planName)?.id || d.plans.find((p) => p.isPopular && !p.isTrial)?.id || d.plans.find((p) => !p.isTrial)?.id || "");
    } catch (e) {
      Alert.alert(tr("লোড হয়নি", "Couldn't load"), errorText(e));
    } finally {
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  if (!data) return <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} refreshControl={<RefreshControl refreshing onRefresh={() => undefined} />} />;

  const a = data.access;
  const plan = data.plans.find((p) => p.id === planId);
  const gross = plan ? plan.priceMonthly * (months >= 12 ? months - 2 : months) : 0;
  const discount = promoOk ? Math.min(gross, Math.round((gross * promoOk.percentOff) / 100)) : 0;
  const amount = gross - discount;
  const payNumber = method === "bkash" ? data.payment.bkashNumber : data.payment.nagadNumber;
  const state =
    a.state === "active"
      ? { text: a.trial
            ? tr(`ফ্রি ট্রায়াল · ${bn(a.daysLeft ?? 0)} দিন বাকি`, `Free trial · ${a.daysLeft ?? 0} days left`)
            : tr(`চালু · ${bn(a.daysLeft ?? 0)} দিন বাকি`, `Active · ${a.daysLeft ?? 0} days left`), color: (a.daysLeft ?? 0) <= 5 ? colors.amber : colors.green }
      : a.state === "grace"
        ? { text: tr(`মেয়াদ শেষ · আরো ${bn(a.graceDaysLeft ?? 0)} দিন চলবে`, `Expired · works for ${a.graceDaysLeft ?? 0} more days`), color: colors.amber }
        : a.state === "suspended"
          ? { text: tr("সাময়িক বন্ধ, সাপোর্টে যোগাযোগ করুন", "Paused, please contact support"), color: colors.red }
          : { text: tr("মেয়াদ শেষ, পেমেন্ট করলে আবার চালু হবে", "Expired, pay to turn it back on"), color: colors.red };
  const usedPct = data.usage.leadLimit ? Math.min(100, Math.round((data.usage.leadsUsed / data.usage.leadLimit) * 100)) : 0;

  async function checkPromo() {
    if (!promo.trim()) return;
    setBusy("promo");
    try {
      const r = await api<{ code: string; percentOff: number }>("/api/dashboard/billing/promo", { body: { code: promo } });
      setPromoOk(r);
    } catch (e) {
      setPromoOk(null);
      Alert.alert(tr("কোড কাজ করেনি", "Code didn't work"), errorText(e));
    } finally {
      setBusy("");
    }
  }

  async function submit() {
    setBusy("pay");
    try {
      await api("/api/dashboard/billing", {
        body: { planId, months, method, trxId: trx, senderPhone: sender, promoCode: promoOk?.code },
      });
      setTrx("");
      Alert.alert(tr("জমা হয়েছে", "Submitted"), tr("আমরা TrxID মিলিয়ে সাধারণত কয়েক ঘণ্টার মধ্যে প্ল্যান চালু করে দিই।", "We check the TrxID and usually turn on the plan within a few hours."));
      void load();
    } catch (e) {
      Alert.alert(tr("জমা হয়নি", "Not submitted"), errorText(e));
    } finally {
      setBusy("");
    }
  }

  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }} keyboardVerticalOffset={90}>
      <ScrollView
        style={{ flex: 1, backgroundColor: colors.bg }}
        contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 40 }}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); void load(); }} />}
      >
        <Card style={{ gap: 8 }}>
          <Text style={styles.muted}>{tr("আপনার প্ল্যান", "Your plan")}</Text>
          <Text style={{ fontSize: 22, fontWeight: "800", color: colors.text }}>{a.planName || tr("কোনো প্ল্যান নেই", "No plan")}</Text>
          <Text style={{ color: state.color, fontWeight: "700" }}>{state.text}</Text>
          {data.usage.leadLimit ? (
            <View style={{ gap: 6, marginTop: 4 }}>
              <Text style={styles.muted}>
                {tr("এই মাসে লিড", "Leads this month")}: {bn(data.usage.leadsUsed)} / {bn(data.usage.leadLimit)}
              </Text>
              <View style={styles.bar}>
                <View style={[styles.barFill, { width: `${usedPct}%`, backgroundColor: usedPct >= 90 ? colors.red : colors.brand }]} />
              </View>
            </View>
          ) : (
            <Text style={styles.muted}>{tr("এই মাসে লিড", "Leads this month")}: {bn(data.usage.leadsUsed)} ({tr("সীমা নেই", "no limit")})</Text>
          )}
        </Card>

        <Text style={styles.heading}>{tr("প্ল্যান বেছে নিন", "Pick a plan")}</Text>
        {data.plans.filter((p) => !p.isTrial).map((p) => {
          const active = p.id === planId;
          return (
            <Pressable key={p.id} onPress={() => setPlanId(p.id)} style={[styles.plan, active && { borderColor: colors.brand, backgroundColor: colors.brandSoft }]}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <Ionicons name={active ? "radio-button-on" : "radio-button-off"} size={22} color={active ? colors.brand : colors.muted} />
                <Text style={{ flex: 1, fontSize: 17, fontWeight: "800", color: colors.text }}>{p.name}</Text>
                {p.isPopular ? <Text style={styles.popular}>{tr("জনপ্রিয়", "Popular")}</Text> : null}
                <Text style={{ fontSize: 17, fontWeight: "800", color: colors.text }}>
                  {taka(p.priceMonthly)}
                  <Text style={styles.muted}>{tr("/মাস", "/month")}</Text>
                </Text>
              </View>
              <Text style={styles.muted}>
                {p.leadLimit ? tr(`মাসে ${bn(p.leadLimit)}টি লিড`, `${p.leadLimit} leads a month`) : tr("সীমাহীন লিড", "Unlimited leads")} ·{" "}
                {tr(`দিনে ${bn(p.courierChecksDay)}টি কুরিয়ার চেক`, `${p.courierChecksDay} courier checks a day`)}
              </Text>
              {p.features.length ? <Text style={styles.muted}>{p.features.map((f) => featureLabel(f)).join(" · ")}</Text> : null}
            </Pressable>
          );
        })}

        <Card style={{ gap: 12 }}>
          <Text style={styles.section}>{tr("কত মাসের জন্য", "For how many months")}</Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {MONTHS.map((m) => (
              <Chip key={m} label={m === 12 ? tr("১২ মাস (২ মাস ফ্রি)", "12 months (2 free)") : tr(`${bn(m)} মাস`, `${m} ${m === 1 ? "month" : "months"}`)} active={months === m} onPress={() => setMonths(m)} />
            ))}
          </View>
          <View style={{ flexDirection: "row", gap: 8 }}>
            <TextInput
              value={promo}
              onChangeText={(t) => {
                setPromo(t.toUpperCase());
                setPromoOk(null);
              }}
              autoCapitalize="characters"
              placeholder={tr("প্রোমো কোড (থাকলে)", "Promo code (if any)")}
              placeholderTextColor={colors.placeholder}
              style={[styles.input, { flex: 1 }]}
            />
            <Button label={tr("মিলান", "Check")} tone="outline" onPress={checkPromo} loading={busy === "promo"} disabled={!promo.trim()} style={{ width: 90 }} />
          </View>
          {promoOk ? <Text style={{ color: colors.green, fontWeight: "700" }}>{tr(`${bn(promoOk.percentOff)}% ছাড় পাচ্ছেন`, `You get ${promoOk.percentOff}% off`)}</Text> : null}
          <View style={styles.total}>
            <Text style={{ flex: 1, fontSize: 16, color: colors.text, fontWeight: "700" }}>{tr("মোট পাঠাবেন", "Total to send")}</Text>
            {discount ? <Text style={{ color: colors.muted, textDecorationLine: "line-through", marginRight: 8 }}>{taka(gross)}</Text> : null}
            <Text style={{ fontSize: 22, fontWeight: "800", color: colors.brand }}>{taka(amount)}</Text>
          </View>
        </Card>

        <Card style={{ gap: 12 }}>
          <Text style={styles.section}>{tr("পেমেন্ট করুন", "Pay")}</Text>
          <View style={{ flexDirection: "row", gap: 8 }}>
            <Chip label="bKash" active={method === "bkash"} onPress={() => setMethod("bkash")} />
            <Chip label="Nagad" active={method === "nagad"} onPress={() => setMethod("nagad")} />
          </View>
          {payNumber ? (
            <View style={styles.payBox}>
              <Text style={styles.muted}>{tr(`${method === "bkash" ? "bKash" : "Nagad"} নম্বরে ${taka(amount)} Send Money করুন`, `Send Money ${taka(amount)} to this ${method === "bkash" ? "bKash" : "Nagad"} number`)}</Text>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                <Text style={{ fontSize: 22, fontWeight: "800", color: colors.text, flex: 1 }}>{payNumber}</Text>
                <Pressable
                  onPress={() => {
                    void Clipboard.setStringAsync(payNumber);
                    Alert.alert(tr("কপি হয়েছে", "Copied"), payNumber);
                  }}
                  style={styles.copy}
                >
                  <Ionicons name="copy-outline" size={16} color={colors.brand} />
                  <Text style={{ color: colors.brand, fontWeight: "700" }}>{tr("কপি", "Copy")}</Text>
                </Pressable>
              </View>
            </View>
          ) : (
            <Text style={styles.muted}>{tr("এই পদ্ধতির নম্বর এখনো দেওয়া নেই, অন্যটা বেছে নিন।", "No number for this method yet, pick the other one.")}</Text>
          )}
          {data.payment.instructions ? <Text style={styles.muted}>{data.payment.instructions}</Text> : null}
          <TextInput value={trx} onChangeText={(t) => setTrx(t.toUpperCase())} autoCapitalize="characters" placeholder={tr("TrxID (যেমন 9A7B6C5D4E)", "TrxID (e.g. 9A7B6C5D4E)")} placeholderTextColor={colors.placeholder} style={styles.input} />
          <TextInput value={sender} onChangeText={setSender} keyboardType="phone-pad" placeholder={tr("যে নম্বর থেকে পাঠিয়েছেন", "Number you sent from")} placeholderTextColor={colors.placeholder} style={styles.input} />
          <Button label={tr("পেমেন্ট জমা দিন", "Submit payment")} icon="checkmark-circle" onPress={submit} loading={busy === "pay"} disabled={!plan || !payNumber || trx.length < 6 || !sender.trim()} />
        </Card>

        {data.payments.length ? (
          <Card style={{ gap: 8 }}>
            <Text style={styles.section}>{tr("আগের পেমেন্ট", "Earlier payments")}</Text>
            {data.payments.map((p) => (
              <View key={p.id} style={styles.row}>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontWeight: "700", color: colors.text }}>
                    {taka(p.amount)} · {p.planName ?? ""} · {tr(`${bn(p.months)} মাস`, `${p.months} mo`)}
                  </Text>
                  <Text style={styles.muted}>
                    {p.method === "bkash" ? "bKash" : "Nagad"} · {p.trxId} · {timeAgo(p.createdAt)}
                    {p.note ? ` · ${p.note}` : ""}
                  </Text>
                </View>
                <Text style={{ fontWeight: "700", color: payStatus(p.status)?.color ?? colors.muted }}>{payStatus(p.status)?.text ?? p.status}</Text>
              </View>
            ))}
          </Card>
        ) : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = themed(() =>
  StyleSheet.create({
  heading: { fontSize: 17, fontWeight: "800", color: colors.text, marginTop: 4 },
  section: { fontSize: 17, fontWeight: "800", color: colors.text },
  muted: { fontSize: 13.5, color: colors.muted, fontWeight: "400" },
  bar: { height: 8, borderRadius: 4, backgroundColor: colors.border, overflow: "hidden" },
  barFill: { height: 8, borderRadius: 4 },
  plan: { backgroundColor: colors.card, borderWidth: 1.5, borderColor: colors.border, borderRadius: 18, padding: 14, gap: 6 },
  popular: { backgroundColor: colors.amberSoft, color: colors.amber, fontWeight: "700", fontSize: 12, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999, overflow: "hidden" },
  input: { borderWidth: 1, borderColor: colors.border, borderRadius: 14, padding: 12, fontSize: 15.5, color: colors.text, backgroundColor: colors.card },
  total: { flexDirection: "row", alignItems: "center", backgroundColor: colors.brandSoft, borderRadius: 14, padding: 12 },
  payBox: { backgroundColor: colors.soft, borderRadius: 14, padding: 12, gap: 4 },
  copy: { flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: colors.brandSoft, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 7 },
  row: { flexDirection: "row", alignItems: "center", gap: 8, borderTopWidth: 1, borderTopColor: colors.divider, paddingTop: 8 },
  }),
);
