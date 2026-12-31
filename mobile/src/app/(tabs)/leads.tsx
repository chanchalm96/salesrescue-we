import { isMember, useSession } from "@/lib/session";
import { useCallback, useEffect, useRef, useState } from "react";
import { Alert, FlatList, Linking, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Badge, Chip, EmptyState } from "@/components/ui";
import { WaPicker } from "@/components/wa-picker";
import { api, errorText } from "@/lib/api";
import { bn, dialNumber, prettyPhone, taka, timeAgo } from "@/lib/format";
import { colors, themed } from "@/lib/theme";
import { CALL_LABEL, SOURCE_LABEL, onLeadUpdate, onNewLeads, rememberLeads, setIncompleteCount, type Lead } from "@/lib/leads";
import { tr } from "@/lib/prefs";


const STATUS_FILTERS = [
  { id: "", get label() { return tr("সব", "All"); } },
  { id: "incomplete", get label() { return tr("অসম্পূর্ণ", "Incomplete"); } },
  { id: "recovered", get label() { return tr("রিকভার", "Recovered"); } },
  { id: "ordered", get label() { return tr("অর্ডার", "Ordered"); } },
  { id: "blocked", get label() { return tr("ব্লক", "Blocked"); } },
  // Set aside by the shop: hidden from "All", shown only here.
  { id: "closed", get label() { return tr("বন্ধ", "Closed"); } },
];

/** Same counting as the web panel's status filters. */
function tallyStatus(list: Lead[]): Record<string, number> {
  const out: Record<string, number> = { "": list.length, incomplete: 0, recovered: 0, ordered: 0, blocked: 0, closed: 0 };
  // A lead marked fake after a call is no longer an open (incomplete) one.
  for (const l of list) if (l.status in out && l.status !== "" && !(l.status === "incomplete" && l.callStatus === "fake")) out[l.status] += 1;
  return out;
}

const CALL_FILTERS = [
  { id: "", get label() { return tr("সব", "All"); } },
  { id: "pending", get label() { return CALL_LABEL.pending; } },
  { id: "no_answer", get label() { return CALL_LABEL.no_answer; } },
  { id: "callback", get label() { return CALL_LABEL.callback; } },
  { id: "confirmed", get label() { return CALL_LABEL.confirmed; } },
  { id: "fake", get label() { return CALL_LABEL.fake; } },
];

const CALL_ACTIONS = [
  { id: "no_answer", get label() { return CALL_LABEL.no_answer; }, icon: "call-outline" },
  { id: "confirmed", get label() { return CALL_LABEL.confirmed; }, icon: "checkmark-circle-outline" },
  { id: "fake", get label() { return CALL_LABEL.fake; }, icon: "close-circle-outline" },
] as const;

function ratioOf(lead: Lead): number | null {
  const value = lead.courierSummary?.successRatio;
  return typeof value === "number" ? value : null;
}

/** Complete or not, visible on the list without opening the lead. */
function statusBadge(lead: Lead) {
  switch (lead.status) {
    case "incomplete":
      return <Badge label={tr("অসম্পূর্ণ", "Incomplete")} tone="amber" />;
    case "recovered":
      return <Badge label={tr("রিকভার হয়েছে", "Recovered")} tone="blue" />;
    case "blocked":
      return <Badge label={tr("ব্লক", "Blocked")} tone="red" />;
    case "closed":
      return <Badge label={tr("বন্ধ", "Closed")} tone="gray" />;
    default:
      return <Badge label={tr("অর্ডার", "Order")} tone="green" />;
  }
}

function riskBadge(lead: Lead) {
  if (lead.riskLevel === "blocked") return <Badge label={tr("ব্লক", "Blocked")} tone="red" />;
  const ratio = ratioOf(lead);
  if (ratio === null) return <Badge label={tr("নতুন নম্বর", "New number")} tone="gray" />;
  const tone = lead.riskLevel === "high" ? "red" : lead.riskLevel === "medium" ? "amber" : "green";
  return <Badge label={`${tr("রেশিও", "Ratio")} ${bn(Math.round(ratio))}%`} tone={tone} />;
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
  // Under "ধরেনি": only orders called 1, 2 or 3+ times (0 = all).
  const [tries, setTries] = useState(0);
  const [tryCounts, setTryCounts] = useState<Record<string, number>>({});
  const [risk, setRisk] = useState(params.risk === "1");
  const [status, setStatus] = useState(params.status ?? "");
  const [query, setQuery] = useState("");
  const [leads, setLeads] = useState<Lead[]>([]);
  const [wa, setWa] = useState<{ phone: string; name: string | null; product: string | null; price: number } | null>(null);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [statusCounts, setStatusCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState("");
  const requestId = useRef(0);
  const member = isMember(useSession().store);
  /** "" all, "me" a moderator's own, "none" given to nobody, or a moderator's id (owner). */
  const [assignee, setAssignee] = useState("");
  const [team, setTeam] = useState<{ id: string; name: string; active?: boolean }[]>([]);
  useEffect(() => {
    void api<{ members?: { id: string; name: string; active?: boolean }[] }>("/api/dashboard/team")
      .then((d) => setTeam((d.members ?? []).filter((m) => m.active !== false)))
      .catch(() => undefined);
  }, []);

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
        if (call === "no_answer" && tries) search.set("tries", String(tries));
        if (status) search.set("status", status);
        if (query.trim()) search.set("q", query.trim());
        if (assignee) search.set("assignee", assignee);
        const qs = search.toString();
        if (qs) path += "?" + qs;
      }
      const filtered = risk || call || status;
      const allSearch = new URLSearchParams();
      if (query.trim()) allSearch.set("q", query.trim());
      if (assignee) allSearch.set("assignee", assignee);
      const allPath = allSearch.toString() ? `/api/dashboard/leads?${allSearch.toString()}` : "/api/dashboard/leads";
      const [data, all] = await Promise.all([
        api<{ leads: Lead[]; callCounts?: Record<string, number>; tryCounts?: Record<string, number>; closedCount?: number }>(path),
        filtered ? api<{ leads: Lead[] }>(allPath).catch(() => null) : Promise.resolve(null),
      ]);
      if (id !== requestId.current) return;
      const tally = tallyStatus(all?.leads ?? data.leads);
      if (status && !call && !risk) tally[status] = Math.max(tally[status] ?? 0, data.leads.length);
      // "All" leaves out closed orders, so their count comes from the server.
      if (typeof data.closedCount === "number") tally.closed = data.closedCount;
      if (status === "closed" && all) tally[""] = all.leads.length;
      setStatusCounts(tally);
      if (!query.trim() && (all || !filtered)) setIncompleteCount(tally.incomplete);
      rememberLeads(data.leads);
      setLeads(data.leads);
      if (data.callCounts) setCounts(data.callCounts);
      setTryCounts(data.tryCounts ?? {});
      setError("");
    } catch (e) {
      if (id === requestId.current) setError(errorText(e));
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  }, [call, tries, risk, status, query, assignee]);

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
    setTries(0);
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
        Alert.alert(tr("হয়নি", "Failed"), errorText(e));
      } finally {
        setBusyId("");
      }
    };
    if (next === "fake") {
      Alert.alert(tr("ফেক অর্ডার?", "Fake order?"), tr("এই অর্ডারটা ফেক হিসেবে চিহ্নিত হবে।", "This order will be marked as fake."), [
        { text: tr("না", "No"), style: "cancel" },
        { text: tr("হ্যাঁ, ফেক", "Yes, fake"), style: "destructive", onPress: () => void apply() },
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
            <Text style={styles.name} numberOfLines={1}>{item.customerName || tr("নাম নেই", "No name")}</Text>
            <Text style={styles.phone}>{prettyPhone(phone)}</Text>
          </View>
          <Pressable hitSlop={8} onPress={() => router.push({ pathname: "/courier-record", params: { id: item.id } })}>
            {riskBadge(item)}
          </Pressable>
          <Ionicons name="chevron-forward" size={18} color={colors.placeholder} />
        </View>
        <Text style={styles.product} numberOfLines={2}>
          {item.productSummary || tr("পণ্যের নাম লেখা নেই", "No product name")}
          {total ? <Text style={{ fontWeight: "800" }}> · {total}</Text> : null}
        </Text>
        <View style={styles.metaRow}>
        {statusBadge(item)}
        {item.addressIncomplete ? (
          <Text style={{ fontSize: 11, fontWeight: "700", color: colors.amber, backgroundColor: colors.amber + "22", paddingHorizontal: 7, paddingVertical: 2, borderRadius: 99, overflow: "hidden" }}>
            {tr("ঠিকানা অসম্পূর্ণ", "Address incomplete")}
          </Text>
        ) : null}
        <Text style={[styles.meta, { flex: 1 }]} numberOfLines={1}>
          {item.isDhaka ? tr("ঢাকার ভেতরে", "Inside Dhaka") : tr("ঢাকার বাইরে", "Outside Dhaka")} · {SOURCE_LABEL[item.source ?? ""] ?? item.source ?? ""} · {timeAgo(item.createdAt)}
          {item.priorOrders > 0 ? tr(` · আগে ${bn(item.priorOrders)}টি অর্ডার`, ` · ${item.priorOrders} earlier orders`) : ""}
        </Text>
        </View>
        </Pressable>
        <View style={styles.actions}>
          <Pressable style={[styles.bigBtn, { backgroundColor: colors.brand }]} onPress={() => Linking.openURL(`tel:${dialNumber(phone)}`)}>
            <Ionicons name="call" size={18} color="#fff" />
            <Text style={styles.bigBtnText}>{tr("কল", "Call")}</Text>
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
                // "ধরেনি" again counts another unanswered call; the others switch off when tapped again.
                onPress={() => void setCallStatus(item, active && a.id !== "no_answer" ? "pending" : a.id)}
                style={[styles.callBtn, active && styles.callBtnActive]}
              >
                <Ionicons name={a.icon} size={16} color={active ? "#fff" : colors.text} />
                <Text style={[styles.callText, active && { color: "#fff" }]}>
                  {a.label}
                  {active && a.id === "no_answer" && (item.callTries ?? 0) >= 1 ? ` · ${bn(item.callTries ?? 0)}` : ""}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>
    );
  }

  const title = risk ? tr("ঝুঁকিপূর্ণ অর্ডার", "Risky orders") : status === "incomplete" ? tr("অসম্পূর্ণ অর্ডার", "Incomplete orders") : tr("অর্ডার ও লিড", "Orders & leads");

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
            <Text style={{ color: "#fff", fontWeight: "700" }}>{tr("নতুন", "New")}</Text>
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
            placeholder={tr("নাম বা ফোন নম্বর", "Name or phone number")}
            placeholderTextColor={colors.placeholder}
            style={{ flex: 1, fontSize: 15, color: colors.text, paddingVertical: 10 }}
          />
        </View>
        {/* One row that scrolls sideways: order status first, then call status. */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 4, alignItems: "center" }}>
          {member ? (
            <>
              <Chip label={tr("আমার অর্ডার", "My orders")} active={assignee === "me"} onPress={() => { setAssignee(assignee === "me" ? "" : "me"); setLoading(true); }} />
              <View style={{ width: 1, alignSelf: "stretch", marginVertical: 6, backgroundColor: colors.border }} />
            </>
          ) : team.length > 0 ? (
            <>
              {[{ id: "none", name: tr("কাউকে দেওয়া হয়নি", "Not given") }, ...team].map((m) => (
                <Chip key={m.id} label={m.name} active={assignee === m.id} onPress={() => { setAssignee(assignee === m.id ? "" : m.id); setLoading(true); }} />
              ))}
              <View style={{ width: 1, alignSelf: "stretch", marginVertical: 6, backgroundColor: colors.border }} />
            </>
          ) : null}
          {STATUS_FILTERS.map((f) => (
            <Chip
              key={f.id || "all"}
              label={statusCounts[f.id] !== undefined ? `${f.label} ${bn(statusCounts[f.id])}` : f.label}
              active={!risk && !call && status === f.id}
              onPress={() => { setRisk(false); setCall(""); setStatus(f.id); setLoading(true); }}
            />
          ))}
          <View style={{ width: 1, alignSelf: "stretch", marginVertical: 6, backgroundColor: colors.border }} />
          {CALL_FILTERS.filter((f) => f.id).map((f) => (
            <Chip
              key={f.id}
              label={f.id && counts[f.id] !== undefined ? `${f.label} ${bn(counts[f.id])}` : f.label}
              active={!risk && call === f.id}
              onPress={() => pickCall(call === f.id ? "" : f.id)}
            />
          ))}
          {call === "no_answer" && !risk
            ? [1, 2, 3].map((n) => (
                <Chip
                  key={`tries-${n}`}
                  label={`${n === 3 ? tr("৩+ বার", "3+ times") : tr(`${bn(n)} বার`, n === 1 ? "Once" : "Twice")} ${bn(tryCounts[String(n)] ?? 0)}`}
                  active={tries === n}
                  onPress={() => { setTries(tries === n ? 0 : n); setLoading(true); }}
                />
              ))
            : null}
          <Chip label={tr("ঝুঁকিপূর্ণ", "Risky")} active={risk} onPress={() => { setRisk(true); setCall(""); setStatus(""); setLoading(true); }} />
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
          loading ? undefined : <EmptyState icon="checkmark-done" title={tr("কিছু নেই", "Nothing here")} text={tr("এই তালিকায় এখন কোনো অর্ডার নেই।", "No orders in this list right now.")} />
        }
      />
      <WaPicker target={wa} onClose={() => setWa(null)} />
    </SafeAreaView>
  );
}

const styles = themed(() =>
  StyleSheet.create({
  header: { paddingHorizontal: 16, paddingTop: 12, gap: 10, backgroundColor: colors.bg },
  title: { fontSize: 24, fontWeight: "800", color: colors.text },
  search: { flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: colors.card, borderRadius: 14, paddingHorizontal: 14, borderWidth: 1, borderColor: colors.border },
  card: { backgroundColor: colors.card, borderRadius: 20, padding: 16, gap: 8, borderWidth: 1, borderColor: colors.divider },
  cardTop: { flexDirection: "row", alignItems: "center", gap: 12 },
  avatar: { width: 42, height: 42, borderRadius: 21, backgroundColor: colors.brandSoft, alignItems: "center", justifyContent: "center" },
  avatarText: { color: colors.brand, fontWeight: "800", fontSize: 17 },
  name: { fontSize: 17, fontWeight: "800", color: colors.text },
  phone: { fontSize: 14, color: colors.muted, marginTop: 1 },
  product: { fontSize: 15, color: colors.text },
  meta: { fontSize: 12.5, color: colors.muted },
  metaRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  actions: { flexDirection: "row", gap: 10, marginTop: 4 },
  bigBtn: { flex: 1, height: 46, borderRadius: 14, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  bigBtnText: { color: "#fff", fontWeight: "800", fontSize: 15 },
  callRow: { flexDirection: "row", gap: 8, marginTop: 2 },
  callBtn: { flex: 1, height: 38, borderRadius: 12, borderWidth: 1, borderColor: colors.border, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 5 },
  callBtnActive: { backgroundColor: colors.brand, borderColor: colors.brand },
  callText: { fontSize: 13.5, fontWeight: "700", color: colors.text },
  }),
);
