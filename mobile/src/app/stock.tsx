import { useCallback, useState } from "react";
import { Alert, KeyboardAvoidingView, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "expo-router";
import { Button, Card } from "@/components/ui";
import { api, errorText } from "@/lib/api";
import { bn } from "@/lib/format";
import { colors, themed } from "@/lib/theme";
import { tr } from "@/lib/prefs";

type Item = { id: string; name: string; aliases: string; lowAlert: number; stockIn: number; sold: number; returned: number; available: number; low: boolean };
type Payload = { items: Item[] };

/** Stock for shops selling through a Facebook page or order link. Shops with a website don't get this screen. */
export default function StockScreen() {
  return <DirectStock />;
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
