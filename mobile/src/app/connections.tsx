import { useCallback, useState } from "react";
import { Alert, KeyboardAvoidingView, Linking, Pressable, RefreshControl, ScrollView, Share, StyleSheet, Switch, Text, TextInput, View } from "react-native";
import * as Clipboard from "expo-clipboard";
import * as WebBrowser from "expo-web-browser";
import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect } from "expo-router";
import { Badge, Button, Card, Chip } from "@/components/ui";
import { api, errorText, serverText, SITE } from "@/lib/api";
import { bn, taka, timeAgo } from "@/lib/format";
import { useSession } from "@/lib/session";
import { colors, themed } from "@/lib/theme";
import { tr } from "@/lib/prefs";

type Courier = {
  connected: boolean;
  balance: number | null;
  balanceError: string | null;
  webhookUrl: string;
  webhookToken: string | null;
  apiKeyHint: string | null;
  provider: string | null;
  usernameHint?: string | null;
  pathaoStores?: { id: number; name: string; address: string; active: boolean }[] | null;
  pathaoStoreId?: number | null;
  pathaoStoresError?: string | null;
  stores?: { id: string; name: string; address: string; active: boolean }[] | null;
  storeId?: string | null;
  storesError?: string | null;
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
  Alert.alert(tr("কপি হয়েছে", "Copied"), what);
}

function courierName(provider: string | null | undefined): string {
  return provider === "pathao" ? "Pathao" : provider === "carrybee" ? "Carrybee" : "Steadfast";
}

export default function Connections() {
  const { store, refresh } = useSession();
  const [courier, setCourier] = useState<Courier | null>(null);
  const [messenger, setMessenger] = useState<Messenger | null>(null);
  const [apiKey, setApiKey] = useState("");
  const [secret, setSecret] = useState("");
  const [choice, setChoice] = useState<"steadfast" | "pathao" | "carrybee">("steadfast");
  const [cContext, setCContext] = useState("");
  const [clientId, setClientId] = useState("");
  const [clientSecret, setClientSecret] = useState("");
  const [pUser, setPUser] = useState("");
  const [pPass, setPPass] = useState("");
  const [busy, setBusy] = useState("");
  const [showKey, setShowKey] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [platforms, setPlatforms] = useState<PlatformId[]>(() => initialPlatforms(store));
  const [savingPlat, setSavingPlat] = useState(false);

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
      const body =
        choice === "pathao"
          ? { action: "pathao", clientId: clientId.trim(), clientSecret: clientSecret.trim(), username: pUser.trim(), password: pPass }
          : choice === "carrybee"
            ? { action: "carrybee", clientId: clientId.trim(), clientSecret: clientSecret.trim(), clientContext: cContext.trim() }
            : { apiKey, secretKey: secret };
      const next = await api<Courier>("/api/dashboard/courier", { body });
      setCourier(next);
      setApiKey("");
      setSecret("");
      setClientId("");
      setClientSecret("");
      setPPass("");
      setCContext("");
      void refresh();
      const c = courierName(choice);
      Alert.alert(tr("যুক্ত হয়েছে", "Connected"), tr(`${c} অ্যাকাউন্ট যুক্ত হয়েছে। এখন অর্ডার থেকেই পার্সেল পাঠাতে পারবেন।`, `${c} is connected. You can now send parcels right from an order.`));
    } catch (e) {
      Alert.alert(tr("যুক্ত হয়নি", "Not connected"), errorText(e));
    } finally {
      setBusy("");
    }
  }

  function disconnectCourier() {
    const c = courierName(courier?.provider);
    Alert.alert(tr(`${c} বিচ্ছিন্ন করবেন?`, `Disconnect ${c}?`), tr("আগের পার্সেলের তথ্য থাকবে, তবে নতুন পার্সেল পাঠানো যাবে না।", "Past parcel data stays, but new parcels can't be sent."), [
      { text: tr("না", "No"), style: "cancel" },
      {
        text: tr("বিচ্ছিন্ন করুন", "Disconnect"),
        style: "destructive",
        onPress: async () => {
          try {
            setCourier(await api<Courier>("/api/dashboard/courier", { body: { action: "disconnect" } }));
            void refresh();
          } catch (e) {
            Alert.alert(tr("হয়নি", "Failed"), errorText(e));
          }
        },
      },
    ]);
  }

  async function chooseStore(id: string) {
    setBusy("store");
    try {
      setCourier(await api<Courier>("/api/dashboard/courier", { body: { action: "pickup-store", storeId: id } }));
    } catch (e) {
      Alert.alert(tr("হয়নি", "Failed"), errorText(e));
    } finally {
      setBusy("");
    }
  }

  async function pref(key: "parcelSms" | "ndrSms" | "autoBook", value: boolean) {
    setCourier((c) => (c ? { ...c, [key]: value } : c));
    try {
      await api("/api/dashboard/courier", { body: { action: "prefs", [key]: value } });
    } catch (e) {
      setCourier((c) => (c ? { ...c, [key]: !value } : c));
      Alert.alert(tr("সেভ হয়নি", "Not saved"), errorText(e));
    }
  }

  async function pageAction(page: Page, action: "activate" | "deactivate" | "remove") {
    try {
      const r = await api<{ pages: Page[] }>("/api/dashboard/messenger", { body: { action, pageId: page.pageId } });
      setMessenger((m) => (m ? { ...m, pages: r.pages } : m));
    } catch (e) {
      Alert.alert(tr("হয়নি", "Failed"), errorText(e));
    }
  }

  async function connectFacebook() {
    // Facebook doesn't allow its login inside an app's own web view, so this opens the phone's browser.
    // ?app=1 makes the server send the shop back here (salesrescue://connections) instead of the web panel.
    const r = await WebBrowser.openAuthSessionAsync(`${SITE}/api/dashboard/messenger/connect?app=1`, "salesrescue://connections");
    void load();
    if (r.type === "success") {
      const result = /messenger=([a-z]+)/.exec(r.url)?.[1] ?? "";
      if (result === "connected") Alert.alert(tr("যুক্ত হয়েছে", "Connected"), tr("Facebook পেজ যুক্ত হয়েছে। Messenger-এর অর্ডার এখন নিজে থেকে লিডে আসবে।", "Your Facebook page is connected. Messenger orders now become leads by themselves."));
      else if (result === "choose") Alert.alert(tr("পেজ বাছাই করুন", "Pick a page"), tr("নিচের তালিকা থেকে যে পেজটা চালু রাখতে চান সেটা চালু করুন।", "Turn on the page you want from the list below."));
      else if (result && result !== "cancelled") Alert.alert(tr("যুক্ত হয়নি", "Not connected"), tr("আবার চেষ্টা করুন। না হলে সাপোর্টে জানান।", "Please try again, or tell support."));
    }
  }

  async function togglePlatform(id: PlatformId) {
    const on = platforms.includes(id);
    if (on && platforms.length === 1) {
      Alert.alert(tr("অন্তত একটা থাকতে হবে", "Keep at least one"), tr("কোথায় বিক্রি করেন, তার অন্তত একটা বাছাই থাকতে হবে।", "At least one place you sell must stay ticked."));
      return;
    }
    const next = PLATFORMS.map((p) => p.id).filter((p) => (p === id ? !on : platforms.includes(p)));
    const before = platforms;
    setPlatforms(next);
    setSavingPlat(true);
    try {
      await api("/api/dashboard/settings", { method: "PATCH", body: { platforms: next } });
      void refresh();
    } catch (e) {
      setPlatforms(before);
      Alert.alert(tr("সেভ হয়নি", "Not saved"), errorText(e));
    } finally {
      setSavingPlat(false);
    }
  }

  if (!store) return null;
  const orderLink = `${SITE}/order/${store.slug}`;
  const apiKeyValue = store.apiKey ?? "";
  const snippet = `<script src="${SITE}/api/snippet/${apiKeyValue}" defer></script>`;
  const webhook = `${SITE}/api/webhook/order-complete`;
  const hookUrl = `${webhook}?key=${apiKeyValue}`;
  const has = (id: PlatformId) => platforms.includes(id);
  const devText = developerText({ platforms, storeName: store.name, snippet, webhook, hookUrl, apiKey: apiKeyValue });
  const pluginOn = Boolean(store.wooOrders);

  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }} keyboardVerticalOffset={90}>
      <ScrollView
        style={{ flex: 1, backgroundColor: colors.bg }}
        contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 40 }}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); void load(); }} />}
      >
        {/* Where do you sell? */}
        <Card style={{ gap: 10 }}>
          <Text style={{ fontSize: 17, fontWeight: "800", color: colors.text }}>{tr("আপনি কোথায় বিক্রি করেন?", "Where do you sell?")}</Text>
          <Text style={styles.muted}>{tr("যেগুলোতে বিক্রি করেন সবগুলোতে টিক দিন। নিচে শুধু সেগুলোর সেটআপ দেখাবে।", "Tick every place you sell. Only their setup is shown below.")}</Text>
          {PLATFORMS.map((p) => {
            const on = has(p.id);
            return (
              <Pressable key={p.id} disabled={savingPlat} onPress={() => void togglePlatform(p.id)} style={[styles.platform, on && { borderColor: colors.brand, backgroundColor: colors.brandSoft }]}>
                <View style={[styles.iconBox, { backgroundColor: p.color + "1A" }]}>
                  <Ionicons name={p.icon} size={20} color={p.color} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 15, fontWeight: "700", color: colors.text }}>{p.label}</Text>
                  <Text style={styles.small}>{p.hint}</Text>
                </View>
                <Ionicons name={on ? "checkbox" : "square-outline"} size={24} color={on ? colors.brand : colors.placeholder} />
              </Pressable>
            );
          })}
        </Card>

        {/* Courier */}
        <Card style={{ gap: 10 }}>
          <Header
            icon="cube"
            color={colors.brand}
            title={courier?.connected ? tr(`${courierName(courier.provider)} কুরিয়ার`, `${courierName(courier.provider)} courier`) : tr("কুরিয়ার বুকিং", "Courier booking")}
            on={courier?.connected}
          />
          {courier?.connected ? (
            <>
              <Text style={styles.muted}>
                {courier.provider === "steadfast" ? `API key ${courier.apiKeyHint ?? ""}` : (courier.usernameHint ?? "")}
                {courier.balance !== null ? ` · ${tr("ব্যালান্স", "Balance")} ${taka(courier.balance)}` : ""}
              </Text>
              {(courier.stores ?? []).filter((x) => x.active).length > 1 ? (
                <>
                  <Text style={styles.label}>{tr("কোন স্টোর থেকে পার্সেল যাবে", "Pickup store for parcels")}</Text>
                  <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                    {(courier.stores ?? [])
                      .filter((x) => x.active)
                      .map((x) => (
                        <Chip key={x.id} label={x.name} active={courier.storeId === x.id} onPress={() => void chooseStore(x.id)} />
                      ))}
                  </View>
                </>
              ) : null}
              {courier.storesError ?? courier.pathaoStoresError ? <Text style={styles.warn}>{errorText(new Error(String(courier.storesError ?? courier.pathaoStoresError)))}</Text> : null}
              {courier.waiting > 0 ? (
                <Pressable onPress={() => router.push("/parcels")} style={styles.notice}>
                  <Ionicons name="time" size={18} color={colors.amber} />
                  <Text style={{ flex: 1, color: colors.amber, fontWeight: "700" }}>{tr(`${bn(courier.waiting)}টি কনফার্ম অর্ডার এখনো কুরিয়ারে যায়নি`, `${courier.waiting} confirmed orders not sent to the courier yet`)}</Text>
                  <Ionicons name="chevron-forward" size={16} color={colors.amber} />
                </Pressable>
              ) : null}
              <Toggle title={tr("কল কনফার্ম হলেই পার্সেল বুক", "Book parcel when the call is confirmed")} sub={tr("'কনফার্ম' চাপলে নিজে থেকে কুরিয়ারে যাবে", "Tapping 'Confirmed' sends it to the courier by itself")} value={courier.autoBook} onChange={(v) => void pref("autoBook", v)} />
              <Toggle title={tr("কাস্টমারকে পার্সেলের SMS", "Parcel SMS to customer")} sub={tr("পাঠানো হলে ট্র্যাকিং লিংকসহ SMS", "SMS with tracking link when sent")} value={courier.parcelSms} onChange={(v) => void pref("parcelSms", v)} />
              <Toggle title={tr("ডেলিভারি সমস্যায় SMS", "SMS on delivery problems")} sub={tr("হোল্ড বা ফেরত আসার সময় কাস্টমারকে জানাবে", "Tells the customer when it's on hold or coming back")} value={courier.ndrSms} onChange={(v) => void pref("ndrSms", v)} />
              {(courier.parcelSms || courier.ndrSms) && !courier.smsReady ? <Text style={styles.warn}>{tr("SMS যেতে হলে সেটিংসে SMS গেটওয়ে যুক্ত করুন।", "Add an SMS gateway in Settings for SMS to go.")}</Text> : null}
              <View style={styles.divider} />
              <Text style={styles.label}>{tr("ডেলিভারি আপডেট নিজে থেকে পেতে", "To get delivery updates by themselves")}</Text>
              <Text style={styles.muted}>
                {courier.provider === "carrybee"
                  ? tr("Carrybee প্যানেল → Settings → Webhook-এ এই দুটো বসান। Save করলে Carrybee একবার যাচাই করে চালু করবে:", "Put these two in Carrybee panel → Settings → Webhook. On Save, Carrybee checks it once and turns it on:")
                  : courier.provider === "pathao"
                  ? tr("Pathao প্যানেল → Developer's API → Webhook Integration-এ এই দুটো বসান, সব ইভেন্ট চালু রাখুন:", "Put these two in Pathao panel → Developer's API → Webhook Integration, with all events on:")
                  : tr("Steadfast প্যানেল → Settings → Webhook-এ এই দুটো বসান:", "Put these two in Steadfast panel → Settings → Webhook:")}
              </Text>
              <CopyRow label="Callback URL" value={courier.webhookUrl} />
              {courier.webhookToken ? <CopyRow label={courier.provider === "steadfast" ? "Auth token" : "Secret"} value={courier.webhookToken} secret /> : null}
              <Button label={tr("বিচ্ছিন্ন করুন", "Disconnect")} tone="soft" small onPress={disconnectCourier} />
            </>
          ) : (
            <>
              <View style={{ flexDirection: "row", gap: 8 }}>
                <Chip label="Steadfast" active={choice === "steadfast"} onPress={() => setChoice("steadfast")} />
                <Chip label="Pathao" active={choice === "pathao"} onPress={() => setChoice("pathao")} />
                <Chip label="Carrybee" active={choice === "carrybee"} onPress={() => setChoice("carrybee")} />
              </View>
              {choice === "carrybee" ? (
                <>
                  <Text style={styles.muted}>
                    {tr(
                      "merchant.carrybee.com-এ সেটিংস বা Developer API থেকে Client ID, Client Secret আর Client Context দিন। না পেলে Carrybee সাপোর্টকে API চালু করতে বলুন।",
                      "From merchant.carrybee.com → Settings or Developer API, enter the Client ID, Client Secret and Client Context. If missing, ask Carrybee support to turn on API access.",
                    )}
                  </Text>
                  <View style={styles.inputRow}>
                    <TextInput value={clientId} onChangeText={setClientId} placeholder="Client ID" placeholderTextColor={colors.placeholder} autoCapitalize="none" autoCorrect={false} style={styles.inputFlex} />
                  </View>
                  <View style={styles.inputRow}>
                    <TextInput value={clientSecret} onChangeText={setClientSecret} placeholder="Client Secret" placeholderTextColor={colors.placeholder} autoCapitalize="none" autoCorrect={false} secureTextEntry={!showKey} style={styles.inputFlex} />
                  </View>
                  <View style={styles.inputRow}>
                    <TextInput value={cContext} onChangeText={setCContext} placeholder="Client Context" placeholderTextColor={colors.placeholder} autoCapitalize="none" autoCorrect={false} secureTextEntry={!showKey} style={styles.inputFlex} />
                    <Pressable onPress={() => setShowKey(!showKey)} hitSlop={8}>
                      <Ionicons name={showKey ? "eye-off" : "eye"} size={20} color={colors.muted} />
                    </Pressable>
                  </View>
                  <Button label={tr("Carrybee যুক্ত করুন", "Connect Carrybee")} icon="link" onPress={connectCourier} loading={busy === "courier"} disabled={!clientId.trim() || !clientSecret.trim() || !cContext.trim()} />
                </>
              ) : choice === "pathao" ? (
                <>
                  <Text style={styles.muted}>
                    {tr(
                      "merchant.pathao.com → Developer's API → Merchant API Credentials থেকে Client ID আর Client Secret দিন, সাথে Pathao-তে লগইনের ইমেইল আর পাসওয়ার্ড।",
                      "From merchant.pathao.com → Developer's API → Merchant API Credentials, enter the Client ID and Client Secret, plus your Pathao login email and password.",
                    )}
                  </Text>
                  <View style={styles.inputRow}>
                    <TextInput value={clientId} onChangeText={setClientId} placeholder="Client ID" placeholderTextColor={colors.placeholder} autoCapitalize="none" autoCorrect={false} style={styles.inputFlex} />
                  </View>
                  <View style={styles.inputRow}>
                    <TextInput value={clientSecret} onChangeText={setClientSecret} placeholder="Client Secret" placeholderTextColor={colors.placeholder} autoCapitalize="none" autoCorrect={false} secureTextEntry={!showKey} style={styles.inputFlex} />
                  </View>
                  <View style={styles.inputRow}>
                    <TextInput value={pUser} onChangeText={setPUser} placeholder={tr("Pathao লগইন ইমেইল", "Pathao login email")} placeholderTextColor={colors.placeholder} autoCapitalize="none" autoCorrect={false} keyboardType="email-address" style={styles.inputFlex} />
                  </View>
                  <View style={styles.inputRow}>
                    <TextInput value={pPass} onChangeText={setPPass} placeholder={tr("Pathao পাসওয়ার্ড", "Pathao password")} placeholderTextColor={colors.placeholder} autoCapitalize="none" autoCorrect={false} secureTextEntry={!showKey} style={styles.inputFlex} />
                    <Pressable onPress={() => setShowKey(!showKey)} hitSlop={8}>
                      <Ionicons name={showKey ? "eye-off" : "eye"} size={20} color={colors.muted} />
                    </Pressable>
                  </View>
                  <Button label={tr("Pathao যুক্ত করুন", "Connect Pathao")} icon="link" onPress={connectCourier} loading={busy === "courier"} disabled={!clientId.trim() || !clientSecret.trim() || !pUser.trim() || !pPass} />
                </>
              ) : (
              <>
              <Text style={styles.muted}>{tr("Steadfast প্যানেল → API-তে গিয়ে API key আর Secret key কপি করে এখানে দিন।", "In Steadfast panel → API, copy the API key and Secret key and put them here.")}</Text>
              <View style={styles.inputRow}>
                <TextInput value={apiKey} onChangeText={setApiKey} placeholder="API key" placeholderTextColor={colors.placeholder} autoCapitalize="none" autoCorrect={false} style={styles.inputFlex} />
              </View>
              <View style={styles.inputRow}>
                <TextInput
                  value={secret}
                  onChangeText={setSecret}
                  placeholder="Secret key"
                  placeholderTextColor={colors.placeholder}
                  autoCapitalize="none"
                  autoCorrect={false}
                  secureTextEntry={!showKey}
                  style={styles.inputFlex}
                />
                <Pressable onPress={() => setShowKey(!showKey)} hitSlop={8}>
                  <Ionicons name={showKey ? "eye-off" : "eye"} size={20} color={colors.muted} />
                </Pressable>
              </View>
              <Button label={tr("Steadfast যুক্ত করুন", "Connect Steadfast")} icon="link" onPress={connectCourier} loading={busy === "courier"} disabled={!apiKey.trim() || !secret.trim()} />
              </>
              )}
            </>
          )}
        </Card>

        {/* Facebook */}
        {has("facebook") ? (
        <Card style={{ gap: 10 }}>
          <Header icon="logo-facebook" color="#0866FF" title={tr("Facebook পেজ", "Facebook page")} on={Boolean(messenger?.pages.some((p) => p.active))} />
          <Text style={styles.label}>{tr("১-পেজ অর্ডার লিংক", "1-page order link")}</Text>
          <Text style={styles.muted}>{tr("পেজের পোস্ট, কমেন্ট বা ইনবক্সে এই লিংক দিন। কাস্টমার নিজেই নাম-ঠিকানা দিয়ে অর্ডার করবে, সাথে ঝুঁকিও চেক হবে।", "Share this link in posts, comments or the inbox. Customers order with their own name and address, and the risk is checked too.")}</Text>
          <Text style={styles.code} selectable>{orderLink}</Text>
          <View style={{ flexDirection: "row", gap: 8 }}>
            <Button label={tr("কপি", "Copy")} icon="copy-outline" tone="outline" small onPress={() => void copy(orderLink, tr("অর্ডার লিংক", "Order link"))} style={{ flex: 1 }} />
            <Button label={tr("শেয়ার", "Share")} icon="share-social" small onPress={() => void Share.share({ message: tr(`অর্ডার করতে এই লিংকে যান: ${orderLink}`, `Order here: ${orderLink}`) })} style={{ flex: 1 }} />
          </View>
          <View style={styles.divider} />
          <Text style={styles.label}>{tr("Messenger থেকে নিজে থেকে লিড", "Leads from Messenger by themselves")}</Text>
          {messenger?.pages.length ? (
            messenger.pages.map((p) => (
              <View key={p.pageId} style={styles.page}>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontWeight: "700", color: colors.text, fontSize: 15 }}>{p.pageName}</Text>
                  <Text style={styles.muted}>
                    {tr(`${bn(p.leadsCount)}টি লিড`, `${p.leadsCount} leads`)}
                    {p.lastMessageAt ? tr(` · শেষ মেসেজ ${timeAgo(p.lastMessageAt)}`, ` · last message ${timeAgo(p.lastMessageAt)}`) : ""}
                  </Text>
                  {p.lastError ? <Text style={{ color: colors.red, fontSize: 13 }}>{serverText(p.lastError)}</Text> : null}
                </View>
                <Switch
                  value={p.active}
                  onValueChange={(v) => void pageAction(p, v ? "activate" : "deactivate")}
                  trackColor={{ true: colors.brand, false: colors.track }}
                  thumbColor="#fff"
                />
              </View>
            ))
          ) : (
            <Text style={styles.muted}>{tr("পেজ যুক্ত করলে ইনবক্সে কেউ নম্বর দিলেই লিড হিসেবে সেভ হবে, আর কাস্টমার একটা ধন্যবাদ মেসেজ পাবে।", "Once a page is connected, anyone who sends a number in the inbox is saved as a lead and gets a thank-you message.")}</Text>
          )}
          {messenger && !messenger.configured ? (
            <Text style={styles.warn}>{tr("Messenger সংযোগ এখনো চালু হয়নি (শীঘ্রই)।", "Messenger connection isn't on yet (coming soon).")}</Text>
          ) : (
            <Button label={messenger?.pages.length ? tr("আরেকটা পেজ যুক্ত করুন", "Add another page") : tr("Facebook পেজ যুক্ত করুন", "Connect a Facebook page")} icon="logo-facebook" tone="outline" onPress={() => void connectFacebook()} />
          )}
          <Text style={styles.small}>{tr("Facebook-এর লগইন ব্রাউজারে খুলবে। সেখানে SalesRescue-এ লগইন করা না থাকলে আগে লগইন করতে হবে।", "Facebook login opens in the browser. If you're not logged in to SalesRescue there, log in first.")}</Text>
        </Card>
        ) : null}

        {/* WooCommerce */}
        {has("woocommerce") ? (
          <Card style={{ gap: 10 }}>
            <Header icon="logo-wordpress" color="#7F54B3" title="WooCommerce" on={pluginOn} />
            <Text style={styles.muted}>
              {pluginOn
                ? tr("প্লাগইন যুক্ত আছে। অসম্পূর্ণ চেকআউট আর অর্ডার নিজে থেকে আসছে।", "The plugin is connected. Incomplete checkouts and orders arrive by themselves.")
                : tr("WordPress → Plugins → Add New-এ \"SalesRescue\" লিখে খুঁজুন, Install Now → Activate চাপুন। তারপর WooCommerce → SalesRescue-এ নিচের key দিয়ে Save চাপুন।", "In WordPress go to Plugins → Add New, search \"SalesRescue\" and click Install Now → Activate. Then paste the key below in WooCommerce → SalesRescue and click Save.")}
            </Text>
            <CopyRow label={tr("আপনার API key", "Your API key")} value={apiKeyValue} secret />
            {!pluginOn ? (
              <Button label={tr("wordpress.org-এ প্লাগইন দেখুন", "See the plugin on wordpress.org")} icon="open-outline" tone="outline" small onPress={() => void Linking.openURL("https://wordpress.org/plugins/salesrescue-for-woocommerce/")} />
            ) : null}
          </Card>
        ) : null}

        {/* Shopify */}
        {has("shopify") ? (
          <Card style={{ gap: 10 }}>
            <Header icon="bag-handle" color="#5E8E3E" title="Shopify" />
            <Text style={styles.label}>{tr("ধাপ ১: থিমে স্ক্রিপ্ট বসান", "Step 1: Add the script to your theme")}</Text>
            <Text style={styles.muted}>{tr("প্রোডাক্ট পেজের COD অর্ডার ফর্মে নম্বর দিলেই অসম্পূর্ণ লিড সেভ হবে।", "A number typed into a COD order form on your product page is saved as an incomplete lead.")}</Text>
            <Steps lines={[
              "Shopify admin → Online Store → Themes → ⋯ → Edit code",
              tr("layout/theme.liquid ফাইলটা খুলুন", "Open layout/theme.liquid"),
              tr("নিচের লাইনটা </head>-এর ঠিক উপরে বসিয়ে Save করুন", "Paste the line below just above </head>, then Save"),
            ]} />
            <CopyRow label={tr("স্ক্রিপ্ট", "Script")} value={snippet} />
            <View style={styles.divider} />
            <Text style={styles.label}>{tr("ধাপ ২: Webhook (অর্ডার ও অসম্পূর্ণ চেকআউট)", "Step 2: Webhooks (orders and abandoned checkouts)")}</Text>
            <Text style={styles.muted}>{tr("Shopify চেকআউট পেজে বাইরের স্ক্রিপ্ট চলতে দেয় না, তাই অসম্পূর্ণ চেকআউট এই Webhook দিয়ে আসবে।", "Shopify doesn't run outside scripts on checkout, so abandoned checkouts arrive through these webhooks.")}</Text>
            <Steps lines={[
              "Shopify admin → Settings → Notifications → Webhooks → Create webhook",
              tr("Event: Order creation · Format: JSON · URL: নিচের লিংক · Save", "Event: Order creation · Format: JSON · URL: the link below · Save"),
              tr("একই লিংক দিয়ে আরও দুটো বানান: Checkout creation আর Checkout update", "Create two more with the same link: Checkout creation and Checkout update"),
            ]} />
            <CopyRow label="Webhook URL" value={hookUrl} secret />
          </Card>
        ) : null}

        {/* Own website */}
        {has("custom") ? (
          <Card style={{ gap: 10 }}>
            <Header icon="code-slash" color={colors.amber} title={tr("নিজের ওয়েবসাইট", "Your own website")} />
            <Text style={styles.label}>{tr("ধাপ ১: সাইটে এক লাইনের স্ক্রিপ্ট", "Step 1: One-line script on your site")}</Text>
            <Text style={styles.muted}>{tr("চেকআউট পেজে এই লাইনটা বসান। কাস্টমার ফোন নম্বর দিলেই অসম্পূর্ণ লিড সেভ হবে।", "Put this line on your checkout page. A phone number typed there saves an incomplete lead.")}</Text>
            <CopyRow label={tr("স্ক্রিপ্ট", "Script")} value={snippet} />
            <View style={styles.divider} />
            <Text style={styles.label}>{tr("ধাপ ২: অর্ডার হলে Webhook", "Step 2: Webhook when an order is placed")}</Text>
            <Text style={styles.muted}>{tr("অর্ডার সম্পন্ন হলে এই ঠিকানায় POST করুন। বডিতে apiKey আর phone, চাইলে externalOrderId।", "POST here when an order is completed, with apiKey and phone in the body, optionally externalOrderId.")}</Text>
            <CopyRow label="Webhook URL" value={webhook} />
            <CopyRow label={tr("বডির উদাহরণ", "Body example")} value={`{"apiKey":"${apiKeyValue}","phone":"01XXXXXXXXX"}`} secret />
            <CopyRow label="API key" value={apiKeyValue} secret />
          </Card>
        ) : null}

        {has("shopify") || has("custom") ? (
          <Card style={{ gap: 8 }}>
            <Text style={styles.label}>{tr("কোড বসানো ডেভেলপার করবেন?", "Will a developer add the code?")}</Text>
            <Text style={styles.muted}>{tr("সব নির্দেশনা আর কোড একটা মেসেজে চলে যাবে, WhatsApp বা অন্য যেকোনো অ্যাপে পাঠাতে পারবেন।", "All the steps and code go in one message you can send on WhatsApp or any app.")}</Text>
            <Button label={tr("ডেভেলপারকে পাঠান", "Send to developer")} icon="share-social" onPress={() => void Share.share({ message: devText })} />
          </Card>
        ) : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

type PlatformId = "facebook" | "woocommerce" | "shopify" | "custom";
const PLATFORMS: { id: PlatformId; label: string; hint: string; icon: React.ComponentProps<typeof Ionicons>["name"]; color: string }[] = [
  { id: "facebook", get label() { return tr("Facebook পেজ", "Facebook page"); }, get hint() { return tr("পেজ আর ইনবক্সে বিক্রি", "Selling on the page and inbox"); }, icon: "logo-facebook", color: "#0866FF" },
  { id: "woocommerce", label: "WordPress / WooCommerce", get hint() { return tr("একটা প্লাগইনেই সব", "One plugin does it all"); }, icon: "logo-wordpress", color: "#7F54B3" },
  { id: "shopify", label: "Shopify", get hint() { return tr("থিমে স্ক্রিপ্ট আর Webhook", "Theme script and webhooks"); }, icon: "bag-handle", color: "#5E8E3E" },
  { id: "custom", get label() { return tr("নিজের ওয়েবসাইট", "Your own website"); }, get hint() { return tr("স্ক্রিপ্ট আর Webhook", "Script and webhook"); }, icon: "code-slash", color: "#D97706" },
];

function initialPlatforms(store: { platform?: string; platforms?: string[]; alsoFacebook?: boolean } | null | undefined): PlatformId[] {
  const ids = PLATFORMS.map((p) => p.id) as string[];
  const saved = (store?.platforms ?? []).filter((p) => ids.includes(p)) as PlatformId[];
  if (saved.length) return saved;
  const main = (ids.includes(store?.platform ?? "") ? store!.platform : "woocommerce") as PlatformId;
  return main !== "facebook" && store?.alsoFacebook ? ["facebook", main] : [main];
}

function developerText({ platforms, storeName, snippet, webhook, hookUrl, apiKey }: { platforms: PlatformId[]; storeName: string; snippet: string; webhook: string; hookUrl: string; apiKey: string }): string {
  const lines = [tr(`${storeName} — SalesRescue সংযোগ`, `${storeName} — SalesRescue connection`), ""];
  if (platforms.includes("shopify")) {
    lines.push("Shopify:", tr("১) layout/theme.liquid-এ </head>-এর ঠিক উপরে:", "1) In layout/theme.liquid just above </head>:"), snippet, tr("২) Settings → Notifications → Webhooks: Order creation, Checkout creation, Checkout update (JSON) এই URL-এ:", "2) Settings → Notifications → Webhooks: Order creation, Checkout creation, Checkout update (JSON) to:"), hookUrl, "");
  }
  if (platforms.includes("custom")) {
    lines.push(tr("নিজের ওয়েবসাইট:", "Custom website:"), tr("১) চেকআউট পেজে:", "1) On the checkout page:"), snippet, tr("২) অর্ডার হলে POST (JSON):", "2) When an order is placed, POST (JSON):"), webhook, `{"apiKey":"${apiKey}","phone":"01XXXXXXXXX","externalOrderId":"123"}`, "");
  }
  return lines.join("\n").trim();
}

function Steps({ lines }: { lines: string[] }) {
  return (
    <View style={{ gap: 4 }}>
      {lines.map((line, i) => (
        <Text key={line} style={{ fontSize: 13.5, color: colors.text, lineHeight: 20 }}>
          {`${bn(i + 1)}. ${line}`}
        </Text>
      ))}
    </View>
  );
}

function Header({ icon, color, title, on }: { icon: React.ComponentProps<typeof Ionicons>["name"]; color: string; title: string; on?: boolean }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
      <View style={[styles.iconBox, { backgroundColor: color + "1A" }]}>
        <Ionicons name={icon} size={20} color={color} />
      </View>
      <Text style={{ flex: 1, fontSize: 17, fontWeight: "800", color: colors.text }}>{title}</Text>
      <Badge label={on ? tr("যুক্ত", "Connected") : tr("যুক্ত নয়", "Not connected")} tone={on ? "green" : "gray"} />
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
      <Switch value={value} onValueChange={onChange} trackColor={{ true: colors.brand, false: colors.track }} thumbColor="#fff" />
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

const styles = themed(() =>
  StyleSheet.create({
  label: { fontSize: 14.5, fontWeight: "700", color: colors.text },
  muted: { fontSize: 13.5, color: colors.muted },
  small: { fontSize: 12.5, color: colors.muted },
  warn: { fontSize: 13.5, color: colors.amber, backgroundColor: colors.amberSoft, borderRadius: 12, padding: 10 },
  divider: { height: 1, backgroundColor: colors.divider },
  notice: { flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: colors.amberSoft, borderRadius: 12, padding: 10 },
  iconBox: { width: 38, height: 38, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  inputRow: { flexDirection: "row", alignItems: "center", gap: 8, borderWidth: 1, borderColor: colors.border, borderRadius: 14, paddingHorizontal: 12, backgroundColor: colors.card },
  inputFlex: { flex: 1, fontSize: 15, color: colors.text, paddingVertical: 12 },
  code: { backgroundColor: colors.soft, borderRadius: 12, padding: 10, fontSize: 13.5, color: colors.text },
  copyRow: { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: colors.soft, borderRadius: 12, padding: 10 },
  page: { flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: colors.soft, borderRadius: 12, padding: 10 },
  platform: { flexDirection: "row", alignItems: "center", gap: 12, borderWidth: 1, borderColor: colors.border, borderRadius: 14, padding: 10 },
  }),
);
