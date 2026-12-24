import { useCallback, useState } from "react";
import { ActivityIndicator, Alert, KeyboardAvoidingView, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "expo-router";
import { Button, Card } from "@/components/ui";
import { api, errorText } from "@/lib/api";
import { bn } from "@/lib/format";
import { colors, themed } from "@/lib/theme";
import { tr } from "@/lib/prefs";

type Item = { id: string; name: string; aliases: string; lowAlert: number; stockIn: number; sold: number; returned: number; available: number; low: boolean };
type Payload = { items: Item[] };

type SyncView = {
  enabled: boolean;
  catalogAt: string | null;
  lowAlert: number;
  products: { id: string; name: string; sku: string | null; stock: number | null; low: boolean }[];
  pending: number;
  failed: { name: string; error: string | null }[];
  unmatched: { names: string }[];
  shopifyDomain: string | null;
  ask: boolean;
};
type SyncPayload = { website: boolean; platforms: string[]; sync: SyncView };

/**
 * A shop with a website keeps the website's stock as the one stock (synced); a shop selling only
 * through Facebook or the order link keeps stock here directly.
 */
export default function StockScreen() {
  const [site, setSite] = useState<SyncPayload | null>(null);
  const [failed, setFailed] = useState(false);
  useFocusEffect(
    useCallback(() => {
      api<SyncPayload>("/api/dashboard/stock-sync")
        .then(setSite)
        .catch((e) => {
          setFailed(true);
          Alert.alert(tr("লোড হয়নি", "Couldn't load"), errorText(e));
        });
    }, []),
  );
  if (!site) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg, alignItems: "center", justifyContent: "center" }}>
        {failed ? <Text style={styles.muted}>{tr("লোড হয়নি", "Couldn't load")}</Text> : <ActivityIndicator color={colors.green} />}
      </View>
    );
  }
  return site.website ? <SiteStock initial={site} /> : <DirectStock />;
}

function SiteStock({ initial }: { initial: SyncPayload }) {
  const [sync, setSync] = useState(initial.sync);
  const [busy, setBusy] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const has = (p: string) => initial.platforms.includes(p);

  async function reload() {
    try {
      setSync((await api<SyncPayload>("/api/dashboard/stock-sync")).sync);
    } catch (e) {
      Alert.alert(tr("লোড হয়নি", "Couldn't load"), errorText(e));
    } finally {
      setRefreshing(false);
    }
  }
  async function post(body: Record<string, unknown>) {
    setBusy(true);
    try {
      setSync((await api<{ sync: SyncView }>("/api/dashboard/stock-sync", { method: "POST", body })).sync);
    } catch (e) {
      Alert.alert(tr("হয়নি", "Failed"), errorText(e));
    } finally {
      setBusy(false);
    }
  }
  const low = sync.products.filter((p) => p.low);

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 40 }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); void reload(); }} />}
    >
      {sync.enabled && low.length ? (
        <Card style={{ flexDirection: "row", gap: 10, alignItems: "flex-start", backgroundColor: colors.amberSoft }}>
          <Ionicons name="warning" size={20} color={colors.amber} />
          <Text style={[styles.muted, { flex: 1, color: colors.text }]}>
            {tr(`স্টক কম: ${low.slice(0, 8).map((p) => p.name).join(", ")}`, `Low stock: ${low.slice(0, 8).map((p) => p.name).join(", ")}`)}
          </Text>
        </Card>
      ) : null}

      <Card style={{ gap: 10 }}>
        <Text style={styles.title}>{tr("সাইটের স্টকের সাথে সিঙ্ক", "Sync with your website's stock")}</Text>
        <Text style={styles.small}>
          {tr(
            "আপনার সাইটের স্টকই আসল হিসাব। চালু করলে Facebook, Messenger বা হাতে লেখা অর্ডারের পার্সেল বুক হলে সাইটের স্টকও কমবে, আর ফেরত এলে বাড়বে।",
            "Your website's stock is the one stock. When on, orders from Facebook, Messenger or typed in also take stock out of your website once booked, and put it back if returned.",
          )}
        </Text>
        {sync.enabled ? (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <Ionicons name="checkmark-circle" size={20} color={colors.green} />
            <Text style={[styles.muted, { flex: 1, color: colors.green, fontWeight: "700" }]}>{tr("সাইটের সাথে যুক্ত, স্টক নিজে থেকে মিলছে।", "Connected, stock stays in step by itself.")}</Text>
          </View>
        ) : sync.ask ? (
          <View style={{ gap: 10 }}>
            <Text style={[styles.muted, { color: colors.text }]}>
              {tr(
                "আপনার সাইট যুক্ত। এখন থেকে Facebook, Messenger বা হাতে লেখা অর্ডারের পার্সেল বুক হলে সাইটের স্টক নিজে থেকেই কমবে, ফেরত এলে বাড়বে। এসব অর্ডারের স্টক আর হাতে কমাতে হবে না।",
                "Your website is connected. From now on, orders from Facebook, Messenger or typed in take website stock down by themselves once booked, and back up if returned. No need to fix it by hand.",
              )}
            </Text>
            <Button label={tr("ঠিক আছে", "OK")} loading={busy} onPress={() => void post({ enabled: true })} />
          </View>
        ) : (
          <Text style={styles.small}>{tr("সাইট যুক্ত হলেই স্টক নিজে থেকে মিলতে শুরু করবে।", "Once your website is connected, stock starts staying in step by itself.")}</Text>
        )}
        {has("woocommerce") ? (
          <Text style={styles.small}>{tr("WooCommerce: SalesRescue প্লাগিন 2.2.0 বা নতুন বসান, আর কিছু করতে হবে না। শুধু \"Manage stock\" চালু থাকা পণ্য বদলাবে।", "WooCommerce: needs plugin 2.2.0 or newer. Only products with \"Manage stock\" are changed.")}</Text>
        ) : null}
        {has("shopify") && !sync.shopifyDomain ? (
          <Text style={styles.small}>{tr("Shopify: ওয়েব প্যানেলের স্টক পাতা থেকে একবার Shopify যুক্ত করুন।", "Shopify: connect Shopify once from the Stock page in the web panel.")}</Text>
        ) : null}
        {has("custom") ? (
          <Text style={styles.small}>{tr("নিজের সাইট: ডেভেলপারের জন্য নির্দেশনা ওয়েব প্যানেলের স্টক পাতায় আছে।", "Own site: instructions for your developer are on the Stock page in the web panel.")}</Text>
        ) : null}
      </Card>

      {sync.failed.length ? (
        <Card style={{ gap: 8 }}>
          {sync.failed.slice(0, 5).map((f, i) => (
            <Text key={i} style={[styles.small, { color: colors.red }]}>
              {f.name}: {f.error}
            </Text>
          ))}
          <Button small tone="outline" loading={busy} label={tr("আবার চেষ্টা করুন", "Try again")} onPress={() => void post({ retry: true })} />
        </Card>
      ) : null}
      {sync.unmatched.length ? (
        <Card style={{ gap: 6 }}>
          <Text style={styles.small}>
            {tr("এই অর্ডারগুলোর পণ্য সাইটের সাথে মেলেনি, তাই স্টক বদলায়নি: ", "These orders didn't match a website product, so stock wasn't changed: ")}
            {sync.unmatched.slice(0, 5).map((u) => u.names).join(" · ")}
          </Text>
        </Card>
      ) : null}

      <Card style={{ gap: 8 }}>
        <Text style={styles.title}>{tr("সাইটের পণ্য", "Website products")}</Text>
        {sync.products.length === 0 ? (
          <Text style={styles.small}>
            {tr("সাইট যুক্ত হলে এখানে সাইটের পণ্য দেখাবে।", "Once your website is connected, its products show here.")}
          </Text>
        ) : (
          sync.products.slice(0, 300).map((p) => (
            <View key={p.id} style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 4 }}>
              <Text style={[styles.muted, { flex: 1, color: colors.text }]} numberOfLines={2}>
                {p.name}
              </Text>
              <Text style={{ fontWeight: "700", color: p.low ? colors.amber : colors.green }}>{p.stock === null ? "—" : bn(p.stock)}</Text>
            </View>
          ))
        )}
        {sync.pending ? <Text style={styles.small}>{tr(`${bn(sync.pending)}টা বদল সাইটে যাওয়ার অপেক্ষায়`, `${sync.pending} changes waiting for the website`)}</Text> : null}
      </Card>
    </ScrollView>
  );
}

/** Products and how many are left. Sold = units in booked parcels; returns go back. */
function DirectStock() {
  const [items, setItems] = useState<Item[] | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [busy, setBusy] = useState("");
  const [name, setName] = useState("");
  const [stock, setStock] = useState("");
  const [aliases, setAliases] = useState("");
  const [addFor, setAddFor] = useState("");
  const [addQty, setAddQty] = useState("");

  const load = useCallback(async () => {
    try {
      setItems((await api<Payload>("/api/dashboard/stock")).items);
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

  async function run(key: string, call: () => Promise<Payload>) {
    setBusy(key);
    try {
      setItems((await call()).items);
      return true;
    } catch (e) {
      Alert.alert(tr("হয়নি", "Failed"), errorText(e));
      return false;
    } finally {
      setBusy("");
    }
  }

  const low = (items ?? []).filter((item) => item.low);

  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
      <ScrollView
        style={{ flex: 1, backgroundColor: colors.bg }}
        contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 40 }}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={refreshing || items === null} onRefresh={() => { setRefreshing(true); void load(); }} />}
      >
        {low.length ? (
          <Card style={{ flexDirection: "row", gap: 10, alignItems: "flex-start", backgroundColor: colors.amberSoft }}>
            <Ionicons name="warning" size={20} color={colors.amber} />
            <Text style={[styles.muted, { flex: 1, color: colors.text }]}>
              {tr(`স্টক কম: ${low.map((item) => item.name).join(", ")}। নতুন মাল আনার সময় হয়েছে।`, `Low stock: ${low.map((item) => item.name).join(", ")}. Time to restock.`)}
            </Text>
          </Card>
        ) : null}

        <Card style={{ gap: 10 }}>
          <Text style={styles.title}>{tr("পণ্য আর স্টক", "Products and stock")}</Text>
          <Text style={styles.small}>
            {tr(
              "অর্ডারে পণ্যের নাম থাকলে পার্সেল বুক হলেই স্টক কমে, ফেরত এলে আবার যোগ হয়।",
              "When an order names the product, stock goes down when the parcel is booked and comes back if it's returned.",
            )}
          </Text>
          {items && items.length === 0 ? <Text style={styles.muted}>{tr("এখনো কোনো পণ্য নেই। নিচে প্রথম পণ্যটা যোগ করুন।", "No products yet. Add your first one below.")}</Text> : null}
          {(items ?? []).map((item) => (
            <View key={item.id} style={styles.item}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.label}>{item.name}</Text>
                  <Text style={styles.small}>
                    {tr(`আনা ${bn(item.stockIn)} · বিক্রি ${bn(item.sold)} · ফেরত ${bn(item.returned)}`, `Added ${item.stockIn} · Sold ${item.sold} · Returned ${item.returned}`)}
                  </Text>
                </View>
                <View style={{ alignItems: "flex-end" }}>
                  <Text style={[styles.left, { color: item.low ? colors.amber : colors.green }]}>{bn(item.available)}</Text>
                  <Text style={styles.small}>{tr("আছে", "left")}</Text>
                </View>
              </View>
              <View style={{ flexDirection: "row", gap: 8 }}>
                <Button
                  small
                  tone="soft"
                  icon="add-circle"
                  label={tr("স্টক যোগ", "Add stock")}
                  onPress={() => {
                    setAddFor(addFor === item.id ? "" : item.id);
                    setAddQty("");
                  }}
                  style={{ flex: 1 }}
                />
                <Pressable
                  accessibilityLabel={tr("মুছুন", "Delete")}
                  style={styles.remove}
                  onPress={() =>
                    Alert.alert(tr(`"${item.name}" মুছবেন?`, `Delete "${item.name}"?`), tr("এর স্টকের হিসাবও মুছে যাবে।", "Its stock record goes too."), [
                      { text: tr("না", "No"), style: "cancel" },
                      { text: tr("মুছুন", "Delete"), style: "destructive", onPress: () => void run(`rm-${item.id}`, () => api<Payload>(`/api/dashboard/stock?id=${item.id}`, { method: "DELETE" })) },
                    ])
                  }
                >
                  <Ionicons name="trash" size={18} color={colors.red} />
                </Pressable>
              </View>
              {addFor === item.id ? (
                <View style={{ flexDirection: "row", gap: 8 }}>
                  <TextInput
                    value={addQty}
                    onChangeText={setAddQty}
                    placeholder={tr("যেমন ২০ বা -২", "e.g. 20 or -2")}
                    placeholderTextColor={colors.placeholder}
                    keyboardType="numbers-and-punctuation"
                    style={[styles.input, { flex: 1 }]}
                  />
                  <Button
                    small
                    label={tr("যোগ করুন", "Add")}
                    loading={busy === `add-${item.id}`}
                    disabled={!addQty.trim()}
                    onPress={() =>
                      void run(`add-${item.id}`, () => api<Payload>("/api/dashboard/stock", { method: "PATCH", body: { id: item.id, add: addQty } })).then(
                        (ok) => ok && setAddFor(""),
                      )
                    }
                  />
                </View>
              ) : null}
            </View>
          ))}
        </Card>

        <Card style={{ gap: 8 }}>
          <Text style={styles.label}>{tr("নতুন পণ্য", "New product")}</Text>
          <TextInput value={name} onChangeText={setName} placeholder={tr("পণ্যের নাম, যেমন: থ্রি-পিস", "Product name, e.g. Three-piece")} placeholderTextColor={colors.placeholder} style={styles.input} maxLength={80} />
          <TextInput value={stock} onChangeText={setStock} placeholder={tr("এখন কতগুলো আছে", "How many you have now")} placeholderTextColor={colors.placeholder} keyboardType="number-pad" style={styles.input} />
          <TextInput
            value={aliases}
            onChangeText={setAliases}
            placeholder={tr("অন্য নাম (ঐচ্ছিক), যেমন: three piece", "Other names (optional)")}
            placeholderTextColor={colors.placeholder}
            style={styles.input}
            maxLength={300}
          />
          <Button
            icon="cube"
            label={tr("পণ্য যোগ করুন", "Add product")}
            loading={busy === "new"}
            disabled={name.trim().length < 2}
            onPress={() =>
              void run("new", () => api<Payload>("/api/dashboard/stock", { body: { name: name.trim(), stock, aliases } })).then((ok) => {
                if (ok) {
                  setName("");
                  setStock("");
                  setAliases("");
                }
              })
            }
          />
          <Text style={styles.small}>{tr("কাস্টমার যেসব বানানে নাম লেখেন, সেগুলো \"অন্য নাম\"-এ দিলে সব বানানেই মিলবে।", "Put the spellings buyers use in \"Other names\" so they all match.")}</Text>
        </Card>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = themed(() =>
  StyleSheet.create({
    title: { fontSize: 17, fontWeight: "800", color: colors.text },
    label: { fontSize: 15, fontWeight: "700", color: colors.text },
    muted: { fontSize: 14, color: colors.muted, lineHeight: 20 },
    small: { fontSize: 12, color: colors.muted, lineHeight: 17 },
    left: { fontSize: 22, fontWeight: "800" },
    item: { gap: 8, padding: 12, borderRadius: 14, borderWidth: 1, borderColor: colors.border },
    remove: { width: 42, alignItems: "center", justifyContent: "center", borderRadius: 12, backgroundColor: colors.redSoft },
    input: { borderWidth: 1, borderColor: colors.border, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, fontSize: 15, color: colors.text, backgroundColor: colors.card },
  }),
);
