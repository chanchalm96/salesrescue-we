import { useState } from "react";
import { Alert, KeyboardAvoidingView, Linking, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Button, Card, Chip } from "@/components/ui";
import { api, errorText } from "@/lib/api";
import { useSession } from "@/lib/session";
import { colors } from "@/lib/theme";

const KINDS = [
  { id: "bug", label: "সমস্যা" },
  { id: "question", label: "প্রশ্ন" },
  { id: "idea", label: "নতুন আইডিয়া" },
] as const;

export default function Account() {
  const { store } = useSession();

  // password
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [show, setShow] = useState(false);
  const [pwBusy, setPwBusy] = useState(false);

  // support
  const [kind, setKind] = useState<(typeof KINDS)[number]["id"]>("bug");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [contact, setContact] = useState(store?.phone ?? "");
  const [sBusy, setSBusy] = useState(false);

  async function changePassword() {
    if (next.length < 8) return Alert.alert("নতুন পাসওয়ার্ড ছোট", "অন্তত ৮ অক্ষর দিন।");
    setPwBusy(true);
    try {
      await api("/api/dashboard/password", { body: { current, next } });
      setCurrent("");
      setNext("");
      Alert.alert("বদলানো হয়েছে", "পরের বার নতুন পাসওয়ার্ড দিয়ে লগইন করবেন।");
    } catch (e) {
      Alert.alert("বদলানো যায়নি", errorText(e));
    } finally {
      setPwBusy(false);
    }
  }

  async function sendReport() {
    setSBusy(true);
    try {
      await api("/api/dashboard/reports", { body: { kind, subject: subject.trim(), message: message.trim(), contactPhone: contact.trim(), page: "app" } });
      setSubject("");
      setMessage("");
      Alert.alert("পাঠানো হয়েছে", "আমরা যত দ্রুত সম্ভব উত্তর দেব। দরকার হলে এই নম্বরে ফোন করব।");
    } catch (e) {
      Alert.alert("পাঠানো যায়নি", errorText(e));
    } finally {
      setSBusy(false);
    }
  }

  function askDelete() {
    Alert.alert(
      "পুরো অ্যাকাউন্ট মুছে ফেলবেন?",
      "আপনার দোকান, সব লিড, কাস্টমারের তথ্য আর সেটিংস মুছে যাবে, ফেরত আনা যাবে না। অনুরোধ পাঠালে আমরা ফোনে নিশ্চিত হয়ে ৭ দিনের মধ্যে মুছে দেব।",
      [
        { text: "না", style: "cancel" },
        {
          text: "মুছে ফেলার অনুরোধ পাঠান",
          style: "destructive",
          onPress: async () => {
            try {
              await api("/api/dashboard/reports", {
                body: {
                  kind: "deletion",
                  subject: "অ্যাকাউন্ট মুছে ফেলার অনুরোধ",
                  message: "দোকানের মালিক মোবাইল অ্যাপ থেকে পুরো অ্যাকাউন্ট মুছে ফেলতে চেয়েছেন।",
                  page: "app",
                },
              });
              Alert.alert("অনুরোধ পাঠানো হয়েছে", "আমরা যোগাযোগ করে অ্যাকাউন্ট মুছে দেব।");
            } catch (e) {
              Alert.alert("পাঠানো যায়নি", errorText(e));
            }
          },
        },
      ],
    );
  }

  const canSend = subject.trim().length >= 3 && message.trim().length >= 10;

  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }} keyboardVerticalOffset={90}>
      <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        <Card style={{ gap: 10 }}>
          <Text style={styles.section}>সাহায্য বা মতামত</Text>
          <View style={{ flexDirection: "row", gap: 8 }}>
            {KINDS.map((k) => (
              <Chip key={k.id} label={k.label} active={kind === k.id} onPress={() => setKind(k.id)} />
            ))}
          </View>
          <TextInput value={subject} onChangeText={setSubject} placeholder="এক লাইনে লিখুন" placeholderTextColor="#94a3b8" style={styles.input} maxLength={120} />
          <TextInput
            value={message}
            onChangeText={setMessage}
            placeholder="কী হয়েছে বা কী চান, একটু বিস্তারিত লিখুন"
            placeholderTextColor="#94a3b8"
            multiline
            style={[styles.input, { minHeight: 110, textAlignVertical: "top" }]}
            maxLength={2000}
          />
          <TextInput value={contact} onChangeText={setContact} placeholder="যোগাযোগের নম্বর (ইচ্ছা হলে)" placeholderTextColor="#94a3b8" keyboardType="phone-pad" style={styles.input} />
          <Button label="পাঠান" icon="send" onPress={() => void sendReport()} loading={sBusy} disabled={!canSend} />
          <Pressable onPress={() => void Linking.openURL("mailto:support@salesrescue.com")} style={{ alignSelf: "center", padding: 4 }}>
            <Text style={{ color: colors.muted }}>অথবা ইমেইল: support@salesrescue.com</Text>
          </Pressable>
        </Card>

        <Card style={{ gap: 10 }}>
          <Text style={styles.section}>পাসওয়ার্ড বদলান</Text>
          <TextInput value={current} onChangeText={setCurrent} placeholder="বর্তমান পাসওয়ার্ড" placeholderTextColor="#94a3b8" secureTextEntry={!show} autoCapitalize="none" style={styles.input} />
          <View style={[styles.input, { flexDirection: "row", alignItems: "center", paddingVertical: 0 }]}>
            <TextInput
              value={next}
              onChangeText={setNext}
              placeholder="নতুন পাসওয়ার্ড (অন্তত ৮ অক্ষর)"
              placeholderTextColor="#94a3b8"
              secureTextEntry={!show}
              autoCapitalize="none"
              style={{ flex: 1, fontSize: 15, color: colors.text, paddingVertical: 12 }}
            />
            <Pressable onPress={() => setShow(!show)} hitSlop={8}>
              <Ionicons name={show ? "eye-off" : "eye"} size={20} color={colors.muted} />
            </Pressable>
          </View>
          <Button label="পাসওয়ার্ড বদলান" icon="key" tone="outline" onPress={() => void changePassword()} loading={pwBusy} disabled={!current || !next} />
        </Card>

        <Card style={{ gap: 8 }}>
          <Text style={styles.section}>অ্যাকাউন্ট মুছে ফেলা</Text>
          <Text style={{ color: colors.muted, fontSize: 13.5 }}>দোকান আর সব তথ্য স্থায়ীভাবে মুছে ফেলতে চাইলে অনুরোধ পাঠান।</Text>
          <Button label="অ্যাকাউন্ট মুছে ফেলার অনুরোধ" icon="trash-outline" tone="danger" small onPress={askDelete} />
        </Card>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  section: { fontSize: 17, fontWeight: "800", color: colors.text },
  input: { borderWidth: 1, borderColor: colors.border, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 12, fontSize: 15, color: colors.text, backgroundColor: "#fff" },
});
