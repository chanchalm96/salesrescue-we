import { courierName } from "@/lib/leads";
import { useEffect, useState } from "react";
import { KeyboardAvoidingView, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { AddressHelp } from "@/components/address-help";
import { Button } from "@/components/ui";
import { api, errorText } from "@/lib/api";
import { bn } from "@/lib/format";
import { tr } from "@/lib/prefs";
import { colors, themed } from "@/lib/theme";

type Initial = { name: string; phone: string; address: string; cod: number; district?: string | null };

/** "Send to courier": shows what the courier will get, lets the owner fix it, then books. Same as the web dialog. */
export function CourierBookSheet<L>({
  leadId,
  provider,
  initial,
  visible,
  onClose,
  onBooked,
}: {
  leadId: string;
  provider?: string | null;
  initial: Initial;
  visible: boolean;
  onClose: () => void;
  onBooked: (lead: L) => void;
}) {
  const [name, setName] = useState(initial.name);
  const [phone, setPhone] = useState(initial.phone);
  const [address, setAddress] = useState(initial.address);
  const [cod, setCod] = useState(String(initial.cod));
  const [note, setNote] = useState("");
  const [altPhone, setAltPhone] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!visible) return;
    setName(initial.name);
    setPhone(initial.phone);
    setAddress(initial.address);
    setCod(String(initial.cod));
    setNote("");
    setAltPhone("");
    setError("");
  }, [visible, initial.name, initial.phone, initial.address, initial.cod]);

  const addressShort = address.trim().length < 8;
  const c = courierName(provider);
  const [areaStats, setAreaStats] = useState<{ provider: string; parcels: number; rate: number }[]>([]);
  const district = initial.district ?? "";
  useEffect(() => {
    if (!visible || !district) return;
    api<{ stats: { provider: string; parcels: number; rate: number }[] }>(`/api/dashboard/courier?district=${encodeURIComponent(district)}`)
      .then((d) => setAreaStats(d.stats))
      .catch(() => undefined);
  }, [visible, district]);
  const mine = areaStats.find((s) => s.provider === (provider ?? "steadfast"));
  const better = areaStats.find((s) => s.provider !== (provider ?? "steadfast") && s.rate >= (mine?.rate ?? 0) + 10);

  async function book() {
    setBusy(true);
    setError("");
    try {
      const data = await api<{ lead: L }>(`/api/dashboard/leads/${leadId}/courier`, {
        body: { name: name.trim(), phone: phone.trim(), address: address.trim(), cod: cod === "" ? undefined : Number(cod), note: note.trim(), altPhone: provider === "steadfast" ? altPhone.trim() : undefined },
      });
      onBooked(data.lead);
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
                <Text style={styles.title}>{tr(`${c}-এ পার্সেল বুক করুন`, `Book the parcel with ${c}`)}</Text>
                <Text style={styles.muted}>{tr("একবার মিলিয়ে নিন, কিছু ভুল থাকলে এখানেই ঠিক করুন।", "Check the details once and fix anything here.")}</Text>
              </View>
              <Pressable onPress={onClose} style={styles.close} hitSlop={8} accessibilityLabel={tr("বন্ধ", "Close")}>
                <Ionicons name="close" size={20} color={colors.text} />
              </Pressable>
            </View>

            {mine || better ? (
              <Text style={{ fontSize: 13, lineHeight: 19, color: better ? colors.amber : colors.muted, backgroundColor: better ? colors.amberSoft : colors.soft2, padding: 10, borderRadius: 12 }}>
                {mine ? tr(`${district}-এ আপনার ${c} পার্সেল: ${bn(mine.rate)}% ডেলিভারি হয়েছে (${bn(mine.parcels)}টার মধ্যে)।`, `Your ${c} parcels to ${district}: ${mine.rate}% delivered (of ${mine.parcels}).`) : ""}
                {better ? tr(` এই জেলায় ${courierName(better.provider)}-এ ${bn(better.rate)}% ডেলিভারি হয়েছে (${bn(better.parcels)}টা), ওটা ভালো হতে পারে।`, ` ${courierName(better.provider)} delivered ${better.rate}% of yours here (${better.parcels}), which may do better.`) : ""}
              </Text>
            ) : null}
            <Text style={styles.label}>{tr("কাস্টমারের নাম", "Customer name")}</Text>
            <TextInput value={name} onChangeText={setName} style={styles.input} placeholderTextColor={colors.placeholder} />

            <Text style={styles.label}>{tr("মোবাইল নম্বর", "Mobile number")}</Text>
            <TextInput value={phone} onChangeText={setPhone} keyboardType="phone-pad" style={styles.input} placeholderTextColor={colors.placeholder} />

            <Text style={styles.label}>{tr("পুরো ঠিকানা", "Full address")}</Text>
            <TextInput
              value={address}
              onChangeText={setAddress}
              multiline
              placeholder={tr("বাসা/রোড, এলাকা, থানা, জেলা", "House/road, area, thana, district")}
              placeholderTextColor={colors.placeholder}
              style={[styles.input, { minHeight: 84, textAlignVertical: "top", paddingTop: 12 }]}
            />
            <AddressHelp address={address} onPick={setAddress} />
            {addressShort ? (
              <Text style={{ color: colors.amber, fontSize: 13 }}>
                {tr("ঠিকানা অসম্পূর্ণ। এলাকা, থানা আর জেলা লিখুন, নইলে পার্সেল ফেরত আসতে পারে।", "The address looks incomplete. Add area, thana and district, or the parcel may come back.")}
              </Text>
            ) : null}

            <Text style={styles.label}>{tr("কাস্টমারের কাছ থেকে নেবে (COD, ৳)", "Collect from customer (COD, ৳)")}</Text>
            <TextInput value={cod} onChangeText={(v) => setCod(v.replace(/[^0-9]/g, ""))} keyboardType="numeric" style={styles.input} />
            <Text style={styles.small}>{tr("কাস্টমার পুরো টাকা দিয়ে দিলে ০ দিন।", "Put 0 if the customer already paid in full.")}</Text>

            {provider === "steadfast" ? (
              <>
                <Text style={styles.label}>{tr("বিকল্প নম্বর (ঐচ্ছিক)", "Second number (optional)")}</Text>
                <TextInput value={altPhone} onChangeText={(v) => setAltPhone(v.replace(/[^0-9+]/g, ""))} keyboardType="phone-pad" placeholder="01XXXXXXXXX" placeholderTextColor={colors.placeholder} style={styles.input} />
                <Text style={styles.small}>{tr("প্রথম নম্বরে না পেলে রাইডার এই নম্বরে কল দেবে।", "The rider calls this if the first number doesn't answer.")}</Text>
              </>
            ) : null}

            <Text style={styles.label}>{tr("রাইডারের জন্য নোট (ঐচ্ছিক)", "Note for the rider (optional)")}</Text>
            <TextInput value={note} onChangeText={setNote} placeholder={tr("যেমন: বিকেলে দিবেন", "e.g. deliver in the afternoon")} placeholderTextColor={colors.placeholder} style={styles.input} />

            {error ? <Text style={{ color: colors.red, marginTop: 6 }}>{error}</Text> : null}
            <Button label={tr(`${c}-এ বুক করুন`, `Book with ${c}`)} icon="cube" onPress={() => void book()} loading={busy} disabled={!phone.trim() || !address.trim()} style={{ marginTop: 10 }} />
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
