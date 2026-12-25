import { useCallback, useRef, useState } from "react";
import { Alert, KeyboardAvoidingView, Linking, Pressable, RefreshControl, ScrollView, StyleSheet, Switch, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect } from "expo-router";
import { Button, Card, Chip } from "@/components/ui";
import { api, errorText } from "@/lib/api";
import { useSession } from "@/lib/session";
import { colors, themed } from "@/lib/theme";
import { tr } from "@/lib/prefs";

type S = {
  name: string;
  ownerName: string;
  phone: string | null;
  smsProvider: string;
  smsApiKey: string;
  smsSenderId: string;
  smsDelayMinutes: number;
  smsTemplateBn: string;
  followupEnabled: boolean;
  confirmSms?: boolean;
  vpnCheck?: boolean;
  followupMinCart: number;
  followupDelayHours: number;
  followupTemplateBn: string;
  reviewLink: string;
  avgReturnCost: number;
  telegramBotToken: string;
  telegramChatId: string;
  allowedDomains: string;
};

const KEYS: (keyof S)[] = [
  "name",
  "ownerName",
  "phone",
  "smsProvider",
  "smsApiKey",
  "smsSenderId",
  "smsDelayMinutes",
  "smsTemplateBn",
  "followupEnabled",
  "confirmSms",
  "vpnCheck",
  "followupMinCart",
  "followupDelayHours",
  "followupTemplateBn",
  "reviewLink",
  "avgReturnCost",
  "telegramBotToken",
  "telegramChatId",
  "allowedDomains",
];

const PROVIDERS = [
  { id: "none", get label() { return tr("বন্ধ", "Off"); } },
  { id: "greenweb", label: "GreenWeb" },
  { id: "bulksmsbd", label: "BulkSMSBD" },
];

function pick(s: S): S {
  const out = {} as Record<string, unknown>;
  for (const k of KEYS) out[k] = s[k] ?? "";
  return out as S;
}

export default function Settings() {
  const { refresh } = useSession();
  const [s, setS] = useState<S | null>(null);
  const [saved, setSaved] = useState<S | null>(null);
  const [showKey, setShowKey] = useState(false);
  const [busy, setBusy] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const data = await api<{ settings: S }>("/api/dashboard/settings");
      setS(pick(data.settings));
      setSaved(pick(data.settings));
    } catch (e) {
      Alert.alert(tr("লোড হয়নি", "Couldn't load"), errorText(e));
    } finally {
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  function up<K extends keyof S>(k: K, v: S[K]) {
    setS((x) => (x ? { ...x, [k]: v } : x));
  }

  const changes: Partial<S> = {};
  if (s && saved) for (const k of KEYS) if (s[k] !== saved[k]) (changes as Record<string, unknown>)[k] = s[k];
  const dirty = Object.keys(changes).length > 0;

  async function save(quiet = false): Promise<boolean> {
    setBusy(true);
    try {
      const data = await api<{ settings: S }>("/api/dashboard/settings", { method: "PATCH", body: changes });
      setS(pick(data.settings));
      setSaved(pick(data.settings));
      if ("name" in changes || "ownerName" in changes) void refresh();
      if (!quiet) Alert.alert(tr("সেভ হয়েছে", "Saved"), tr("আপনার সেটিংস সেভ হয়েছে।", "Your settings are saved."));
      return true;
    } catch (e) {
      Alert.alert(tr("সেভ হয়নি", "Not saved"), errorText(e));
      return false;
    } finally {
      setBusy(false);
    }
  }

  // Telegram
  const [tgHelp, setTgHelp] = useState(false);
  const [finding, setFinding] = useState(false);
  const [chats, setChats] = useState<{ id: string; title: string; type: string }[] | null>(null);
  const [testing, setTesting] = useState(false);
  const stopFind = useRef(false);

  async function findChat() {
    if (!s?.telegramBotToken.trim()) return;
    setFinding(true);
    setChats(null);
    stopFind.current = false;
    try {
      // The owner may still be sending "hi" to the bot, so keep looking for about 30 seconds.
      for (let attempt = 0; attempt < 10 && !stopFind.current; attempt += 1) {
        const data = await api<{ chats: { id: string; title: string; type: string }[] }>("/api/dashboard/telegram-chats", { body: { token: s.telegramBotToken.trim() } });
        if (data.chats.length === 1) {
          up("telegramChatId", data.chats[0].id);
          Alert.alert(tr("পাওয়া গেছে", "Found"), tr("চ্যাট আইডি বসে গেছে। এখন সেভ করে টেস্ট রিপোর্ট পাঠান।", "Chat ID filled in. Now save and send a test report."));
          return;
        }
        if (data.chats.length > 1 || attempt === 9) {
          setChats(data.chats);
          return;
        }
        await new Promise((r) => setTimeout(r, 3000));
      }
    } catch (e) {
      Alert.alert(tr("পাওয়া যায়নি", "Not found"), errorText(e));
    } finally {
      setFinding(false);
    }
  }

  async function sendTest() {
    if (dirty && !(await save(true))) return;
    setTesting(true);
    try {
      await api("/api/reports/telegram", { body: {} });
      Alert.alert(tr("পাঠানো হয়েছে", "Sent"), tr("Telegram-এ টেস্ট রিপোর্ট দেখুন।", "Check Telegram for the test report."));
    } catch (e) {
      Alert.alert(tr("পাঠানো যায়নি", "Not sent"), errorText(e));
    } finally {
      setTesting(false);
    }
  }

  if (!s) return <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} refreshControl={<RefreshControl refreshing onRefresh={() => undefined} />} />;

  const customProvider = !PROVIDERS.some((p) => p.id === s.smsProvider);

  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }} keyboardVerticalOffset={90}>
      <ScrollView
        style={{ flex: 1, backgroundColor: colors.bg }}
        contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: dirty ? 110 : 40 }}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); void load(); }} />}
      >
        <Card style={{ gap: 10 }}>
          <Text style={styles.section}>{tr("দোকানের তথ্য", "Shop details")}</Text>
          <Field label={tr("দোকানের নাম", "Shop name")} value={s.name} onChange={(v) => up("name", v)} />
          <Field label={tr("আপনার নাম", "Your name")} value={s.ownerName} onChange={(v) => up("ownerName", v)} />
          <Field label={tr("দোকানের ফোন", "Shop phone")} value={s.phone ?? ""} onChange={(v) => up("phone", v)} keyboard="phone-pad" />
          <Field
            label={tr("একটা পার্সেল ফেরত এলে গড় ক্ষতি (৳)", "Average loss per returned parcel (৳)")}
            value={String(s.avgReturnCost)}
            onChange={(v) => up("avgReturnCost", Number(v.replace(/[^0-9]/g, "")) || 0)}
            keyboard="numeric"
          />
        </Card>

        <Card style={{ gap: 10 }}>
          <Text style={styles.section}>{tr("অসম্পূর্ণ অর্ডারে SMS", "SMS for incomplete orders")}</Text>
          <Text style={styles.muted}>{tr("চেকআউট শুরু করে শেষ না করলে কাস্টমারকে বাংলায় SMS যাবে।", "Customers who start checkout but don't finish get a Bangla SMS.")}</Text>
          <Text style={styles.label}>{tr("SMS কোম্পানি", "SMS company")}</Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {PROVIDERS.map((p) => (
              <Chip key={p.id} label={p.label} active={s.smsProvider === p.id} onPress={() => up("smsProvider", p.id)} />
            ))}
            {customProvider ? <Chip label={tr("নিজস্ব (ওয়েবে সেট করা)", "Custom (set on web)")} active onPress={() => undefined} /> : null}
          </View>
          {s.smsProvider !== "none" ? (
            <>
              <View style={{ gap: 6 }}>
                <Text style={styles.label}>API key</Text>
                <View style={styles.inputRow}>
                  <TextInput
                    value={s.smsApiKey}
                    onChangeText={(v) => up("smsApiKey", v)}
                    secureTextEntry={!showKey}
                    autoCapitalize="none"
                    autoCorrect={false}
                    style={{ flex: 1, fontSize: 15.5, color: colors.text, paddingVertical: 12 }}
                  />
                  <Pressable onPress={() => setShowKey(!showKey)} hitSlop={8}>
                    <Ionicons name={showKey ? "eye-off" : "eye"} size={20} color={colors.muted} />
                  </Pressable>
                </View>
              </View>
              <Field label={tr("Sender ID (থাকলে)", "Sender ID (if any)")} value={s.smsSenderId} onChange={(v) => up("smsSenderId", v)} />
              <Field
                label={tr("কত মিনিট পর SMS যাবে", "Minutes before the SMS goes")}
                value={String(s.smsDelayMinutes)}
                onChange={(v) => up("smsDelayMinutes", Math.min(1440, Number(v.replace(/[^0-9]/g, "")) || 1))}
                keyboard="numeric"
              />
              <Field label={tr("SMS-এর লেখা (খালি রাখলে আমাদের লেখা যাবে)", "SMS text (leave empty for ours)")} value={s.smsTemplateBn} onChange={(v) => up("smsTemplateBn", v)} multiline />
            </>
          ) : null}
          <View style={styles.divider} />
          <Row title={tr("২য় SMS (ফলো-আপ)", "2nd SMS (follow-up)")} sub={tr("বড় অর্ডারে কিছু ঘণ্টা পর আরেকবার মনে করিয়ে দেবে", "Reminds again a few hours later on big orders")} value={s.followupEnabled} onChange={(v) => up("followupEnabled", v)} />
          {s.followupEnabled ? (
            <>
              <View style={{ flexDirection: "row", gap: 10 }}>
                <View style={{ flex: 1 }}>
                  <Field label={tr("কমপক্ষে কত টাকার অর্ডারে", "Orders of at least (৳)")} value={String(s.followupMinCart)} onChange={(v) => up("followupMinCart", Number(v.replace(/[^0-9]/g, "")) || 0)} keyboard="numeric" />
                </View>
                <View style={{ flex: 1 }}>
                  <Field label={tr("কত ঘণ্টা পর", "After how many hours")} value={String(s.followupDelayHours)} onChange={(v) => up("followupDelayHours", Math.min(72, Number(v.replace(/[^0-9]/g, "")) || 1))} keyboard="numeric" />
                </View>
              </View>
              <Field label={tr("২য় SMS-এর লেখা (ঐচ্ছিক)", "2nd SMS text (optional)")} value={s.followupTemplateBn} onChange={(v) => up("followupTemplateBn", v)} multiline />
            </>
          ) : null}
          <View style={styles.divider} />
          <Row
            title={tr("নতুন অর্ডারে নিশ্চিত করার SMS লিংক", "Confirm link SMS on new orders")}
            sub={tr("কাস্টমার লিংকে চেপে নিশ্চিত বা বাতিল করবেন। প্রতি অর্ডারে একটা SMS খরচ।", "The buyer taps to confirm or cancel. One SMS per order.")}
            value={s.confirmSms === true}
            onChange={(v) => up("confirmSms", v)}
          />
          <View style={styles.divider} />
          <Row
            title={tr("VPN বা প্রক্সি দিয়ে অর্ডার এলে যাচাই", "Check orders placed through a VPN or proxy")}
            sub={tr("এমন অর্ডারে কোড যাচাই বা অগ্রিম চাওয়া হবে", "Such orders get a code check or an advance")}
            value={s.vpnCheck === true}
            onChange={(v) => up("vpnCheck", v)}
          />
        </Card>

        <Card style={{ gap: 10 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <Ionicons name="paper-plane" size={20} color="#229ED9" />
            <Text style={[styles.section, { flex: 1 }]}>{tr("Telegram-এ সাপ্তাহিক রিপোর্ট", "Weekly Telegram report")}</Text>
            <Pressable onPress={() => setTgHelp((v) => !v)} style={styles.helpBtn} hitSlop={6}>
              <Ionicons name="help-circle-outline" size={16} color={colors.brand} />
              <Text style={{ color: colors.brand, fontWeight: "700" }}>{tr("কীভাবে?", "How?")}</Text>
            </Pressable>
          </View>
          <Text style={styles.muted}>{tr("প্রতি সপ্তাহে আসল হিসাব Telegram-এ আসবে।", "Real numbers arrive in Telegram every week.")}</Text>
          {tgHelp ? (
            <View style={styles.helpBox}>
              {[
                tr("Telegram-এ @BotFather খুলুন (নীল টিক থাকবে), Start চাপুন।", "In Telegram, open @BotFather (blue tick) and press Start."),
                tr("/newbot লিখে পাঠান, বটের একটা নাম দিন।", "Send /newbot and give the bot a name."),
                tr("bot দিয়ে শেষ হয় এমন username দিন, যেমন mydokan_report_bot।", "Give a username ending in bot, e.g. myshop_report_bot."),
                tr("BotFather একটা টোকেন দেবে (123456789:AAH...)। পুরোটা কপি করে নিচের ঘরে বসান।", "BotFather sends a token (123456789:AAH...). Copy all of it into the box below."),
                tr("BotFather-এর মেসেজে বটের লিংক আছে। খুলে Start চাপুন বা hi লিখুন।", "Open your new bot from BotFather's message and press Start or send hi."),
                tr("এখানে ফিরে \"চ্যাট আইডি খুঁজে দিন\" চাপুন, তারপর টেস্ট রিপোর্ট পাঠান।", "Come back, press \"Find my chat ID\", then send a test report."),
              ].map((line, i) => (
                <Text key={line} style={{ color: colors.text, fontSize: 13.5, lineHeight: 20 }}>{`${i + 1}. ${line}`}</Text>
              ))}
              <Button label={tr("BotFather খুলুন", "Open BotFather")} icon="paper-plane" tone="outline" small onPress={() => void Linking.openURL("https://t.me/BotFather")} />
            </View>
          ) : null}
          <Field label={tr("বট টোকেন", "Bot token")} value={s.telegramBotToken} onChange={(v) => up("telegramBotToken", v.trim())} placeholder="123456789:AAH..." />
          <Field label={tr("চ্যাট আইডি", "Chat ID")} value={s.telegramChatId} onChange={(v) => up("telegramChatId", v.trim())} keyboard="numeric" />
          <Button
            label={finding ? tr("খোঁজা হচ্ছে… বটে hi লিখে পাঠান", "Searching… send hi to your bot") : tr("চ্যাট আইডি খুঁজে দিন", "Find my chat ID")}
            icon="search"
            tone="outline"
            small
            loading={finding}
            disabled={!s.telegramBotToken.trim()}
            onPress={() => void findChat()}
          />
          {!s.telegramBotToken.trim() ? <Text style={styles.muted}>{tr("আগে বট টোকেন বসান।", "Paste the bot token first.")}</Text> : null}
          {chats && chats.length === 0 ? (
            <Text style={{ color: colors.amber, fontSize: 13.5 }}>{tr("এখনো মেসেজ পাওয়া যায়নি। ঠিক এই বটেই hi লিখে আবার চাপুন।", "No message yet. Send hi to this same bot and try again.")}</Text>
          ) : null}
          {chats && chats.length > 1
            ? chats.map((c) => (
                <Pressable key={c.id} style={styles.link} onPress={() => { up("telegramChatId", c.id); setChats(null); }}>
                  <Text style={{ flex: 1, color: colors.text }}>{c.title}</Text>
                  <Text style={styles.muted}>{c.type === "private" ? tr("ব্যক্তিগত", "Personal") : tr("গ্রুপ", "Group")}</Text>
                </Pressable>
              ))
            : null}
          <Button label={tr("টেস্ট রিপোর্ট পাঠান", "Send test report")} icon="send" onPress={() => void sendTest()} loading={testing} disabled={!s.telegramBotToken.trim() || !s.telegramChatId.trim()} />
        </Card>

        <Card style={{ gap: 10 }}>
          <Text style={styles.section}>{tr("অন্যান্য", "Other")}</Text>
          <Field label={tr("Facebook পেজের রিভিউ লিংক", "Facebook page review link")} value={s.reviewLink} onChange={(v) => up("reviewLink", v)} placeholder="https://facebook.com/…/reviews" />
          <Field label={tr("আপনার ওয়েবসাইটের ডোমেইন (কমা দিয়ে আলাদা)", "Your website domains (comma separated)")} value={s.allowedDomains} onChange={(v) => up("allowedDomains", v)} placeholder="myshop.com, www.myshop.com" />
          <Pressable style={styles.link} onPress={() => router.push("/wa-templates")}>
            <Text style={{ flex: 1, color: colors.text, fontWeight: "600" }}>{tr("WhatsApp-এর তৈরি মেসেজ", "WhatsApp ready messages")}</Text>
            <Ionicons name="chevron-forward" size={18} color={colors.muted} />
          </Pressable>
          <Pressable style={styles.link} onPress={() => router.push("/account")}>
            <Text style={{ flex: 1, color: colors.text, fontWeight: "600" }}>{tr("পাসওয়ার্ড ও অ্যাকাউন্ট", "Password & account")}</Text>
            <Ionicons name="chevron-forward" size={18} color={colors.muted} />
          </Pressable>
        </Card>
      </ScrollView>
      {dirty ? (
        <View style={styles.saveBar}>
          <Button label={tr("পরিবর্তন সেভ করুন", "Save changes")} icon="checkmark" onPress={() => void save()} loading={busy} style={{ flex: 1 }} />
          <Button label={tr("বাদ", "Discard")} tone="soft" onPress={() => setS(saved)} style={{ width: 80 }} />
        </View>
      ) : null}
    </KeyboardAvoidingView>
  );
}

function Row({ title, sub, value, onChange }: { title: string; sub?: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <Pressable onPress={() => onChange(!value)} style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
      <View style={{ flex: 1 }}>
        <Text style={{ fontSize: 15.5, fontWeight: "700", color: colors.text }}>{title}</Text>
        {sub ? <Text style={styles.muted}>{sub}</Text> : null}
      </View>
      <Switch value={value} onValueChange={onChange} trackColor={{ true: colors.brand, false: colors.track }} thumbColor="#fff" />
    </Pressable>
  );
}

function Field({
  label,
  value,
  onChange,
  keyboard,
  placeholder,
  multiline,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  keyboard?: "numeric" | "phone-pad";
  placeholder?: string;
  multiline?: boolean;
}) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChange}
        keyboardType={keyboard}
        placeholder={placeholder}
        placeholderTextColor={colors.placeholder}
        multiline={multiline}
        autoCapitalize={placeholder?.startsWith("http") ? "none" : undefined}
        style={[styles.input, multiline ? { minHeight: 80, textAlignVertical: "top" } : null]}
      />
    </View>
  );
}

const styles = themed(() =>
  StyleSheet.create({
  helpBtn: { flexDirection: "row", alignItems: "center", gap: 4, borderWidth: 1, borderColor: colors.border, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5 },
  helpBox: { backgroundColor: colors.soft2, borderRadius: 14, padding: 12, gap: 6 },
  section: { fontSize: 17, fontWeight: "800", color: colors.text },
  label: { fontSize: 14, fontWeight: "700", color: colors.text },
  muted: { fontSize: 13.5, color: colors.muted },
  divider: { height: 1, backgroundColor: colors.divider },
  input: { borderWidth: 1, borderColor: colors.border, borderRadius: 14, padding: 12, fontSize: 15.5, color: colors.text, backgroundColor: colors.card },
  inputRow: { flexDirection: "row", alignItems: "center", gap: 8, borderWidth: 1, borderColor: colors.border, borderRadius: 14, paddingHorizontal: 12, backgroundColor: colors.card },
  link: { flexDirection: "row", alignItems: "center", gap: 8, borderTopWidth: 1, borderTopColor: colors.divider, paddingTop: 12 },
  saveBar: { position: "absolute", left: 0, right: 0, bottom: 0, flexDirection: "row", gap: 8, padding: 12, paddingBottom: 20, backgroundColor: colors.card, borderTopWidth: 1, borderTopColor: colors.border },
  }),
);
