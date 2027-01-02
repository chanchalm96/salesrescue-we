import { useEffect, useState } from "react";
import { KeyboardAvoidingView, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Button, Chip } from "@/components/ui";
import { ProductSearch, pickedItems, type PickedProduct } from "@/components/product-search";
import { api, errorText } from "@/lib/api";
import { tr } from "@/lib/prefs";
import { colors, themed } from "@/lib/theme";

type Initial = {
  customerName: string | null;
  address: string | null;
  isDhaka: boolean;
  productSummary: string | null;
  cartValue: number;
  wcOrderState?: string | null;
  linkedProduct?: string | null;
};

/**
 * "অর্ডারের তথ্য বসান": fill in or correct name, address, area, product and price on a lead,
 * e.g. one from Messenger that came without them. Same as the web dialog.
 */
export function LeadDetailsSheet<L>({
  leadId,
  initial,
  visible,
  onClose,
  onSaved,
}: {
  leadId: string;
  initial: Initial;
  visible: boolean;
  onClose: () => void;
  onSaved: (lead: L) => void;
}) {
  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [isDhaka, setIsDhaka] = useState(true);
  const [product, setProduct] = useState("");
  const [price, setPrice] = useState("");
  const [item, setItem] = useState<PickedProduct | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const wooLocked = Boolean(initial.wcOrderState && initial.wcOrderState !== "failed");

  useEffect(() => {
    if (!visible) return;
    setName(initial.customerName ?? "");
    setAddress(initial.address ?? "");
    setIsDhaka(initial.isDhaka);
    setProduct(initial.productSummary ?? "");
    setPrice(initial.cartValue ? String(initial.cartValue) : "");
    setItem(null);
    setError("");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  async function save() {
    setBusy(true);
    setError("");
    const details: Record<string, unknown> = { customerName: name, address, isDhaka, productSummary: product, cartValue: price };
    const productChanged = product !== (initial.productSummary ?? "");
    if (!wooLocked && (item || productChanged)) details.items = pickedItems(item, product, price) ?? [];
    try {
      const data = await api<{ lead: L }>(`/api/dashboard/leads/${leadId}`, { method: "PATCH", body: { details } });
      onSaved(data.lead);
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
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 10, paddingBottom: 8 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
              <Text style={[styles.title, { flex: 1 }]}>{tr("অর্ডারের তথ্য", "Order details")}</Text>
              <Pressable onPress={onClose} style={styles.close} hitSlop={8} accessibilityLabel={tr("বন্ধ", "Close")}>
                <Ionicons name="close" size={20} color={colors.text} />
              </Pressable>
            </View>
            <Text style={styles.label}>{tr("নাম", "Name")}</Text>
            <TextInput value={name} onChangeText={setName} style={styles.input} maxLength={120} />
            <Text style={styles.label}>{tr("ঠিকানা", "Address")}</Text>
            <TextInput value={address} onChangeText={setAddress} style={[styles.input, { minHeight: 70, textAlignVertical: "top", paddingTop: 12 }]} multiline maxLength={500} />
            <Text style={styles.label}>{tr("ডেলিভারি এলাকা", "Delivery area")}</Text>
            <View style={{ flexDirection: "row", gap: 8 }}>
              <Chip label={tr("ঢাকার ভেতরে", "Inside Dhaka")} active={isDhaka} onPress={() => setIsDhaka(true)} />
              <Chip label={tr("ঢাকার বাইরে", "Outside Dhaka")} active={!isDhaka} onPress={() => setIsDhaka(false)} />
            </View>
            {wooLocked ? (
              <Text style={styles.small}>{tr("এই লিডের WooCommerce অর্ডার আগেই বানানো হয়েছে, তাই সাইটের পণ্য বদলানো যাবে না।", "This lead's WooCommerce order already exists, so its site product can't change here.")}</Text>
            ) : null}
            <ProductSearch label={tr("পণ্য", "Product")} value={product} onChange={setProduct} onPrice={(n) => setPrice(String(n))} picked={item} onPicked={setItem} />
            {initial.linkedProduct && !item && product === (initial.productSummary ?? "") ? (
              <Text style={[styles.small, { color: colors.brand }]}>{tr("ওয়েবসাইটের পণ্য যুক্ত আছে", "A website product is linked")}: {initial.linkedProduct}</Text>
            ) : null}
            <Text style={styles.label}>{tr("দাম (টাকা)", "Price (taka)")}</Text>
            <TextInput value={price} onChangeText={(v) => setPrice(v.replace(/[^0-9০-৯.]/g, ""))} keyboardType="numeric" style={styles.input} placeholder="0" placeholderTextColor={colors.placeholder} />
            {error ? <Text style={{ color: colors.red }}>{error}</Text> : null}
            <Button label={tr("সেভ করুন", "Save")} onPress={() => void save()} loading={busy} style={{ marginTop: 6 }} />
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
    sheet: { backgroundColor: colors.bg, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, maxHeight: "94%" },
    title: { fontSize: 19, fontWeight: "800", color: colors.text },
    small: { color: colors.muted, fontSize: 12.5 },
    label: { fontSize: 14, fontWeight: "700", color: colors.text },
    input: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: 14, paddingHorizontal: 14, minHeight: 50, fontSize: 16, color: colors.text },
    close: { width: 36, height: 36, borderRadius: 18, borderWidth: 1, borderColor: colors.border, alignItems: "center", justifyContent: "center" },
  }),
);
