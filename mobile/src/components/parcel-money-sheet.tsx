import { courierName } from "@/lib/leads";
import { useEffect, useState } from "react";
import { KeyboardAvoidingView, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Button } from "@/components/ui";
import { api, errorText } from "@/lib/api";
import { tr } from "@/lib/prefs";
import { colors, themed } from "@/lib/theme";

const digits = (v: string) => v.replace(/[^0-9]/g, "").slice(0, 8);
const asText = (n: number | null | undefined) => (n === null || n === undefined ? "" : String(n));

/**
 * A parcel booked in the courier's own app (e.g. Steadfast pick-n-drop): put its consignment ID on
 * the lead so it counts in the money tab. Also its charge and what the shop paid the supplier.
 * Same as the web dialog.
 */
export function ParcelMoneySheet<L>({
  leadId,
  provider,
  linked,
  initial,
  visible,
  onClose,
  onSaved,
}: {
  leadId: string;
  provider?: string | null;
  linked: boolean;
  initial: { cod: number; charge?: number | null; supplierCost?: number | null };
  visible: boolean;
  onClose: () => void;
  onSaved: (lead: L) => void;
}) {
  const c = courierName(provider);
  const [cid, setCid] = useState("");
  const [cod, setCod] = useState(String(initial.cod));
  const [charge, setCharge] = useState(asText(initial.charge));
  const [supplier, setSupplier] = useState(asText(initial.supplierCost));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!visible) return;
    setCid("");
    setCod(String(initial.cod));
    setCharge(asText(initial.charge));
    setSupplier(asText(initial.supplierCost));
    setError("");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  async function post(body: Record<string, unknown>): Promise<L> {
    const data = await api<{ lead: L }>(`/api/dashboard/leads/${leadId}/parcel`, { body });
    return data.lead;
  }

  async function save() {
    setBusy(true);
    setError("");
    try {
      let next: L | null = null;
      const chargeValue = charge === "" ? null : Number(charge);
      if (!linked) next = await post({ action: "link", consignmentId: cid.trim(), cod: cod === "" ? undefined : Number(cod), charge: chargeValue });
      else if (chargeValue !== (initial.charge ?? null)) next = await post({ action: "charge", charge: chargeValue });
      const supplierValue = supplier === "" ? null : Number(supplier);
      if (supplierValue !== (initial.supplierCost ?? null)) next = await post({ action: "supplier", supplierCost: supplierValue });
      if (next) onSaved(next);
      onClose();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior="padding" style={styles.backdrop}>
        <Pressable style={{ flex: 1 }} onPress={onClose} />
        <View style={styles.sheet}>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 6, paddingBottom: 8 }}>
            <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 10 }}>
              <View style={{ flex: 1 }}>
                <Text style={styles.title}>{linked ? tr("পার্সেলের খরচ", "Parcel costs") : tr(`${c}-এ নিজে বুক করা পার্সেল`, `Parcel you booked in ${c}`)}</Text>
                <Text style={styles.muted}>
                  {linked
                    ? tr("চার্জ আর সাপ্লায়ারের দাম লিখলে এই অর্ডারের লাভ ঠিকঠাক আসবে।", "With the charge and supplier price, this order's profit comes out right.")
                    : tr(`${c}-এর অ্যাপ থেকে (যেমন পিক অ্যান্ড ড্রপ) বুক করে থাকলে আইডিটা বসান। ডেলিভারির খবর আর COD নিজে থেকেই হিসাবে আসবে।`, `Booked in the ${c} app (e.g. pick and drop)? Enter the ID. Delivery news and COD then come into the books by themselves.`)}
                </Text>
              </View>
              <Pressable onPress={onClose} style={styles.close} hitSlop={8} accessibilityLabel={tr("বন্ধ", "Close")}>
                <Ionicons name="close" size={20} color={colors.text} />
              </Pressable>
            </View>

            {!linked ? (
              <>
                <Text style={styles.label}>{tr("কনসাইনমেন্ট আইডি", "Consignment ID")}</Text>
                <TextInput value={cid} onChangeText={(v) => setCid(v.replace(/\s+/g, "").slice(0, 40))} autoCapitalize="characters" placeholder="131822154" placeholderTextColor={colors.placeholder} style={styles.input} />
                <Text style={styles.label}>{tr("কাস্টমারের কাছ থেকে আদায় (COD, ৳)", "Collect from customer (COD, ৳)")}</Text>
                <TextInput value={cod} onChangeText={(v) => setCod(digits(v))} keyboardType="numeric" style={styles.input} />
              </>
            ) : null}

            <Text style={styles.label}>{tr("কুরিয়ার চার্জ (৳, ঐচ্ছিক)", "Courier charge (৳, optional)")}</Text>
            <TextInput value={charge} onChangeText={(v) => setCharge(digits(v))} keyboardType="numeric" placeholder={tr("যেমন: ৯৫", "e.g. 95")} placeholderTextColor={colors.placeholder} style={styles.input} />
            <Text style={styles.small}>{tr("খালি রাখলে আপনার সেট করা ঢাকা/ঢাকার বাইরের চার্জ ধরা হবে।", "Left empty, your usual Dhaka/outside charge is used.")}</Text>

            <Text style={styles.label}>{tr("সাপ্লায়ারকে কত দিলেন (৳, ঐচ্ছিক)", "Paid to supplier (৳, optional)")}</Text>
            <TextInput value={supplier} onChangeText={(v) => setSupplier(digits(v))} keyboardType="numeric" placeholder={tr("যেমন: ৯০০", "e.g. 900")} placeholderTextColor={colors.placeholder} style={styles.input} />
            <Text style={styles.small}>{tr("লিখলে লাভের হিসাবে এই অর্ডারের পণ্যের খরচ এটাই ধরা হবে, % নয়।", "If set, profit uses this as the order's product cost instead of the %.")}</Text>

            {error ? <Text style={{ color: colors.red, marginTop: 6 }}>{error}</Text> : null}
            <Button label={linked ? tr("সেভ করুন", "Save") : tr("পার্সেল যুক্ত করুন", "Add parcel")} icon={linked ? undefined : "link"} onPress={() => void save()} loading={busy} disabled={!linked && cid.trim().length < 4} style={{ marginTop: 10 }} />
            <Button label={tr("বাতিল", "Cancel")} tone="outline" onPress={onClose} />
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = themed(() =>
  StyleSheet.create({
    backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.45)" },
    sheet: { backgroundColor: colors.bg, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, maxHeight: "92%" },
    title: { fontSize: 19, fontWeight: "800", color: colors.text },
    muted: { color: colors.muted, fontSize: 14, marginTop: 4 },
    small: { color: colors.muted, fontSize: 12.5 },
    label: { fontSize: 14, fontWeight: "700", color: colors.text, marginTop: 10 },
    input: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: 14, paddingHorizontal: 14, minHeight: 50, fontSize: 16, color: colors.text },
    close: { width: 36, height: 36, borderRadius: 18, borderWidth: 1, borderColor: colors.border, alignItems: "center", justifyContent: "center" },
  }),
);
