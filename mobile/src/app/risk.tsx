import { useCallback, useState } from "react";
import { Alert, KeyboardAvoidingView, Pressable, RefreshControl, ScrollView, StyleSheet, Switch, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "expo-router";
import { Button, Card, Chip } from "@/components/ui";
import { api, errorText } from "@/lib/api";
import { bn, prettyPhone, timeAgo } from "@/lib/format";
import { colors } from "@/lib/theme";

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
  smsProvider?: string;
};

type Entry = { id: string; phoneNormalized: string; reason: string | null; createdAt: string };

const RED_ACTIONS: { id: RiskSettings["redAction"]; label: string }[] = [
  { id: "advance", label: "ডেলিভারি চার্জ অগ্রিম" },
  { id: "full", label: "পুরো টাকা অগ্রিম" },
  { id: "block", label: "অর্ডার নেবেন না" },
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
      Alert.alert("লোড হয়নি", errorText(e));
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
      Alert.alert("সেভ হয়েছে", "নতুন নিয়ম এখন থেকে কাজ করবে।");
    } catch (e) {
      Alert.alert("সেভ হয়নি", errorText(e));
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
      Alert.alert("যোগ হয়নি", errorText(e));
    } finally {
      setBusy("");
    }
  }

  function removeBlack(entry: Entry) {
    Alert.alert("ব্ল্যাকলিস্ট থেকে সরাবেন?", prettyPhone(entry.phoneNormalized), [
      { text: "না", style: "cancel" },
      {
        text: "সরান",
        style: "destructive",
        onPress: async () => {
          try {
            await api(`/api/dashboard/blacklist/${entry.id}`, { method: "DELETE" });
            setEntries((list) => list.filter((e) => e.id !== entry.id));
          } catch (e) {
            Alert.alert("হয়নি", errorText(e));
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
            <Text style={styles.section}>আংশিক COD ও অগ্রিম</Text>
            <Row
              title="আংশিক COD চালু"
              sub="ঝুঁকিপূর্ণ কাস্টমারকে আগে bKash/Nagad-এ অগ্রিম দিতে বলা হবে"
              value={settings.partialCodEnabled}
              onChange={(v) => update("partialCodEnabled", v)}
            />
            <NumField label="রেশিও কত % এর নিচে হলে ঝুঁকিপূর্ণ" value={settings.riskThreshold} max={100} onChange={(v) => update("riskThreshold", v)} />
            <View style={{ flexDirection: "row", gap: 10 }}>
              <View style={{ flex: 1 }}>
                <NumField label="ঢাকার অগ্রিম (৳)" value={settings.dhakaAdvance} onChange={(v) => update("dhakaAdvance", v)} />
              </View>
              <View style={{ flex: 1 }}>
                <NumField label="ঢাকার বাইরে (৳)" value={settings.outsideDhakaAdvance} onChange={(v) => update("outsideDhakaAdvance", v)} />
              </View>
            </View>
            {Math.max(settings.dhakaAdvance, settings.outsideDhakaAdvance) > 150 ? (
              <Text style={[styles.warn]}>ডেলিভারি চার্জের চেয়ে বেশি অগ্রিম নিলে ৪৮ ঘণ্টার মধ্যে কুরিয়ারে দিতে হয় (ডিজিটাল কমার্স নির্দেশিকা)। ডেলিভারি চার্জের সমান রাখাই নিরাপদ।</Text>
            ) : null}
            <View style={styles.divider} />
            <Text style={styles.label}>খুব ঝুঁকির নম্বর</Text>
            <NumField label="রেশিও কত % এর নিচে হলে" value={settings.redThreshold} max={100} onChange={(v) => update("redThreshold", v)} />
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
              {RED_ACTIONS.map((a) => (
                <Chip key={a.id} label={a.label} active={settings.redAction === a.id} onPress={() => update("redAction", a.id)} />
              ))}
            </View>
            {settings.redAction === "block" ? <Text style={styles.muted}>কিছু আসল কাস্টমারও ফিরে যেতে পারেন। আগে "পুরো টাকা অগ্রিম" চেষ্টা করুন।</Text> : null}
            {settings.redAction === "full" ? <Text style={styles.muted}>পুরো টাকা নিলে ৪৮ ঘণ্টার মধ্যে কুরিয়ারে দিন।</Text> : null}
            <View style={styles.divider} />
            <Row
              title="নতুন বা ঝুঁকির নম্বরে SMS কোড"
              sub="অর্ডার পেজে কাস্টমারের ফোনে কোড যাবে, কোড দিলে তবেই অর্ডার সেভ হবে"
              value={settings.otpRisky}
              onChange={(v) => update("otpRisky", v)}
            />
            {settings.otpRisky && settings.smsProvider === "none" ? <Text style={styles.warn}>কাজ করতে হলে সেটিংসে SMS গেটওয়ে যুক্ত করুন।</Text> : null}
            <TextField label="bKash নম্বর" value={settings.bkashNumber} onChange={(v) => update("bkashNumber", v)} />
            <TextField label="Nagad নম্বর" value={settings.nagadNumber} onChange={(v) => update("nagadNumber", v)} />
            <Button label={dirty ? "সেভ করুন" : "সব সেভ করা আছে"} icon="checkmark" onPress={save} loading={busy === "save"} disabled={!dirty} />
          </Card>
        ) : null}

        <Card style={{ gap: 12 }}>
          <Text style={styles.section}>ব্ল্যাকলিস্ট {entries.length ? `(${bn(entries.length)})` : ""}</Text>
          <Text style={styles.muted}>এই নম্বরগুলো থেকে অর্ডার নেওয়া হবে না।</Text>
          <TextField label="মোবাইল নম্বর" value={phone} onChange={setPhone} keyboard="phone-pad" placeholder="01XXXXXXXXX" />
          <TextField label="কারণ (ইচ্ছামতো)" value={reason} onChange={setReason} placeholder="যেমন: পার্সেল ফেরত দিয়েছে" />
          <Button label="ব্ল্যাকলিস্টে যোগ করুন" icon="ban" tone="danger" onPress={addBlack} loading={busy === "add"} disabled={!phone.trim()} />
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
  };
}

function Row({ title, sub, value, onChange }: { title: string; sub?: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <Pressable onPress={() => onChange(!value)} style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
      <View style={{ flex: 1 }}>
        <Text style={{ fontSize: 15.5, fontWeight: "700", color: colors.text }}>{title}</Text>
        {sub ? <Text style={styles.muted}>{sub}</Text> : null}
      </View>
      <Switch value={value} onValueChange={onChange} trackColor={{ true: colors.brand, false: "#cbd5e1" }} thumbColor="#fff" />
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
      <TextInput value={value} onChangeText={onChange} keyboardType={keyboard} placeholder={placeholder} placeholderTextColor="#94a3b8" style={styles.input} />
    </View>
  );
}

const styles = StyleSheet.create({
  section: { fontSize: 17, fontWeight: "800", color: colors.text },
  label: { fontSize: 14, fontWeight: "700", color: colors.text },
  muted: { fontSize: 13.5, color: colors.muted },
  warn: { fontSize: 13.5, color: colors.amber, backgroundColor: colors.amberSoft, borderRadius: 12, padding: 10 },
  divider: { height: 1, backgroundColor: "#eef2f1" },
  input: { borderWidth: 1, borderColor: colors.border, borderRadius: 14, padding: 12, fontSize: 15.5, color: colors.text, backgroundColor: "#fff" },
  entry: { flexDirection: "row", alignItems: "center", gap: 8, borderTopWidth: 1, borderTopColor: "#eef2f1", paddingTop: 10 },
});
