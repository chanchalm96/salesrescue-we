import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Alert, KeyboardAvoidingView, Linking, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Stack, router, useLocalSearchParams } from "expo-router";
import { Badge, Button, Card, Chip } from "@/components/ui";
import { WaPicker } from "@/components/wa-picker";
import { CourierBookSheet } from "@/components/courier-book-sheet";
import { ParcelMoneySheet } from "@/components/parcel-money-sheet";
import { LeadDetailsSheet } from "@/components/lead-details-sheet";
import { api, errorText, serverText } from "@/lib/api";
import { bn, dialNumber, prettyPhone, taka, timeAgo } from "@/lib/format";
import {
  CALL_LABEL,
  SOURCE_LABEL,
  STATUS_LABEL,
  cachedLead,
  courierLabel,
  courierName,
  courierTrackUrl,
  leadCod,
  ratioOf,
  updateCachedLead,
  whatsappNumber,
  type Lead,
} from "@/lib/leads";
import { isMember, useSession } from "@/lib/session";
import { colors, themed } from "@/lib/theme";
import { loadLabels, markPrinted, printLabels } from "@/lib/labels";
import { tr } from "@/lib/prefs";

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
  const list = [{ label: tr("১ ঘণ্টা পরে", "In 1 hour"), at: inHour }];
  if (evening.getTime() - now.getTime() > 90 * 60 * 1000) list.push({ label: tr("আজ সন্ধ্যা ৭টা", "Today 7 PM"), at: evening });
  list.push({ label: tr("কাল সকাল ১০টা", "Tomorrow 10 AM"), at: tomorrow });
  return list;
}

function whenText(iso: string): string {
  const d = new Date(iso);
  const today = new Date();
  const sameDay = d.toDateString() === today.toDateString();
  const time = `${bn(((d.getHours() + 11) % 12) + 1)}:${bn(String(d.getMinutes()).padStart(2, "0"))} ${d.getHours() < 12 ? "AM" : "PM"}`;
  if (sameDay) return tr(`আজ ${time}`, `Today ${time}`);
  const tomorrow = new Date(today);
  tomorrow.setDate(today.getDate() + 1);
  if (d.toDateString() === tomorrow.toDateString()) return tr(`কাল ${time}`, `Tomorrow ${time}`);
  return `${bn(d.getDate())}/${bn(d.getMonth() + 1)} ${time}`;
}

export default function LeadDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { store } = useSession();
  const [lead, setLead] = useState<Lead | undefined>(() => cachedLead(id));
  // Opened from a notification or the bell: the lead may not be in the loaded list, so fetch it.
  const [missing, setMissing] = useState(false);
  useEffect(() => {
    if (!id) return;
    let alive = true;
    api<{ lead: Lead }>(`/api/dashboard/leads/${id}`)
      .then((d) => {
        if (!alive) return;
        setLead(d.lead);
        updateCachedLead(d.lead);
        setNote((current) => current || d.lead.callNote || "");
      })
      .catch(() => {
        if (alive) setMissing(true);
      });
    return () => {
      alive = false;
    };
  }, [id]);
  const [history, setHistory] = useState<History | null>(null);
  /** Active moderators, for "Given to" (owner) or "With" (moderator). */
  const [team, setTeam] = useState<{ id: string; name: string; active?: boolean }[]>([]);
  useEffect(() => {
    void api<{ members?: { id: string; name: string; active?: boolean }[] }>("/api/dashboard/team")
      .then((d) => setTeam((d.members ?? []).filter((m) => m.active !== false)))
      .catch(() => undefined);
  }, []);
  const [note, setNote] = useState(lead?.callNote ?? "");
  const [busy, setBusy] = useState("");
  const [bookOpen, setBookOpen] = useState(false);
  const [moneyOpen, setMoneyOpen] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);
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

  async function printOne() {
    if (!lead) return;
    setBusy("label");
    try {
      const data = await loadLabels([lead.id]);
      if (!data.leads.length) return;
      await printLabels(data.leads, data.store, "sticker");
      await markPrinted([lead.id]).catch(() => undefined);
    } catch (e) {
      Alert.alert(tr("প্রিন্ট করা যায়নি", "Couldn't print"), errorText(e));
    } finally {
      setBusy("");
    }
  }

  async function patch(key: string, body: Record<string, unknown>) {
    if (!lead) return null;
    setBusy(key);
    try {
      const data = await api<{ lead: Lead; wooOrder?: { error?: string }; courier?: { booked: boolean; error?: string } }>(
        `/api/dashboard/leads/${lead.id}`,
        { method: "PATCH", body },
      );
      apply(data.lead);
      if (data.courier && !data.courier.booked && data.courier.error) Alert.alert(tr("কুরিয়ারে যায়নি", "Not sent to courier"), data.courier.error);
      return data;
    } catch (e) {
      Alert.alert(tr("হয়নি", "Failed"), errorText(e));
      return null;
    } finally {
      setBusy("");
    }
  }

  if (!lead && !missing) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 24 }}>
        <Stack.Screen options={{ title: tr("অর্ডার", "Order") }} />
        <ActivityIndicator color={colors.brand} />
      </View>
    );
  }
  if (!lead) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 24 }}>
        <Stack.Screen options={{ title: tr("অর্ডার", "Order") }} />
        <Text style={{ color: colors.muted, fontSize: 16, textAlign: "center" }}>{tr("এই অর্ডারটা খুঁজে পাওয়া যায়নি। তালিকায় ফিরে আবার খুলুন।", "Couldn't find this order. Go back to the list and open it again.")}</Text>
        <Button label={tr("ফিরে যান", "Go back")} onPress={() => router.back()} style={{ marginTop: 16 }} />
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
  const provider = typeof store?.courierBooking === "string" ? store.courierBooking : null;

  function bookCourier() {
    setBookOpen(true);
  }

  async function createWoo() {
    setBusy("woo");
    try {
      const data = await api<{ lead: Lead }>(`/api/dashboard/leads/${lead!.id}/woo-order`, { body: {} });
      apply(data.lead);
    } catch (e) {
      Alert.alert(tr("WooCommerce অর্ডার হয়নি", "WooCommerce order failed"), errorText(e));
    } finally {
      setBusy("");
    }
  }

  function blacklist() {
    Alert.alert(tr("ব্ল্যাকলিস্টে দেবেন?", "Add to blacklist?"), tr("এই নম্বর থেকে আর অর্ডার নেওয়া হবে না।", "No more orders will be taken from this number."), [
      { text: tr("না", "No"), style: "cancel" },
      { text: tr("ব্ল্যাকলিস্ট", "Blacklist"), style: "destructive", onPress: () => void patch("blacklist", { blacklist: true }) },
    ]);
  }

  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }} keyboardVerticalOffset={90}>
    <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
      <Stack.Screen options={{ title: lead.customerName || tr("অর্ডার", "Order") }} />

      {/* Who */}
      <Card style={{ gap: 12 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{(lead.customerName || "?").trim().charAt(0).toUpperCase()}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.name}>{lead.customerName || tr("নাম নেই", "No name")}</Text>
            <Text style={styles.muted}>{prettyPhone(phone)}</Text>
          </View>
          {lead.status === "incomplete" && lead.callStatus === "fake" ? (
            <Badge label={CALL_LABEL.fake} tone="red" />
          ) : (
            <Badge label={STATUS_LABEL[lead.status] ?? lead.status} tone={lead.status === "blocked" ? "red" : lead.status === "closed" ? "gray" : lead.status === "incomplete" ? "amber" : "green"} />
          )}
        </View>
        <Pressable onPress={() => router.push({ pathname: "/courier-record", params: { id: lead.id } })} style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}>
        <View style={styles.stats}>
          <Stat label={tr("রেশিও", "Ratio")} value={ratio === null ? "—" : `${bn(Math.round(ratio))}%`} color={lead.riskLevel === "high" || lead.riskLevel === "blocked" ? colors.red : lead.riskLevel === "medium" ? colors.amber : colors.green} />
          <Stat label={tr("মোট", "Total")} value={bn(total)} />
          <Stat label={tr("ডেলিভারি", "Delivered")} value={bn(delivered)} color={colors.green} />
          <Stat label={tr("বাতিল", "Cancelled")} value={bn(cancelled)} color={colors.red} />
        </View>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 4, marginTop: 6 }}>
          <Text style={{ color: colors.brand, fontWeight: "700", fontSize: 13.5 }}>{tr("কুরিয়ার অনুযায়ী বিস্তারিত দেখুন", "See details by courier")}</Text>
          <Ionicons name="chevron-forward" size={14} color={colors.brand} />
        </View>
        </Pressable>
        {lead.codDecision === "partial_cod" && lead.advanceRequired > 0 ? (
          <View style={[styles.note, { backgroundColor: colors.amberSoft }]}>
            <Ionicons name="wallet" size={16} color={colors.amber} />
            <Text style={{ color: colors.amber, fontWeight: "600", flex: 1 }}>
              {lead.advanceTrxId
                ? tr(`অগ্রিম ${taka(lead.advanceRequired)} দিয়েছে (TrxID ${lead.advanceTrxId})`, `Paid ${taka(lead.advanceRequired)} in advance (TrxID ${lead.advanceTrxId})`)
                : tr(`আগে ${taka(lead.advanceRequired)} অগ্রিম নিন`, `Take ${taka(lead.advanceRequired)} in advance first`)}
            </Text>
          </View>
        ) : null}
        {history && history.stats.total > 1 ? (
          <Text style={styles.muted}>
            {tr(
              `আপনার দোকানে আগে: ${bn(history.stats.total)}টি লিড, ${bn(history.stats.ordered)}টি অর্ডার (${taka(history.stats.orderedValue)})`,
              `Before at your shop: ${history.stats.total} leads, ${history.stats.ordered} orders (${taka(history.stats.orderedValue)})`,
            )}
            {history.stats.blocked ? tr(`, ${bn(history.stats.blocked)}টি ব্লক`, `, ${history.stats.blocked} blocked`) : ""}
          </Text>
        ) : null}
        {history?.blacklisted ? <Text style={{ color: colors.red, fontWeight: "700" }}>{tr("ব্ল্যাকলিস্টে আছে", "On the blacklist")}{history.blacklistReason ? `: ${history.blacklistReason}` : ""}</Text> : null}
        <View style={{ flexDirection: "row", gap: 8 }}>
          <Button label={tr("কল", "Call")} icon="call" onPress={() => Linking.openURL(`tel:${dialNumber(phone)}`)} style={{ flex: 1 }} />
          <Button label="WhatsApp" icon="logo-whatsapp" tone="whatsapp" onPress={() => setWa(true)} style={{ flex: 1 }} />
          <Button label="" icon="chatbubble-ellipses" tone="outline" onPress={() => Linking.openURL(`sms:${dialNumber(phone)}`)} style={{ width: 52, paddingHorizontal: 0 }} />
        </View>
      </Card>

      {/* What */}
      <Card style={{ gap: 10 }}>
        <Text style={styles.section}>{tr("অর্ডার", "Order")}</Text>
        {items.length ? (
          items.map((item, i) => (
            <View key={`${item.productId}-${item.variationId}-${i}`} style={styles.itemRow}>
              <Text style={{ flex: 1, color: colors.text, fontSize: 15 }}>{item.name} × {bn(item.qty)}</Text>
              <Text style={{ fontWeight: "700", color: colors.text }}>{taka(item.price * item.qty)}</Text>
            </View>
          ))
        ) : (
          <Text style={{ fontSize: 15, color: lead.productSummary ? colors.text : colors.muted }}>{lead.productSummary || tr("পণ্যের নাম লেখা নেই", "No product name")}</Text>
        )}
        {items.length && lead.shippingCost ? (
          <View style={styles.itemRow}>
            <Text style={{ flex: 1, color: colors.muted }}>{tr("ডেলিভারি চার্জ", "Delivery charge")}</Text>
            <Text style={{ color: colors.muted }}>{taka(lead.shippingCost)}</Text>
          </View>
        ) : null}
        <View style={[styles.itemRow, { borderTopWidth: 1, borderTopColor: colors.divider, paddingTop: 8 }]}>
          <Text style={{ flex: 1, fontWeight: "700", color: colors.text }}>{tr("মোট", "Total")}</Text>
          <Text style={{ fontWeight: "800", fontSize: 17, color: colors.text }}>{taka(lead.cartValue)}</Text>
        </View>
        <Info icon="location" text={lead.address || tr("ঠিকানা লেখা নেই", "No address")} muted={!lead.address} />
        <Info icon="navigate" text={lead.isDhaka ? tr("ঢাকার ভেতরে", "Inside Dhaka") : tr("ঢাকার বাইরে", "Outside Dhaka")} />
        <Info icon="time" text={`${SOURCE_LABEL[lead.source ?? ""] ?? lead.source ?? ""} · ${timeAgo(lead.createdAt)}`} />
        {!lead.courierConsignmentId && lead.status !== "blocked" ? (
          <Button
            label={!lead.productSummary || !lead.address ? tr("অর্ডারের তথ্য বসান", "Add order details") : tr("তথ্য বদলান", "Edit details")}
            icon="create-outline"
            tone="soft"
            onPress={() => setDetailsOpen(true)}
          />
        ) : null}
        {lead.otpVerified ? <Info icon="shield-checkmark" text={tr("SMS কোড দিয়ে নম্বর যাচাই করা", "Number verified by SMS code")} /> : null}
        {lead.fromVpn ? <Info icon="warning" text={tr("VPN বা প্রক্সি দিয়ে অর্ডার করা হয়েছে", "Ordered through a VPN or proxy")} /> : null}
        {lead.buyerReply ? (
          <Info
            icon="chatbox-ellipses"
            text={`${
              ({
                confirmed: tr("কাস্টমার SMS লিংকে নিশ্চিত করেছেন", "Buyer confirmed by SMS link"),
                cancelled: tr("কাস্টমার বাতিল করেছেন", "Buyer cancelled"),
                retry: tr("কাস্টমার: আবার পাঠান", "Buyer: send again"),
                later: tr("কাস্টমার: অন্য দিন নেবেন", "Buyer: another day"),
                address: tr("কাস্টমার: নতুন ঠিকানা", "Buyer: new address"),
              } as Record<string, string>)[lead.buyerReply] ?? lead.buyerReply
            }${lead.buyerReplyNote ? ` · ${lead.buyerReplyNote}` : ""}`}
          />
        ) : null}
      </Card>

      {team.length > 0 ? (
        <Card style={{ gap: 10 }}>
          <Text style={styles.section}>{isMember(store) ? tr("দায়িত্বে", "With") : tr("কাকে দেবেন", "Give to")}</Text>
          {isMember(store) ? (
            <Text style={{ color: colors.text, fontSize: 15 }}>
              {team.find((m) => m.id === lead.assignedMemberId)?.name ?? tr("কাউকে দেওয়া হয়নি", "Not given to anyone")}
            </Text>
          ) : (
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
              <Chip label={tr("কেউ না", "Nobody")} active={!lead.assignedMemberId} onPress={() => void patch("assign", { assignedMemberId: null })} />
              {team.map((m) => (
                <Chip key={m.id} label={m.name} active={lead.assignedMemberId === m.id} onPress={() => void patch("assign", { assignedMemberId: m.id })} />
              ))}
            </View>
          )}
        </Card>
      ) : null}

      {/* Call */}
      <Card style={{ gap: 12 }}>
        <Text style={styles.section}>{tr("কলের অবস্থা", "Call status")}</Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {CALL_ORDER.map((s) => (
            <Chip
              key={s}
              label={s === "no_answer" && lead.callStatus === s && (lead.callTries ?? 0) >= 1 ? `${CALL_LABEL[s]} · ${tr(`${bn(lead.callTries ?? 0)} বার`, `${lead.callTries}×`)}` : CALL_LABEL[s]}
              active={lead.callStatus === s}
              onPress={() => {
                // "ধরেনি" again is another call that wasn't picked up: it is counted.
                if (busy || (lead.callStatus === s && s !== "no_answer")) return;
                if (s === "fake") {
                  Alert.alert(tr("ফেক অর্ডার?", "Fake order?"), tr("এই অর্ডারটা ফেক হিসেবে চিহ্নিত হবে।", "This order will be marked as fake."), [
                    { text: tr("না", "No"), style: "cancel" },
                    { text: tr("হ্যাঁ, ফেক", "Yes, fake"), style: "destructive", onPress: () => void patch("call", { callStatus: s }) },
                  ]);
                } else void patch("call", { callStatus: s });
              }}
            />
          ))}
        </View>
        {(lead.callTries ?? 0) > 0 ? (
          <Text style={styles.muted}>
            {tr(`মোট ${bn(lead.callTries ?? 0)} বার কল করা হয়েছে`, lead.callTries === 1 ? "Called once" : `Called ${lead.callTries} times`)}
            {lead.callStatus === "no_answer" ? tr(" · আবার ফোন করে না পেলে \"ধরেনি\" আবার চাপুন", " · Tap \"No answer\" again after another try") : ""}
          </Text>
        ) : null}
        {lead.attemptCount >= 2 ? <Text style={styles.muted}>{tr(`ক্রেতা ${bn(lead.attemptCount)} বার চেকআউটে এসেছেন`, `The buyer came to checkout ${lead.attemptCount} times`)}</Text> : null}
        <Text style={styles.label}>{tr("আবার কল করবেন কখন?", "When to call again?")}</Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {callbackChoices().map((c) => (
            <Chip key={c.label} label={c.label} onPress={() => void patch("callback", { callStatus: "callback", callbackAt: c.at.toISOString() })} />
          ))}
          {lead.callbackAt ? <Chip label={tr("বাদ দিন", "Clear")} onPress={() => void patch("callback", { callbackAt: null })} /> : null}
        </View>
        {lead.callbackAt ? (
          <View style={[styles.note, { backgroundColor: colors.blueSoft }]}>
            <Ionicons name="alarm" size={16} color={colors.blue} />
            <Text style={{ color: colors.blue, fontWeight: "600" }}>{tr("কলব্যাক", "Callback")}: {whenText(lead.callbackAt)}</Text>
          </View>
        ) : null}
        <Text style={styles.label}>{tr("নোট", "Note")}</Text>
        <TextInput
          value={note}
          onChangeText={setNote}
          placeholder={tr("যেমন: বিকেলে কল করতে বলেছে, সাইজ L চায়", "e.g. asked for a call in the afternoon, wants size L")}
          placeholderTextColor={colors.placeholder}
          multiline
          style={styles.input}
        />
        {note !== (lead.callNote ?? "") ? (
          <Button label={tr("নোট সেভ করুন", "Save note")} small onPress={() => void patch("note", { callNote: note })} loading={busy === "note"} />
        ) : null}
      </Card>

      {/* Courier */}
      {store?.courierBooking ? (
        <Card style={{ gap: 10 }}>
          <Text style={styles.section}>{tr("কুরিয়ার", "Courier")}</Text>
          {lead.courierConsignmentId || lead.courierStatus === "sent_elsewhere" ? (
            <>
              <Badge label={courierLabel(lead.courierStatus, lead.courierProvider, lead.courierReturnStatus).text} tone={courierLabel(lead.courierStatus, lead.courierProvider, lead.courierReturnStatus).tone} />
              {lead.courierConsignmentId ? <Info icon="cube" text={tr(`কনসাইনমেন্ট ${lead.courierConsignmentId}`, `Consignment ${lead.courierConsignmentId}`)} /> : null}
              {lead.courierCod ? (
                <Info
                  icon="cash"
                  text={
                    lead.courierStatus === "delivered" || lead.courierStatus === "partial_delivered"
                      ? tr(`কাস্টমারের কাছ থেকে আদায় হয়েছে ${taka(lead.courierCod)}`, `Collected from customer ${taka(lead.courierCod)}`)
                      : lead.courierStatus === "cancelled"
                        ? tr(`ফেরত এসেছে, ${taka(lead.courierCod)} আদায় হয়নি`, `Came back, ${taka(lead.courierCod)} not collected`)
                        : tr(`রাইডার নেবে ${taka(lead.courierCod)}`, `Rider collects ${taka(lead.courierCod)}`)
                  }
                />
              ) : null}
              {lead.courierCharge !== null && lead.courierCharge !== undefined ? <Info icon="bicycle" text={tr(`কুরিয়ার চার্জ ${taka(lead.courierCharge)}`, `Courier charge ${taka(lead.courierCharge)}`)} /> : null}
              {lead.courierTrackingCode ? (
                <Button
                  label={tr("ট্র্যাক করুন", "Track")}
                  icon="open-outline"
                  tone="outline"
                  small
                  onPress={() => Linking.openURL(courierTrackUrl(lead.courierTrackingCode!, lead.courierProvider))}
                />
              ) : null}
              {lead.courierConsignmentId ? (
                <>
                  {lead.supplierCost !== null && lead.supplierCost !== undefined ? <Info icon="pricetag" text={tr(`সাপ্লায়ারকে দিয়েছেন ${taka(lead.supplierCost)}`, `Paid to supplier ${taka(lead.supplierCost)}`)} /> : null}
                  <Button
                    label={lead.supplierCost !== null && lead.supplierCost !== undefined ? tr("খরচ বদলান", "Edit costs") : tr("চার্জ / সাপ্লায়ারের দাম লিখুন", "Add charge / supplier price")}
                    icon="wallet-outline"
                    tone="outline"
                    small
                    onPress={() => setMoneyOpen(true)}
                  />
                </>
              ) : null}
              {lead.courierStatus === "sent_elsewhere" && !lead.courierConsignmentId ? (
                <Button label={tr("কুরিয়ারের অ্যাপে বুক করেছি, আইডি বসান", "Booked in the courier app, add ID")} icon="link" tone="outline" small onPress={() => setMoneyOpen(true)} />
              ) : null}
              {lead.courierConsignmentId ? (
                <Button label={tr("লেবেল প্রিন্ট", "Print label")} icon="print" tone="outline" small onPress={() => void printOne()} loading={busy === "label"} />
              ) : null}
              {lead.courierStatus === "sent_elsewhere" ? (
                <Button label={tr("চিহ্ন তুলে দিন", "Undo")} tone="soft" small onPress={() => void patch("elsewhere", { courierSentElsewhere: false })} loading={busy === "elsewhere"} />
              ) : null}
            </>
          ) : (
            <>
              {lead.courierError ? <Text style={{ color: colors.red }}>{serverText(lead.courierError)}</Text> : null}
              <Text style={styles.muted}>{tr(`রাইডার নেবে ${taka(cod)}`, `Rider collects ${taka(cod)}`)}</Text>
              <Button label={tr(`${courierName(provider)}-এ পাঠান`, `Send to ${courierName(provider)}`)} icon="cube" onPress={bookCourier} loading={busy === "courier"} disabled={closedOrBlocked} />
              <Button label={tr("কুরিয়ারের অ্যাপে বুক করেছি (আইডি বসান)", "Booked in the courier app (add ID)")} icon="link" tone="outline" small onPress={() => setMoneyOpen(true)} disabled={lead.status === "blocked"} />
              <Button label={tr("অন্যভাবে পাঠিয়েছি", "Sent another way")} tone="soft" small onPress={() => void patch("elsewhere", { courierSentElsewhere: true })} loading={busy === "elsewhere"} />
            </>
          )}
        </Card>
      ) : null}

      {/* WooCommerce */}
      {store?.wooOrders ? (
        <Card style={{ gap: 10 }}>
          <Text style={styles.section}>WooCommerce</Text>
          {lead.wcOrderNumber ? (
            <Info icon="checkmark-circle" text={tr(`অর্ডার #${lead.wcOrderNumber} তৈরি হয়েছে`, `Order #${lead.wcOrderNumber} created`)} />
          ) : lead.externalOrderId ? (
            <Info
              icon="checkmark-circle"
              text={tr(`ওয়েবসাইট থেকে এসেছে, WooCommerce-এ অর্ডার #${lead.externalOrderId} আছে`, `Came from your website, WooCommerce order #${lead.externalOrderId}`)}
            />
          ) : (
            <>
              {lead.wcOrderError ? <Text style={{ color: colors.red }}>{serverText(lead.wcOrderError)}</Text> : null}
              {lead.wcOrderState === "pending" ? <Text style={styles.muted}>{tr("অর্ডার তৈরি হচ্ছে…", "Creating order…")}</Text> : null}
              {items.length ? (
                <Button label={tr("WooCommerce-এ অর্ডার তৈরি করুন", "Create WooCommerce order")} icon="cart" tone="outline" onPress={createWoo} loading={busy === "woo"} disabled={closedOrBlocked} />
              ) : (
                <Text style={styles.muted}>
                  {tr(
                    "এই লিডে কোন পণ্য সেটা লেখা নেই, তাই WooCommerce অর্ডার বানানো যাবে না। শুধু ওয়েবসাইটের চেকআউট থেকে আসা লিডে পণ্যসহ আসে।",
                    "This lead doesn't say which products, so a WooCommerce order can't be made. Only leads from your website checkout come with products.",
                  )}
                </Text>
              )}
            </>
          )}
        </Card>
      ) : null}

      {/* Lead status */}
      <Card style={{ gap: 10 }}>
        <Text style={styles.section}>{tr("আরো", "More")}</Text>
        {lead.status === "incomplete" ? (
          <Button label={tr("রিকভার হয়েছে", "Recovered")} icon="checkmark-done" tone="outline" onPress={() => void patch("status", { status: "recovered" })} loading={busy === "status"} />
        ) : null}
        {lead.status === "closed" ? (
          <Button label={tr("আবার খুলুন", "Reopen")} icon="refresh" tone="outline" onPress={() => void patch("status", { status: "ordered" })} loading={busy === "status"} />
        ) : (
          <Button label={tr("বন্ধ করুন (তালিকা থেকে সরান)", "Close (remove from list)")} icon="close" tone="soft" onPress={() => void patch("status", { status: "closed" })} loading={busy === "status"} />
        )}
        {lead.status !== "blocked" ? <Button label={tr("ব্ল্যাকলিস্টে দিন", "Add to blacklist")} icon="ban" tone="danger" onPress={blacklist} loading={busy === "blacklist"} /> : null}
      </Card>
      <WaPicker target={wa ? { phone, name: lead.customerName, product: lead.productSummary, price: lead.cartValue } : null} onClose={() => setWa(false)} />
      <LeadDetailsSheet<Lead>
        leadId={lead.id}
        visible={detailsOpen}
        initial={{
          customerName: lead.customerName,
          address: lead.address,
          isDhaka: lead.isDhaka,
          productSummary: lead.productSummary,
          cartValue: lead.cartValue,
          wcOrderState: lead.wcOrderState,
          linkedProduct: items[0]?.name ?? null,
        }}
        onClose={() => setDetailsOpen(false)}
        onSaved={(next) => apply(next)}
      />
      <ParcelMoneySheet<Lead>
        leadId={lead.id}
        provider={provider}
        linked={Boolean(lead.courierConsignmentId)}
        visible={moneyOpen}
        initial={{ cod, charge: lead.courierCharge, supplierCost: lead.supplierCost }}
        onClose={() => setMoneyOpen(false)}
        onSaved={(next) => apply(next)}
      />
      <CourierBookSheet<Lead>
        leadId={lead.id}
        provider={provider}
        visible={bookOpen}
        initial={{ name: lead.customerName ?? "", phone, address: lead.address ?? "", cod, district: lead.district }}
        onClose={() => setBookOpen(false)}
        onBooked={(next) => { if (next) apply(next); }}
      />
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

const styles = themed(() =>
  StyleSheet.create({
  avatar: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.brandSoft, alignItems: "center", justifyContent: "center" },
  avatarText: { color: colors.brand, fontWeight: "800", fontSize: 19 },
  name: { fontSize: 20, fontWeight: "800", color: colors.text },
  muted: { fontSize: 14, color: colors.muted },
  section: { fontSize: 17, fontWeight: "800", color: colors.text },
  label: { fontSize: 14, fontWeight: "700", color: colors.text, marginTop: 4 },
  stats: { flexDirection: "row", backgroundColor: colors.soft, borderRadius: 14, paddingVertical: 12 },
  note: { flexDirection: "row", alignItems: "center", gap: 8, borderRadius: 12, padding: 10 },
  itemRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  input: { minHeight: 70, borderWidth: 1, borderColor: colors.border, borderRadius: 14, padding: 12, fontSize: 15, color: colors.text, textAlignVertical: "top", backgroundColor: colors.card },
  }),
);
