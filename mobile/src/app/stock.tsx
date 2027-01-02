import { useCallback, useState } from "react";
import { Alert, Image, KeyboardAvoidingView, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "expo-router";
import { Button, Card } from "@/components/ui";
import { api, errorText } from "@/lib/api";
import { bn } from "@/lib/format";
import { colors, themed } from "@/lib/theme";
import { tr } from "@/lib/prefs";
import { landingImageUrl, pickLandingImage } from "@/lib/landing-image";

type Item = { id: string; name: string; aliases: string; unit: string; lowAlert: number; price?: number; image?: string; stockIn: number; sold: number; returned: number; available: number; low: boolean };
type Payload = { items: Item[]; defaultUnit?: string };

/** Common ways shops count stock. Stored in Bangla, shown in English when the app is in English. */
const UNITS: [string, string][] = [
  ["পিস", "pcs"],
  ["কেজি", "kg"],
  ["গ্রাম", "g"],
  ["লিটার", "L"],
  ["গজ", "yd"],
  ["সেট", "set"],
  ["জোড়া", "pair"],
  ["প্যাক", "pack"],
  ["বক্স", "box"],
];

function unitLabel(unit: string): string {
  const known = UNITS.find(([bnName]) => bnName === unit);
  return known ? tr(known[0], known[1]) : unit;
}

/** Preset units as chips, plus "other" for anything else (e.g. ডজন). With `saveOnDone`, a typed unit is sent once, when typing ends. */
function UnitPicker({ value, onChange, saveOnDone = false }: { value: string; onChange: (unit: string) => void; saveOnDone?: boolean }) {
  const [other, setOther] = useState(!UNITS.some(([bnName]) => bnName === value));
  const [text, setText] = useState(other ? value : "");
  return (
    <View style={{ gap: 8 }}>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
        {UNITS.map(([bnName, en]) => {
          const on = !other && value === bnName;
          return (
            <Pressable
              key={bnName}
              onPress={() => {
                setOther(false);
                onChange(bnName);
              }}
              style={[styles.chip, on ? styles.chipOn : null]}
            >
              <Text style={[styles.chipText, on ? { color: "#fff" } : null]}>{tr(bnName, en)}</Text>
            </Pressable>
          );
        })}
        <Pressable
          onPress={() => {
            setOther(true);
            if (!saveOnDone) onChange(text);
          }}
          style={[styles.chip, other ? styles.chipOn : null]}
        >
          <Text style={[styles.chipText, other ? { color: "#fff" } : null]}>{tr("অন্য", "Other")}</Text>
        </Pressable>
      </View>
      {other ? (
        <TextInput
          value={text}
          onChangeText={(next) => {
            setText(next);
            if (!saveOnDone) onChange(next);
          }}
          onEndEditing={() => {
            if (saveOnDone && text.trim()) onChange(text.trim());
          }}
          returnKeyType="done"
          autoFocus={saveOnDone}
          placeholder={tr("যেমন: ডজন", "e.g. dozen")} placeholderTextColor={colors.placeholder} style={styles.input} maxLength={20} />
      ) : null}
    </View>
  );
}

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
  const [defaultUnit, setDefaultUnit] = useState("পিস");
  const [unitOpen, setUnitOpen] = useState(false);
  const [unitFor, setUnitFor] = useState("");
  const [addFor, setAddFor] = useState("");
  const [addQty, setAddQty] = useState("");
  const [price, setPrice] = useState("");
  const [photo, setPhoto] = useState("");
  // "দাম ও ছবি" on one product: its price and photo, shown when picking it in an order.
  const [priceFor, setPriceFor] = useState("");
  const [editPrice, setEditPrice] = useState("");
  const [editPhoto, setEditPhoto] = useState("");

  async function choosePhoto(set: (id: string) => void) {
    try {
      const id = await pickLandingImage(true);
      if (id) set(id);
    } catch (e) {
      Alert.alert(tr("ছবি আপলোড হয়নি", "Photo not uploaded"), errorText(e));
    }
  }

  const load = useCallback(async () => {
    try {
      const payload = await api<Payload>("/api/dashboard/stock");
      setItems(payload.items);
      if (payload.defaultUnit) setDefaultUnit(payload.defaultUnit);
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
      const payload = await call();
      setItems(payload.items);
      if (payload.defaultUnit) setDefaultUnit(payload.defaultUnit);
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
          <Pressable onPress={() => setUnitOpen(!unitOpen)} style={styles.unitRow}>
            <Ionicons name="scale-outline" size={18} color={colors.brand} />
            <Text style={[styles.small, { flex: 1, color: colors.text }]}>
              {tr("আপনি গোনেন: ", "You count in: ")}
              <Text style={{ fontWeight: "800" }}>{unitLabel(defaultUnit)}</Text>
            </Text>
            <Text style={{ color: colors.brand, fontWeight: "700", fontSize: 13 }}>{unitOpen ? tr("বন্ধ", "Close") : tr("বদলান", "Change")}</Text>
          </Pressable>
          {unitOpen ? (
            <View style={{ gap: 6 }}>
              <UnitPicker
                saveOnDone
                key={defaultUnit}
                value={defaultUnit}
                onChange={(next) => {
                  void run("unit", () => api<Payload>("/api/dashboard/stock", { method: "PATCH", body: { defaultUnit: next } })).then((ok) => ok && setUnitOpen(false));
                }}
              />
              <Text style={styles.small}>{tr("সব পণ্যে এটাই চলবে। কোনো পণ্য আলাদা এককে বেচলে সেই পণ্যের \"একক\" বোতাম থেকে বদলান।", "Used for all products. If one sells in another unit, use that product's \"Unit\" button.")}</Text>
            </View>
          ) : null}
          {items && items.length === 0 ? <Text style={styles.muted}>{tr("এখনো কোনো পণ্য নেই। নিচে প্রথম পণ্যটা যোগ করুন।", "No products yet. Add your first one below.")}</Text> : null}
          {(items ?? []).map((item) => (
            <View key={item.id} style={styles.item}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                {item.image ? <Image source={{ uri: landingImageUrl(item.image) }} style={styles.thumb} /> : null}
                <View style={{ flex: 1 }}>
                  <Text style={styles.label}>{item.name}</Text>
                  {item.price ? <Text style={{ color: colors.brand, fontWeight: "700" }}>৳{bn(item.price)}</Text> : null}
                  <Text style={styles.small}>
                    {tr(`আনা ${bn(item.stockIn)} · বিক্রি ${bn(item.sold)} · ফেরত ${bn(item.returned)}`, `Added ${item.stockIn} · Sold ${item.sold} · Returned ${item.returned}`)}
                  </Text>
                </View>
                <View style={{ alignItems: "flex-end" }}>
                  <Text style={[styles.left, { color: item.low ? colors.amber : colors.green }]}>{bn(item.available)}</Text>
                  <Text style={styles.small}>{tr(`${unitLabel(item.unit)} আছে`, `${unitLabel(item.unit)} left`)}</Text>
                </View>
              </View>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                <Button
                  small
                  tone="soft"
                  icon="add-circle"
                  label={tr("স্টক যোগ", "Add stock")}
                  onPress={() => {
                    setAddFor(addFor === item.id ? "" : item.id);
                    setUnitFor("");
                    setAddQty("");
                  }}
                  style={{ flex: 1 }}
                />
                <Button
                  small
                  tone="soft"
                  icon="scale-outline"
                  label={tr("একক", "Unit")}
                  onPress={() => {
                    setUnitFor(unitFor === item.id ? "" : item.id);
                    setAddFor("");
                    setPriceFor("");
                  }}
                />
                <Button
                  small
                  tone="soft"
                  icon="pricetag-outline"
                  label={tr("দাম ও ছবি", "Price & photo")}
                  onPress={() => {
                    setPriceFor(priceFor === item.id ? "" : item.id);
                    setEditPrice(item.price ? String(item.price) : "");
                    setEditPhoto(item.image ?? "");
                    setAddFor("");
                    setUnitFor("");
                  }}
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
                    placeholder={tr(`যেমন ২০ বা -২ (${unitLabel(item.unit)})`, `e.g. 20 or -2 (${unitLabel(item.unit)})`)}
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
              {priceFor === item.id ? (
                <View style={{ gap: 8 }}>
                  <TextInput
                    value={editPrice}
                    onChangeText={(v) => setEditPrice(v.replace(/[^0-9০-৯.]/g, ""))}
                    placeholder={tr("বিক্রির দাম (টাকা)", "Selling price (taka)")}
                    placeholderTextColor={colors.placeholder}
                    keyboardType="numeric"
                    style={styles.input}
                  />
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                    {editPhoto ? <Image source={{ uri: landingImageUrl(editPhoto) }} style={styles.thumb} /> : null}
                    <Button small tone="outline" icon="image-outline" label={editPhoto ? tr("ছবি বদলান", "Change photo") : tr("ছবি দিন", "Add photo")} onPress={() => void choosePhoto(setEditPhoto)} />
                    {editPhoto ? <Button small tone="outline" label={tr("সরান", "Remove")} onPress={() => setEditPhoto("")} /> : null}
                  </View>
                  <Button
                    small
                    label={tr("রাখুন", "Save")}
                    loading={busy === `price-${item.id}`}
                    onPress={() =>
                      void run(`price-${item.id}`, () => api<Payload>("/api/dashboard/stock", { method: "PATCH", body: { id: item.id, price: editPrice, image: editPhoto } })).then(
                        (ok) => ok && setPriceFor(""),
                      )
                    }
                  />
                </View>
              ) : null}
              {unitFor === item.id ? (
                <UnitPicker
                  saveOnDone
                  value={item.unit}
                  onChange={(next) => {
                    void run(`unit-${item.id}`, () => api<Payload>("/api/dashboard/stock", { method: "PATCH", body: { id: item.id, unit: next } }));
                  }}
                />
              ) : null}
            </View>
          ))}
        </Card>

        <Card style={{ gap: 8 }}>
          <Text style={styles.label}>{tr("নতুন পণ্য", "New product")}</Text>
          <TextInput value={name} onChangeText={setName} placeholder={tr("পণ্যের নাম, যেমন: থ্রি-পিস", "Product name, e.g. Three-piece")} placeholderTextColor={colors.placeholder} style={styles.input} maxLength={80} />
          <TextInput value={stock} onChangeText={setStock} placeholder={tr(`এখন কত ${unitLabel(defaultUnit)} আছে`, `How many ${unitLabel(defaultUnit)} you have now`)} placeholderTextColor={colors.placeholder} keyboardType="number-pad" style={styles.input} />
          <TextInput
            value={aliases}
            onChangeText={setAliases}
            placeholder={tr("অন্য নাম (ঐচ্ছিক), যেমন: three piece", "Other names (optional)")}
            placeholderTextColor={colors.placeholder}
            style={styles.input}
            maxLength={300}
          />
          <TextInput
            value={price}
            onChangeText={(v) => setPrice(v.replace(/[^0-9০-৯.]/g, ""))}
            placeholder={tr("বিক্রির দাম (ঐচ্ছিক)", "Selling price (optional)")}
            placeholderTextColor={colors.placeholder}
            keyboardType="numeric"
            style={styles.input}
          />
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            {photo ? <Image source={{ uri: landingImageUrl(photo) }} style={styles.thumb} /> : null}
            <Button small tone="outline" icon="image-outline" label={photo ? tr("ছবি বদলান", "Change photo") : tr("পণ্যের ছবি দিন (ঐচ্ছিক)", "Add a photo (optional)")} onPress={() => void choosePhoto(setPhoto)} />
          </View>
          <Button
            icon="cube"
            label={tr("পণ্য যোগ করুন", "Add product")}
            loading={busy === "new"}
            disabled={name.trim().length < 2}
            onPress={() =>
              void run("new", () => api<Payload>("/api/dashboard/stock", { body: { name: name.trim(), stock, aliases, price, image: photo } })).then((ok) => {
                if (ok) {
                  setName("");
                  setStock("");
                  setAliases("");
                  setPrice("");
                  setPhoto("");
                }
              })
            }
          />
          <Text style={styles.small}>{tr("কাস্টমার যেসব বানানে নাম লেখেন, সেগুলো \"অন্য নাম\"-এ দিলে সব বানানেই মিলবে। দাম আর ছবি দিলে লিডে পণ্য বসানোর সময় ছবিসহ বেছে নিতে পারবেন।", "Put the spellings buyers use in \"Other names\" so they all match. With a price and photo you can pick the product, with its photo, on a lead.")}</Text>
        </Card>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = themed(() =>
  StyleSheet.create({
    thumb: { width: 48, height: 48, borderRadius: 10, backgroundColor: "#ffffff" },
    title: { fontSize: 17, fontWeight: "800", color: colors.text },
    label: { fontSize: 15, fontWeight: "700", color: colors.text },
    muted: { fontSize: 14, color: colors.muted, lineHeight: 20 },
    small: { fontSize: 12, color: colors.muted, lineHeight: 17 },
    left: { fontSize: 22, fontWeight: "800" },
    item: { gap: 8, padding: 12, borderRadius: 14, borderWidth: 1, borderColor: colors.border },
    unitRow: { flexDirection: "row", alignItems: "center", gap: 8, padding: 10, borderRadius: 12, backgroundColor: colors.soft2 },
    chip: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card },
    chipOn: { backgroundColor: colors.brand, borderColor: colors.brand },
    chipText: { fontSize: 13, fontWeight: "600", color: colors.text },
    remove: { width: 42, alignItems: "center", justifyContent: "center", borderRadius: 12, backgroundColor: colors.redSoft },
    input: { borderWidth: 1, borderColor: colors.border, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, fontSize: 15, color: colors.text, backgroundColor: colors.card },
  }),
);
