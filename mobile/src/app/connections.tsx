import { useCallback, useState } from "react";
import { Alert, KeyboardAvoidingView, Linking, Pressable, RefreshControl, ScrollView, Share, StyleSheet, Switch, Text, TextInput, View } from "react-native";
import * as Clipboard from "expo-clipboard";
import * as WebBrowser from "expo-web-browser";
import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect } from "expo-router";
import { Badge, Button, Card } from "@/components/ui";
import { api, errorText, SITE } from "@/lib/api";
import { bn, taka, timeAgo } from "@/lib/format";
import { useSession } from "@/lib/session";
import { colors } from "@/lib/theme";

type Courier = {
  connected: boolean;
  balance: number | null;
  balanceError: string | null;
  webhookUrl: string;
  webhookToken: string | null;
  apiKeyHint: string | null;
  waiting: number;
  parcelSms: boolean;
  ndrSms: boolean;
  autoBook: boolean;
  smsReady: boolean;
};
type Page = { pageId: string; pageName: string; active: boolean; autoReply: boolean; autoReplyText: string | null; leadsCount: number; lastMessageAt: string | null; lastError: string | null };
type Messenger = { configured: boolean; pages: Page[]; defaultReply: string };

async function copy(text: string, what: string) {
  await Clipboard.setStringAsync(text);
  Alert.alert("কপি হয়েছে", what);
}

export default function Connections() {
  const { store, refresh } = useSession();
  const [courier, setCourier] = useState<Courier | null>(null);
  const [messenger, setMessenger] = useState<Messenger | null>(null);
  const [apiKey, setApiKey] = useState("");
  const [secret, setSecret] = useState("");
  const [busy, setBusy] = useState("");
  const [showKey, setShowKey] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    const [c, m] = await Promise.allSettled([
      api<Courier>("/api/dashboard/courier?balance=1"),
      api<Messenger>("/api/dashboard/messenger"),
    ]);
    if (c.status === "fulfilled") setCourier(c.value);
    if (m.status === "fulfilled") setMessenger(m.value);
    setRefreshing(false);
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
      void refresh();
    }, [load, refresh]),
  );

  async function connectCourier() {
    setBusy("courier");
    try {
      const next = await api<Courier>("/api/dashboard/courier", { body: { apiKey, secretKey: secret } });
      setCourier(next);
      setApiKey("");
      setSecret("");
      void refresh();
      Alert.alert("যুক্ত হয়েছে", "Steadfast অ্যাকাউন্ট যুক্ত হয়েছে। এখন অর্ডার থেকেই পার্সেল পাঠাতে পারবেন।");
    } catch (e) {
      Alert.alert("যুক্ত হয়নি", errorText(e));
    } finally {
      setBusy("");
    }
  }

  function disconnectCourier() {
    Alert.alert("Steadfast বিচ্ছিন্ন করবেন?", "আগের পার্সেলের তথ্য থাকবে, তবে নতুন পার্সেল পাঠানো যাবে না।", [
      { text: "না", style: "cancel" },
      {
        text: "বিচ্ছিন্ন করুন",
        style: "destructive",
        onPress: async () => {
          try {
            setCourier(await api<Courier>("/api/dashboard/courier", { body: { action: "disconnect" } }));
            void refresh();
          } catch (e) {
            Alert.alert("হয়নি", errorText(e));
          }
        },
      },
    ]);
  }

  async function pref(key: "parcelSms" | "ndrSms" | "autoBook", value: boolean) {
    setCourier((c) => (c ? { ...c, [key]: value } : c));
    try {
      await api("/api/dashboard/courier", { body: { action: "prefs", [key]: value } });
    } catch (e) {
      setCourier((c) => (c ? { ...c, [key]: !value } : c));
      Alert.alert("সেভ হয়নি", errorText(e));
    }
  }

  async function pageAction(page: Page, action: "activate" | "deactivate" | "remove") {
    try {
      const r = await api<{ pages: Page[] }>("/api/dashboard/messenger", { body: { action, pageId: page.pageId } });
      setMessenger((m) => (m ? { ...m, pages: r.pages } : m));
    } catch (e) {
      Alert.alert("হয়নি", errorText(e));
    }
  }

  async function connectFacebook() {
    // Facebook doesn't allow its login inside an app's own web view, so this opens the phone's browser.
    await WebBrowser.openBrowserAsync(`${SITE}/api/dashboard/messenger/connect`);
    void load();
  }

  if (!store) return null;
  const orderLink = `${SITE}/order/${store.slug}`;
  const pluginOn = Boolean(store.wooOrders);

  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }} keyboardVerticalOffset={90}>
      <ScrollView
        style={{ flex: 1, backgroundColor: colors.bg }}
        contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 40 }}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); void load(); }} />}
      >
        {/* Courier */}
        <Card style={{ gap: 10 }}>
          <Header icon="cube" color={colors.brand} title="Steadfast কুরিয়ার" on={courier?.connected} />
          {courier?.connected ? (
            <>
              <Text style={styles.muted}>
                API key {courier.apiKeyHint ?? ""}
                {courier.balance !== null ? ` · ব্যালান্স ${taka(courier.balance)}` : ""}
              </Text>
              {courier.waiting > 0 ? (
                <Pressable onPress={() => router.push({ pathname: "/leads", params: { call: "confirmed" } })} style={styles.notice}>
                  <Ionicons name="time" size={18} color={colors.amber} />
                  <Text style={{ flex: 1, color: colors.amber, fontWeight: "700" }}>{bn(courier.waiting)}টি কনফার্ম অর্ডার এখনো কুরিয়ারে যায়নি</Text>
                  <Ionicons name="chevron-forward" size={16} color={colors.amber} />
                </Pressable>
              ) : null}
              <Toggle title="কল কনফার্ম হলেই পার্সেল বুক" sub="'কনফার্ম' চাপলে নিজে থেকে Steadfast-এ যাবে" value={courier.autoBook} onChange={(v) => void pref("autoBook", v)} />
              <Toggle title="কাস্টমারকে পার্সেলের SMS" sub="পাঠানো হলে ট্র্যাকিং লিংকসহ SMS" value={courier.parcelSms} onChange={(v) => void pref("parcelSms", v)} />
              <Toggle title="ডেলিভারি সমস্যায় SMS" sub="হোল্ড বা ফেরত আসার সময় কাস্টমারকে জানাবে" value={courier.ndrSms} onChange={(v) => void pref("ndrSms", v)} />
              {(courier.parcelSms || courier.ndrSms) && !courier.smsReady ? <Text style={styles.warn}>SMS যেতে হলে সেটিংসে SMS গেটওয়ে যুক্ত করুন।</Text> : null}
              <View style={styles.divider} />
              <Text style={styles.label}>ডেলিভারি আপডেট নিজে থেকে পেতে</Text>
              <Text style={styles.muted}>Steadfast প্যানেল → Settings → Webhook-এ এই দুটো বসান:</Text>
              <CopyRow label="Callback URL" value={courier.webhookUrl} />
              {courier.webhookToken ? <CopyRow label="Auth token" value={courier.webhookToken} secret /> : null}
              <Button label="বিচ্ছিন্ন করুন" tone="soft" small onPress={disconnectCourier} />
            </>
          ) : (
            <>
              <Text style={styles.muted}>Steadfast প্যানেল → API-তে গিয়ে API key আর Secret key কপি করে এখানে দিন।</Text>
              <View style={styles.inputRow}>
                <TextInput value={apiKey} onChangeText={setApiKey} placeholder="API key" placeholderTextColor="#94a3b8" autoCapitalize="none" autoCorrect={false} style={styles.inputFlex} />
              </View>
              <View style={styles.inputRow}>
                <TextInput
                  value={secret}
                  onChangeText={setSecret}
                  placeholder="Secret key"
                  placeholderTextColor="#94a3b8"
                  autoCapitalize="none"
                  autoCorrect={false}
                  secureTextEntry={!showKey}
                  style={styles.inputFlex}
                />
                <Pressable onPress={() => setShowKey(!showKey)} hitSlop={8}>
                  <Ionicons name={showKey ? "eye-off" : "eye"} size={20} color={colors.muted} />
                </Pressable>
              </View>
              <Button label="Steadfast যুক্ত করুন" icon="link" onPress={connectCourier} loading={busy === "courier"} disabled={!apiKey.trim() || !secret.trim()} />
            </>
          )}
        </Card>

        {/* Facebook */}
        <Card style={{ gap: 10 }}>
          <Header icon="logo-facebook" color="#0866FF" title="Facebook পেজ" on={Boolean(messenger?.pages.some((p) => p.active))} />
          <Text style={styles.label}>১-পেজ অর্ডার লিংক</Text>
          <Text style={styles.muted}>পেজের পোস্ট, কমেন্ট বা ইনবক্সে এই লিংক দিন। কাস্টমার নিজেই নাম-ঠিকানা দিয়ে অর্ডার করবে, সাথে ঝুঁকিও চেক হবে।</Text>
          <Text style={styles.code} selectable>{orderLink}</Text>
          <View style={{ flexDirection: "row", gap: 8 }}>
            <Button label="কপি" icon="copy-outline" tone="outline" small onPress={() => void copy(orderLink, "অর্ডার লিংক")} style={{ flex: 1 }} />
            <Button label="শেয়ার" icon="share-social" small onPress={() => void Share.share({ message: `অর্ডার করতে এই লিংকে যান: ${orderLink}` })} style={{ flex: 1 }} />
          </View>
          <View style={styles.divider} />
          <Text style={styles.label}>Messenger থেকে নিজে থেকে লিড</Text>
          {messenger?.pages.length ? (
            messenger.pages.map((p) => (
              <View key={p.pageId} style={styles.page}>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontWeight: "700", color: colors.text, fontSize: 15 }}>{p.pageName}</Text>
                  <Text style={styles.muted}>
                    {bn(p.leadsCount)}টি লিড{p.lastMessageAt ? ` · শেষ মেসেজ ${timeAgo(p.lastMessageAt)}` : ""}
                  </Text>
                  {p.lastError ? <Text style={{ color: colors.red, fontSize: 13 }}>{p.lastError}</Text> : null}
                </View>
                <Switch
                  value={p.active}
                  onValueChange={(v) => void pageAction(p, v ? "activate" : "deactivate")}
                  trackColor={{ true: colors.brand, false: "#cbd5e1" }}
                  thumbColor="#fff"
                />
              </View>
            ))
          ) : (
            <Text style={styles.muted}>পেজ যুক্ত করলে ইনবক্সে কেউ নম্বর দিলেই লিড হিসেবে সেভ হবে, আর কাস্টমার একটা ধন্যবাদ মেসেজ পাবে।</Text>
          )}
          {messenger && !messenger.configured ? (
            <Text style={styles.warn}>Messenger সংযোগ এখনো চালু হয়নি (শীঘ্রই)।</Text>
          ) : (
            <Button label={messenger?.pages.length ? "আরেকটা পেজ যুক্ত করুন" : "Facebook পেজ যুক্ত করুন"} icon="logo-facebook" tone="outline" onPress={() => void connectFacebook()} />
          )}
          <Text style={styles.small}>Facebook-এর লগইন ব্রাউজারে খুলবে। সেখানে SalesRescue-এ লগইন করা না থাকলে আগে লগইন করতে হবে।</Text>
        </Card>

        {/* Website */}
        <Card style={{ gap: 10 }}>
          <Header icon="globe" color={colors.amber} title="ওয়েবসাইট" on={pluginOn} />
          <Text style={styles.label}>WooCommerce প্লাগইন</Text>
          <Text style={styles.muted}>
            {pluginOn
              ? "প্লাগইন যুক্ত আছে। অসম্পূর্ণ চেকআউট আর অর্ডার নিজে থেকে আসছে।"
              : "WordPress → Plugins → Add New → Upload করে প্লাগইন বসান, তারপর নিচের key দিন।"}
          </Text>
          <CopyRow label="আপনার API key" value={store.apiKey ?? ""} secret />
          {!pluginOn ? (
            <Button label="প্লাগইন ডাউনলোড লিংক কপি" icon="download" tone="outline" small onPress={() => void copy(`${SITE}/downloads/salesrescue-for-woocommerce.zip`, "প্লাগইনের লিংক, কম্পিউটারে খুলুন")} />
          ) : null}
          <Pressable
            style={styles.link}
            onPress={() => router.push({ pathname: "/web", params: { path: "/dashboard?tab=connections", title: "ওয়েবসাইট সংযোগ" } })}
          >
            <Text style={{ flex: 1, color: colors.text, fontWeight: "600" }}>Shopify, নিজের ওয়েবসাইট (স্ক্রিপ্ট), Webhook</Text>
            <Ionicons name="chevron-forward" size={18} color={colors.muted} />
          </Pressable>
          <Text style={styles.small}>ওয়েবসাইটে কোড বসানোর কাজ কম্পিউটারে করা সহজ।</Text>
        </Card>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function Header({ icon, color, title, on }: { icon: React.ComponentProps<typeof Ionicons>["name"]; color: string; title: string; on?: boolean }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
      <View style={[styles.iconBox, { backgroundColor: color + "1A" }]}>
        <Ionicons name={icon} size={20} color={color} />
      </View>
      <Text style={{ flex: 1, fontSize: 17, fontWeight: "800", color: colors.text }}>{title}</Text>
      <Badge label={on ? "যুক্ত" : "যুক্ত নয়"} tone={on ? "green" : "gray"} />
    </View>
  );
}

function Toggle({ title, sub, value, onChange }: { title: string; sub: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <Pressable onPress={() => onChange(!value)} style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
      <View style={{ flex: 1 }}>
        <Text style={{ fontSize: 15, fontWeight: "700", color: colors.text }}>{title}</Text>
        <Text style={styles.muted}>{sub}</Text>
      </View>
      <Switch value={value} onValueChange={onChange} trackColor={{ true: colors.brand, false: "#cbd5e1" }} thumbColor="#fff" />
    </Pressable>
  );
}

function CopyRow({ label, value, secret }: { label: string; value: string; secret?: boolean }) {
  const [show, setShow] = useState(!secret);
  const shown = show ? value : value.slice(0, 4) + "•".repeat(Math.max(0, Math.min(16, value.length - 8))) + value.slice(-4);
  return (
    <View style={{ gap: 4 }}>
      <Text style={styles.small}>{label}</Text>
      <View style={styles.copyRow}>
        <Text style={{ flex: 1, fontSize: 13.5, color: colors.text }} numberOfLines={2}>
          {shown}
        </Text>
        {secret ? (
          <Pressable onPress={() => setShow(!show)} hitSlop={8}>
            <Ionicons name={show ? "eye-off" : "eye"} size={18} color={colors.muted} />
          </Pressable>
        ) : null}
        <Pressable onPress={() => void copy(value, label)} hitSlop={8}>
          <Ionicons name="copy-outline" size={18} color={colors.brand} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  label: { fontSize: 14.5, fontWeight: "700", color: colors.text },
  muted: { fontSize: 13.5, color: colors.muted },
  small: { fontSize: 12.5, color: colors.muted },
  warn: { fontSize: 13.5, color: colors.amber, backgroundColor: colors.amberSoft, borderRadius: 12, padding: 10 },
  divider: { height: 1, backgroundColor: "#eef2f1" },
  notice: { flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: colors.amberSoft, borderRadius: 12, padding: 10 },
  iconBox: { width: 38, height: 38, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  inputRow: { flexDirection: "row", alignItems: "center", gap: 8, borderWidth: 1, borderColor: colors.border, borderRadius: 14, paddingHorizontal: 12, backgroundColor: "#fff" },
  inputFlex: { flex: 1, fontSize: 15, color: colors.text, paddingVertical: 12 },
  code: { backgroundColor: "#f8faf9", borderRadius: 12, padding: 10, fontSize: 13.5, color: colors.text },
  copyRow: { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: "#f8faf9", borderRadius: 12, padding: 10 },
  page: { flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: "#f8faf9", borderRadius: 12, padding: 10 },
  link: { flexDirection: "row", alignItems: "center", gap: 8, borderTopWidth: 1, borderTopColor: "#eef2f1", paddingTop: 12 },
});
