import { useCallback, useState } from "react";
import { Alert, KeyboardAvoidingView, Pressable, RefreshControl, ScrollView, StyleSheet, Switch, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect } from "expo-router";
import { Button, Card, Chip } from "@/components/ui";
import { api, errorText } from "@/lib/api";
import { bn, timeAgo } from "@/lib/format";
import { colors, themed } from "@/lib/theme";
import { tr } from "@/lib/prefs";

type Member = { id: string; name: string; phone: string; active: boolean; lastLoginAt: string | null };
type Row = { memberId: string | null; name: string; assigned: number; called: number; confirmed: number; fake: number; booked: number; delivered: number; returned: number };
type Team = { allowed: boolean; members: Member[]; autoAssign: boolean; days: number; report: Row[] };

/** The owner's team: moderators, automatic sharing of new orders and who did how much. */
export default function TeamScreen() {
  const [data, setData] = useState<Team | null>(null);
  const [days, setDays] = useState(7);
  const [refreshing, setRefreshing] = useState(false);
  const [busy, setBusy] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [resetFor, setResetFor] = useState("");
  const [newPassword, setNewPassword] = useState("");

  const load = useCallback(async (range: number) => {
    try {
      setData(await api<Team>(`/api/dashboard/team?days=${range}`));
    } catch (e) {
      Alert.alert(tr("লোড হয়নি", "Couldn't load"), errorText(e));
    } finally {
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load(days);
    }, [load, days]),
  );

  async function run(key: string, call: () => Promise<unknown>, done?: string) {
    setBusy(key);
    try {
      await call();
      if (done) Alert.alert(done);
      await load(days);
      return true;
    } catch (e) {
      Alert.alert(tr("হয়নি", "Failed"), errorText(e));
      return false;
    } finally {
      setBusy("");
    }
  }

  async function add() {
    const ok = await run(
      "add",
      () => api("/api/dashboard/team", { body: { name: name.trim(), phone: phone.trim(), password } }),
      tr("মডারেটর যোগ হয়েছে। তিনি নিজের মোবাইল নম্বর আর এই পাসওয়ার্ড দিয়ে লগইন করবেন।", "Moderator added. They log in with their mobile number and this password."),
    );
    if (ok) {
      setName("");
      setPhone("");
      setPassword("");
    }
  }

  if (!data) {
    return <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} refreshControl={<RefreshControl refreshing onRefresh={() => undefined} />} />;
  }

  if (!data.allowed) {
    return (
      <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentContainerStyle={{ padding: 16, gap: 12 }}>
        <Card style={{ gap: 10 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <Ionicons name="lock-closed" size={20} color={colors.amber} />
            <Text style={styles.title}>{tr("টিম গ্রোথ আর প্রো প্যাকেজে আছে", "Team is in the Growth and Pro plans")}</Text>
          </View>
          <Text style={styles.muted}>
            {tr(
              "মডারেটরদের আলাদা লগইন দিন, অর্ডার ভাগ করে দিন আর কে কতগুলো কল ও বুকিং করল দেখুন। আপনার টাকার হিসাব আর সেটিংস তারা দেখতে পারবেন না।",
              "Give moderators their own login, share orders and see who called and booked how many. They can't see your money or settings.",
            )}
          </Text>
          <Button label={tr("প্যাকেজ দেখুন", "See plans")} onPress={() => router.push("/billing")} />
        </Card>
      </ScrollView>
    );
  }

  const active = data.members.filter((m) => m.active);

  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
      <ScrollView
        style={{ flex: 1, backgroundColor: colors.bg }}
        contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 40 }}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); void load(days); }} />}
      >
        <Card style={{ gap: 10 }}>
          <Text style={styles.title}>{tr("কাজের হিসাব", "Work report")}</Text>
          <View style={{ flexDirection: "row", gap: 8 }}>
            {[1, 7, 30].map((range) => (
              <Chip key={range} label={range === 1 ? tr("আজ", "Today") : tr(`${bn(range)} দিন`, `${range} days`)} active={days === range} onPress={() => setDays(range)} />
            ))}
          </View>
          {data.report.map((row) => (
            <View key={row.memberId ?? "owner"} style={styles.reportRow}>
              <Text style={styles.label}>{row.memberId ? row.name : tr("আপনি (মালিক)", "You (owner)")}</Text>
              <View style={styles.stats}>
                {row.memberId ? <Stat label={tr("দেওয়া", "Given")} value={row.assigned} /> : null}
                <Stat label={tr("কল", "Called")} value={row.called} />
                <Stat label={tr("কনফার্ম", "Confirmed")} value={row.confirmed} color={colors.green} />
                <Stat label={tr("ভুয়া", "Fake")} value={row.fake} color={colors.red} />
                <Stat label={tr("বুকিং", "Booked")} value={row.booked} />
                <Stat label={tr("ডেলিভারি", "Delivered")} value={row.delivered} />
                <Stat label={tr("বাতিল", "Cancelled")} value={row.returned} />
              </View>
            </View>
          ))}
          <Text style={styles.small}>{tr("ডেলিভারি আর বাতিল গোনা হয় যিনি পার্সেল বুক করেছেন তার নামে।", "Delivered and cancelled count for whoever booked the parcel.")}</Text>
        </Card>

        <Card style={{ gap: 6 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
            <View style={{ flex: 1 }}>
              <Text style={styles.label}>{tr("নতুন অর্ডার নিজে থেকে ভাগ করুন", "Share new orders automatically")}</Text>
              <Text style={styles.small}>
                {tr(
                  "চালু থাকলে নতুন অর্ডার সেই মডারেটর পাবেন যার হাতে গত ২৪ ঘণ্টায় সবচেয়ে কম অর্ডার।",
                  "When on, each new order goes to the moderator with the fewest orders in the last 24 hours.",
                )}
              </Text>
            </View>
            <Switch
              value={data.autoAssign}
              disabled={busy !== "" || active.length === 0}
              trackColor={{ true: colors.brand, false: colors.border }}
              onValueChange={(on) => void run("auto", () => api("/api/dashboard/team", { method: "PATCH", body: { autoAssign: on } }))}
            />
          </View>
          {active.length === 0 ? <Text style={styles.small}>{tr("আগে অন্তত একজন মডারেটর যোগ করুন।", "Add at least one moderator first.")}</Text> : null}
        </Card>

        <Card style={{ gap: 10 }}>
          <Text style={styles.title}>
            {tr("মডারেটর", "Moderators")} ({bn(data.members.length)})
          </Text>
          {data.members.length === 0 ? (
            <Text style={styles.muted}>
              {tr(
                "এখনো কেউ নেই। তারা শুধু অর্ডার আর ঝুঁকি চেক দেখবেন; টাকার হিসাব, সেটিংস, বিল দেখতে পারবেন না।",
                "No one yet. They only see orders and the fraud check, not your money, settings or billing.",
              )}
            </Text>
          ) : null}
          {data.members.map((m) => (
            <View key={m.id} style={styles.member}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.label}>
                    {m.name}
                    {m.active ? "" : `  · ${tr("বন্ধ", "Off")}`}
                  </Text>
                  <Text style={styles.small}>
                    {m.phone} · {m.lastLoginAt ? tr(`শেষ লগইন ${timeAgo(m.lastLoginAt)}`, `Last login ${timeAgo(m.lastLoginAt)}`) : tr("এখনো লগইন করেননি", "Not logged in yet")}
                  </Text>
                </View>
              </View>
              <View style={{ flexDirection: "row", gap: 8 }}>
                <Button
                  small
                  tone="soft"
                  label={m.active ? tr("বন্ধ করুন", "Turn off") : tr("চালু করুন", "Turn on")}
                  loading={busy === `on-${m.id}`}
                  onPress={() => void run(`on-${m.id}`, () => api("/api/dashboard/team", { method: "PATCH", body: { id: m.id, active: !m.active } }))}
                  style={{ flex: 1 }}
                />
                <Button
                  small
                  tone="soft"
                  icon="key"
                  label={tr("পাসওয়ার্ড", "Password")}
                  onPress={() => {
                    setResetFor(resetFor === m.id ? "" : m.id);
                    setNewPassword("");
                  }}
                  style={{ flex: 1 }}
                />
                <Pressable
                  accessibilityLabel={tr("টিম থেকে সরান", "Remove from team")}
                  style={styles.remove}
                  onPress={() =>
                    Alert.alert(
                      tr(`${m.name}-কে সরাবেন?`, `Remove ${m.name}?`),
                      tr("তাঁর হাতে থাকা খোলা অর্ডারগুলো আবার কারো না হয়ে যাবে।", "Their open orders go back to nobody."),
                      [
                        { text: tr("না", "No"), style: "cancel" },
                        { text: tr("সরান", "Remove"), style: "destructive", onPress: () => void run(`rm-${m.id}`, () => api(`/api/dashboard/team?id=${m.id}`, { method: "DELETE" })) },
                      ],
                    )
                  }
                >
                  <Ionicons name="trash" size={18} color={colors.red} />
                </Pressable>
              </View>
              {resetFor === m.id ? (
                <View style={{ gap: 8 }}>
                  <TextInput
                    value={newPassword}
                    onChangeText={setNewPassword}
                    placeholder={tr("নতুন পাসওয়ার্ড (কমপক্ষে ৬ অক্ষর)", "New password (6+ characters)")}
                    placeholderTextColor={colors.placeholder}
                    autoCapitalize="none"
                    style={styles.input}
                  />
                  <Button
                    small
                    label={tr("নতুন পাসওয়ার্ড রাখুন", "Save new password")}
                    loading={busy === `pw-${m.id}`}
                    disabled={newPassword.length < 6}
                    onPress={() =>
                      void run(
                        `pw-${m.id}`,
                        () => api("/api/dashboard/team", { method: "PATCH", body: { id: m.id, password: newPassword } }),
                        tr("নতুন পাসওয়ার্ড রাখা হয়েছে।", "New password saved."),
                      ).then((ok) => ok && setResetFor(""))
                    }
                  />
                </View>
              ) : null}
            </View>
          ))}

          <View style={{ gap: 8, borderTopWidth: 1, borderTopColor: colors.divider, paddingTop: 12 }}>
            <Text style={styles.label}>{tr("নতুন মডারেটর", "New moderator")}</Text>
            <TextInput value={name} onChangeText={setName} placeholder={tr("নাম", "Name")} placeholderTextColor={colors.placeholder} style={styles.input} maxLength={60} />
            <TextInput value={phone} onChangeText={setPhone} placeholder={tr("মোবাইল নম্বর (01…)", "Mobile number (01…)")} placeholderTextColor={colors.placeholder} keyboardType="phone-pad" style={styles.input} />
            <TextInput
              value={password}
              onChangeText={setPassword}
              placeholder={tr("পাসওয়ার্ড (কমপক্ষে ৬ অক্ষর)", "Password (6+ characters)")}
              placeholderTextColor={colors.placeholder}
              autoCapitalize="none"
              style={styles.input}
            />
            <Button
              icon="person-add"
              label={tr("মডারেটর যোগ করুন", "Add moderator")}
              loading={busy === "add"}
              disabled={!name.trim() || !phone.trim() || password.length < 6}
              onPress={() => void add()}
            />
          </View>
        </Card>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function Stat({ label, value, color }: { label: string; value: number; color?: string }) {
  return (
    <View style={styles.stat}>
      <Text style={[styles.statValue, color ? { color } : null]}>{bn(value)}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

const styles = themed(() =>
  StyleSheet.create({
    title: { fontSize: 17, fontWeight: "800", color: colors.text },
    label: { fontSize: 15, fontWeight: "700", color: colors.text },
    muted: { fontSize: 14, color: colors.muted, lineHeight: 20 },
    small: { fontSize: 12, color: colors.muted, lineHeight: 17 },
    reportRow: { gap: 6, paddingVertical: 8, borderTopWidth: 1, borderTopColor: colors.divider },
    stats: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
    stat: { minWidth: 64, paddingVertical: 6, paddingHorizontal: 8, borderRadius: 10, backgroundColor: colors.soft2, alignItems: "center" },
    statValue: { fontSize: 16, fontWeight: "800", color: colors.text },
    statLabel: { fontSize: 11, color: colors.muted },
    member: { gap: 8, padding: 12, borderRadius: 14, borderWidth: 1, borderColor: colors.border },
    remove: { width: 42, alignItems: "center", justifyContent: "center", borderRadius: 12, backgroundColor: colors.redSoft },
    input: { borderWidth: 1, borderColor: colors.border, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, fontSize: 15, color: colors.text, backgroundColor: colors.card },
  }),
);
