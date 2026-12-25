import { useState } from "react";
import { Keyboard, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button, Card, IconTile } from "@/components/ui";
import { CourierBreakdown, toneOf, type CourierSummary } from "@/components/courier-breakdown";
import { useSession } from "@/lib/session";
import { api, errorText } from "@/lib/api";
import { bn, prettyPhone, taka } from "@/lib/format";
import { colors, themed } from "@/lib/theme";
import { tr } from "@/lib/prefs";

type RiskAnswer = {
  phone: string;
  risk: {
    codDecision: "blocked" | "full_cod" | "partial_cod";
    riskLevel: "blocked" | "low" | "medium" | "high";
    advanceRequired: number;
    fullPrepay?: boolean;
    duplicateWarning: boolean;
    blacklisted: boolean;
    courier: CourierSummary & { successRatio: number | null; totalOrders: number; deliveredOrders: number; cancelledOrders: number; label?: string };
    network?: Network;
  };
};

type Network = { shops: number; delivered: number; returned: number; fake: number; blockedBy: number; ratio: number | null; level: "none" | "good" | "mixed" | "bad" };

/** All SalesRescue shops together: counts only, never which shop. */
function NetworkCard({ n }: { n: Network }) {
  const tone = n.level === "good" ? colors.green : n.level === "mixed" ? colors.amber : n.level === "bad" ? colors.red : colors.muted;
  const verdict = {
    none: tr("SalesRescue-এর কোনো দোকানে এই নম্বরের রেকর্ড এখনো নেই।", "No SalesRescue shop has a record for this number yet."),
    good: tr("অন্য দোকানগুলোতে ভালো ক্রেতা।", "A good buyer at other shops."),
    mixed: tr("মিশ্র রেকর্ড, কল করে নিশ্চিত হোন।", "Mixed record; call to confirm."),
    bad: tr("অন্য দোকানে ঝামেলা করেছে, সাবধান।", "Caused trouble at other shops; be careful."),
  }[n.level];
  const parts = [
    n.delivered ? tr(`${bn(n.delivered)}টা ডেলিভারি`, `${n.delivered} delivered`) : "",
    n.returned ? tr(`${bn(n.returned)}টা ফেরত`, `${n.returned} returned`) : "",
    n.fake ? tr(`${bn(n.fake)} বার ফেক`, `fake ${n.fake}×`) : "",
    n.blockedBy ? tr(`${bn(n.blockedBy)}টা দোকানের ব্লকলিস্টে`, `blocked by ${n.blockedBy} shops`) : "",
  ].filter(Boolean);
  return (
    <Card>
      <Text style={[styles.phone, { color: tone }]}>
        {tr("SalesRescue নেটওয়ার্ক", "SalesRescue network")}
        {n.ratio !== null ? ` · ${bn(n.ratio)}%` : ""}
      </Text>
      <Text style={{ color: colors.text, fontSize: 14 }}>{verdict}</Text>
      {parts.length ? <Text style={styles.sub}>{(n.shops ? tr(`${bn(n.shops)}টা দোকান মিলিয়ে: `, `Across ${n.shops} shops: `) : "") + parts.join(" · ")}</Text> : null}
    </Card>
  );
}

export default function CheckScreen() {
  const { store } = useSession();
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [answer, setAnswer] = useState<RiskAnswer | null>(null);

  async function check() {
    Keyboard.dismiss();
    setBusy(true);
    setError("");
    setAnswer(null);
    try {
      setAnswer(await api<RiskAnswer>("/api/dashboard/risk-check", { body: { phone, isDhaka: true } }));
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  const risk = answer?.risk;
  const verdict = !risk
    ? null
    : risk.codDecision === "blocked"
      ? { icon: "close-circle" as const, bg: colors.redSoft, fg: colors.red, title: tr("এই নম্বরে অর্ডার নেবেন না", "Don't take orders from this number"), text: risk.blacklisted ? tr("নম্বরটা আপনার ব্ল্যাকলিস্টে আছে।", "This number is on your blacklist.") : tr("ডেলিভারি রেশিও খুব কম।", "Delivery ratio is very low.") }
      : risk.codDecision === "partial_cod"
        ? { icon: "warning" as const, bg: colors.amberSoft, fg: colors.amber, title: tr("আগে অগ্রিম নিয়ে পাঠান", "Take an advance first"), text: risk.fullPrepay ? tr("রেশিও খুব কম, পুরো টাকা আগে নিন।", "Ratio is very low, take the full amount first.") : tr(`ঢাকায় ${taka(store?.dhakaAdvance ?? risk.advanceRequired)}, ঢাকার বাইরে ${taka(store?.outsideDhakaAdvance ?? risk.advanceRequired)} অগ্রিম। বাকিটা ক্যাশ অন ডেলিভারি।`, `${taka(store?.dhakaAdvance ?? risk.advanceRequired)} inside Dhaka, ${taka(store?.outsideDhakaAdvance ?? risk.advanceRequired)} outside. The rest is cash on delivery.`) }
        : { icon: "checkmark-circle" as const, bg: colors.greenSoft, fg: colors.green, title: tr("নিশ্চিন্তে পাঠাতে পারেন", "Safe to send"), text: tr("পুরো ক্যাশ অন ডেলিভারি দেওয়া যায়।", "Full cash on delivery is fine.") };

  return (
    <SafeAreaView edges={["top"]} style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView contentContainerStyle={{ padding: 16, gap: 16 }} keyboardShouldPersistTaps="handled">
        <Text style={styles.title}>{tr("ঝুঁকি চেক", "Fraud check")}</Text>
        <Text style={styles.sub}>{tr("ফেক অর্ডার ধরুন: কাস্টমারের নম্বর দিন, Steadfast, Pathao, RedX সহ সব কুরিয়ারে তার ডেলিভারি রেকর্ড আর ফ্রড রিপোর্ট দেখুন।", "Catch fake orders: enter the customer's number to see their delivery record and fraud reports across Steadfast, Pathao, RedX and more.")}</Text>
        <Card style={{ gap: 12 }}>
          <TextInput
            value={phone}
            onChangeText={setPhone}
            keyboardType="phone-pad"
            placeholder="01XXXXXXXXX"
            placeholderTextColor={colors.placeholder}
            style={styles.input}
            onSubmitEditing={check}
          />
          <Button label={tr("ঝুঁকি চেক করুন", "Check risk")} icon="shield-checkmark" onPress={check} loading={busy} disabled={phone.replace(/\D/g, "").length < 11} />
          {error ? <Text style={{ color: colors.red }}>{error}</Text> : null}
        </Card>

        {risk && verdict ? (
          <Card style={{ gap: 14 }}>
            <View style={{ flexDirection: "row", gap: 14, alignItems: "center" }}>
              <IconTile icon={verdict.icon} bg={verdict.bg} fg={verdict.fg} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.verdict, { color: verdict.fg }]}>{verdict.title}</Text>
                <Text style={styles.sub}>{verdict.text}</Text>
              </View>
            </View>
            <Text style={styles.phone}>{prettyPhone(answer?.phone)}</Text>
            {risk.courier.successRatio !== null ? (
              <View style={styles.track}>
                <View style={{ width: `${Math.max(0, Math.min(100, risk.courier.successRatio))}%`, height: "100%", backgroundColor: toneOf(risk.courier.successRatio), borderRadius: 4 }} />
              </View>
            ) : null}
            <View style={styles.stats}>
              <Stat label={tr("রেশিও", "Ratio")} value={risk.courier.successRatio === null ? "—" : `${bn(Math.round(risk.courier.successRatio))}%`} />
              <Stat label={tr("মোট", "Total")} value={bn(risk.courier.totalOrders)} />
              <Stat label={tr("ডেলিভারি", "Delivered")} value={bn(risk.courier.deliveredOrders)} color={colors.green} />
              <Stat label={tr("বাতিল", "Cancelled")} value={bn(risk.courier.cancelledOrders)} color={colors.red} />
            </View>
            {risk.courier.successRatio === null ? (
              <Text style={styles.sub}>{tr("এই নম্বরের কোনো কুরিয়ার রেকর্ড পাওয়া যায়নি (নতুন কাস্টমার হতে পারে)।", "No courier record for this number (could be a new customer).")}</Text>
            ) : null}
            {risk.duplicateWarning ? <Text style={{ color: colors.amber, fontWeight: "600" }}>{tr("এই নম্বর থেকে সম্প্রতি আরেকটা অর্ডার এসেছে।", "Another order came from this number recently.")}</Text> : null}
            {risk.courier.source === "store_history" ? (
              <Text style={styles.sub}>{tr("এই হিসাব আপনার দোকানের নিজের অর্ডার থেকে।", "This is from your own shop's orders.")}</Text>
            ) : null}
          </Card>
        ) : null}

        {risk?.network ? <NetworkCard n={risk.network} /> : null}

        {risk ? (
          <CourierBreakdown
            data={risk.courier}
            emptyHint={tr("কুরিয়ার অনুযায়ী আলাদা হিসাব পাওয়া যায়নি।", "No per-courier record found.")}
          />
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

function Stat({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <View style={{ flex: 1, alignItems: "center", gap: 2 }}>
      <Text style={{ fontSize: 20, fontWeight: "800", color: color ?? colors.text }}>{value}</Text>
      <Text style={{ fontSize: 12.5, color: colors.muted }}>{label}</Text>
    </View>
  );
}

const styles = themed(() =>
  StyleSheet.create({
  title: { fontSize: 24, fontWeight: "800", color: colors.text, marginTop: 8 },
  sub: { fontSize: 14, color: colors.muted },
  input: { height: 56, borderRadius: 14, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 16, fontSize: 20, letterSpacing: 1, color: colors.text, backgroundColor: colors.card },
  verdict: { fontSize: 18, fontWeight: "800" },
  phone: { fontSize: 16, fontWeight: "700", color: colors.text },
  track: { height: 8, borderRadius: 4, backgroundColor: colors.divider, overflow: "hidden" },
  stats: { flexDirection: "row", backgroundColor: colors.soft, borderRadius: 14, paddingVertical: 12 },
  }),
);
