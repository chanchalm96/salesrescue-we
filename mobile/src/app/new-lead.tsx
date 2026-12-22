import { useState } from "react";
import { Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import * as Clipboard from "expo-clipboard";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { Button, Card, Chip } from "@/components/ui";
import { api, errorText } from "@/lib/api";
import { bn, prettyPhone, taka } from "@/lib/format";
import { DISTRICT_BN, parseCustomerMessage } from "@/lib/shared/message-parse";
import { colors } from "@/lib/theme";

type SavedRisk = {
  riskLevel: string;
  codDecision: string;
  advanceRequired: number;
  blacklisted: boolean;
  courier?: { successRatio: number | null; totalOrders: number };
};

export default function NewLead() {
  const [pasted, setPasted] = useState("");
  const [phones, setPhones] = useState<string[]>([]);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [district, setDistrict] = useState("");
  const [isDhaka, setIsDhaka] = useState(true);
  const [product, setProduct] = useState("");
  const [price, setPrice] = useState("");
  const [status, setStatus] = useState<"ordered" | "incomplete">("ordered");
  const [saving, setSaving] = useState(false);
  const [result, setResult] = useState<{ name: string; phone: string; risk: SavedRisk } | null>(null);

  function fill(text: string) {
    setPasted(text);
    const parsed = parseCustomerMessage(text);
    setPhones(parsed.phones);
    // Fill only what the message says; anything typed by hand stays.
    if (parsed.phone) setPhone(parsed.phone);
    if (parsed.name) setName(parsed.name);
    if (parsed.address) setAddress(parsed.address);
    if (parsed.district) setDistrict(parsed.district);
    setIsDhaka(parsed.isDhaka);
    if (parsed.product) setProduct(parsed.product);
    if (parsed.price) setPrice(String(parsed.price));
  }

  async function pasteFromClipboard() {
    const text = await Clipboard.getStringAsync().catch(() => "");
    if (!text.trim()) {
      Alert.alert("কিছু কপি করা নেই", "কাস্টমারের মেসেজটা আগে কপি করুন, তারপর এখানে চাপুন।");
      return;
    }
    fill(text);
  }

  function reset() {
    setPasted("");
    setPhones([]);
    setName("");
    setPhone("");
    setAddress("");
    setDistrict("");
    setIsDhaka(true);
    setProduct("");
    setPrice("");
    setResult(null);
  }

  async function save() {
    if (!phone.trim()) {
      Alert.alert("নম্বর দিন", "কাস্টমারের মোবাইল নম্বর লাগবে।");
      return;
    }
    setSaving(true);
    try {
      const data = await api<{ risk: SavedRisk }>("/api/dashboard/leads", {
        body: {
          customerName: name,
          phone,
          address,
          district,
          productSummary: product,
          cartValue: price,
          source: pasted.trim() ? "paste" : "manual",
          status,
          isDhaka,
        },
      });
      setResult({ name, phone, risk: data.risk });
    } catch (e) {
      Alert.alert("সেভ হয়নি", errorText(e));
    } finally {
      setSaving(false);
    }
  }

  if (result) {
    const r = result.risk;
    const ratio = r.courier?.successRatio;
    const verdict = r.blacklisted
      ? { text: "ব্ল্যাকলিস্টে আছে, পাঠাবেন না", color: colors.red, bg: colors.redSoft, icon: "ban" as const }
      : r.codDecision === "block"
        ? { text: "খুব ঝুঁকিপূর্ণ, পাঠানোর আগে ভাবুন", color: colors.red, bg: colors.redSoft, icon: "warning" as const }
        : r.codDecision === "partial_cod"
          ? { text: `আগে ${taka(r.advanceRequired)} অগ্রিম নিন`, color: colors.amber, bg: colors.amberSoft, icon: "wallet" as const }
          : { text: "পুরো COD-তে পাঠাতে পারেন", color: colors.green, bg: colors.greenSoft, icon: "checkmark-circle" as const };
    return (
      <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentContainerStyle={{ padding: 16, gap: 14 }}>
        <Card style={{ alignItems: "center", gap: 10, paddingVertical: 24 }}>
          <Ionicons name="checkmark-circle" size={52} color={colors.brand} />
          <Text style={styles.title}>লিড সেভ হয়েছে</Text>
          <Text style={styles.muted}>{result.name || "কাস্টমার"} · {prettyPhone(result.phone)}</Text>
          <View style={[styles.verdict, { backgroundColor: verdict.bg }]}>
            <Ionicons name={verdict.icon} size={20} color={verdict.color} />
            <Text style={{ color: verdict.color, fontWeight: "700", fontSize: 15, flex: 1 }}>{verdict.text}</Text>
          </View>
          {typeof ratio === "number" ? (
            <Text style={styles.muted}>কুরিয়ার রেশিও {bn(Math.round(ratio))}% · মোট {bn(r.courier?.totalOrders ?? 0)}টি অর্ডার</Text>
          ) : (
            <Text style={styles.muted}>এই নম্বরের কুরিয়ার রেকর্ড নেই (নতুন কাস্টমার)</Text>
          )}
        </Card>
        <Button label="আরেকটা লিড যোগ করুন" icon="add" onPress={reset} />
        <Button label="অর্ডারের তালিকায় যান" tone="outline" onPress={() => router.replace("/leads")} />
      </ScrollView>
    );
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        <Card style={{ gap: 10 }}>
          <Text style={styles.section}>কাস্টমারের মেসেজ</Text>
          <Text style={styles.muted}>Messenger বা WhatsApp থেকে পুরো মেসেজ কপি করে দিন। নাম, নম্বর, ঠিকানা নিজে থেকে বসে যাবে।</Text>
          <Button label="কপি করা মেসেজ বসান" icon="clipboard" onPress={pasteFromClipboard} />
          <TextInput
            value={pasted}
            onChangeText={fill}
            placeholder="অথবা এখানে মেসেজ লিখুন বা পেস্ট করুন"
            placeholderTextColor="#94a3b8"
            multiline
            style={[styles.input, { minHeight: 90 }]}
          />
          {pasted.trim() ? (
            <Text style={{ color: phones.length ? colors.brand : colors.amber, fontWeight: "600" }}>
              {phones.length ? "তথ্য বসানো হয়েছে, নিচে মিলিয়ে নিন" : "মেসেজে কোনো নম্বর পাওয়া যায়নি, নিচে নিজে লিখুন"}
            </Text>
          ) : null}
          {phones.length > 1 ? (
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
              {phones.map((p) => (
                <Chip key={p} label={prettyPhone(p)} active={phone === p} onPress={() => setPhone(p)} />
              ))}
            </View>
          ) : null}
        </Card>

        <Card style={{ gap: 10 }}>
          <Text style={styles.section}>অর্ডারের তথ্য</Text>
          <Field label="মোবাইল নম্বর *" value={phone} onChange={setPhone} keyboard="phone-pad" placeholder="01XXXXXXXXX" />
          <Field label="নাম" value={name} onChange={setName} placeholder="কাস্টমারের নাম" />
          <Field label="ঠিকানা" value={address} onChange={setAddress} placeholder="বাসা, রোড, এলাকা" multiline />
          {district ? <Text style={styles.muted}>জেলা: {DISTRICT_BN[district] ?? district}</Text> : null}
          <View style={{ flexDirection: "row", gap: 8 }}>
            <Chip label="ঢাকার ভেতরে" active={isDhaka} onPress={() => setIsDhaka(true)} />
            <Chip label="ঢাকার বাইরে" active={!isDhaka} onPress={() => setIsDhaka(false)} />
          </View>
          <Field label="পণ্য" value={product} onChange={setProduct} placeholder="যেমন: লাল শাড়ি ১টা" />
          <Field label="দাম (টাকা)" value={price} onChange={(v) => setPrice(v.replace(/[^0-9০-৯.]/g, ""))} keyboard="numeric" placeholder="0" />
          <Text style={styles.label}>অবস্থা</Text>
          <View style={{ flexDirection: "row", gap: 8 }}>
            <Chip label="অর্ডার কনফার্ম" active={status === "ordered"} onPress={() => setStatus("ordered")} />
            <Chip label="এখনো অসম্পূর্ণ" active={status === "incomplete"} onPress={() => setStatus("incomplete")} />
          </View>
        </Card>

        <Button label="সেভ করুন ও ঝুঁকি দেখুন" icon="shield-checkmark" onPress={save} loading={saving} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function Field({
  label,
  value,
  onChange,
  placeholder,
  keyboard,
  multiline,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  keyboard?: "phone-pad" | "numeric";
  multiline?: boolean;
}) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor="#94a3b8"
        keyboardType={keyboard}
        multiline={multiline}
        style={[styles.input, multiline ? { minHeight: 60 } : null]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 20, fontWeight: "800", color: colors.text },
  section: { fontSize: 17, fontWeight: "800", color: colors.text },
  label: { fontSize: 14, fontWeight: "700", color: colors.text },
  muted: { fontSize: 14, color: colors.muted },
  input: { borderWidth: 1, borderColor: colors.border, borderRadius: 14, padding: 12, fontSize: 15.5, color: colors.text, backgroundColor: "#fff", textAlignVertical: "top" },
  verdict: { flexDirection: "row", alignItems: "center", gap: 8, borderRadius: 12, padding: 12, alignSelf: "stretch" },
});
