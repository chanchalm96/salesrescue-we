import { useState } from "react";
import { Alert, KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { router } from "expo-router";
import { Button, Card } from "@/components/ui";
import { api, errorText } from "@/lib/api";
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
      <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        <Text style={styles.step}>{tr("১. ডিজাইন বেছে নিন", "1. Pick a design")}</Text>
        <View style={styles.grid}>
          {LANDING_DESIGNS.map((d) => {
            const on = design === d.id;
            return (
              <Pressable key={d.id} onPress={() => setDesign(d.id)} style={[styles.design, on ? { borderColor: colors.brand, borderWidth: 2 } : null]}>
                <View style={{ flexDirection: "row", gap: 4 }}>
                  <View style={[styles.swatch, { backgroundColor: d.primary }]} />
                  <View style={[styles.swatch, { backgroundColor: d.accent }]} />
                </View>
                <Text style={styles.name}>{tr(d.name[0], d.name[1])}</Text>
                <Text style={styles.small} numberOfLines={2}>{tr(d.category[0], d.category[1])}</Text>
              </Pressable>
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
    design: { flexBasis: "47%", flexGrow: 1, gap: 6, padding: 12, borderRadius: 14, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card },
    swatch: { width: 22, height: 22, borderRadius: 6 },
    name: { fontSize: 15, fontWeight: "700", color: colors.text },
    small: { fontSize: 12, color: colors.muted, lineHeight: 17 },
    input: { borderWidth: 1, borderColor: colors.border, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, fontSize: 15, color: colors.text, backgroundColor: colors.card },
  }),
);
