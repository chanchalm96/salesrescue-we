import { useMemo, useState } from "react";
import { KeyboardAvoidingView, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { Card, Chip } from "@/components/ui";
import { quote, RATES_CHECKED, type Area } from "@/lib/courier-rates";
import { taka } from "@/lib/format";
import { tr } from "@/lib/prefs";
import { colors, themed } from "@/lib/theme";

const clean = (v: string) => v.replace(/[০-৯]/g, (d) => String("০১২৩৪৫৬৭৮৯".indexOf(d))).replace(/[^\d.]/g, "");

/** What reaches the shop from one parcel after the courier and COD charges. Same rates as the website tool. */
export default function DeliveryCalcScreen() {
  const [courier, setCourier] = useState<"steadfast" | "own">("steadfast");
  const [area, setArea] = useState<Area>("dhaka");
  const [weight, setWeight] = useState("0.5");
  const [cod, setCod] = useState("1000");
  const [cost, setCost] = useState("");
  const [ownDhaka, setOwnDhaka] = useState("60");
  const [ownOutside, setOwnOutside] = useState("120");

  const q = useMemo(
    () => quote({ courier, area, weightKg: Number(weight) || 0.5, cod: Number(cod) || 0, own: { dhaka: Number(ownDhaka) || 0, outside: Number(ownOutside) || 0 } }),
    [courier, area, weight, cod, ownDhaka, ownOutside],
  );
  const profit = cost ? q.receive - (Number(cost) || 0) : null;

  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
      <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        <Card style={{ gap: 10 }}>
          <Text style={styles.label}>{tr("কুরিয়ার", "Courier")}</Text>
          <View style={styles.row}>
            <Chip label="Steadfast" active={courier === "steadfast"} onPress={() => setCourier("steadfast")} />
            <Chip label={tr("অন্য কুরিয়ার (নিজের রেট)", "Other courier (your rates)")} active={courier === "own"} onPress={() => setCourier("own")} />
          </View>
          <Text style={styles.label}>{tr("কোথায় যাবে (দোকান ঢাকায় ধরে)", "Where it goes (shop in Dhaka)")}</Text>
          <View style={styles.row}>
            <Chip label={tr("ঢাকা সিটি", "Dhaka city")} active={area === "dhaka"} onPress={() => setArea("dhaka")} />
            <Chip label={tr("ঢাকার আশেপাশে", "Around Dhaka")} active={area === "sub"} onPress={() => setArea("sub")} />
            <Chip label={tr("ঢাকার বাইরে", "Outside Dhaka")} active={area === "outside"} onPress={() => setArea("outside")} />
          </View>
          {courier === "own" ? (
            <View style={styles.row}>
              <Num label={tr("ঢাকার ভেতরে চার্জ", "Inside Dhaka")} value={ownDhaka} onChange={setOwnDhaka} />
              <Num label={tr("ঢাকার বাইরে চার্জ", "Outside Dhaka")} value={ownOutside} onChange={setOwnOutside} />
            </View>
          ) : null}
          <View style={styles.row}>
            <Num label={tr("ওজন (কেজি)", "Weight (kg)")} value={weight} onChange={setWeight} />
            <Num label={tr("কাস্টমার থেকে নেবেন", "Cash to collect")} value={cod} onChange={setCod} />
          </View>
          <Num label={tr("পণ্যের কেনা দাম (ঐচ্ছিক)", "Product cost (optional)")} value={cost} onChange={setCost} />
        </Card>

        <Card style={{ gap: 8, backgroundColor: colors.greenSoft }}>
          <Line label={tr("কুরিয়ার চার্জ", "Courier charge")} value={taka(q.charge)} />
          <Line label={tr("COD চার্জ (১%)", "COD charge (1%)")} value={taka(q.codCharge)} />
          <View style={{ height: 1, backgroundColor: colors.divider }} />
          <Line label={tr("আপনার হাতে আসবে", "Reaches you")} value={taka(q.receive)} big />
          {profit !== null ? <Line label={tr("পণ্যের দাম বাদে লাভ", "Profit after product cost")} value={taka(profit)} /> : null}
        </Card>
        <Text style={styles.small}>
          {courier === "steadfast"
            ? tr(`Steadfast-এর নিজের সাইটের হোম ডেলিভারি রেট (${RATES_CHECKED.bn}-এ দেখা)। কুরিয়ার রেট বদলাতে পারে।`, `Steadfast's own home-delivery rates (checked ${RATES_CHECKED.en}). Couriers can change rates.`)
            : tr("আপনার দেওয়া রেট আর ১% COD চার্জ ধরে হিসাব।", "Worked out from your rates and a 1% COD charge.")}
        </Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function Num({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <View style={{ flex: 1, minWidth: 140, gap: 4 }}>
      <Text style={styles.small}>{label}</Text>
      <TextInput value={value} onChangeText={(v) => onChange(clean(v))} keyboardType="decimal-pad" style={styles.input} />
    </View>
  );
}

function Line({ label, value, big }: { label: string; value: string; big?: boolean }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center" }}>
      <Text style={[styles.label, { flex: 1, fontWeight: big ? "800" : "500", fontSize: big ? 17 : 14.5 }]}>{label}</Text>
      <Text style={[styles.label, { fontSize: big ? 20 : 15, color: big ? colors.green : colors.text }]}>{value}</Text>
    </View>
  );
}

const styles = themed(() =>
  StyleSheet.create({
    label: { fontSize: 14.5, fontWeight: "700", color: colors.text },
    small: { fontSize: 12.5, color: colors.muted, lineHeight: 18 },
    row: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
    input: { borderWidth: 1, borderColor: colors.border, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, fontSize: 15, color: colors.text, backgroundColor: colors.card },
  }),
);
