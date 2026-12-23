import { useCallback, useState } from "react";
import { Linking, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect } from "expo-router";
import { Button, Card, IconTile } from "@/components/ui";
import { errorText } from "@/lib/api";
import { findUpdate, type AppUpdate } from "@/lib/app-update";
import { bn, taka, timeAgo } from "@/lib/format";
import { lastSeen, markSeen, recentLeads, type InboxLead, type ParcelNews } from "@/lib/inbox";
import { courierLabel } from "@/lib/leads";
import { notificationsAllowed, registerForOrderNotifications } from "@/lib/notifications";
import { tr } from "@/lib/prefs";
import { colors, themed } from "@/lib/theme";

/** The bell on home: new orders of the last week, whether notifications are on, and app updates. */
export default function NotificationsScreen() {
  const [leads, setLeads] = useState<InboxLead[] | null>(null);
  const [parcels, setParcels] = useState<ParcelNews[]>([]);
  const [seen, setSeen] = useState("");
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [update, setUpdate] = useState<AppUpdate | null>(null);
  const [error, setError] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [turningOn, setTurningOn] = useState(false);

  const load = useCallback(async () => {
    try {
      const before = await lastSeen();
      const [data, ok, up] = await Promise.all([recentLeads(), notificationsAllowed(), findUpdate()]);
      setSeen(before);
      setLeads(data.leads);
      setParcels(data.parcels ?? []);
      setAllowed(ok);
      setUpdate(up);
      setError("");
      // Everything listed now counts as seen; the ones newer than `before` stay marked this visit.
      await markSeen(data.now);
    } catch (e) {
      setError(errorText(e));
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  async function turnOn() {
    setTurningOn(true);
    await registerForOrderNotifications();
    const ok = await notificationsAllowed();
    setAllowed(ok);
    setTurningOn(false);
    // Android won't ask again once refused: send the owner to the app's settings instead.
    if (!ok) void Linking.openSettings();
  }

  const isNew = (lead: InboxLead) => Boolean(seen && lead.createdAt && lead.createdAt > seen);

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 32 }}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={async () => {
            setRefreshing(true);
            await load();
            setRefreshing(false);
          }}
          colors={[colors.brand]}
        />
      }
    >
      {allowed === false ? (
        <Card style={{ gap: 10 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
            <IconTile icon="notifications-off" bg={colors.amberSoft} fg={colors.amber} />
            <View style={{ flex: 1 }}>
              <Text style={styles.title}>{tr("নোটিফিকেশন বন্ধ আছে", "Notifications are off")}</Text>
              <Text style={styles.muted}>{tr("চালু করলে অ্যাপ বন্ধ থাকলেও নতুন অর্ডারের খবর পাবেন।", "Turn them on to hear about new orders even with the app closed.")}</Text>
            </View>
          </View>
          <Button label={tr("নোটিফিকেশন চালু করুন", "Turn on notifications")} icon="notifications" onPress={() => void turnOn()} loading={turningOn} />
        </Card>
      ) : allowed ? (
        <View style={styles.onRow}>
          <Ionicons name="checkmark-circle" size={18} color={colors.green} />
          <Text style={{ color: colors.green, fontWeight: "600", flex: 1 }}>{tr("নোটিফিকেশন চালু আছে, নতুন অর্ডার এলে জানাব।", "Notifications are on. We'll tell you about new orders.")}</Text>
        </View>
      ) : null}

      {update ? (
        <Card style={{ gap: 10 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
            <IconTile icon="cloud-download" bg={colors.brandSoft} fg={colors.brand} />
            <View style={{ flex: 1 }}>
              <Text style={styles.title}>{tr("অ্যাপের নতুন আপডেট এসেছে", "A new app update is out")}</Text>
              <Text style={styles.muted}>{tr(`ভার্সন ${bn(update.version)}। পুরনোটা মুছতে হবে না।`, `Version ${update.version}. No need to remove the old one.`)}</Text>
            </View>
          </View>
          <Button label={tr("ডাউনলোড করুন", "Download")} icon="download" onPress={() => void Linking.openURL(update.url)} />
        </Card>
      ) : null}

      {parcels.length > 0 ? (
        <>
          <Text style={styles.section}>{tr("পার্সেলের খবর (৭ দিন)", "Parcel news (7 days)")}</Text>
          <Card style={{ paddingVertical: 4 }}>
            {parcels.map((parcel, index) => {
              const label = courierLabel(parcel.courierStatus, parcel.courierProvider);
              const tint = label.tone === "green" ? colors.green : label.tone === "red" ? colors.red : label.tone === "amber" ? colors.amber : colors.blue;
              return (
                <Pressable key={parcel.id} onPress={() => router.push(`/lead/${parcel.id}`)} style={[styles.row, index > 0 && styles.divider]}>
                  <View style={[styles.dot, { backgroundColor: seen && parcel.at > seen ? colors.brand : "transparent" }]} />
                  <Ionicons name={label.tone === "green" ? "checkmark-circle" : label.tone === "red" ? "return-down-back" : "alert-circle"} size={20} color={tint} />
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.name, { color: tint }]} numberOfLines={1}>{label.text}</Text>
                    <Text style={styles.muted} numberOfLines={1}>
                      {[parcel.customerName || bn(parcel.phone), parcel.cod ? taka(parcel.cod) : ""].filter(Boolean).join(" · ")}
                    </Text>
                  </View>
                  <Text style={styles.time}>{parcel.at ? timeAgo(parcel.at) : ""}</Text>
                </Pressable>
              );
            })}
          </Card>
        </>
      ) : null}

      <Text style={styles.section}>{tr("গত ৭ দিনের নতুন অর্ডার", "New orders, last 7 days")}</Text>
      {error ? <Text style={{ color: colors.red }}>{error}</Text> : null}
      {leads && leads.length === 0 ? (
        <Card style={{ alignItems: "center", gap: 8, paddingVertical: 28 }}>
          <Ionicons name="notifications-outline" size={30} color={colors.muted} />
          <Text style={styles.muted}>{tr("এই সপ্তাহে এখনো নতুন অর্ডার আসেনি।", "No new orders this week yet.")}</Text>
        </Card>
      ) : null}
      {leads && leads.length > 0 ? (
        <Card style={{ paddingVertical: 4 }}>
          {leads.map((lead, index) => (
            <Pressable key={lead.id} onPress={() => router.push(`/lead/${lead.id}`)} style={[styles.row, index > 0 && styles.divider]}>
              <View style={[styles.dot, { backgroundColor: isNew(lead) ? colors.brand : "transparent" }]} />
              <View style={{ flex: 1 }}>
                <Text style={styles.name} numberOfLines={1}>
                  {lead.status === "incomplete" ? tr("অসম্পূর্ণ অর্ডার", "Incomplete order") : tr("নতুন অর্ডার", "New order")}
                  {" · "}
                  {lead.customerName || bn(lead.phone)}
                </Text>
                <Text style={styles.muted} numberOfLines={1}>
                  {[lead.productSummary, lead.cartValue ? taka(lead.cartValue) : ""].filter(Boolean).join(" · ") || bn(lead.phone)}
                </Text>
              </View>
              <Text style={styles.time}>{lead.createdAt ? timeAgo(lead.createdAt) : ""}</Text>
            </Pressable>
          ))}
        </Card>
      ) : null}
    </ScrollView>
  );
}

const styles = themed(() =>
  StyleSheet.create({
    title: { fontSize: 16, fontWeight: "800", color: colors.text },
    muted: { color: colors.muted, fontSize: 13.5, marginTop: 2 },
    section: { fontSize: 16, fontWeight: "800", color: colors.text, marginTop: 4 },
    onRow: { flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: colors.greenSoft, borderRadius: 14, padding: 12 },
    row: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 12 },
    divider: { borderTopWidth: 1, borderTopColor: colors.border },
    dot: { width: 8, height: 8, borderRadius: 4 },
    name: { fontSize: 15, fontWeight: "700", color: colors.text },
    time: { fontSize: 12, color: colors.muted },
  }),
);
