import { useCallback, useState } from "react";
import { Alert, KeyboardAvoidingView, Pressable, RefreshControl, ScrollView, StyleSheet, Switch, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect } from "expo-router";
import { Button, Card, Chip } from "@/components/ui";
import { api, errorText } from "@/lib/api";
import { useSession } from "@/lib/session";
import { colors } from "@/lib/theme";

type S = {
  name: string;
  ownerName: string;
  phone: string | null;
  smsProvider: string;
  smsApiKey: string;
  smsSenderId: string;
  smsDelayMinutes: number;
  smsTemplateBn: string;
  followupEnabled: boolean;
  followupMinCart: number;
  followupDelayHours: number;
  followupTemplateBn: string;
  reviewLink: string;
  avgReturnCost: number;
  telegramChatId: string;
  allowedDomains: string;
};

const KEYS: (keyof S)[] = [
  "name",
  "ownerName",
  "phone",
  "smsProvider",
  "smsApiKey",
  "smsSenderId",
  "smsDelayMinutes",
  "smsTemplateBn",
  "followupEnabled",
  "followupMinCart",
  "followupDelayHours",
  "followupTemplateBn",
  "reviewLink",
  "avgReturnCost",
  "telegramChatId",
  "allowedDomains",
];

const PROVIDERS = [
  { id: "none", label: "বন্ধ" },
  { id: "greenweb", label: "GreenWeb" },
  { id: "bulksmsbd", label: "BulkSMSBD" },
];

function pick(s: S): S {
  const out = {} as Record<string, unknown>;
  for (const k of KEYS) out[k] = s[k] ?? "";
  return out as S;
}

export default function Settings() {
  const { refresh } = useSession();
  const [s, setS] = useState<S | null>(null);
  const [saved, setSaved] = useState<S | null>(null);
  const [showKey, setShowKey] = useState(false);
  const [busy, setBusy] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const data = await api<{ settings: S }>("/api/dashboard/settings");
      setS(pick(data.settings));
      setSaved(pick(data.settings));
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

  function up<K extends keyof S>(k: K, v: S[K]) {
    setS((x) => (x ? { ...x, [k]: v } : x));
  }

  const changes: Partial<S> = {};
  if (s && saved) for (const k of KEYS) if (s[k] !== saved[k]) (changes as Record<string, unknown>)[k] = s[k];
  const dirty = Object.keys(changes).length > 0;

  async function save() {
    setBusy(true);
    try {
      const data = await api<{ settings: S }>("/api/dashboard/settings", { method: "PATCH", body: changes });
      setS(pick(data.settings));
      setSaved(pick(data.settings));
      if ("name" in changes || "ownerName" in changes) void refresh();
      Alert.alert("সেভ হয়েছে", "আপনার সেটিংস সেভ হয়েছে।");
    } catch (e) {
      Alert.alert("সেভ হয়নি", errorText(e));
    } finally {
      setBusy(false);
    }
  }

  if (!s) return <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} refreshControl={<RefreshControl refreshing onRefresh={() => undefined} />} />;

  const customProvider = !PROVIDERS.some((p) => p.id === s.smsProvider);

  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }} keyboardVerticalOffset={90}>
      <ScrollView
        style={{ flex: 1, backgroundColor: colors.bg }}
        contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: dirty ? 110 : 40 }}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); void load(); }} />}
      >
        <Card style={{ gap: 10 }}>
          <Text style={styles.section}>দোকানের তথ্য</Text>
          <Field label="দোকানের নাম" value={s.name} onChange={(v) => up("name", v)} />
          <Field label="আপনার নাম" value={s.ownerName} onChange={(v) => up("ownerName", v)} />
          <Field label="দোকানের ফোন" value={s.phone ?? ""} onChange={(v) => up("phone", v)} keyboard="phone-pad" />
          <Field
            label="একটা পার্সেল ফেরত এলে গড় ক্ষতি (৳)"
            value={String(s.avgReturnCost)}
            onChange={(v) => up("avgReturnCost", Number(v.replace(/[^0-9]/g, "")) || 0)}
            keyboard="numeric"
          />
        </Card>

        <Card style={{ gap: 10 }}>
          <Text style={styles.section}>অসম্পূর্ণ অর্ডারে SMS</Text>
          <Text style={styles.muted}>চেকআউট শুরু করে শেষ না করলে কাস্টমারকে বাংলায় SMS যাবে।</Text>
          <Text style={styles.label}>SMS কোম্পানি</Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {PROVIDERS.map((p) => (
              <Chip key={p.id} label={p.label} active={s.smsProvider === p.id} onPress={() => up("smsProvider", p.id)} />
            ))}
            {customProvider ? <Chip label="নিজস্ব (ওয়েবে সেট করা)" active onPress={() => undefined} /> : null}
          </View>
          {s.smsProvider !== "none" ? (
            <>
              <View style={{ gap: 6 }}>
                <Text style={styles.label}>API key</Text>
                <View style={styles.inputRow}>
                  <TextInput
                    value={s.smsApiKey}
                    onChangeText={(v) => up("smsApiKey", v)}
                    secureTextEntry={!showKey}
                    autoCapitalize="none"
                    autoCorrect={false}
                    style={{ flex: 1, fontSize: 15.5, color: colors.text, paddingVertical: 12 }}
                  />
                  <Pressable onPress={() => setShowKey(!showKey)} hitSlop={8}>
                    <Ionicons name={showKey ? "eye-off" : "eye"} size={20} color={colors.muted} />
                  </Pressable>
                </View>
              </View>
              <Field label="Sender ID (থাকলে)" value={s.smsSenderId} onChange={(v) => up("smsSenderId", v)} />
              <Field
                label="কত মিনিট পর SMS যাবে"
                value={String(s.smsDelayMinutes)}
                onChange={(v) => up("smsDelayMinutes", Math.min(1440, Number(v.replace(/[^0-9]/g, "")) || 1))}
                keyboard="numeric"
              />
              <Field label="SMS-এর লেখা (খালি রাখলে আমাদের লেখা যাবে)" value={s.smsTemplateBn} onChange={(v) => up("smsTemplateBn", v)} multiline />
            </>
          ) : null}
          <View style={styles.divider} />
          <Row title="২য় SMS (ফলো-আপ)" sub="বড় অর্ডারে কিছু ঘণ্টা পর আরেকবার মনে করিয়ে দেবে" value={s.followupEnabled} onChange={(v) => up("followupEnabled", v)} />
          {s.followupEnabled ? (
            <>
              <View style={{ flexDirection: "row", gap: 10 }}>
                <View style={{ flex: 1 }}>
                  <Field label="কমপক্ষে কত টাকার অর্ডারে" value={String(s.followupMinCart)} onChange={(v) => up("followupMinCart", Number(v.replace(/[^0-9]/g, "")) || 0)} keyboard="numeric" />
                </View>
                <View style={{ flex: 1 }}>
                  <Field label="কত ঘণ্টা পর" value={String(s.followupDelayHours)} onChange={(v) => up("followupDelayHours", Math.min(72, Number(v.replace(/[^0-9]/g, "")) || 1))} keyboard="numeric" />
                </View>
              </View>
              <Field label="২য় SMS-এর লেখা (ঐচ্ছিক)" value={s.followupTemplateBn} onChange={(v) => up("followupTemplateBn", v)} multiline />
            </>
          ) : null}
        </Card>

        <Card style={{ gap: 10 }}>
          <Text style={styles.section}>অন্যান্য</Text>
          <Field label="Facebook পেজের রিভিউ লিংক" value={s.reviewLink} onChange={(v) => up("reviewLink", v)} placeholder="https://facebook.com/…/reviews" />
          <Field label="Telegram chat ID (সাপ্তাহিক রিপোর্টের জন্য)" value={s.telegramChatId} onChange={(v) => up("telegramChatId", v)} />
          <Field label="আপনার ওয়েবসাইটের ডোমেইন (কমা দিয়ে আলাদা)" value={s.allowedDomains} onChange={(v) => up("allowedDomains", v)} placeholder="myshop.com, www.myshop.com" />
          <Pressable style={styles.link} onPress={() => router.push("/wa-templates")}>
            <Text style={{ flex: 1, color: colors.text, fontWeight: "600" }}>WhatsApp-এর তৈরি মেসেজ</Text>
            <Ionicons name="chevron-forward" size={18} color={colors.muted} />
          </Pressable>
          <Pressable style={styles.link} onPress={() => router.push("/account")}>
            <Text style={{ flex: 1, color: colors.text, fontWeight: "600" }}>পাসওয়ার্ড ও অ্যাকাউন্ট</Text>
            <Ionicons name="chevron-forward" size={18} color={colors.muted} />
          </Pressable>
        </Card>
      </ScrollView>
      {dirty ? (
        <View style={styles.saveBar}>
          <Button label="পরিবর্তন সেভ করুন" icon="checkmark" onPress={save} loading={busy} style={{ flex: 1 }} />
          <Button label="বাদ" tone="soft" onPress={() => setS(saved)} style={{ width: 80 }} />
        </View>
      ) : null}
    </KeyboardAvoidingView>
  );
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

function Field({
  label,
  value,
  onChange,
  keyboard,
  placeholder,
  multiline,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  keyboard?: "numeric" | "phone-pad";
  placeholder?: string;
  multiline?: boolean;
}) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChange}
        keyboardType={keyboard}
        placeholder={placeholder}
        placeholderTextColor="#94a3b8"
        multiline={multiline}
        autoCapitalize={placeholder?.startsWith("http") ? "none" : undefined}
        style={[styles.input, multiline ? { minHeight: 80, textAlignVertical: "top" } : null]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  section: { fontSize: 17, fontWeight: "800", color: colors.text },
  label: { fontSize: 14, fontWeight: "700", color: colors.text },
  muted: { fontSize: 13.5, color: colors.muted },
  divider: { height: 1, backgroundColor: "#eef2f1" },
  input: { borderWidth: 1, borderColor: colors.border, borderRadius: 14, padding: 12, fontSize: 15.5, color: colors.text, backgroundColor: "#fff" },
  inputRow: { flexDirection: "row", alignItems: "center", gap: 8, borderWidth: 1, borderColor: colors.border, borderRadius: 14, paddingHorizontal: 12, backgroundColor: "#fff" },
  link: { flexDirection: "row", alignItems: "center", gap: 8, borderTopWidth: 1, borderTopColor: "#eef2f1", paddingTop: 12 },
  saveBar: { position: "absolute", left: 0, right: 0, bottom: 0, flexDirection: "row", gap: 8, padding: 12, paddingBottom: 20, backgroundColor: "#fff", borderTopWidth: 1, borderTopColor: colors.border },
});
