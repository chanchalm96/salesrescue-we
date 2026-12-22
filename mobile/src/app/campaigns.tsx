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
import { colors, themed } from "@/lib/theme";
import { tr } from "@/lib/prefs";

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
      Alert.alert(tr("লোড হয়নি", "Couldn't load"), errorText(e));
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
      Alert.alert(tr("কেউ নেই", "No one"), tr("এই সময়ের মধ্যে পাঠানোর মতো কাস্টমার নেই। দিন বাড়িয়ে দেখুন।", "No customers to send to in this period. Try more days."));
      return;
    }
    if (channel === "sms") {
      Alert.alert(tr("SMS পাঠাবেন?", "Send SMS?"), tr(`${bn(Math.min(audience, 200))} জন কাস্টমারকে SMS যাবে। খরচ আপনার SMS অ্যাকাউন্ট থেকে কাটবে।`, `SMS will go to ${Math.min(audience, 200)} customers. The cost comes from your SMS account.`), [
        { text: tr("না", "No"), style: "cancel" },
        { text: tr("পাঠান", "Send"), onPress: () => void send() },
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
        Alert.alert(tr("পাঠানো হয়েছে", "Sent"), tr(
          `${bn(res.campaign.sent)} জনের কাছে গেছে${res.campaign.failed ? `, ${bn(res.campaign.failed)} জনের কাছে যায়নি` : ""}।`,
          `Sent to ${res.campaign.sent}${res.campaign.failed ? `, failed for ${res.campaign.failed}` : ""}.`,
        ));
      } else {
        setManual({ id: res.campaign.id, channel, list: res.recipients ?? [] });
        setDone(new Set());
      }
      void load();
    } catch (e) {
      Alert.alert(tr("হয়নি", "Failed"), errorText(e));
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
      Alert.alert(tr("মেসেজ কপি হয়েছে", "Message copied"), tr(`ইনবক্সে "${p.name || prettyPhone(p.phone)}" খুঁজে চ্যাটে পেস্ট করে Send চাপুন।`, `Find "${p.name || prettyPhone(p.phone)}" in the inbox, paste in the chat and tap Send.`), [
        { text: tr("ইনবক্স খুলুন", "Open inbox"), onPress: () => void Linking.openURL(INBOX) },
      ]);
    }
  }

  if (manual) {
    return (
      <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 40 }}>
        <Card style={{ gap: 6 }}>
          <Text style={styles.section}>{manual.channel === "whatsapp" ? tr("WhatsApp-এ পাঠান", "Send on WhatsApp") : tr("Messenger-এ পাঠান", "Send on Messenger")}</Text>
          <Text style={styles.muted}>{tr('প্রতিজনের পাশে tr("পাঠান", "Send") চাপুন। মেসেজ আগে থেকেই লেখা থাকবে।', 'Tap "Send" next to each person. The message is already written.')}</Text>
          <Text style={{ fontWeight: "800", color: colors.brand, fontSize: 16 }}>
            {tr(tr("পাঠানো হয়েছে", "Sent"), "Sent")} {bn(done.size)} / {bn(manual.list.length)}
          </Text>
        </Card>
        {manual.list.map((p) => {
          const sent = done.has(p.phone);
          return (
            <View key={p.phone} style={styles.person}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontWeight: "700", fontSize: 15.5, color: colors.text }}>{p.name || tr("নাম নেই", "No name")}</Text>
                <Text style={styles.muted}>{prettyPhone(p.phone)}</Text>
              </View>
              <Pressable
                onPress={() => void sendOne(p)}
                style={[styles.sendBtn, { backgroundColor: sent ? colors.brandSoft : manual.channel === "whatsapp" ? colors.whatsapp : "#0866FF" }]}
              >
                <Ionicons name={sent ? "checkmark" : manual.channel === "whatsapp" ? "logo-whatsapp" : "chatbubbles"} size={17} color={sent ? colors.brand : "#fff"} />
                <Text style={{ color: sent ? colors.brand : "#fff", fontWeight: "700" }}>{sent ? tr("আবার", "Again") : tr(tr("পাঠান", "Send"), "Send")}</Text>
              </Pressable>
            </View>
          );
        })}
        <Button label={tr(tr("শেষ, ফিরে যান", "Done, go back"), "Done, go back")} tone="outline" onPress={() => setManual(null)} />
      </ScrollView>
    );
  }

  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }} keyboardVerticalOffset={90}>
      <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        {data && !data.allowed ? (
          <Card style={{ gap: 8 }}>
            <Text style={styles.section}>{tr("এই প্ল্যানে ক্যাম্পেইন নেই", "Campaigns aren't in this plan")}</Text>
            <Text style={styles.muted}>{tr("পুরনো কাস্টমারকে আবার বিক্রি করতে প্ল্যান আপগ্রেড করুন।", "Upgrade your plan to sell to past customers again.")}</Text>
            <Button label={tr(tr("প্ল্যান দেখুন", "See plans"), "See plans")} onPress={() => router.push("/billing")} />
          </Card>
        ) : null}

        <Card style={{ gap: 12 }}>
          <Text style={styles.section}>{tr("কী পাঠাবেন?", "What to send?")}</Text>
          <View style={{ flexDirection: "row", gap: 8 }}>
            <KindCard active={kind === "winback"} icon="refresh-circle" title={tr(tr("আবার কিনুন", "Buy again"), "Buy again")} sub={tr(tr("পুরনো কাস্টমারকে ফিরিয়ে আনুন", "Bring past customers back"), "Bring past customers back")} onPress={() => setKind("winback")} />
            <KindCard active={kind === "review"} icon="star" title={tr(tr("রিভিউ চান", "Ask for a review"), "Ask for a review")} sub={tr(tr("সম্প্রতি কেনা কাস্টমার", "Recent buyers"), "Recent buyers")} onPress={() => setKind("review")} />
          </View>
          <Text style={styles.label}>{tr("গত কত দিনের কাস্টমার", "Customers from the last")}</Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {DAY_CHOICES[kind].map((d) => (
              <Chip key={d} label={tr(`${bn(d)} দিন`, `${d} days`)} active={days[kind] === d} onPress={() => setDays((x) => ({ ...x, [kind]: d }))} />
            ))}
          </View>
          <View style={styles.audience}>
            <Ionicons name="people" size={20} color={colors.brand} />
            <Text style={{ color: colors.brand, fontWeight: "800", fontSize: 16 }}>{data ? tr(`${bn(audience)} জন কাস্টমার`, `${audience} customers`) : tr("গুনছি…", "Counting…")}</Text>
          </View>
          {kind === "winback" ? <AddCustomers onAdded={() => void load()} /> : null}
          {kind === "review" && data && !data.reviewLink ? (
            <Text style={styles.warn}>{tr("রিভিউ লিংক দেওয়া নেই। সেটিংসে Facebook পেজের রিভিউ লিংক যোগ করুন।", "No review link. Add your Facebook page review link in Settings.")}</Text>
          ) : null}
        </Card>

        <Card style={{ gap: 10 }}>
          <Text style={styles.section}>{tr("মেসেজ", "Message")}</Text>
          <TextInput
            value={message[kind]}
            onChangeText={(t) => setMessage((m) => ({ ...m, [kind]: t.slice(0, MAX) }))}
            multiline
            style={styles.input}
          />
          <Text style={styles.muted}>
            {"{name}"} = {tr("কাস্টমারের নাম", "customer name")}, {"{store}"} = {tr("দোকানের নাম", "shop name")}
            {kind === "review" ? tr(`, {link} = রিভিউ লিংক`, `, {link} = review link`) : ""} · {bn(message[kind].length)}/{bn(MAX)}
          </Text>
          <View style={styles.preview}>
            <Text style={{ fontSize: 12.5, color: colors.muted, marginBottom: 4 }}>{tr("কাস্টমার যা দেখবে", "What the customer sees")}</Text>
            <Text style={{ fontSize: 15, color: colors.text }}>{preview}</Text>
          </View>
          {message[kind] !== DEFAULTS[kind] ? (
            <Pressable onPress={() => setMessage((m) => ({ ...m, [kind]: DEFAULTS[kind] }))}>
              <Text style={{ color: colors.brand, fontWeight: "700" }}>{tr("আগের লেখায় ফিরুন", "Back to the default text")}</Text>
            </Pressable>
          ) : null}
        </Card>

        <Card style={{ gap: 10 }}>
          <Text style={styles.section}>{tr("কোন পথে", "How to send")}</Text>
          <View style={{ flexDirection: "row", gap: 8 }}>
            <Chip label="SMS" active={channel === "sms"} onPress={() => setChannel("sms")} />
            <Chip label="WhatsApp" active={channel === "whatsapp"} onPress={() => setChannel("whatsapp")} />
            <Chip label="Messenger" active={channel === "messenger"} onPress={() => setChannel("messenger")} />
          </View>
          <Text style={styles.muted}>
            {channel === "sms"
              ? tr("একসাথে সবার কাছে নিজে থেকে যাবে (সর্বোচ্চ ২০০ জন)।", "Goes to everyone at once by itself (up to 200 people).")
              : channel === "whatsapp"
                ? tr("ফ্রি। প্রতিজনকে একটা চাপে WhatsApp-এ পাঠাবেন, মেসেজ লেখা থাকবে।", "Free. Send to each person on WhatsApp with one tap; the message is written for you.")
                : tr("ফ্রি। মেসেজ কপি হবে, পেজের ইনবক্সে কাস্টমারকে পেস্ট করে পাঠাবেন।", "Free. The message is copied; paste it to the customer in your page inbox.")}
          </Text>
          {channel === "sms" && data && !data.smsReady ? <Text style={styles.warn}>{tr("SMS গেটওয়ে যুক্ত নেই। সেটিংসে যুক্ত করুন, অথবা WhatsApp বেছে নিন।", "No SMS gateway. Add one in Settings, or pick WhatsApp.")}</Text> : null}
          <Button
            label={channel === "sms" ? tr("SMS পাঠান", "Send SMS") : tr("তালিকা তৈরি করুন", "Make the list")}
            icon={channel === "sms" ? "send" : "list"}
            onPress={start}
            loading={busy}
            disabled={!data || !data.allowed || (channel === "sms" && !data.smsReady)}
          />
        </Card>

        {data?.history.length ? (
          <Card style={{ gap: 8 }}>
            <Text style={styles.section}>{tr("আগের ক্যাম্পেইন", "Earlier campaigns")}</Text>
            {data.history.slice(0, 10).map((h) => (
              <View key={h.id} style={styles.hist}>
                <Text style={{ fontWeight: "700", color: colors.text }}>
                  {h.kind === "review" ? tr("রিভিউ", "Review") : tr(tr("আবার কিনুন", "Buy again"), "Buy again")} · {h.channel === "sms" ? "SMS" : h.channel === "whatsapp" ? "WhatsApp" : "Messenger"}
                </Text>
                <Text style={styles.muted}>
                  {timeAgo(h.createdAt)} · {bn(h.sent)}/{bn(h.recipients)}
                  {h.failed ? tr(` · ${bn(h.failed)} ব্যর্থ`, ` · ${h.failed} failed`) : ""}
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

/** Add the shop's own customers (bought before SalesRescue) so "Buy again" can reach them too. */
function AddCustomers({ onAdded }: { onAdded: () => void }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [total, setTotal] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api<{ total: number }>("/api/dashboard/past-customers")
      .then((r) => setTotal(r.total))
      .catch(() => setTotal(null));
  }, []);

  async function paste() {
    const clip = await Clipboard.getStringAsync();
    if (!clip.trim()) {
      Alert.alert(tr("কিছু কপি করা নেই", "Nothing copied"), tr("কাস্টমারের তালিকা আগে কপি করুন।", "Copy the customer list first."));
      return;
    }
    setText((t) => (t.trim() ? `${t.trim()}\n${clip.trim()}` : clip.trim()));
  }

  async function save() {
    setBusy(true);
    try {
      const r = await api<{ added: number; skipped: number; total: number }>("/api/dashboard/past-customers", { body: { text } });
      setTotal(r.total);
      setText("");
      setOpen(false);
      onAdded();
      Alert.alert(
        tr("যোগ হয়েছে", "Added"),
        tr(
          `${bn(r.added)} জন নতুন কাস্টমার যোগ হয়েছে${r.skipped ? `, ${bn(r.skipped)}টি লাইনে সঠিক নম্বর ছিল না` : ""}।`,
          `${r.added} new customers added${r.skipped ? `, ${r.skipped} lines had no valid number` : ""}.`,
        ),
      );
    } catch (e) {
      Alert.alert(tr("যোগ হয়নি", "Not added"), errorText(e));
    } finally {
      setBusy(false);
    }
  }

  if (!open) {
    return (
      <Pressable onPress={() => setOpen(true)} style={styles.addRow}>
        <Ionicons name="person-add" size={18} color={colors.brand} />
        <View style={{ flex: 1 }}>
          <Text style={{ color: colors.brand, fontWeight: "700", fontSize: 15 }}>{tr("নিজের কাস্টমার যোগ করুন", "Add your own customers")}</Text>
          <Text style={styles.muted}>
            {total ? tr(`আপনার যোগ করা: ${bn(total)} জন`, `Added by you: ${total}`) : tr("আগের খাতা বা ফোনের তালিকা থেকে", "From an old notebook or phone list")}
          </Text>
        </View>
        <Ionicons name="chevron-forward" size={18} color={colors.brand} />
      </Pressable>
    );
  }
  return (
    <View style={{ gap: 8, borderTopWidth: 1, borderTopColor: colors.divider, paddingTop: 10 }}>
      <Text style={{ fontWeight: "700", color: colors.text, fontSize: 15 }}>{tr("নিজের কাস্টমার যোগ করুন", "Add your own customers")}</Text>
      <Text style={styles.muted}>{tr("প্রতি লাইনে একজন: নাম আর মোবাইল নম্বর। যেমন: রহিম 01712345678", "One per line: name and mobile number. e.g. Rahim 01712345678")}</Text>
      <Button label={tr("কপি করা তালিকা বসান", "Paste copied list")} icon="clipboard" tone="outline" small onPress={() => void paste()} />
      <TextInput
        value={text}
        onChangeText={setText}
        multiline
        placeholder={tr("রহিম 01712345678\nকরিম 01812345678", "Rahim 01712345678\nKarim 01812345678")}
        placeholderTextColor={colors.placeholder}
        style={styles.listInput}
      />
      <View style={{ flexDirection: "row", gap: 8 }}>
        <Button label={tr("যোগ করুন", "Add")} icon="checkmark" onPress={() => void save()} loading={busy} disabled={!/\d{10}/.test(text.replace(/[^0-9]/g, ""))} style={{ flex: 1 }} />
        <Button label={tr("থাক", "Cancel")} tone="soft" onPress={() => setOpen(false)} style={{ flex: 1 }} />
      </View>
      <Text style={styles.small}>{tr("ব্ল্যাকলিস্টের নম্বর আর গত কয়েক দিনে মেসেজ পাওয়া কাস্টমার নিজে থেকে বাদ যাবে।", "Blacklisted numbers and customers messaged in the last few days are left out automatically.")}</Text>
    </View>
  );
}

const styles = themed(() =>
  StyleSheet.create({
  addRow: { flexDirection: "row", alignItems: "center", gap: 10, borderWidth: 1, borderColor: colors.outlineBorder, borderStyle: "dashed", borderRadius: 14, padding: 12 },
  listInput: { borderWidth: 1, borderColor: colors.border, borderRadius: 14, padding: 12, minHeight: 110, fontSize: 15, color: colors.text, backgroundColor: colors.card, textAlignVertical: "top" },
  section: { fontSize: 17, fontWeight: "800", color: colors.text },
  label: { fontSize: 14, fontWeight: "700", color: colors.text },
  muted: { fontSize: 13.5, color: colors.muted },
  small: { fontSize: 12.5, color: colors.muted },
  warn: { fontSize: 13.5, color: colors.amber, backgroundColor: colors.amberSoft, borderRadius: 12, padding: 10 },
  kind: { flex: 1, borderWidth: 1.5, borderColor: colors.border, borderRadius: 16, padding: 12, gap: 4 },
  audience: { flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: colors.brandSoft, borderRadius: 12, padding: 12 },
  input: { borderWidth: 1, borderColor: colors.border, borderRadius: 14, padding: 12, fontSize: 15.5, color: colors.text, backgroundColor: colors.card, minHeight: 90, textAlignVertical: "top" },
  preview: { backgroundColor: colors.soft, borderRadius: 14, padding: 12 },
  person: { flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: colors.card, borderRadius: 16, padding: 12 },
  sendBtn: { flexDirection: "row", alignItems: "center", gap: 6, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 9 },
  hist: { borderTopWidth: 1, borderTopColor: colors.divider, paddingTop: 8 },
  }),
);
