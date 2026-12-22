import { useCallback, useState } from "react";
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { setStatusBarStyle } from "expo-status-bar";
import { Card, IconTile, type IconName } from "@/components/ui";
import { api, errorText } from "@/lib/api";
import { bn, greeting, taka } from "@/lib/format";
import { useSession } from "@/lib/session";
import { colors } from "@/lib/theme";

type Overview = {
  week: { leads: number; recovered: number; recoveredValue: number; highRisk: number; incomplete: number };
  estimatedReturnCostSaved: number;
  usage: { leadsUsed: number; leadLimit: number | null; period: string };
};
type LeadSummary = { callCounts: Record<string, number>; dueCallbacks: number };

type Row = { icon: IconName; bg: string; fg: string; title: string; sub?: string; count: number; go: () => void };

export default function HomeScreen() {
  const { store } = useSession();
  const [overview, setOverview] = useState<Overview | null>(null);
  const [leads, setLeads] = useState<LeadSummary | null>(null);
  const [risky, setRisky] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const [o, l, r] = await Promise.all([
        api<Overview>("/api/dashboard/overview"),
        api<LeadSummary>("/api/dashboard/leads"),
        api<{ leads: unknown[] }>("/api/dashboard/leads?risk=1"),
      ]);
      setOverview(o);
      setLeads(l);
      setRisky(r.leads.length);
      setError("");
    } catch (e) {
      setError(errorText(e));
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
      // White text on the green header; other screens are light.
      setStatusBarStyle("light");
      return () => setStatusBarStyle("dark");
    }, [load]),
  );

  async function onRefresh() {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }

  const name = store?.ownerName?.split(" ")[0] || store?.name || "";
  const rows: Row[] = [
    {
      icon: "call",
      bg: colors.amberSoft,
      fg: colors.amber,
      title: "কল করা বাকি",
      sub: "নতুন অর্ডার, এখনো কল হয়নি",
      count: leads?.callCounts.pending ?? 0,
      go: () => router.push({ pathname: "/leads", params: { call: "pending" } }),
    },
    {
      icon: "alarm",
      bg: colors.blueSoft,
      fg: colors.blue,
      title: "আজকের কলব্যাক",
      sub: "যাদের আবার কল করার সময় হয়েছে",
      count: leads?.dueCallbacks ?? 0,
      go: () => router.push({ pathname: "/leads", params: { call: "callback" } }),
    },
    {
      icon: "warning",
      bg: colors.redSoft,
      fg: colors.red,
      title: "ঝুঁকিপূর্ণ অর্ডার",
      sub: "কম ডেলিভারি রেশিও, আগে দেখে নিন",
      count: risky,
      go: () => router.push({ pathname: "/leads", params: { risk: "1" } }),
    },
    {
      icon: "cart",
      bg: colors.greenSoft,
      fg: colors.green,
      title: "অসম্পূর্ণ অর্ডার (৭ দিন)",
      sub: "চেকআউট শুরু করে শেষ করেনি",
      count: overview?.week.incomplete ?? 0,
      go: () => router.push({ pathname: "/leads", params: { status: "incomplete" } }),
    },
  ];

  const actions: { icon: IconName; label: string; bg: string; fg: string; go: () => void }[] = [
    { icon: "shield-checkmark", label: "নম্বর চেক", bg: colors.brandSoft, fg: colors.brand, go: () => router.push("/check") },
    { icon: "clipboard", label: "নতুন লিড", bg: colors.amberSoft, fg: colors.amber, go: () => router.push({ pathname: "/web", params: { path: "/dashboard?tab=leads" } }) },
    { icon: "megaphone", label: "ক্যাম্পেইন", bg: colors.blueSoft, fg: colors.blue, go: () => router.push({ pathname: "/web", params: { path: "/dashboard?tab=campaigns" } }) },
    { icon: "wallet", label: "টাকার হিসাব", bg: colors.greenSoft, fg: colors.green, go: () => router.push({ pathname: "/web", params: { path: "/dashboard?tab=money" } }) },
  ];

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[colors.brand]} />}
    >
      <View style={styles.header}>
        <SafeAreaView edges={["top"]}>
          <View style={styles.topRow}>
            <View style={styles.storePill}>
              <Ionicons name="storefront" size={16} color={colors.brand} />
              <Text style={styles.storeName} numberOfLines={1}>{store?.name}</Text>
            </View>
          </View>
          <Text style={styles.hello}>{greeting()}</Text>
          <Text style={styles.name} numberOfLines={1}>{name}</Text>
        </SafeAreaView>
      </View>

      <View style={{ paddingHorizontal: 16, marginTop: -44, gap: 16, paddingBottom: 28 }}>
        <Card>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
            <IconTile icon="trending-up" bg={colors.brandSoft} fg={colors.brand} />
            <View style={{ flex: 1 }}>
              <Text style={styles.cardLabel}>গত ৭ দিনে ফেরত আনা</Text>
              <Text style={styles.big}>{taka(overview?.week.recoveredValue ?? 0)}</Text>
              <Text style={styles.small}>
                {bn(overview?.week.recovered ?? 0)}টি অর্ডার রিকভার · {bn(overview?.week.leads ?? 0)}টি নতুন লিড
              </Text>
            </View>
          </View>
          {overview && overview.estimatedReturnCostSaved > 0 ? (
            <View style={styles.saved}>
              <Ionicons name="shield-checkmark" size={16} color={colors.green} />
              <Text style={{ color: colors.green, fontWeight: "600", fontSize: 13 }}>
                ঝুঁকিপূর্ণ অর্ডার আটকে আনুমানিক {taka(overview.estimatedReturnCostSaved)} রিটার্ন খরচ বেঁচেছে
              </Text>
            </View>
          ) : null}
        </Card>

        {error ? <Text style={{ color: colors.red, textAlign: "center" }}>{error}</Text> : null}

        <Card style={{ paddingVertical: 8 }}>
          <View style={styles.sectionRow}>
            <Text style={styles.section}>এখনই যা করবেন</Text>
            <Pressable onPress={() => router.push("/leads")}>
              <Text style={styles.viewAll}>সব দেখুন</Text>
            </Pressable>
          </View>
          {rows.map((row, i) => (
            <Pressable key={row.title} onPress={row.go} style={[styles.row, i < rows.length - 1 && styles.rowBorder]}>
              <IconTile icon={row.icon} bg={row.bg} fg={row.fg} size={48} />
              <View style={{ flex: 1 }}>
                <Text style={styles.rowTitle}>{row.title}</Text>
                {row.sub ? <Text style={styles.small}>{row.sub}</Text> : null}
              </View>
              <Text style={[styles.count, row.count === 0 && { color: "#94a3b8" }]}>{bn(row.count)}</Text>
              <Ionicons name="chevron-forward" size={20} color="#94a3b8" />
            </Pressable>
          ))}
        </Card>

        <Text style={[styles.section, { marginLeft: 4 }]}>দ্রুত কাজ</Text>
        <View style={{ flexDirection: "row", gap: 10 }}>
          {actions.map((a) => (
            <Pressable key={a.label} onPress={a.go} style={styles.action}>
              <IconTile icon={a.icon} bg={a.bg} fg={a.fg} size={46} />
              <Text style={styles.actionText} numberOfLines={2}>{a.label}</Text>
            </Pressable>
          ))}
        </View>

        {overview?.usage.leadLimit ? (
          <Text style={[styles.small, { textAlign: "center" }]}>
            এই মাসে {bn(overview.usage.leadsUsed)} / {bn(overview.usage.leadLimit)} লিড ব্যবহার হয়েছে
          </Text>
        ) : null}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  header: { backgroundColor: colors.brand, paddingHorizontal: 20, paddingBottom: 64, borderBottomLeftRadius: 32, borderBottomRightRadius: 32 },
  topRow: { flexDirection: "row", alignItems: "center", marginTop: 12 },
  storePill: { flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: "#fff", paddingHorizontal: 14, paddingVertical: 9, borderRadius: 999, maxWidth: "80%" },
  storeName: { color: colors.brand, fontWeight: "700", fontSize: 15 },
  hello: { color: "#d1f0ea", fontSize: 16, marginTop: 22 },
  name: { color: "#fff", fontSize: 30, fontWeight: "800", marginTop: 2 },
  cardLabel: { color: colors.muted, fontSize: 13, fontWeight: "600" },
  big: { color: colors.text, fontSize: 26, fontWeight: "800", marginTop: 2 },
  small: { color: colors.muted, fontSize: 13, marginTop: 2 },
  saved: { flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: colors.greenSoft, borderRadius: 12, padding: 10, marginTop: 14 },
  sectionRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: 10 },
  section: { fontSize: 19, fontWeight: "800", color: colors.text },
  viewAll: { color: colors.brand, fontWeight: "700", fontSize: 15 },
  row: { flexDirection: "row", alignItems: "center", gap: 14, paddingVertical: 14 },
  rowBorder: { borderBottomWidth: 1, borderBottomColor: "#eef2f1" },
  rowTitle: { fontSize: 16, fontWeight: "700", color: colors.text },
  count: { fontSize: 22, fontWeight: "800", color: colors.text },
  action: { flex: 1, backgroundColor: "#fff", borderRadius: 18, paddingVertical: 14, alignItems: "center", gap: 8, borderWidth: 1, borderColor: "#eef2f1" },
  actionText: { fontSize: 12.5, fontWeight: "600", color: colors.text, textAlign: "center" },
});
