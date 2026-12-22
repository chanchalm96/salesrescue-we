import { useState } from "react";
import { Image, KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { Button } from "@/components/ui";
import { errorText, SITE } from "@/lib/api";
import { useSession } from "@/lib/session";
import { colors, themed } from "@/lib/theme";
import { tr, usePrefs } from "@/lib/prefs";

export default function LoginScreen() {
  const { login } = useSession();
  const { theme, locale, setTheme, setLocale } = usePrefs();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit() {
    if (!identifier.trim() || !password) {
      setError(tr("ইমেইল/মোবাইল নম্বর ও পাসওয়ার্ড দিন।", "Enter your email/mobile number and password."));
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
    <View style={{ flex: 1, backgroundColor: colors.hero }}>
      <StatusBar style="light" />
      <SafeAreaView style={{ flex: 1 }}>
        <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
          <ScrollView contentContainerStyle={{ flexGrow: 1 }} keyboardShouldPersistTaps="handled">
            <View style={styles.toggles}>
              <Pressable onPress={() => setTheme(theme === "dark" ? "light" : "dark")} style={styles.toggle} hitSlop={6} accessibilityLabel={tr("আলো বা অন্ধকার", "Light or dark")}>
                <Ionicons name={theme === "dark" ? "sunny" : "moon"} size={18} color="#fff" />
              </Pressable>
              <Pressable onPress={() => setLocale(locale === "en" ? "bn" : "en")} style={styles.toggle} hitSlop={6} accessibilityLabel="Language">
                <Text style={{ color: "#fff", fontWeight: "800", fontSize: locale === "en" ? 14 : 12.5 }}>{locale === "en" ? "বাং" : "EN"}</Text>
              </Pressable>
            </View>
            <View style={styles.hero}>
              <View style={styles.logo}>
                <Image source={require("../../assets/splash-icon.png")} style={{ width: 84, height: 84 }} accessibilityLabel="SalesRescue" />
              </View>
              <Text style={styles.brand}>SalesRescue</Text>
              <Text style={styles.tagline}>{tr("হারানো অর্ডার ফেরত আনুন, ফেক অর্ডার আটকান", "Win back lost orders, stop fake ones")}</Text>
            </View>
            <View style={styles.sheet}>
              <Text style={styles.title}>{tr("লগইন করুন", "Log in")}</Text>
              <Text style={styles.label}>{tr("ইমেইল বা মোবাইল নম্বর", "Email or mobile number")}</Text>
              <TextInput
                value={identifier}
                onChangeText={setIdentifier}
                autoCapitalize="none"
                autoComplete="username"
                keyboardType="email-address"
                placeholder="example@gmail.com / 017xxxxxxxx"
                placeholderTextColor={colors.placeholder}
                style={styles.input}
              />
              <Text style={styles.label}>{tr("পাসওয়ার্ড", "Password")}</Text>
              <View>
                <TextInput
                  value={password}
                  onChangeText={setPassword}
                  secureTextEntry={!showPassword}
                  autoComplete="password"
                  placeholder="••••••••"
                  placeholderTextColor={colors.placeholder}
                  style={[styles.input, { paddingRight: 52 }]}
                  onSubmitEditing={submit}
                />
                <Pressable onPress={() => setShowPassword((v) => !v)} style={styles.eye} hitSlop={10}>
                  <Ionicons name={showPassword ? "eye-off-outline" : "eye-outline"} size={22} color={colors.muted} />
                </Pressable>
              </View>
              {error ? <Text style={styles.error}>{error}</Text> : null}
              <Button label={tr("লগইন", "Log in")} onPress={submit} loading={busy} style={{ marginTop: 8 }} />
              <Pressable onPress={() => Linking.openURL(`${SITE}/forgot-password`)} style={{ alignSelf: "center", padding: 12 }}>
                <Text style={styles.link}>{tr("পাসওয়ার্ড ভুলে গেছেন?", "Forgot password?")}</Text>
              </Pressable>
              <View style={styles.signupRow}>
                <Text style={{ color: colors.muted, fontSize: 15 }}>{tr("অ্যাকাউন্ট নেই?", "No account?")}</Text>
                <Pressable onPress={() => Linking.openURL(`${SITE}/signup`)}>
                  <Text style={[styles.link, { marginLeft: 6 }]}>{tr("১৪ দিন ফ্রি শুরু করুন", "Start 14 days free")}</Text>
                </Pressable>
              </View>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
}

const styles = themed(() =>
  StyleSheet.create({
  hero: { alignItems: "center", paddingTop: 12, paddingBottom: 36, gap: 8 },
  toggles: { flexDirection: "row", justifyContent: "flex-end", paddingHorizontal: 16, paddingTop: 8 },
  toggle: { width: 38, height: 38, borderRadius: 19, backgroundColor: "rgba(255,255,255,0.18)", alignItems: "center", justifyContent: "center", marginLeft: 8 },
  logo: { width: 96, height: 96, borderRadius: 28, backgroundColor: "#ffffff", alignItems: "center", justifyContent: "center", shadowColor: "#000", shadowOpacity: 0.18, shadowRadius: 14, shadowOffset: { width: 0, height: 6 }, elevation: 8 },
  brand: { color: "#fff", fontSize: 28, fontWeight: "800", marginTop: 8 },
  tagline: { color: colors.heroText, fontSize: 15 },
  sheet: { flex: 1, backgroundColor: colors.bg, borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 24, gap: 6 },
  title: { fontSize: 22, fontWeight: "800", color: colors.text, marginBottom: 12 },
  label: { fontSize: 14, fontWeight: "600", color: colors.text, marginTop: 8 },
  input: {
    backgroundColor: colors.card,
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
  }),
);
