import { useRef, useState } from "react";
import { Alert, Image, KeyboardAvoidingView, Linking, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { Button, Card } from "@/components/ui";
import { api, errorText, SITE } from "@/lib/api";
import { LANDING_DESIGNS } from "@/lib/landing-image";
import { tr } from "@/lib/prefs";
import { colors, themed } from "@/lib/theme";

const digits = (v: string) => v.replace(/[০-৯]/g, (d) => String("০১২৩৪৫৬৭৮৯".indexOf(d))).replace(/[^0-9]/g, "");

/** New landing page: pick a design, name the product and its price. Everything else can be changed after. */
export default function LandingNewScreen() {
  const [design, setDesign] = useState("");
  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const [oldPrice, setOldPrice] = useState("");
  const [busy, setBusy] = useState(false);
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);

  function choose(id: string) {
    setDesign(id);
    setTimeout(() => scroll.current?.scrollToEnd({ animated: true }), 50);
  }

  async function create() {
    setBusy(true);
    try {
      const res = await api<{ page: { id: string } }>("/api/dashboard/landing", { body: { design, productName: name.trim(), price: Number(price), oldPrice: Number(oldPrice) || 0 } });
      router.replace({ pathname: "/landing-edit", params: { id: res.page.id } });
    } catch (e) {
      Alert.alert(tr("পেজ বানানো যায়নি", "Couldn't make the page"), errorText(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
      <ScrollView ref={scroll} style={{ flex: 1, backgroundColor: colors.bg }} contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        <Text style={styles.step}>{tr("১. ডিজাইন বেছে নিন", "1. Pick a design")}</Text>
        <View style={styles.grid}>
          {LANDING_DESIGNS.map((d) => {
            const on = design === d.id;
            return (
              <View key={d.id} style={[styles.design, on ? { borderColor: colors.brand, borderWidth: 2 } : null]}>
                <Pressable onPress={() => choose(d.id)}>
                  <Image source={{ uri: `${SITE}/landing-designs/${d.id}.jpg` }} style={styles.preview} resizeMode="cover" />
                </Pressable>
                <View style={{ padding: 10, gap: 8, flex: 1 }}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
                    <View style={[styles.dot, { backgroundColor: d.primary }]} />
                    <View style={[styles.dot, { backgroundColor: d.accent }]} />
                    <Text style={[styles.name, { flex: 1, marginLeft: 2 }]} numberOfLines={1}>{tr(d.name[0], d.name[1])}</Text>
                  </View>
                  <Text style={[styles.small, { flex: 1 }]} numberOfLines={2}>{tr(d.category[0], d.category[1])}</Text>
                  <View style={{ flexDirection: "row", gap: 6 }}>
                    <Pressable onPress={() => void Linking.openURL(`${SITE}/landing-demo/${d.id}`)} style={[styles.btn, styles.btnOutline]}>
                      <Ionicons name="eye-outline" size={14} color={colors.text} />
                      <Text style={[styles.btnText, { color: colors.text }]}>{tr("ডেমো", "Demo")}</Text>
                    </Pressable>
                    <Pressable onPress={() => choose(d.id)} style={[styles.btn, { backgroundColor: on ? colors.brand : colors.green }]}>
                      {on ? <Ionicons name="checkmark" size={14} color="#fff" /> : null}
                      <Text style={[styles.btnText, { color: "#fff" }]}>{on ? tr("নেওয়া", "Picked") : tr("এটা নেব", "Use")}</Text>
                    </Pressable>
                  </View>
                </View>
              </View>
            );
          })}
        </View>
        <Text style={styles.small}>{tr("ডিজাইন পরে বদলানো যায়, লেখা আর ছবি একই থাকে।", "You can switch design later; text and photos stay.")}</Text>

        <Card style={{ gap: 10 }}>
          <Text style={styles.step}>{tr("২. পণ্যের নাম আর দাম", "2. Product name and price")}</Text>
          <TextInput value={name} onChangeText={setName} placeholder={tr("যেমন: খাঁটি সরিষার তেল ৫ লিটার", "e.g. Pure mustard oil 5 litre")} placeholderTextColor={colors.placeholder} style={styles.input} />
          <View style={{ flexDirection: "row", gap: 10 }}>
            <TextInput value={price} onChangeText={(v) => setPrice(digits(v))} keyboardType="numeric" placeholder={tr("দাম ৳", "Price ৳")} placeholderTextColor={colors.placeholder} style={[styles.input, { flex: 1 }]} />
            <TextInput value={oldPrice} onChangeText={(v) => setOldPrice(digits(v))} keyboardType="numeric" placeholder={tr("আগের দাম (ঐচ্ছিক)", "Old price (optional)")} placeholderTextColor={colors.placeholder} style={[styles.input, { flex: 1 }]} />
          </View>
          <Button label={tr("পেজ বানান", "Make the page")} icon="sparkles" loading={busy} disabled={!design || !name.trim() || !Number(price)} onPress={() => void create()} />
          <Text style={styles.small}>{tr("পরের ধাপে ছবি, লেখা আর ডেলিভারি চার্জ বদলাবেন। পেজ শুরুতে বন্ধ থাকে।", "Next you'll set photos, text and delivery charges. The page starts off.")}</Text>
        </Card>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = themed(() =>
  StyleSheet.create({
    step: { fontSize: 16, fontWeight: "800", color: colors.text },
    grid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
    design: { flexBasis: "47%", flexGrow: 1, borderRadius: 14, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card, overflow: "hidden" },
    preview: { width: "100%", aspectRatio: 4 / 3, backgroundColor: colors.soft2 },
    dot: { width: 14, height: 14, borderRadius: 7 },
    btn: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 3, borderRadius: 999, paddingVertical: 8 },
    btnOutline: { borderWidth: 1, borderColor: colors.border, backgroundColor: colors.soft2 },
    btnText: { fontSize: 12.5, fontWeight: "700" },
    name: { fontSize: 15, fontWeight: "700", color: colors.text },
    small: { fontSize: 12, color: colors.muted, lineHeight: 17 },
    input: { borderWidth: 1, borderColor: colors.border, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, fontSize: 15, color: colors.text, backgroundColor: colors.card },
  }),
);
