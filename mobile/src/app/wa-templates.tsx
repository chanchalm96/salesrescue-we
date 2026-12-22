import { useEffect, useState } from "react";
import { Alert, KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Button, Card } from "@/components/ui";
import { api, errorText } from "@/lib/api";
import { bn } from "@/lib/format";
import { DEFAULT_WA_TEMPLATES, WA_BODY_MAX, WA_TEMPLATE_LIMIT, WA_TITLE_MAX, normalizeWaTemplates, type WaTemplate } from "@/lib/shared/wa-templates";
import { colors } from "@/lib/theme";
import { setCachedWaTemplates, waTemplates } from "@/lib/wa";

export default function WaTemplates() {
  const [list, setList] = useState<WaTemplate[] | null>(null);
  const [saved, setSaved] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void waTemplates(true).then((l) => {
      setList(l);
      setSaved(JSON.stringify(l));
    });
  }, []);

  if (!list) return null;
  const dirty = JSON.stringify(list) !== saved;

  function edit(i: number, patch: Partial<WaTemplate>) {
    setList((l) => (l ? l.map((t, j) => (j === i ? { ...t, ...patch } : t)) : l));
  }

  async function save(next: WaTemplate[] | null) {
    setBusy(true);
    try {
      const data = await api<{ settings: { waTemplates: unknown } }>("/api/dashboard/settings", { method: "PATCH", body: { waTemplates: next } });
      const fresh = normalizeWaTemplates(data.settings.waTemplates);
      setList(fresh);
      setSaved(JSON.stringify(fresh));
      setCachedWaTemplates(fresh);
      Alert.alert("সেভ হয়েছে", "অর্ডারে WhatsApp চাপলে এই মেসেজগুলো দেখাবে।");
    } catch (e) {
      Alert.alert("সেভ হয়নি", errorText(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }} keyboardVerticalOffset={90}>
      <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        <Text style={styles.muted}>
          {"{name}"} = কাস্টমারের নাম · {"{product}"} = পণ্য · {"{price}"} = দাম · {"{store}"} = দোকানের নাম
        </Text>
        {list.map((t, i) => (
          <Card key={t.id} style={{ gap: 8 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <TextInput value={t.title} onChangeText={(v) => edit(i, { title: v.slice(0, WA_TITLE_MAX) })} placeholder="নাম" style={[styles.input, { flex: 1, fontWeight: "700" }]} />
              <Pressable
                hitSlop={8}
                onPress={() =>
                  Alert.alert("মুছবেন?", t.title, [
                    { text: "না", style: "cancel" },
                    { text: "মুছুন", style: "destructive", onPress: () => setList((l) => (l ? l.filter((_, j) => j !== i) : l)) },
                  ])
                }
              >
                <Ionicons name="trash-outline" size={20} color={colors.red} />
              </Pressable>
            </View>
            <TextInput
              value={t.body}
              onChangeText={(v) => edit(i, { body: v.slice(0, WA_BODY_MAX) })}
              multiline
              style={[styles.input, { minHeight: 100, textAlignVertical: "top" }]}
            />
          </Card>
        ))}
        {list.length < WA_TEMPLATE_LIMIT ? (
          <Button
            label="নতুন মেসেজ যোগ করুন"
            icon="add"
            tone="outline"
            onPress={() => setList((l) => [...(l ?? []), { id: `t${Date.now()}`, title: "নতুন মেসেজ", body: "আসসালামু আলাইকুম {name},\n" }])}
          />
        ) : (
          <Text style={styles.muted}>সর্বোচ্চ {bn(WA_TEMPLATE_LIMIT)}টি মেসেজ রাখা যায়।</Text>
        )}
        <Button label={dirty ? "সেভ করুন" : "সব সেভ করা আছে"} icon="checkmark" onPress={() => void save(list)} loading={busy} disabled={!dirty} />
        <Pressable
          onPress={() =>
            Alert.alert("আগের মেসেজে ফিরবেন?", "আপনার বদলানো মেসেজগুলো মুছে আমাদের দেওয়া মেসেজ ফিরে আসবে।", [
              { text: "না", style: "cancel" },
              { text: "ফিরুন", onPress: () => void save(null) },
            ])
          }
          style={{ alignSelf: "center", padding: 8 }}
        >
          <Text style={{ color: colors.muted, fontWeight: "600" }}>আগের ({bn(DEFAULT_WA_TEMPLATES.length)}টি) মেসেজে ফিরুন</Text>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  muted: { fontSize: 13.5, color: colors.muted },
  input: { borderWidth: 1, borderColor: colors.border, borderRadius: 12, padding: 10, fontSize: 15, color: colors.text, backgroundColor: "#fff" },
});
