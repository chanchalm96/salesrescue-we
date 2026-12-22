import { useState } from "react";
import { Keyboard, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button, Card, Chip, IconTile } from "@/components/ui";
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
    duplicateWarning: boolean;
    blacklisted: boolean;
    courier: { successRatio: number | null; totalOrders: number; deliveredOrders: number; cancelledOrders: number; label?: string };
  };
};

export default function CheckScreen() {
  const [phone, setPhone] = useState("");
  const [isDhaka, setIsDhaka] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [answer, setAnswer] = useState<RiskAnswer | null>(null);

  async function check() {
    Keyboard.dismiss();
    setBusy(true);
    setError("");
    setAnswer(null);
    try {
      setAnswer(await api<RiskAnswer>("/api/dashboard/risk-check", { body: { phone, isDhaka } }));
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
        ? { icon: "warning" as const, bg: colors.amberSoft, fg: colors.amber, title: tr(`আগে ${taka(risk.advanceRequired)} অগ্রিম নিন`, `Take ${taka(risk.advanceRequired)} in advance first`), text: tr("রেশিও কম, বাকিটা ক্যাশ অন ডেলিভারি।", "Low ratio, the rest is cash on delivery.") }
        : { icon: "checkmark-circle" as const, bg: colors.greenSoft, fg: colors.green, title: tr("নিশ্চিন্তে পাঠাতে পারেন", "Safe to send"), text: tr("পুরো ক্যাশ অন ডেলিভারি দেওয়া যায়।", "Full cash on delivery is fine.") };

  return (
    <SafeAreaView edges={["top"]} style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView contentContainerStyle={{ padding: 16, gap: 16 }} keyboardShouldPersistTaps="handled">
        <Text style={styles.title}>{tr("নম্বর চেক", "Check a number")}</Text>
        <Text style={styles.sub}>{tr("Steadfast, Pathao, RedX সহ সব কুরিয়ারে এই নম্বরের ডেলিভারি রেকর্ড দেখুন।", "See this number's delivery record across Steadfast, Pathao, RedX and other couriers.")}</Text>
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
          <View style={{ flexDirection: "row", gap: 8 }}>
            <Chip label={tr(tr("ঢাকার ভেতরে", "Inside Dhaka"), "Inside Dhaka")} active={isDhaka} onPress={() => setIsDhaka(true)} />
            <Chip label={tr(tr("ঢাকার বাইরে", "Outside Dhaka"), "Outside Dhaka")} active={!isDhaka} onPress={() => setIsDhaka(false)} />
          </View>
          <Button label={tr(tr("চেক করুন", "Check"), "Check")} icon="search" onPress={check} loading={busy} disabled={phone.replace(/\D/g, "").length < 11} />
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
            <View style={styles.stats}>
              <Stat label={tr(tr("রেশিও", "Ratio"), "Ratio")} value={risk.courier.successRatio === null ? "—" : `${bn(Math.round(risk.courier.successRatio))}%`} />
              <Stat label={tr(tr("মোট", "Total"), "Total")} value={bn(risk.courier.totalOrders)} />
              <Stat label={tr(tr("ডেলিভারি", "Delivered"), "Delivered")} value={bn(risk.courier.deliveredOrders)} color={colors.green} />
              <Stat label={tr(tr("বাতিল", "Cancelled"), "Cancelled")} value={bn(risk.courier.cancelledOrders)} color={colors.red} />
            </View>
            {risk.courier.successRatio === null ? (
              <Text style={styles.sub}>{tr("এই নম্বরের কোনো কুরিয়ার রেকর্ড পাওয়া যায়নি (নতুন কাস্টমার হতে পারে)।", "No courier record for this number (could be a new customer).")}</Text>
            ) : null}
            {risk.duplicateWarning ? <Text style={{ color: colors.amber, fontWeight: "600" }}>{tr("এই নম্বর থেকে সম্প্রতি আরেকটা অর্ডার এসেছে।", "Another order came from this number recently.")}</Text> : null}
          </Card>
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
  stats: { flexDirection: "row", backgroundColor: colors.soft, borderRadius: 14, paddingVertical: 12 },
  }),
);
