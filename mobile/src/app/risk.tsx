import { useCallback, useState } from "react";
import { Alert, KeyboardAvoidingView, Pressable, RefreshControl, ScrollView, StyleSheet, Switch, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "expo-router";
import { Button, Card, Chip } from "@/components/ui";
import { api, errorText } from "@/lib/api";
import { bn, prettyPhone, timeAgo } from "@/lib/format";
import { colors, themed } from "@/lib/theme";
import { tr } from "@/lib/prefs";

type RiskSettings = {
  partialCodEnabled: boolean;
  riskThreshold: number;
  dhakaAdvance: number;
  outsideDhakaAdvance: number;
  redThreshold: number;
  redAction: "advance" | "full" | "block";
  otpRisky: boolean;
  bkashNumber: string;
  nagadNumber: string;
  payMode: "send_money" | "payment";
  smsProvider?: string;
};

type Entry = { id: string; phoneNormalized: string; reason: string | null; createdAt: string };

const RED_ACTIONS: { id: RiskSettings["redAction"]; label: string }[] = [
  { id: "advance", get label() { return tr("ডেলিভারি চার্জ অগ্রিম", "Delivery charge in advance"); } },
  { id: "full", get label() { return tr("পুরো টাকা অগ্রিম", "Full amount in advance"); } },
  { id: "block", get label() { return tr("অর্ডার নেবেন না", "Don't take the order"); } },
];

export default function RiskScreen() {
  const [settings, setSettings] = useState<RiskSettings | null>(null);
  const [saved, setSaved] = useState<string>("");
  const [entries, setEntries] = useState<Entry[]>([]);
  const [phone, setPhone] = useState("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState("");
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const [s, b] = await Promise.all([
        api<{ settings: RiskSettings }>("/api/dashboard/settings"),
        api<{ entries: Entry[] }>("/api/dashboard/blacklist"),
      ]);
      setSettings(s.settings);
      setSaved(JSON.stringify(pick(s.settings)));
      setEntries(b.entries);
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

  function update<K extends keyof RiskSettings>(key: K, value: RiskSettings[K]) {
    setSettings((s) => (s ? { ...s, [key]: value } : s));
  }

  async function save() {
    if (!settings) return;
    setBusy("save");
    try {
      const data = await api<{ settings: RiskSettings }>("/api/dashboard/settings", { method: "PATCH", body: pick(settings) });
      if (data.settings) setSettings(data.settings);
      setSaved(JSON.stringify(pick(data.settings ?? settings)));
      Alert.alert(tr("সেভ হয়েছে", "Saved"), tr("নতুন নিয়ম এখন থেকে কাজ করবে।", "The new rules work from now on."));
    } catch (e) {
      Alert.alert(tr("সেভ হয়নি", "Not saved"), errorText(e));
    } finally {
      setBusy("");
    }
  }

  async function addBlack() {
    if (!phone.trim()) return;
    setBusy("add");
    try {
      const data = await api<{ entry: Entry }>("/api/dashboard/blacklist", { body: { phone, reason } });
      setEntries((list) => [data.entry, ...list]);
      setPhone("");
      setReason("");
    } catch (e) {
      Alert.alert(tr("যোগ হয়নি", "Not added"), errorText(e));
    } finally {
      setBusy("");
    }
  }

  function removeBlack(entry: Entry) {
    Alert.alert(tr("ব্ল্যাকলিস্ট থেকে সরাবেন?", "Remove from blacklist?"), prettyPhone(entry.phoneNormalized), [
      { text: tr("না", "No"), style: "cancel" },
      {
        text: tr("সরান", "Remove"),
        style: "destructive",
        onPress: async () => {
          try {
            await api(`/api/dashboard/blacklist/${entry.id}`, { method: "DELETE" });
            setEntries((list) => list.filter((e) => e.id !== entry.id));
          } catch (e) {
            Alert.alert(tr("হয়নি", "Failed"), errorText(e));
          }
        },
      },
    ]);
  }

  const dirty = settings ? JSON.stringify(pick(settings)) !== saved : false;

  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }} keyboardVerticalOffset={90}>
      <ScrollView
        style={{ flex: 1, backgroundColor: colors.bg }}
        contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 40 }}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); void load(); }} />}
      >
        {settings ? (
          <Card style={{ gap: 12 }}>
            <Text style={styles.section}>{tr("আংশিক COD ও অগ্রিম", "Partial COD & advance")}</Text>
            <Row
              title={tr("আংশিক COD চালু", "Partial COD on")}
              sub={tr("ঝুঁকিপূর্ণ কাস্টমারকে আগে bKash/Nagad-এ অগ্রিম দিতে বলা হবে", "Risky customers are asked to pay an advance by bKash/Nagad first")}
              value={settings.partialCodEnabled}
              onChange={(v) => update("partialCodEnabled", v)}
            />
            <NumField label={tr("রেশিও কত % এর নিচে হলে ঝুঁকিপূর্ণ", "Risky when the ratio is below (%)")} value={settings.riskThreshold} max={100} onChange={(v) => update("riskThreshold", v)} />
            <View style={{ flexDirection: "row", gap: 10 }}>
              <View style={{ flex: 1 }}>
                <NumField label={tr("ঢাকার অগ্রিম (৳)", "Dhaka advance (৳)")} value={settings.dhakaAdvance} onChange={(v) => update("dhakaAdvance", v)} />
              </View>
              <View style={{ flex: 1 }}>
                <NumField label={tr("ঢাকার বাইরে (৳)", "Outside Dhaka (৳)")} value={settings.outsideDhakaAdvance} onChange={(v) => update("outsideDhakaAdvance", v)} />
              </View>
            </View>
            {Math.max(settings.dhakaAdvance, settings.outsideDhakaAdvance) > 150 ? (
              <Text style={[styles.warn]}>{tr("ডেলিভারি চার্জের চেয়ে বেশি অগ্রিম নিলে ৪৮ ঘণ্টার মধ্যে কুরিয়ারে দিতে হয় (ডিজিটাল কমার্স নির্দেশিকা)। ডেলিভারি চার্জের সমান রাখাই নিরাপদ।", "An advance above the delivery charge must be handed to the courier within 48 hours (Digital Commerce Guidelines). Keeping it equal to the delivery charge is safest.")}</Text>
            ) : null}
            <View style={styles.divider} />
            <Text style={styles.label}>{tr("খুব ঝুঁকির নম্বর", "Very risky numbers")}</Text>
            <NumField label={tr("রেশিও কত % এর নিচে হলে", "When the ratio is below (%)")} value={settings.redThreshold} max={100} onChange={(v) => update("redThreshold", v)} />
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
              {RED_ACTIONS.map((a) => (
                <Chip key={a.id} label={a.label} active={settings.redAction === a.id} onPress={() => update("redAction", a.id)} />
              ))}
            </View>
            {settings.redAction === "block" ? <Text style={styles.muted}>{tr('কিছু আসল কাস্টমারও ফিরে যেতে পারেন। আগে "পুরো টাকা অগ্রিম" চেষ্টা করুন।', 'Some real customers may leave too. Try "Full amount in advance" first.')}</Text> : null}
            {settings.redAction === "full" ? <Text style={styles.muted}>{tr("পুরো টাকা নিলে ৪৮ ঘণ্টার মধ্যে কুরিয়ারে দিন।", "If you take the full amount, hand it to the courier within 48 hours.")}</Text> : null}
            <View style={styles.divider} />
            <Row
              title={tr("নতুন বা ঝুঁকির নম্বরে SMS কোড", "SMS code for new or risky numbers")}
              sub={tr("অর্ডার পেজে কাস্টমারের ফোনে কোড যাবে, কোড দিলে তবেই অর্ডার সেভ হবে", "A code goes to the customer's phone on the order page; the order saves only after they enter it")}
              value={settings.otpRisky}
              onChange={(v) => update("otpRisky", v)}
            />
            {settings.otpRisky && settings.smsProvider === "none" ? <Text style={styles.warn}>{tr("কাজ করতে হলে সেটিংসে SMS গেটওয়ে যুক্ত করুন।", "Add an SMS gateway in Settings for this to work.")}</Text> : null}
            <TextField label={tr("bKash নম্বর", "bKash number")} value={settings.bkashNumber} onChange={(v) => update("bkashNumber", v)} />
            <TextField label={tr("Nagad নম্বর", "Nagad number")} value={settings.nagadNumber} onChange={(v) => update("nagadNumber", v)} />
            <Text style={styles.label}>{tr("ক্রেতা অগ্রিম পাঠাবেন কীভাবে", "How buyers send the advance")}</Text>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
              <Chip label={tr("Send Money (পার্সোনাল নম্বর)", "Send Money (personal)")} active={settings.payMode !== "payment"} onPress={() => update("payMode", "send_money")} />
              <Chip label={tr("Payment (মার্চেন্ট নম্বর)", "Payment (merchant)")} active={settings.payMode === "payment"} onPress={() => update("payMode", "payment")} />
            </View>
            <Button label={dirty ? tr("সেভ করুন", "Save") : tr("সব সেভ করা আছে", "All saved")} icon="checkmark" onPress={save} loading={busy === "save"} disabled={!dirty} />
          </Card>
        ) : null}

        <Card style={{ gap: 12 }}>
          <Text style={styles.section}>{tr("ব্ল্যাকলিস্ট", "Blacklist")} {entries.length ? `(${bn(entries.length)})` : ""}</Text>
          <Text style={styles.muted}>{tr("এই নম্বরগুলো থেকে অর্ডার নেওয়া হবে না।", "Orders from these numbers won't be taken.")}</Text>
          <TextField label={tr("মোবাইল নম্বর", "Mobile number")} value={phone} onChange={setPhone} keyboard="phone-pad" placeholder="01XXXXXXXXX" />
          <TextField label={tr("কারণ (ইচ্ছামতো)", "Reason (optional)")} value={reason} onChange={setReason} placeholder={tr("যেমন: পার্সেল ফেরত দিয়েছে", "e.g. returned a parcel")} />
          <Button label={tr("ব্ল্যাকলিস্টে যোগ করুন", "Add to blacklist")} icon="ban" tone="danger" onPress={addBlack} loading={busy === "add"} disabled={!phone.trim()} />
          {entries.map((e) => (
            <View key={e.id} style={styles.entry}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 16, fontWeight: "700", color: colors.text }}>{prettyPhone(e.phoneNormalized)}</Text>
                <Text style={styles.muted}>{[e.reason, timeAgo(e.createdAt)].filter(Boolean).join(" · ")}</Text>
              </View>
              <Pressable onPress={() => removeBlack(e)} hitSlop={10} style={{ padding: 6 }}>
                <Ionicons name="trash-outline" size={20} color={colors.red} />
              </Pressable>
            </View>
          ))}
        </Card>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function pick(s: RiskSettings) {
  return {
    partialCodEnabled: s.partialCodEnabled,
    riskThreshold: s.riskThreshold,
    dhakaAdvance: s.dhakaAdvance,
    outsideDhakaAdvance: s.outsideDhakaAdvance,
    redThreshold: s.redThreshold,
    redAction: s.redAction,
    otpRisky: Boolean(s.otpRisky),
    bkashNumber: s.bkashNumber ?? "",
    nagadNumber: s.nagadNumber ?? "",
    payMode: s.payMode === "payment" ? "payment" : "send_money",
  };
}

function Row({ title, sub, value, onChange }: { title: string; sub?: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <Pressable onPress={() => onChange(!value)} style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
      <View style={{ flex: 1 }}>
        <Text style={{ fontSize: 15.5, fontWeight: "700", color: colors.text }}>{title}</Text>
        {sub ? <Text style={styles.muted}>{sub}</Text> : null}
      </View>
      <Switch value={value} onValueChange={onChange} trackColor={{ true: colors.brand, false: colors.track }} thumbColor="#fff" />
    </Pressable>
  );
}

function NumField({ label, value, onChange, max }: { label: string; value: number; onChange: (v: number) => void; max?: number }) {
  return (
    <TextField
      label={label}
      value={String(value ?? 0)}
      keyboard="numeric"
      onChange={(t) => {
        const n = Number(t.replace(/[^0-9]/g, "")) || 0;
        onChange(max ? Math.min(max, n) : n);
      }}
    />
  );
}

function TextField({
  label,
  value,
  onChange,
  keyboard,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  keyboard?: "numeric" | "phone-pad";
  placeholder?: string;
}) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={styles.label}>{label}</Text>
      <TextInput value={value} onChangeText={onChange} keyboardType={keyboard} placeholder={placeholder} placeholderTextColor={colors.placeholder} style={styles.input} />
    </View>
  );
}

const styles = themed(() =>
  StyleSheet.create({
  section: { fontSize: 17, fontWeight: "800", color: colors.text },
  label: { fontSize: 14, fontWeight: "700", color: colors.text },
  muted: { fontSize: 13.5, color: colors.muted },
  warn: { fontSize: 13.5, color: colors.amber, backgroundColor: colors.amberSoft, borderRadius: 12, padding: 10 },
  divider: { height: 1, backgroundColor: colors.divider },
  input: { borderWidth: 1, borderColor: colors.border, borderRadius: 14, padding: 12, fontSize: 15.5, color: colors.text, backgroundColor: colors.card },
  entry: { flexDirection: "row", alignItems: "center", gap: 8, borderTopWidth: 1, borderTopColor: colors.divider, paddingTop: 10 },
  }),
);
