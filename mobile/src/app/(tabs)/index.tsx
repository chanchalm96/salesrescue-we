import { useCallback, useEffect, useState } from "react";
import { Linking, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { setStatusBarStyle } from "expo-status-bar";
import { Card, IconTile, type IconName } from "@/components/ui";
import { api, errorText } from "@/lib/api";
import { bn, greeting, taka } from "@/lib/format";
import { isMember, useSession } from "@/lib/session";
import { Redirect } from "expo-router";
import { tr, usePrefs } from "@/lib/prefs";
import { colors, themed } from "@/lib/theme";
import { fetchAccess, planLine, type Access } from "@/lib/plan-status";
import { findUpdate, skipUpdate, type AppUpdate } from "@/lib/app-update";
import { unseenCount } from "@/lib/inbox";

type Overview = {
  week: { leads: number; recovered: number; recoveredValue: number; highRisk: number; incomplete: number };
  estimatedReturnCostSaved: number;
  usage: { leadsUsed: number; leadLimit: number | null; period: string };
};
type LeadSummary = { callCounts: Record<string, number>; dueCallbacks: number };

type Row = { icon: IconName; bg: string; fg: string; title: string; sub?: string; count: number; go: () => void };

export default function HomeScreen() {
  const { store } = useSession();
  // Moderators see orders and the fraud check only; the home numbers are the owner's.
  if (isMember(store)) return <Redirect href="/leads" />;
  return <OwnerHome />;
}

function OwnerHome() {
  const { store } = useSession();
  const { theme, locale, setTheme, setLocale } = usePrefs();
  const [overview, setOverview] = useState<Overview | null>(null);
  const [leads, setLeads] = useState<LeadSummary | null>(null);
  const [risky, setRisky] = useState(0);
  const [access, setAccess] = useState<Access | null>(null);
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
      void fetchAccess().then(setAccess);
    } catch (e) {
      setError(errorText(e));
    }
  }, []);

  const [update, setUpdate] = useState<AppUpdate | null>(null);
  const [unseen, setUnseen] = useState(0);
  useEffect(() => {
    void findUpdate().then(setUpdate);
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
      void unseenCount().then(setUnseen);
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
      title: tr("কল করা বাকি", "To call"),
      sub: tr("নতুন অর্ডার, এখনো কল হয়নি", "New orders not called yet"),
      count: leads?.callCounts.pending ?? 0,
      go: () => router.push({ pathname: "/leads", params: { call: "pending" } }),
    },
    {
      icon: "alarm",
      bg: colors.blueSoft,
      fg: colors.blue,
      title: tr("আজকের কলব্যাক", "Today's callbacks"),
      sub: tr("যাদের আবার কল করার সময় হয়েছে", "Time to call them again"),
      count: leads?.dueCallbacks ?? 0,
      go: () => router.push({ pathname: "/leads", params: { call: "callback" } }),
    },
    {
      icon: "warning",
      bg: colors.redSoft,
      fg: colors.red,
      title: tr("ঝুঁকিপূর্ণ অর্ডার", "Risky orders"),
      sub: tr("কম ডেলিভারি রেশিও, আগে দেখে নিন", "Low delivery ratio, check first"),
      count: risky,
      go: () => router.push({ pathname: "/leads", params: { risk: "1" } }),
    },
    {
      icon: "cart",
      bg: colors.greenSoft,
      fg: colors.green,
      title: tr("অসম্পূর্ণ অর্ডার (৭ দিন)", "Incomplete orders (7 days)"),
      sub: tr("চেকআউট শুরু করে শেষ করেনি", "Started checkout but didn't finish"),
      count: overview?.week.incomplete ?? 0,
      go: () => router.push({ pathname: "/leads", params: { status: "incomplete" } }),
    },
  ];

  const actions: { icon: IconName; label: string; bg: string; fg: string; go: () => void }[] = [
    { icon: "shield-checkmark", label: tr("নম্বর চেক", "Check number"), bg: colors.brandSoft, fg: colors.brand, go: () => router.push("/check") },
    { icon: "clipboard", label: tr("নতুন লিড", "New lead"), bg: colors.amberSoft, fg: colors.amber, go: () => router.push("/new-lead") },
    { icon: "megaphone", label: tr("ক্যাম্পেইন", "Campaigns"), bg: colors.blueSoft, fg: colors.blue, go: () => router.push("/campaigns") },
    { icon: "wallet", label: tr("টাকার হিসাব", "Money"), bg: colors.greenSoft, fg: colors.green, go: () => router.push("/money") },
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
            <View style={{ flex: 1 }} />
            <Pressable
              onPress={() => setTheme(theme === "dark" ? "light" : "dark")}
              style={styles.toggle}
              hitSlop={6}
              accessibilityLabel={tr("আলো বা অন্ধকার", "Light or dark")}
            >
              <Ionicons name={theme === "dark" ? "sunny" : "moon"} size={18} color="#fff" />
            </Pressable>
            <Pressable onPress={() => setLocale(locale === "en" ? "bn" : "en")} style={styles.toggle} hitSlop={6} accessibilityLabel="Language">
              <Text style={{ color: "#fff", fontWeight: "800", fontSize: locale === "en" ? 14 : 12.5 }}>{locale === "en" ? "বাং" : "EN"}</Text>
            </Pressable>
            <Pressable
              onPress={() => {
                setUnseen(0);
                router.push("/notifications");
              }}
              style={styles.toggle}
              hitSlop={6}
              accessibilityLabel={unseen ? tr(`নোটিফিকেশন, ${bn(unseen)}টি নতুন`, `Notifications, ${unseen} new`) : tr("নোটিফিকেশন", "Notifications")}
            >
              <Ionicons name="notifications" size={18} color="#fff" />
              {unseen > 0 ? (
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>{unseen > 9 ? "9+" : bn(unseen)}</Text>
                </View>
              ) : null}
            </Pressable>
          </View>
          <Text style={styles.hello}>{greeting()}</Text>
          <Text style={styles.name} numberOfLines={1}>{name}</Text>
        </SafeAreaView>
      </View>

      <View style={{ paddingHorizontal: 16, marginTop: -44, gap: 16, paddingBottom: 28 }}>
        {update ? (
          <Card style={styles.update}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
              <IconTile icon="cloud-download" bg={colors.brandSoft} fg={colors.brand} />
              <View style={{ flex: 1 }}>
                <Text style={styles.updateTitle}>{tr("অ্যাপের নতুন আপডেট এসেছে", "A new app update is out")}</Text>
                <Text style={styles.small}>
                  {tr(`ভার্সন ${bn(update.version)}${update.sizeMb ? ` · ${bn(update.sizeMb)} MB` : ""}। পুরনোটা মুছতে হবে না।`, `Version ${update.version}${update.sizeMb ? ` · ${update.sizeMb} MB` : ""}. No need to remove the old one.`)}
                </Text>
              </View>
            </View>
            <View style={{ flexDirection: "row", gap: 10, marginTop: 12 }}>
              <Pressable style={[styles.updateBtn, { backgroundColor: colors.brand }]} onPress={() => void Linking.openURL(update.url)}>
                <Ionicons name="download" size={16} color="#fff" />
                <Text style={{ color: "#fff", fontWeight: "700" }}>{tr("ডাউনলোড করুন", "Download")}</Text>
              </Pressable>
              <Pressable
                style={[styles.updateBtn, { borderWidth: 1, borderColor: colors.border }]}
                onPress={() => {
                  void skipUpdate(update.version);
                  setUpdate(null);
                }}
              >
                <Text style={{ color: colors.text, fontWeight: "600" }}>{tr("পরে", "Later")}</Text>
              </Pressable>
            </View>
          </Card>
        ) : null}
        <Card>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
            <IconTile icon="trending-up" bg={colors.brandSoft} fg={colors.brand} />
            <View style={{ flex: 1 }}>
              <Text style={styles.cardLabel}>{tr("গত ৭ দিনে ফেরত আনা", "Won back in the last 7 days")}</Text>
              <Text style={styles.big}>{taka(overview?.week.recoveredValue ?? 0)}</Text>
              <Text style={styles.small}>
                {tr(
                  `${bn(overview?.week.recovered ?? 0)}টি অর্ডার রিকভার · ${bn(overview?.week.leads ?? 0)}টি নতুন লিড`,
                  `${overview?.week.recovered ?? 0} orders recovered · ${overview?.week.leads ?? 0} new leads`,
                )}
              </Text>
            </View>
          </View>
          {overview && overview.estimatedReturnCostSaved > 0 ? (
            <View style={styles.saved}>
              <Ionicons name="shield-checkmark" size={16} color={colors.green} />
              <Text style={{ color: colors.green, fontWeight: "600", fontSize: 13 }}>
                {tr(
                  `ঝুঁকিপূর্ণ অর্ডার আটকে আনুমানিক ${taka(overview.estimatedReturnCostSaved)} রিটার্ন খরচ বেঁচেছে`,
                  `About ${taka(overview.estimatedReturnCostSaved)} in return costs saved by stopping risky orders`,
                )}
              </Text>
            </View>
          ) : null}
        </Card>

        {error ? <Text style={{ color: colors.red, textAlign: "center" }}>{error}</Text> : null}

        <Card style={{ paddingVertical: 8 }}>
          <View style={styles.sectionRow}>
            <Text style={styles.section}>{tr("এখনই যা করবেন", "To do now")}</Text>
            <Pressable onPress={() => router.push("/leads")}>
              <Text style={styles.viewAll}>{tr("সব দেখুন", "See all")}</Text>
            </Pressable>
          </View>
          {rows.map((row, i) => (
            <Pressable key={row.title} onPress={row.go} style={[styles.row, i < rows.length - 1 && styles.rowBorder]}>
              <IconTile icon={row.icon} bg={row.bg} fg={row.fg} size={48} />
              <View style={{ flex: 1 }}>
                <Text style={styles.rowTitle}>{row.title}</Text>
                {row.sub ? <Text style={styles.small}>{row.sub}</Text> : null}
              </View>
              <Text style={[styles.count, row.count === 0 && { color: colors.placeholder }]}>{bn(row.count)}</Text>
              <Ionicons name="chevron-forward" size={20} color={colors.placeholder} />
            </Pressable>
          ))}
        </Card>

        <Text style={[styles.section, { marginLeft: 4 }]}>{tr("দ্রুত কাজ", "Quick actions")}</Text>
        <View style={{ flexDirection: "row", gap: 10 }}>
          {actions.map((a) => (
            <Pressable key={a.label} onPress={a.go} style={styles.action}>
              <IconTile icon={a.icon} bg={a.bg} fg={a.fg} size={46} />
              <Text style={styles.actionText} numberOfLines={2}>{a.label}</Text>
            </Pressable>
          ))}
        </View>

        {access || overview?.usage.leadLimit ? (
          <Pressable onPress={() => router.push("/billing")} style={styles.planCard}>
            <View style={{ flex: 1, gap: 6 }}>
              {access ? (
                <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                  <View style={[styles.planDot, { backgroundColor: planLine(access).color }]} />
                  <Text style={[styles.planText, { color: planLine(access).color }]} numberOfLines={1}>{planLine(access).text}</Text>
                </View>
              ) : null}
              {overview?.usage.leadLimit ? (
                <>
                  <View style={styles.barTrack}>
                    <View style={[styles.barFill, { width: `${Math.min(100, Math.round((overview.usage.leadsUsed / overview.usage.leadLimit) * 100))}%`, backgroundColor: overview.usage.leadsUsed >= overview.usage.leadLimit * 0.9 ? colors.amber : colors.brand }]} />
                  </View>
                  <Text style={styles.small}>
                    {tr(
                      `এই মাসে ${bn(overview.usage.leadsUsed)} / ${bn(overview.usage.leadLimit)} লিড ব্যবহার হয়েছে`,
                      `${overview.usage.leadsUsed} / ${overview.usage.leadLimit} leads used this month`,
                    )}
                  </Text>
                </>
              ) : null}
            </View>
            <Text style={styles.planLink}>{access && planLine(access).urgent ? tr("প্ল্যান নিন ›", "Get a plan ›") : tr("প্ল্যান ›", "Plan ›")}</Text>
          </Pressable>
        ) : null}
      </View>
    </ScrollView>
  );
}

const styles = themed(() =>
  StyleSheet.create({
  header: { backgroundColor: colors.hero, paddingHorizontal: 20, paddingBottom: 64, borderBottomLeftRadius: 32, borderBottomRightRadius: 32 },
  topRow: { flexDirection: "row", alignItems: "center", marginTop: 12 },
  storePill: { flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: colors.card, paddingHorizontal: 14, paddingVertical: 9, borderRadius: 999, maxWidth: "58%", flexShrink: 1 },
  toggle: { width: 38, height: 38, borderRadius: 19, backgroundColor: "rgba(255,255,255,0.18)", alignItems: "center", justifyContent: "center", marginLeft: 8 },
  storeName: { color: colors.brand, fontWeight: "700", fontSize: 15 },
  hello: { color: colors.heroText, fontSize: 16, marginTop: 22 },
  name: { color: "#fff", fontSize: 30, fontWeight: "800", marginTop: 2 },
  cardLabel: { color: colors.muted, fontSize: 13, fontWeight: "600" },
  big: { color: colors.text, fontSize: 26, fontWeight: "800", marginTop: 2 },
  small: { color: colors.muted, fontSize: 13, marginTop: 2 },
  planCard: { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: colors.card, borderRadius: 18, padding: 14, borderWidth: 1, borderColor: colors.border },
  planDot: { width: 8, height: 8, borderRadius: 4 },
  planText: { fontSize: 15, fontWeight: "800" },
  planLink: { color: colors.brand, fontWeight: "700", fontSize: 14 },
  barTrack: { height: 6, borderRadius: 3, backgroundColor: colors.soft2, overflow: "hidden" },
  barFill: { height: 6, borderRadius: 3 },
  saved: { flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: colors.greenSoft, borderRadius: 12, padding: 10, marginTop: 14 },
  badge: { position: "absolute", top: -3, right: -3, minWidth: 19, height: 19, borderRadius: 10, paddingHorizontal: 4, backgroundColor: "#EF4444", alignItems: "center", justifyContent: "center", borderWidth: 2, borderColor: colors.brand },
  badgeText: { color: "#fff", fontSize: 10.5, fontWeight: "800" },
  update: { borderWidth: 1.5, borderColor: colors.brand },
  updateTitle: { fontSize: 16, fontWeight: "800", color: colors.text },
  updateBtn: { flex: 1, minHeight: 44, borderRadius: 22, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6 },
  sectionRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: 10 },
  section: { fontSize: 19, fontWeight: "800", color: colors.text },
  viewAll: { color: colors.brand, fontWeight: "700", fontSize: 15 },
  row: { flexDirection: "row", alignItems: "center", gap: 14, paddingVertical: 14 },
  rowBorder: { borderBottomWidth: 1, borderBottomColor: colors.divider },
  rowTitle: { fontSize: 16, fontWeight: "700", color: colors.text },
  count: { fontSize: 22, fontWeight: "800", color: colors.text },
  action: { flex: 1, backgroundColor: colors.card, borderRadius: 18, paddingVertical: 14, alignItems: "center", gap: 8, borderWidth: 1, borderColor: colors.divider },
  actionText: { fontSize: 12.5, fontWeight: "600", color: colors.text, textAlign: "center" },
  }),
);
