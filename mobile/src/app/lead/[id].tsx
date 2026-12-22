import { useCallback, useEffect, useState } from "react";
import { Alert, KeyboardAvoidingView, Linking, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Stack, router, useLocalSearchParams } from "expo-router";
import { Badge, Button, Card, Chip } from "@/components/ui";
import { WaPicker } from "@/components/wa-picker";
import { api, errorText } from "@/lib/api";
import { bn, dialNumber, prettyPhone, taka, timeAgo } from "@/lib/format";
import {
  CALL_LABEL,
  SOURCE_LABEL,
  STATUS_LABEL,
  cachedLead,
  courierLabel,
  leadCod,
  ratioOf,
  updateCachedLead,
  whatsappNumber,
  type Lead,
} from "@/lib/leads";
import { useSession } from "@/lib/session";
import { colors } from "@/lib/theme";

type History = {
  stats: { total: number; ordered: number; incomplete: number; blocked: number; orderedValue: number };
  blacklisted: boolean;
  blacklistReason: string | null;
};

const CALL_ORDER = ["pending", "no_answer", "callback", "confirmed", "fake"];

function callbackChoices(): { label: string; at: Date }[] {
  const now = new Date();
  const inHour = new Date(now.getTime() + 60 * 60 * 1000);
  const evening = new Date(now);
  evening.setHours(19, 0, 0, 0);
  const tomorrow = new Date(now);
  tomorrow.setDate(tomorrow.getDate() + 1);
  tomorrow.setHours(10, 0, 0, 0);
  const list = [{ label: "১ ঘণ্টা পরে", at: inHour }];
  if (evening.getTime() - now.getTime() > 90 * 60 * 1000) list.push({ label: "আজ সন্ধ্যা ৭টা", at: evening });
  list.push({ label: "কাল সকাল ১০টা", at: tomorrow });
  return list;
}

function whenText(iso: string): string {
  const d = new Date(iso);
  const today = new Date();
  const sameDay = d.toDateString() === today.toDateString();
  const time = `${bn(((d.getHours() + 11) % 12) + 1)}:${bn(String(d.getMinutes()).padStart(2, "0"))} ${d.getHours() < 12 ? "AM" : "PM"}`;
  if (sameDay) return `আজ ${time}`;
  const tomorrow = new Date(today);
  tomorrow.setDate(today.getDate() + 1);
  if (d.toDateString() === tomorrow.toDateString()) return `কাল ${time}`;
  return `${bn(d.getDate())}/${bn(d.getMonth() + 1)} ${time}`;
}

export default function LeadDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { store } = useSession();
  const [lead, setLead] = useState<Lead | undefined>(() => cachedLead(id));
  const [history, setHistory] = useState<History | null>(null);
  const [note, setNote] = useState(lead?.callNote ?? "");
  const [busy, setBusy] = useState("");
  const [wa, setWa] = useState(false);

  const phone = lead?.phoneNormalized || lead?.phoneRaw || "";

  useEffect(() => {
    if (!phone) return;
    api<{ customer: History }>(`/api/dashboard/customer?phone=${encodeURIComponent(phone)}`)
      .then((d) => setHistory(d.customer))
      .catch(() => undefined);
  }, [phone]);

  const apply = useCallback((next: Lead | null | undefined) => {
    if (!next) return;
    setLead(next);
    updateCachedLead(next);
  }, []);

  async function patch(key: string, body: Record<string, unknown>) {
    if (!lead) return null;
    setBusy(key);
    try {
      const data = await api<{ lead: Lead; wooOrder?: { error?: string }; courier?: { booked: boolean; error?: string } }>(
        `/api/dashboard/leads/${lead.id}`,
        { method: "PATCH", body },
      );
      apply(data.lead);
      if (data.courier && !data.courier.booked && data.courier.error) Alert.alert("কুরিয়ারে যায়নি", data.courier.error);
      return data;
    } catch (e) {
      Alert.alert("হয়নি", errorText(e));
      return null;
    } finally {
      setBusy("");
    }
  }

  if (!lead) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 24 }}>
        <Stack.Screen options={{ title: "অর্ডার" }} />
        <Text style={{ color: colors.muted, fontSize: 16, textAlign: "center" }}>এই অর্ডারটা খুঁজে পাওয়া যায়নি। তালিকায় ফিরে আবার খুলুন।</Text>
        <Button label="ফিরে যান" onPress={() => router.back()} style={{ marginTop: 16 }} />
      </View>
    );
  }

  const ratio = ratioOf(lead);
  const total = typeof lead.courierSummary?.totalOrders === "number" ? (lead.courierSummary.totalOrders as number) : 0;
  const delivered = typeof lead.courierSummary?.deliveredOrders === "number" ? (lead.courierSummary.deliveredOrders as number) : 0;
  const cancelled = typeof lead.courierSummary?.cancelledOrders === "number" ? (lead.courierSummary.cancelledOrders as number) : 0;
  const items = lead.cartItems ?? [];
  const cod = leadCod(lead);
  const closedOrBlocked = lead.status === "closed" || lead.status === "blocked";

  function bookCourier() {
    Alert.alert(
      "Steadfast-এ পাঠাবেন?",
      `${lead!.customerName || "কাস্টমার"} · ${prettyPhone(phone)}\nরাইডার নেবে: ${taka(cod)}`,
      [
        { text: "না", style: "cancel" },
        {
          text: "পাঠান",
          onPress: async () => {
            setBusy("courier");
            try {
              const data = await api<{ lead: Lead }>(`/api/dashboard/leads/${lead!.id}/courier`, { body: { cod } });
              apply(data.lead);
            } catch (e) {
              Alert.alert("কুরিয়ারে যায়নি", errorText(e));
            } finally {
              setBusy("");
            }
          },
        },
      ],
    );
  }

  async function createWoo() {
    setBusy("woo");
    try {
      const data = await api<{ lead: Lead }>(`/api/dashboard/leads/${lead!.id}/woo-order`, { body: {} });
      apply(data.lead);
    } catch (e) {
      Alert.alert("WooCommerce অর্ডার হয়নি", errorText(e));
    } finally {
      setBusy("");
    }
  }

  function blacklist() {
    Alert.alert("ব্ল্যাকলিস্টে দেবেন?", "এই নম্বর থেকে আর অর্ডার নেওয়া হবে না।", [
      { text: "না", style: "cancel" },
      { text: "ব্ল্যাকলিস্ট", style: "destructive", onPress: () => void patch("blacklist", { blacklist: true }) },
    ]);
  }

  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }} keyboardVerticalOffset={90}>
    <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
      <Stack.Screen options={{ title: lead.customerName || "অর্ডার" }} />

      {/* Who */}
      <Card style={{ gap: 12 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{(lead.customerName || "?").trim().charAt(0).toUpperCase()}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.name}>{lead.customerName || "নাম নেই"}</Text>
            <Text style={styles.muted}>{prettyPhone(phone)}</Text>
          </View>
          <Badge label={STATUS_LABEL[lead.status] ?? lead.status} tone={lead.status === "blocked" ? "red" : lead.status === "closed" ? "gray" : lead.status === "incomplete" ? "amber" : "green"} />
        </View>
        <View style={styles.stats}>
          <Stat label="রেশিও" value={ratio === null ? "—" : `${bn(Math.round(ratio))}%`} color={lead.riskLevel === "high" || lead.riskLevel === "blocked" ? colors.red : lead.riskLevel === "medium" ? colors.amber : colors.green} />
          <Stat label="মোট" value={bn(total)} />
          <Stat label="ডেলিভারি" value={bn(delivered)} color={colors.green} />
          <Stat label="বাতিল" value={bn(cancelled)} color={colors.red} />
        </View>
        {lead.codDecision === "partial_cod" && lead.advanceRequired > 0 ? (
          <View style={[styles.note, { backgroundColor: colors.amberSoft }]}>
            <Ionicons name="wallet" size={16} color={colors.amber} />
            <Text style={{ color: colors.amber, fontWeight: "600", flex: 1 }}>
              {lead.advanceTrxId ? `অগ্রিম ${taka(lead.advanceRequired)} দিয়েছে (TrxID ${lead.advanceTrxId})` : `আগে ${taka(lead.advanceRequired)} অগ্রিম নিন`}
            </Text>
          </View>
        ) : null}
        {history && history.stats.total > 1 ? (
          <Text style={styles.muted}>
            আপনার দোকানে আগে: {bn(history.stats.total)}টি লিড, {bn(history.stats.ordered)}টি অর্ডার ({taka(history.stats.orderedValue)})
            {history.stats.blocked ? `, ${bn(history.stats.blocked)}টি ব্লক` : ""}
          </Text>
        ) : null}
        {history?.blacklisted ? <Text style={{ color: colors.red, fontWeight: "700" }}>ব্ল্যাকলিস্টে আছে{history.blacklistReason ? `: ${history.blacklistReason}` : ""}</Text> : null}
        <View style={{ flexDirection: "row", gap: 8 }}>
          <Button label="কল" icon="call" onPress={() => Linking.openURL(`tel:${dialNumber(phone)}`)} style={{ flex: 1 }} />
          <Button label="WhatsApp" icon="logo-whatsapp" tone="whatsapp" onPress={() => setWa(true)} style={{ flex: 1 }} />
          <Button label="" icon="chatbubble-ellipses" tone="outline" onPress={() => Linking.openURL(`sms:${dialNumber(phone)}`)} style={{ width: 52, paddingHorizontal: 0 }} />
        </View>
      </Card>

      {/* What */}
      <Card style={{ gap: 10 }}>
        <Text style={styles.section}>অর্ডার</Text>
        {items.length ? (
          items.map((item, i) => (
            <View key={`${item.productId}-${item.variationId}-${i}`} style={styles.itemRow}>
              <Text style={{ flex: 1, color: colors.text, fontSize: 15 }}>{item.name} × {bn(item.qty)}</Text>
              <Text style={{ fontWeight: "700", color: colors.text }}>{taka(item.price * item.qty)}</Text>
            </View>
          ))
        ) : (
          <Text style={{ fontSize: 15, color: lead.productSummary ? colors.text : colors.muted }}>{lead.productSummary || "পণ্যের নাম লেখা নেই"}</Text>
        )}
        {items.length && lead.shippingCost ? (
          <View style={styles.itemRow}>
            <Text style={{ flex: 1, color: colors.muted }}>ডেলিভারি চার্জ</Text>
            <Text style={{ color: colors.muted }}>{taka(lead.shippingCost)}</Text>
          </View>
        ) : null}
        <View style={[styles.itemRow, { borderTopWidth: 1, borderTopColor: "#eef2f1", paddingTop: 8 }]}>
          <Text style={{ flex: 1, fontWeight: "700", color: colors.text }}>মোট</Text>
          <Text style={{ fontWeight: "800", fontSize: 17, color: colors.text }}>{taka(lead.cartValue)}</Text>
        </View>
        <Info icon="location" text={lead.address || "ঠিকানা লেখা নেই"} muted={!lead.address} />
        <Info icon="navigate" text={lead.isDhaka ? "ঢাকার ভেতরে" : "ঢাকার বাইরে"} />
        <Info icon="time" text={`${SOURCE_LABEL[lead.source ?? ""] ?? lead.source ?? ""} · ${timeAgo(lead.createdAt)}`} />
        {lead.otpVerified ? <Info icon="shield-checkmark" text="SMS কোড দিয়ে নম্বর যাচাই করা" /> : null}
      </Card>

      {/* Call */}
      <Card style={{ gap: 12 }}>
        <Text style={styles.section}>কলের অবস্থা</Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {CALL_ORDER.map((s) => (
            <Chip
              key={s}
              label={CALL_LABEL[s]}
              active={lead.callStatus === s}
              onPress={() => {
                if (busy || lead.callStatus === s) return;
                if (s === "fake") {
                  Alert.alert("ফেক অর্ডার?", "এই অর্ডারটা ফেক হিসেবে চিহ্নিত হবে।", [
                    { text: "না", style: "cancel" },
                    { text: "হ্যাঁ, ফেক", style: "destructive", onPress: () => void patch("call", { callStatus: s }) },
                  ]);
                } else void patch("call", { callStatus: s });
              }}
            />
          ))}
        </View>
        {lead.attemptCount > 0 ? <Text style={styles.muted}>{bn(lead.attemptCount)} বার কল করা হয়েছে</Text> : null}
        <Text style={styles.label}>আবার কল করবেন কখন?</Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {callbackChoices().map((c) => (
            <Chip key={c.label} label={c.label} onPress={() => void patch("callback", { callStatus: "callback", callbackAt: c.at.toISOString() })} />
          ))}
          {lead.callbackAt ? <Chip label="বাদ দিন" onPress={() => void patch("callback", { callbackAt: null })} /> : null}
        </View>
        {lead.callbackAt ? (
          <View style={[styles.note, { backgroundColor: colors.blueSoft }]}>
            <Ionicons name="alarm" size={16} color={colors.blue} />
            <Text style={{ color: colors.blue, fontWeight: "600" }}>কলব্যাক: {whenText(lead.callbackAt)}</Text>
          </View>
        ) : null}
        <Text style={styles.label}>নোট</Text>
        <TextInput
          value={note}
          onChangeText={setNote}
          placeholder="যেমন: বিকেলে কল করতে বলেছে, সাইজ L চায়"
          placeholderTextColor="#94a3b8"
          multiline
          style={styles.input}
        />
        {note !== (lead.callNote ?? "") ? (
          <Button label="নোট সেভ করুন" small onPress={() => void patch("note", { callNote: note })} loading={busy === "note"} />
        ) : null}
      </Card>

      {/* Courier */}
      {store?.courierBooking ? (
        <Card style={{ gap: 10 }}>
          <Text style={styles.section}>কুরিয়ার</Text>
          {lead.courierConsignmentId || lead.courierStatus === "sent_elsewhere" ? (
            <>
              <Badge label={courierLabel(lead.courierStatus).text} tone={courierLabel(lead.courierStatus).tone} />
              {lead.courierConsignmentId ? <Info icon="cube" text={`Consignment ${lead.courierConsignmentId}`} /> : null}
              {lead.courierCod ? <Info icon="cash" text={`রাইডার নেবে ${taka(lead.courierCod)}`} /> : null}
              {lead.courierTrackingCode ? (
                <Button
                  label="ট্র্যাক করুন"
                  icon="open-outline"
                  tone="outline"
                  small
                  onPress={() => Linking.openURL(`https://steadfast.com.bd/t/${encodeURIComponent(lead.courierTrackingCode!)}`)}
                />
              ) : null}
              {lead.courierStatus === "sent_elsewhere" ? (
                <Button label="চিহ্ন তুলে দিন" tone="soft" small onPress={() => void patch("elsewhere", { courierSentElsewhere: false })} loading={busy === "elsewhere"} />
              ) : null}
            </>
          ) : (
            <>
              {lead.courierError ? <Text style={{ color: colors.red }}>{lead.courierError}</Text> : null}
              <Text style={styles.muted}>রাইডার নেবে {taka(cod)}</Text>
              <Button label="Steadfast-এ পাঠান" icon="cube" onPress={bookCourier} loading={busy === "courier"} disabled={closedOrBlocked} />
              <Button label="অন্যভাবে পাঠিয়েছি" tone="soft" small onPress={() => void patch("elsewhere", { courierSentElsewhere: true })} loading={busy === "elsewhere"} />
            </>
          )}
        </Card>
      ) : null}

      {/* WooCommerce */}
      {store?.wooOrders ? (
        <Card style={{ gap: 10 }}>
          <Text style={styles.section}>WooCommerce</Text>
          {lead.wcOrderNumber ? (
            <Info icon="checkmark-circle" text={`অর্ডার #${lead.wcOrderNumber} তৈরি হয়েছে`} />
          ) : (
            <>
              {lead.wcOrderError ? <Text style={{ color: colors.red }}>{lead.wcOrderError}</Text> : null}
              {lead.wcOrderState === "pending" ? <Text style={styles.muted}>অর্ডার তৈরি হচ্ছে…</Text> : null}
              <Button label="WooCommerce-এ অর্ডার তৈরি করুন" icon="cart" tone="outline" onPress={createWoo} loading={busy === "woo"} disabled={closedOrBlocked} />
            </>
          )}
        </Card>
      ) : null}

      {/* Lead status */}
      <Card style={{ gap: 10 }}>
        <Text style={styles.section}>আরো</Text>
        {lead.status === "incomplete" ? (
          <Button label="রিকভার হয়েছে" icon="checkmark-done" tone="outline" onPress={() => void patch("status", { status: "recovered" })} loading={busy === "status"} />
        ) : null}
        {lead.status === "closed" ? (
          <Button label="আবার খুলুন" icon="refresh" tone="outline" onPress={() => void patch("status", { status: "ordered" })} loading={busy === "status"} />
        ) : (
          <Button label="বন্ধ করুন (তালিকা থেকে সরান)" icon="close" tone="soft" onPress={() => void patch("status", { status: "closed" })} loading={busy === "status"} />
        )}
        {lead.status !== "blocked" ? <Button label="ব্ল্যাকলিস্টে দিন" icon="ban" tone="danger" onPress={blacklist} loading={busy === "blacklist"} /> : null}
      </Card>
      <WaPicker target={wa ? { phone, name: lead.customerName, product: lead.productSummary, price: lead.cartValue } : null} onClose={() => setWa(false)} />
    </ScrollView>
    </KeyboardAvoidingView>
  );
}

function Stat({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <View style={{ flex: 1, alignItems: "center" }}>
      <Text style={{ fontSize: 19, fontWeight: "800", color: color ?? colors.text }}>{value}</Text>
      <Text style={{ fontSize: 12.5, color: colors.muted }}>{label}</Text>
    </View>
  );
}

function Info({ icon, text, muted }: { icon: React.ComponentProps<typeof Ionicons>["name"]; text: string; muted?: boolean }) {
  return (
    <View style={{ flexDirection: "row", gap: 8, alignItems: "flex-start" }}>
      <Ionicons name={icon} size={17} color={colors.muted} style={{ marginTop: 2 }} />
      <Text style={{ flex: 1, fontSize: 15, color: muted ? colors.muted : colors.text }}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  avatar: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.brandSoft, alignItems: "center", justifyContent: "center" },
  avatarText: { color: colors.brand, fontWeight: "800", fontSize: 19 },
  name: { fontSize: 20, fontWeight: "800", color: colors.text },
  muted: { fontSize: 14, color: colors.muted },
  section: { fontSize: 17, fontWeight: "800", color: colors.text },
  label: { fontSize: 14, fontWeight: "700", color: colors.text, marginTop: 4 },
  stats: { flexDirection: "row", backgroundColor: "#f8faf9", borderRadius: 14, paddingVertical: 12 },
  note: { flexDirection: "row", alignItems: "center", gap: 8, borderRadius: 12, padding: 10 },
  itemRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  input: { minHeight: 70, borderWidth: 1, borderColor: colors.border, borderRadius: 14, padding: 12, fontSize: 15, color: colors.text, textAlignVertical: "top", backgroundColor: "#fff" },
});
