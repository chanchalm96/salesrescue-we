import { useState } from "react";
import { KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { Button } from "@/components/ui";
import { errorText, SITE } from "@/lib/api";
import { useSession } from "@/lib/session";
import { colors } from "@/lib/theme";

export default function LoginScreen() {
  const { login } = useSession();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit() {
    if (!identifier.trim() || !password) {
      setError("ইমেইল/মোবাইল নম্বর ও পাসওয়ার্ড দিন।");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await login(identifier.trim(), password);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.brand }}>
      <StatusBar style="light" />
      <SafeAreaView style={{ flex: 1 }}>
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
          <ScrollView contentContainerStyle={{ flexGrow: 1 }} keyboardShouldPersistTaps="handled">
            <View style={styles.hero}>
              <View style={styles.logo}>
                <Ionicons name="shield-checkmark" size={34} color={colors.brand} />
              </View>
              <Text style={styles.brand}>SalesRescue</Text>
              <Text style={styles.tagline}>হারানো অর্ডার ফেরত আনুন, ফেক অর্ডার আটকান</Text>
            </View>
            <View style={styles.sheet}>
              <Text style={styles.title}>লগইন করুন</Text>
              <Text style={styles.label}>ইমেইল বা মোবাইল নম্বর</Text>
              <TextInput
                value={identifier}
                onChangeText={setIdentifier}
                autoCapitalize="none"
                autoComplete="username"
                keyboardType="email-address"
                placeholder="example@gmail.com / 017xxxxxxxx"
                placeholderTextColor="#94a3b8"
                style={styles.input}
              />
              <Text style={styles.label}>পাসওয়ার্ড</Text>
              <View>
                <TextInput
                  value={password}
                  onChangeText={setPassword}
                  secureTextEntry={!showPassword}
                  autoComplete="password"
                  placeholder="••••••••"
                  placeholderTextColor="#94a3b8"
                  style={[styles.input, { paddingRight: 52 }]}
                  onSubmitEditing={submit}
                />
                <Pressable onPress={() => setShowPassword((v) => !v)} style={styles.eye} hitSlop={10}>
                  <Ionicons name={showPassword ? "eye-off-outline" : "eye-outline"} size={22} color={colors.muted} />
                </Pressable>
              </View>
              {error ? <Text style={styles.error}>{error}</Text> : null}
              <Button label="লগইন" onPress={submit} loading={busy} style={{ marginTop: 8 }} />
              <Pressable onPress={() => Linking.openURL(`${SITE}/forgot-password`)} style={{ alignSelf: "center", padding: 12 }}>
                <Text style={styles.link}>পাসওয়ার্ড ভুলে গেছেন?</Text>
              </Pressable>
              <View style={styles.signupRow}>
                <Text style={{ color: colors.muted, fontSize: 15 }}>অ্যাকাউন্ট নেই?</Text>
                <Pressable onPress={() => Linking.openURL(`${SITE}/signup`)}>
                  <Text style={[styles.link, { marginLeft: 6 }]}>১৪ দিন ফ্রি শুরু করুন</Text>
                </Pressable>
              </View>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: "center", paddingTop: 48, paddingBottom: 36, gap: 8 },
  logo: { width: 72, height: 72, borderRadius: 22, backgroundColor: "#fff", alignItems: "center", justifyContent: "center" },
  brand: { color: "#fff", fontSize: 28, fontWeight: "800", marginTop: 8 },
  tagline: { color: "#d1f0ea", fontSize: 15 },
  sheet: { flex: 1, backgroundColor: colors.bg, borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 24, gap: 6 },
  title: { fontSize: 22, fontWeight: "800", color: colors.text, marginBottom: 12 },
  label: { fontSize: 14, fontWeight: "600", color: colors.text, marginTop: 8 },
  input: {
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 14,
    paddingHorizontal: 16,
    height: 52,
    fontSize: 16,
    color: colors.text,
    marginTop: 6,
  },
  eye: { position: "absolute", right: 16, top: 21 },
  error: { color: colors.red, fontSize: 14, marginTop: 8 },
  link: { color: colors.brand, fontSize: 15, fontWeight: "700" },
  signupRow: { flexDirection: "row", justifyContent: "center", marginTop: 4 },
});
