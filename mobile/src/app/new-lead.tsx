import { useState } from "react";
import { Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import * as Clipboard from "expo-clipboard";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { Button, Card, Chip } from "@/components/ui";
import { api, errorText } from "@/lib/api";
import { bn, prettyPhone, taka } from "@/lib/format";
import { DISTRICT_BN, parseCustomerMessage } from "@/lib/shared/message-parse";
import { colors, themed } from "@/lib/theme";
import { tr } from "@/lib/prefs";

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
      Alert.alert(tr("কিছু কপি করা নেই", "Nothing copied"), tr("কাস্টমারের মেসেজটা আগে কপি করুন, তারপর এখানে চাপুন।", "Copy the customer's message first, then tap here."));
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
      Alert.alert(tr("নম্বর দিন", "Enter a number"), tr("কাস্টমারের মোবাইল নম্বর লাগবে।", "The customer's mobile number is needed."));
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
      Alert.alert(tr("সেভ হয়নি", "Not saved"), errorText(e));
    } finally {
      setSaving(false);
    }
  }

  if (result) {
    const r = result.risk;
    const ratio = r.courier?.successRatio;
    const verdict = r.blacklisted
      ? { text: tr("ব্ল্যাকলিস্টে আছে, পাঠাবেন না", "On the blacklist, don't send"), color: colors.red, bg: colors.redSoft, icon: "ban" as const }
      : r.codDecision === "block"
        ? { text: tr("খুব ঝুঁকিপূর্ণ, পাঠানোর আগে ভাবুন", "Very risky, think before sending"), color: colors.red, bg: colors.redSoft, icon: "warning" as const }
        : r.codDecision === "partial_cod"
          ? { text: tr(`আগে ${taka(r.advanceRequired)} অগ্রিম নিন`, `Take ${taka(r.advanceRequired)} in advance first`), color: colors.amber, bg: colors.amberSoft, icon: "wallet" as const }
          : { text: tr("পুরো COD-তে পাঠাতে পারেন", "Fine to send on full COD"), color: colors.green, bg: colors.greenSoft, icon: "checkmark-circle" as const };
    return (
      <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentContainerStyle={{ padding: 16, gap: 14 }}>
        <Card style={{ alignItems: "center", gap: 10, paddingVertical: 24 }}>
          <Ionicons name="checkmark-circle" size={52} color={colors.brand} />
          <Text style={styles.title}>{tr("লিড সেভ হয়েছে", "Lead saved")}</Text>
          <Text style={styles.muted}>{result.name || tr("কাস্টমার", "Customer")} · {prettyPhone(result.phone)}</Text>
          <View style={[styles.verdict, { backgroundColor: verdict.bg }]}>
            <Ionicons name={verdict.icon} size={20} color={verdict.color} />
            <Text style={{ color: verdict.color, fontWeight: "700", fontSize: 15, flex: 1 }}>{verdict.text}</Text>
          </View>
          {typeof ratio === "number" ? (
            <Text style={styles.muted}>{tr(
              `কুরিয়ার রেশিও ${bn(Math.round(ratio))}% · মোট ${bn(r.courier?.totalOrders ?? 0)}টি অর্ডার`,
              `Courier ratio ${Math.round(ratio)}% · ${r.courier?.totalOrders ?? 0} orders in total`,
            )}</Text>
          ) : (
            <Text style={styles.muted}>{tr("এই নম্বরের কুরিয়ার রেকর্ড নেই (নতুন কাস্টমার)", "No courier record for this number (new customer)")}</Text>
          )}
        </Card>
        <Button label={tr(tr("আরেকটা লিড যোগ করুন", "Add another lead"), "Add another lead")} icon="add" onPress={reset} />
        <Button label={tr(tr("অর্ডারের তালিকায় যান", "Go to orders"), "Go to orders")} tone="outline" onPress={() => router.replace("/leads")} />
      </ScrollView>
    );
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
      <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        <Card style={{ gap: 10 }}>
          <Text style={styles.section}>{tr("কাস্টমারের মেসেজ", "Customer's message")}</Text>
          <Text style={styles.muted}>{tr("Messenger বা WhatsApp থেকে পুরো মেসেজ কপি করে দিন। নাম, নম্বর, ঠিকানা নিজে থেকে বসে যাবে।", "Copy the whole message from Messenger or WhatsApp. Name, number and address fill in by themselves.")}</Text>
          <Button label={tr(tr("কপি করা মেসেজ বসান", "Paste copied message"), "Paste copied message")} icon="clipboard" onPress={pasteFromClipboard} />
          <TextInput
            value={pasted}
            onChangeText={fill}
            placeholder={tr(tr("অথবা এখানে মেসেজ লিখুন বা পেস্ট করুন", "Or type or paste the message here"), "Or type or paste the message here")}
            placeholderTextColor={colors.placeholder}
            multiline
            style={[styles.input, { minHeight: 90 }]}
          />
          {pasted.trim() ? (
            <Text style={{ color: phones.length ? colors.brand : colors.amber, fontWeight: "600" }}>
              {phones.length ? tr("তথ্য বসানো হয়েছে, নিচে মিলিয়ে নিন", "Details filled in, check them below") : tr("মেসেজে কোনো নম্বর পাওয়া যায়নি, নিচে নিজে লিখুন", "No number found in the message, type it below")}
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
          <Text style={styles.section}>{tr("অর্ডারের তথ্য", "Order details")}</Text>
          <Field label={tr(tr("মোবাইল নম্বর *", "Mobile number *"), "Mobile number *")} value={phone} onChange={setPhone} keyboard="phone-pad" placeholder="01XXXXXXXXX" />
          <Field label={tr(tr("নাম", "Name"), "Name")} value={name} onChange={setName} placeholder={tr(tr("কাস্টমারের নাম", "Customer's name"), "Customer's name")} />
          <Field label={tr(tr("ঠিকানা", "Address"), "Address")} value={address} onChange={setAddress} placeholder={tr(tr("বাসা, রোড, এলাকা", "House, road, area"), "House, road, area")} multiline />
          {district ? <Text style={styles.muted}>{tr("জেলা", "District")}: {DISTRICT_BN[district] ?? district}</Text> : null}
          <View style={{ flexDirection: "row", gap: 8 }}>
            <Chip label={tr(tr("ঢাকার ভেতরে", "Inside Dhaka"), "Inside Dhaka")} active={isDhaka} onPress={() => setIsDhaka(true)} />
            <Chip label={tr(tr("ঢাকার বাইরে", "Outside Dhaka"), "Outside Dhaka")} active={!isDhaka} onPress={() => setIsDhaka(false)} />
          </View>
          <Field label={tr(tr("পণ্য", "Product"), "Product")} value={product} onChange={setProduct} placeholder={tr(tr("যেমন: লাল শাড়ি ১টা", "e.g. 1 red saree"), "e.g. 1 red saree")} />
          <Field label={tr(tr("দাম (টাকা)", "Price (taka)"), "Price (taka)")} value={price} onChange={(v) => setPrice(v.replace(/[^0-9০-৯.]/g, ""))} keyboard="numeric" placeholder="0" />
          <Text style={styles.label}>{tr("অবস্থা", "Status")}</Text>
          <View style={{ flexDirection: "row", gap: 8 }}>
            <Chip label={tr(tr("অর্ডার কনফার্ম", "Order confirmed"), "Order confirmed")} active={status === "ordered"} onPress={() => setStatus("ordered")} />
            <Chip label={tr(tr("এখনো অসম্পূর্ণ", "Still incomplete"), "Still incomplete")} active={status === "incomplete"} onPress={() => setStatus("incomplete")} />
          </View>
        </Card>

        <Button label={tr(tr("সেভ করুন ও ঝুঁকি দেখুন", "Save and check risk"), "Save and check risk")} icon="shield-checkmark" onPress={save} loading={saving} />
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
        placeholderTextColor={colors.placeholder}
        keyboardType={keyboard}
        multiline={multiline}
        style={[styles.input, multiline ? { minHeight: 60 } : null]}
      />
    </View>
  );
}

const styles = themed(() =>
  StyleSheet.create({
  title: { fontSize: 20, fontWeight: "800", color: colors.text },
  section: { fontSize: 17, fontWeight: "800", color: colors.text },
  label: { fontSize: 14, fontWeight: "700", color: colors.text },
  muted: { fontSize: 14, color: colors.muted },
  input: { borderWidth: 1, borderColor: colors.border, borderRadius: 14, padding: 12, fontSize: 15.5, color: colors.text, backgroundColor: colors.card, textAlignVertical: "top" },
  verdict: { flexDirection: "row", alignItems: "center", gap: 8, borderRadius: 12, padding: 12, alignSelf: "stretch" },
  }),
);
