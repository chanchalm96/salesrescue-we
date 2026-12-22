import { useCallback, useEffect, useState } from "react";
import { Alert, KeyboardAvoidingView, Linking, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import * as Clipboard from "expo-clipboard";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { Button, Card, Chip } from "@/components/ui";
import { api, errorText } from "@/lib/api";
import { bn, prettyPhone, timeAgo } from "@/lib/format";
import { whatsappNumber } from "@/lib/leads";
import { useSession } from "@/lib/session";
import { colors } from "@/lib/theme";

type Kind = "winback" | "review";
type Channel = "sms" | "whatsapp" | "messenger";
type Row = { id: string; kind: string; channel: string; message: string; audienceDays: number; recipients: number; sent: number; failed: number; createdAt: string };
type Overview = { allowed: boolean; smsReady: boolean; reviewLink: string; audience: { winback: number; review: number }; days: { winback: number; review: number }; history: Row[] };
type Recipient = { phone: string; name: string | null; text: string };

const MAX = 320;
const DEFAULTS: Record<Kind, string> = {
  winback: "{name}, {store}-এ নতুন কালেকশন এসেছে। আবার অর্ডার করতে আমাদের পেজে মেসেজ দিন।",
  review: "{name}, {store} থেকে কেনা পণ্যটি কেমন লাগল? ১ মিনিটে রিভিউ দিন: {link}",
};
const DAY_CHOICES: Record<Kind, number[]> = { winback: [30, 60, 90, 180, 365], review: [5, 10, 20, 30] };
const INBOX = "https://business.facebook.com/latest/inbox/all";

export default function Campaigns() {
  const { store } = useSession();
  const [kind, setKind] = useState<Kind>("winback");
  const [channel, setChannel] = useState<Channel>("sms");
  const [days, setDays] = useState<Record<Kind, number>>({ winback: 90, review: 10 });
  const [message, setMessage] = useState<Record<Kind, string>>({ ...DEFAULTS });
  const [data, setData] = useState<Overview | null>(null);
  const [busy, setBusy] = useState(false);
  const [manual, setManual] = useState<{ id: string; channel: Channel; list: Recipient[] } | null>(null);
  const [done, setDone] = useState<Set<string>>(new Set());

  const load = useCallback(async () => {
    try {
      setData(await api<Overview>(`/api/dashboard/campaigns?winback=${days.winback}&review=${days.review}`));
    } catch (e) {
      Alert.alert("লোড হয়নি", errorText(e));
    }
  }, [days.winback, days.review]);

  useEffect(() => {
    void load();
  }, [load]);

  const audience = data?.audience[kind] ?? 0;
  const preview = message[kind]
    .replaceAll("{name}", "রহিম")
    .replaceAll("{store}", store?.name || "আপনার দোকান")
    .replaceAll("{link}", data?.reviewLink || "");

  async function start() {
    if (!data) return;
    if (!audience) {
      Alert.alert("কেউ নেই", "এই সময়ের মধ্যে পাঠানোর মতো কাস্টমার নেই। দিন বাড়িয়ে দেখুন।");
      return;
    }
    if (channel === "sms") {
      Alert.alert("SMS পাঠাবেন?", `${bn(Math.min(audience, 200))} জন কাস্টমারকে SMS যাবে। খরচ আপনার SMS অ্যাকাউন্ট থেকে কাটবে।`, [
        { text: "না", style: "cancel" },
        { text: "পাঠান", onPress: () => void send() },
      ]);
    } else void send();
  }

  async function send() {
    setBusy(true);
    try {
      const res = await api<{ campaign: Row; recipients?: Recipient[] }>("/api/dashboard/campaigns", {
        body: { kind, channel, days: days[kind], message: message[kind] },
      });
      if (channel === "sms") {
        Alert.alert("পাঠানো হয়েছে", `${bn(res.campaign.sent)} জনের কাছে গেছে${res.campaign.failed ? `, ${bn(res.campaign.failed)} জনের কাছে যায়নি` : ""}।`);
      } else {
        setManual({ id: res.campaign.id, channel, list: res.recipients ?? [] });
        setDone(new Set());
      }
      void load();
    } catch (e) {
      Alert.alert("হয়নি", errorText(e));
    } finally {
      setBusy(false);
    }
  }

  function mark(phone: string) {
    if (!manual) return;
    setDone((d) => new Set(d).add(phone));
    void api(`/api/dashboard/campaigns/${manual.id}/sent`, { body: { phone } }).catch(() => undefined);
  }

  async function sendOne(p: Recipient) {
    if (!manual) return;
    mark(p.phone);
    if (manual.channel === "whatsapp") {
      await Linking.openURL(`https://wa.me/${whatsappNumber(p.phone)}?text=${encodeURIComponent(p.text)}`);
    } else {
      await Clipboard.setStringAsync(p.text);
      Alert.alert("মেসেজ কপি হয়েছে", `ইনবক্সে "${p.name || prettyPhone(p.phone)}" খুঁজে চ্যাটে পেস্ট করে Send চাপুন।`, [
        { text: "ইনবক্স খুলুন", onPress: () => void Linking.openURL(INBOX) },
      ]);
    }
  }

  if (manual) {
    return (
      <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 40 }}>
        <Card style={{ gap: 6 }}>
          <Text style={styles.section}>{manual.channel === "whatsapp" ? "WhatsApp-এ পাঠান" : "Messenger-এ পাঠান"}</Text>
          <Text style={styles.muted}>প্রতিজনের পাশে "পাঠান" চাপুন। মেসেজ আগে থেকেই লেখা থাকবে।</Text>
          <Text style={{ fontWeight: "800", color: colors.brand, fontSize: 16 }}>
            পাঠানো হয়েছে {bn(done.size)} / {bn(manual.list.length)}
          </Text>
        </Card>
        {manual.list.map((p) => {
          const sent = done.has(p.phone);
          return (
            <View key={p.phone} style={styles.person}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontWeight: "700", fontSize: 15.5, color: colors.text }}>{p.name || "নাম নেই"}</Text>
                <Text style={styles.muted}>{prettyPhone(p.phone)}</Text>
              </View>
              <Pressable
                onPress={() => void sendOne(p)}
                style={[styles.sendBtn, { backgroundColor: sent ? colors.brandSoft : manual.channel === "whatsapp" ? colors.whatsapp : "#0866FF" }]}
              >
                <Ionicons name={sent ? "checkmark" : manual.channel === "whatsapp" ? "logo-whatsapp" : "chatbubbles"} size={17} color={sent ? colors.brand : "#fff"} />
                <Text style={{ color: sent ? colors.brand : "#fff", fontWeight: "700" }}>{sent ? "আবার" : "পাঠান"}</Text>
              </Pressable>
            </View>
          );
        })}
        <Button label="শেষ, ফিরে যান" tone="outline" onPress={() => setManual(null)} />
      </ScrollView>
    );
  }

  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }} keyboardVerticalOffset={90}>
      <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        {data && !data.allowed ? (
          <Card style={{ gap: 8 }}>
            <Text style={styles.section}>এই প্ল্যানে ক্যাম্পেইন নেই</Text>
            <Text style={styles.muted}>পুরনো কাস্টমারকে আবার বিক্রি করতে প্ল্যান আপগ্রেড করুন।</Text>
            <Button label="প্ল্যান দেখুন" onPress={() => router.push("/billing")} />
          </Card>
        ) : null}

        <Card style={{ gap: 12 }}>
          <Text style={styles.section}>কী পাঠাবেন?</Text>
          <View style={{ flexDirection: "row", gap: 8 }}>
            <KindCard active={kind === "winback"} icon="refresh-circle" title="আবার কিনুন" sub="পুরনো কাস্টমারকে ফিরিয়ে আনুন" onPress={() => setKind("winback")} />
            <KindCard active={kind === "review"} icon="star" title="রিভিউ চান" sub="সম্প্রতি কেনা কাস্টমার" onPress={() => setKind("review")} />
          </View>
          <Text style={styles.label}>গত কত দিনের কাস্টমার</Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {DAY_CHOICES[kind].map((d) => (
              <Chip key={d} label={`${bn(d)} দিন`} active={days[kind] === d} onPress={() => setDays((x) => ({ ...x, [kind]: d }))} />
            ))}
          </View>
          <View style={styles.audience}>
            <Ionicons name="people" size={20} color={colors.brand} />
            <Text style={{ color: colors.brand, fontWeight: "800", fontSize: 16 }}>{data ? `${bn(audience)} জন কাস্টমার` : "গুনছি…"}</Text>
          </View>
          {kind === "review" && data && !data.reviewLink ? (
            <Text style={styles.warn}>রিভিউ লিংক দেওয়া নেই। সেটিংসে Facebook পেজের রিভিউ লিংক যোগ করুন।</Text>
          ) : null}
        </Card>

        <Card style={{ gap: 10 }}>
          <Text style={styles.section}>মেসেজ</Text>
          <TextInput
            value={message[kind]}
            onChangeText={(t) => setMessage((m) => ({ ...m, [kind]: t.slice(0, MAX) }))}
            multiline
            style={styles.input}
          />
          <Text style={styles.muted}>
            {"{name}"} = কাস্টমারের নাম, {"{store}"} = দোকানের নাম{kind === "review" ? `, {link} = রিভিউ লিংক` : ""} · {bn(message[kind].length)}/{bn(MAX)}
          </Text>
          <View style={styles.preview}>
            <Text style={{ fontSize: 12.5, color: colors.muted, marginBottom: 4 }}>কাস্টমার যা দেখবে</Text>
            <Text style={{ fontSize: 15, color: colors.text }}>{preview}</Text>
          </View>
          {message[kind] !== DEFAULTS[kind] ? (
            <Pressable onPress={() => setMessage((m) => ({ ...m, [kind]: DEFAULTS[kind] }))}>
              <Text style={{ color: colors.brand, fontWeight: "700" }}>আগের লেখায় ফিরুন</Text>
            </Pressable>
          ) : null}
        </Card>

        <Card style={{ gap: 10 }}>
          <Text style={styles.section}>কোন পথে</Text>
          <View style={{ flexDirection: "row", gap: 8 }}>
            <Chip label="SMS" active={channel === "sms"} onPress={() => setChannel("sms")} />
            <Chip label="WhatsApp" active={channel === "whatsapp"} onPress={() => setChannel("whatsapp")} />
            <Chip label="Messenger" active={channel === "messenger"} onPress={() => setChannel("messenger")} />
          </View>
          <Text style={styles.muted}>
            {channel === "sms"
              ? "একসাথে সবার কাছে নিজে থেকে যাবে (সর্বোচ্চ ২০০ জন)।"
              : channel === "whatsapp"
                ? "ফ্রি। প্রতিজনকে একটা চাপে WhatsApp-এ পাঠাবেন, মেসেজ লেখা থাকবে।"
                : "ফ্রি। মেসেজ কপি হবে, পেজের ইনবক্সে কাস্টমারকে পেস্ট করে পাঠাবেন।"}
          </Text>
          {channel === "sms" && data && !data.smsReady ? <Text style={styles.warn}>SMS গেটওয়ে যুক্ত নেই। সেটিংসে যুক্ত করুন, অথবা WhatsApp বেছে নিন।</Text> : null}
          <Button
            label={channel === "sms" ? "SMS পাঠান" : "তালিকা তৈরি করুন"}
            icon={channel === "sms" ? "send" : "list"}
            onPress={start}
            loading={busy}
            disabled={!data || !data.allowed || (channel === "sms" && !data.smsReady)}
          />
        </Card>

        {data?.history.length ? (
          <Card style={{ gap: 8 }}>
            <Text style={styles.section}>আগের ক্যাম্পেইন</Text>
            {data.history.slice(0, 10).map((h) => (
              <View key={h.id} style={styles.hist}>
                <Text style={{ fontWeight: "700", color: colors.text }}>
                  {h.kind === "review" ? "রিভিউ" : "আবার কিনুন"} · {h.channel === "sms" ? "SMS" : h.channel === "whatsapp" ? "WhatsApp" : "Messenger"}
                </Text>
                <Text style={styles.muted}>
                  {timeAgo(h.createdAt)} · {bn(h.sent)}/{bn(h.recipients)} জন{h.failed ? ` · ${bn(h.failed)} ব্যর্থ` : ""}
                </Text>
              </View>
            ))}
          </Card>
        ) : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function KindCard({ active, icon, title, sub, onPress }: { active: boolean; icon: "refresh-circle" | "star"; title: string; sub: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={[styles.kind, active && { borderColor: colors.brand, backgroundColor: colors.brandSoft }]}>
      <Ionicons name={icon} size={24} color={active ? colors.brand : colors.muted} />
      <Text style={{ fontWeight: "800", fontSize: 15, color: colors.text }}>{title}</Text>
      <Text style={{ fontSize: 12.5, color: colors.muted }}>{sub}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  section: { fontSize: 17, fontWeight: "800", color: colors.text },
  label: { fontSize: 14, fontWeight: "700", color: colors.text },
  muted: { fontSize: 13.5, color: colors.muted },
  warn: { fontSize: 13.5, color: colors.amber, backgroundColor: colors.amberSoft, borderRadius: 12, padding: 10 },
  kind: { flex: 1, borderWidth: 1.5, borderColor: colors.border, borderRadius: 16, padding: 12, gap: 4 },
  audience: { flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: colors.brandSoft, borderRadius: 12, padding: 12 },
  input: { borderWidth: 1, borderColor: colors.border, borderRadius: 14, padding: 12, fontSize: 15.5, color: colors.text, backgroundColor: "#fff", minHeight: 90, textAlignVertical: "top" },
  preview: { backgroundColor: "#f8faf9", borderRadius: 14, padding: 12 },
  person: { flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: "#fff", borderRadius: 16, padding: 12 },
  sendBtn: { flexDirection: "row", alignItems: "center", gap: 6, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 9 },
  hist: { borderTopWidth: 1, borderTopColor: "#eef2f1", paddingTop: 8 },
});
