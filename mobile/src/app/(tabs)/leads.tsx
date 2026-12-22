import { useCallback, useEffect, useRef, useState } from "react";
import { Alert, FlatList, Linking, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Badge, Chip, EmptyState } from "@/components/ui";
import { WaPicker } from "@/components/wa-picker";
import { api, errorText } from "@/lib/api";
import { bn, dialNumber, prettyPhone, taka, timeAgo } from "@/lib/format";
import { colors } from "@/lib/theme";
import { onLeadUpdate, onNewLeads, rememberLeads, type Lead } from "@/lib/leads";


const CALL_FILTERS = [
  { id: "", label: "সব" },
  { id: "pending", label: "কল বাকি" },
  { id: "no_answer", label: "ধরেনি" },
  { id: "callback", label: "পরে কল" },
  { id: "confirmed", label: "কনফার্ম" },
  { id: "fake", label: "ফেক" },
];

const CALL_ACTIONS = [
  { id: "no_answer", label: "ধরেনি", icon: "call-outline" },
  { id: "confirmed", label: "কনফার্ম", icon: "checkmark-circle-outline" },
  { id: "fake", label: "ফেক", icon: "close-circle-outline" },
] as const;

const SOURCE: Record<string, string> = {
  manual: "ম্যানুয়াল",
  paste: "মেসেজ থেকে",
  messenger: "Messenger",
  woocommerce: "WooCommerce",
  shopify: "Shopify",
  snippet: "ওয়েবসাইট",
  facebook: "ফেসবুক",
  order: "ফেসবুক",
  webhook: "ওয়েবহুক",
  test: "টেস্ট",
};

function ratioOf(lead: Lead): number | null {
  const value = lead.courierSummary?.successRatio;
  return typeof value === "number" ? value : null;
}

function riskBadge(lead: Lead) {
  if (lead.riskLevel === "blocked") return <Badge label="ব্লক" tone="red" />;
  const ratio = ratioOf(lead);
  if (ratio === null) return <Badge label="নতুন নম্বর" tone="gray" />;
  const tone = lead.riskLevel === "high" ? "red" : lead.riskLevel === "medium" ? "amber" : "green";
  return <Badge label={`রেশিও ${bn(Math.round(ratio))}%`} tone={tone} />;
}

function whatsappNumber(phone: string | null): string {
  const digits = (phone ?? "").replace(/\D/g, "");
  if (digits.startsWith("880")) return digits;
  if (digits.startsWith("0")) return "88" + digits;
  return digits;
}

export default function LeadsScreen() {
  const params = useLocalSearchParams<{ call?: string; risk?: string; status?: string }>();
  const [call, setCall] = useState(params.call ?? "");
  const [risk, setRisk] = useState(params.risk === "1");
  const [status, setStatus] = useState(params.status ?? "");
  const [query, setQuery] = useState("");
  const [leads, setLeads] = useState<Lead[]>([]);
  const [wa, setWa] = useState<{ phone: string; name: string | null; product: string | null; price: number } | null>(null);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState("");
  const requestId = useRef(0);

  // A tap on the home screen can open this tab with a filter.
  useEffect(() => {
    setCall(params.call ?? "");
    setRisk(params.risk === "1");
    setStatus(params.status ?? "");
  }, [params.call, params.risk, params.status]);

  const load = useCallback(async () => {
    const id = ++requestId.current;
    try {
      let path = "/api/dashboard/leads";
      if (risk) path += "?risk=1";
      else {
        const search = new URLSearchParams();
        if (call) search.set("call", call);
        if (status) search.set("status", status);
        if (query.trim()) search.set("q", query.trim());
        const qs = search.toString();
        if (qs) path += "?" + qs;
      }
      const data = await api<{ leads: Lead[]; callCounts?: Record<string, number> }>(path);
      if (id !== requestId.current) return;
      rememberLeads(data.leads);
      setLeads(data.leads);
      if (data.callCounts) setCounts(data.callCounts);
      setError("");
    } catch (e) {
      if (id === requestId.current) setError(errorText(e));
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  }, [call, risk, status, query]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  async function onRefresh() {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }

  function pickCall(id: string) {
    setRisk(false);
    setStatus("");
    setCall(id);
    setLoading(true);
  }

  useEffect(
    () =>
      onLeadUpdate((next) => {
        setLeads((list) => list.map((l) => (l.id === next.id ? { ...l, ...next } : l)));
        void load();
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  useEffect(
    () => onNewLeads(() => void load()),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  async function setCallStatus(lead: Lead, next: string) {
    const apply = async () => {
      setBusyId(lead.id);
      try {
        await api(`/api/dashboard/leads/${lead.id}`, { method: "PATCH", body: { callStatus: next } });
        setLeads((list) =>
          call && call !== next ? list.filter((l) => l.id !== lead.id) : list.map((l) => (l.id === lead.id ? { ...l, callStatus: next } : l)),
        );
        void load();
      } catch (e) {
        Alert.alert("হয়নি", errorText(e));
      } finally {
        setBusyId("");
      }
    };
    if (next === "fake") {
      Alert.alert("ফেক অর্ডার?", "এই অর্ডারটা ফেক হিসেবে চিহ্নিত হবে।", [
        { text: "না", style: "cancel" },
        { text: "হ্যাঁ, ফেক", style: "destructive", onPress: () => void apply() },
      ]);
    } else {
      await apply();
    }
  }

  function renderLead({ item }: { item: Lead }) {
    const phone = item.phoneNormalized || item.phoneRaw;
    const total = item.cartValue > 0 ? taka(item.cartValue) : "";
    return (
      <View style={styles.card}>
        <Pressable onPress={() => router.push({ pathname: "/lead/[id]", params: { id: item.id } })} style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1, gap: 8 })}>
        <View style={styles.cardTop}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{(item.customerName || "?").trim().charAt(0).toUpperCase()}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.name} numberOfLines={1}>{item.customerName || "নাম নেই"}</Text>
            <Text style={styles.phone}>{prettyPhone(phone)}</Text>
          </View>
          {riskBadge(item)}
          <Ionicons name="chevron-forward" size={18} color="#94a3b8" />
        </View>
        <Text style={styles.product} numberOfLines={2}>
          {item.productSummary || "পণ্যের নাম লেখা নেই"}
          {total ? <Text style={{ fontWeight: "800" }}> · {total}</Text> : null}
        </Text>
        <Text style={styles.meta} numberOfLines={1}>
          {item.isDhaka ? "ঢাকার ভেতরে" : "ঢাকার বাইরে"} · {SOURCE[item.source ?? ""] ?? item.source ?? ""} · {timeAgo(item.createdAt)}
          {item.priorOrders > 0 ? ` · আগে ${bn(item.priorOrders)}টি অর্ডার` : ""}
        </Text>
        </Pressable>
        <View style={styles.actions}>
          <Pressable style={[styles.bigBtn, { backgroundColor: colors.brand }]} onPress={() => Linking.openURL(`tel:${dialNumber(phone)}`)}>
            <Ionicons name="call" size={18} color="#fff" />
            <Text style={styles.bigBtnText}>কল</Text>
          </Pressable>
          <Pressable
            style={[styles.bigBtn, { backgroundColor: colors.whatsapp }]}
            onPress={() => setWa({ phone: phone ?? "", name: item.customerName, product: item.productSummary, price: item.cartValue })}
          >
            <Ionicons name="logo-whatsapp" size={18} color="#fff" />
            <Text style={styles.bigBtnText}>WhatsApp</Text>
          </Pressable>
        </View>
        <View style={styles.callRow}>
          {CALL_ACTIONS.map((a) => {
            const active = item.callStatus === a.id;
            return (
              <Pressable
                key={a.id}
                disabled={busyId === item.id}
                onPress={() => void setCallStatus(item, active ? "pending" : a.id)}
                style={[styles.callBtn, active && styles.callBtnActive]}
              >
                <Ionicons name={a.icon} size={16} color={active ? "#fff" : colors.text} />
                <Text style={[styles.callText, active && { color: "#fff" }]}>{a.label}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>
    );
  }

  const title = risk ? "ঝুঁকিপূর্ণ অর্ডার" : status === "incomplete" ? "অসম্পূর্ণ অর্ডার" : "অর্ডার ও লিড";

  return (
    <SafeAreaView edges={["top"]} style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={styles.header}>
        <View style={{ flexDirection: "row", alignItems: "center" }}>
          <Text style={[styles.title, { flex: 1 }]}>{title}</Text>
          <Pressable
            onPress={() => router.push("/new-lead")}
            style={{ flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: colors.brand, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8 }}
          >
            <Ionicons name="add" size={18} color="#fff" />
            <Text style={{ color: "#fff", fontWeight: "700" }}>নতুন</Text>
          </Pressable>
        </View>
        <View style={styles.search}>
          <Ionicons name="search" size={18} color={colors.muted} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            onSubmitEditing={() => {
              setRisk(false);
              setLoading(true);
              void load();
            }}
            returnKeyType="search"
            placeholder="নাম বা ফোন নম্বর"
            placeholderTextColor="#94a3b8"
            style={{ flex: 1, fontSize: 15, color: colors.text, paddingVertical: 10 }}
          />
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 4 }}>
          {CALL_FILTERS.map((f) => (
            <Chip
              key={f.id}
              label={f.id && counts[f.id] !== undefined ? `${f.label} ${bn(counts[f.id])}` : f.label}
              active={!risk && call === f.id}
              onPress={() => pickCall(f.id)}
            />
          ))}
          <Chip label="ঝুঁকিপূর্ণ" active={risk} onPress={() => { setRisk(true); setCall(""); setStatus(""); setLoading(true); }} />
        </ScrollView>
      </View>
      {error ? <Text style={{ color: colors.red, textAlign: "center", padding: 8 }}>{error}</Text> : null}
      <FlatList
        data={leads}
        keyExtractor={(l) => l.id}
        renderItem={renderLead}
        contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 32 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[colors.brand]} />}
        ListEmptyComponent={
          loading ? undefined : <EmptyState icon="checkmark-done" title="কিছু নেই" text="এই তালিকায় এখন কোনো অর্ডার নেই।" />
        }
      />
      <WaPicker target={wa} onClose={() => setWa(null)} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: 16, paddingTop: 12, gap: 10, backgroundColor: colors.bg },
  title: { fontSize: 24, fontWeight: "800", color: colors.text },
  search: { flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: "#fff", borderRadius: 14, paddingHorizontal: 14, borderWidth: 1, borderColor: colors.border },
  card: { backgroundColor: "#fff", borderRadius: 20, padding: 16, gap: 8, borderWidth: 1, borderColor: "#eef2f1" },
  cardTop: { flexDirection: "row", alignItems: "center", gap: 12 },
  avatar: { width: 42, height: 42, borderRadius: 21, backgroundColor: colors.brandSoft, alignItems: "center", justifyContent: "center" },
  avatarText: { color: colors.brand, fontWeight: "800", fontSize: 17 },
  name: { fontSize: 17, fontWeight: "800", color: colors.text },
  phone: { fontSize: 14, color: colors.muted, marginTop: 1 },
  product: { fontSize: 15, color: colors.text },
  meta: { fontSize: 12.5, color: colors.muted },
  actions: { flexDirection: "row", gap: 10, marginTop: 4 },
  bigBtn: { flex: 1, height: 46, borderRadius: 14, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  bigBtnText: { color: "#fff", fontWeight: "800", fontSize: 15 },
  callRow: { flexDirection: "row", gap: 8, marginTop: 2 },
  callBtn: { flex: 1, height: 38, borderRadius: 12, borderWidth: 1, borderColor: colors.border, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 5 },
  callBtnActive: { backgroundColor: colors.brand, borderColor: colors.brand },
  callText: { fontSize: 13.5, fontWeight: "700", color: colors.text },
});
