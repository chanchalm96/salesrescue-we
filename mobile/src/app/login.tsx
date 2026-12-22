import { useState } from "react";
import { Image, KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { Button } from "@/components/ui";
import { api, errorText } from "@/lib/api";
import { useSession, type SessionStore } from "@/lib/session";
import { colors, themed } from "@/lib/theme";
import { tr, usePrefs } from "@/lib/prefs";

export default function LoginScreen() {
  const { login, accept } = useSession();
  const [mode, setMode] = useState<"login" | "forgot" | "signup">("login");
  // Forgot password
  const [codeSent, setCodeSent] = useState<"" | "email" | "sms">("");
  const [code, setCode] = useState("");
  // Signup
  const [storeName, setStoreName] = useState("");
  const [ownerName, setOwnerName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [platforms, setPlatforms] = useState<string[]>(["facebook"]);
  const { theme, locale, setTheme, setLocale } = usePrefs();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  function go(next: "login" | "forgot" | "signup") {
    setMode(next);
    setError("");
    setPassword("");
    setCode("");
    setCodeSent("");
  }

  async function sendCode() {
    if (!identifier.trim()) {
      setError(tr("ইমেইল বা মোবাইল নম্বর দিন।", "Enter your email or mobile number."));
      return;
    }
    setBusy(true);
    setError("");
    try {
      const data = await api<{ channel: "email" | "sms" }>("/api/auth/forgot", { body: { identifier: identifier.trim() } });
      setCodeSent(data.channel === "sms" ? "sms" : "email");
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  async function resetPassword() {
    if (!code.trim() || password.length < 8) {
      setError(tr("কোড আর অন্তত ৮ অক্ষরের নতুন পাসওয়ার্ড দিন।", "Enter the code and a new password of at least 8 characters."));
      return;
    }
    setBusy(true);
    setError("");
    try {
      const data = await api<{ store: SessionStore }>("/api/auth/reset", { body: { identifier: identifier.trim(), code: code.trim(), password } });
      accept(data.store);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  async function signup() {
    setBusy(true);
    setError("");
    try {
      const main = platforms.find((p) => p !== "facebook") ?? "facebook";
      const data = await api<{ store: SessionStore }>("/api/auth/signup", {
        body: { storeName: storeName.trim(), ownerName: ownerName.trim(), email: email.trim(), phone: phone.trim(), password, platform: main },
      });
      if (platforms.length > 1) await api("/api/dashboard/settings", { method: "PATCH", body: { platforms } }).catch(() => undefined);
      accept(platforms.length > 1 ? { ...data.store, platforms } : data.store);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }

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
              {mode === "login" ? (
                <>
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
                  <PasswordInput value={password} onChange={setPassword} show={showPassword} onToggle={() => setShowPassword((v) => !v)} onSubmit={submit} />
                  {error ? <Text style={styles.error}>{error}</Text> : null}
                  <Button label={tr("লগইন", "Log in")} onPress={submit} loading={busy} style={{ marginTop: 8 }} />
                  <Pressable onPress={() => go("forgot")} style={{ alignSelf: "center", padding: 12 }}>
                    <Text style={styles.link}>{tr("পাসওয়ার্ড ভুলে গেছেন?", "Forgot password?")}</Text>
                  </Pressable>
                  <View style={styles.signupRow}>
                    <Text style={{ color: colors.muted, fontSize: 15 }}>{tr("অ্যাকাউন্ট নেই?", "No account?")}</Text>
                    <Pressable onPress={() => go("signup")}>
                      <Text style={[styles.link, { marginLeft: 6 }]}>{tr("১৪ দিন ফ্রি শুরু করুন", "Start 14 days free")}</Text>
                    </Pressable>
                  </View>
                </>
              ) : mode === "forgot" ? (
                <>
                  <Text style={styles.title}>{tr("পাসওয়ার্ড ভুলে গেছেন?", "Forgot password?")}</Text>
                  <Text style={{ color: colors.muted, fontSize: 14.5, lineHeight: 21 }}>
                    {codeSent
                      ? codeSent === "sms"
                        ? tr("আপনার মোবাইলে SMS-এ ৬ সংখ্যার কোড গেছে। কোড আর নতুন পাসওয়ার্ড দিন।", "A 6-digit code was sent by SMS. Enter it and a new password.")
                        : tr("আপনার ইমেইলে ৬ সংখ্যার কোড গেছে (Spam-ও দেখুন)। কোড আর নতুন পাসওয়ার্ড দিন।", "A 6-digit code was sent to your email (check Spam too). Enter it and a new password.")
                      : tr("অ্যাকাউন্টের ইমেইল বা মোবাইল নম্বর দিন। একটা কোড পাঠানো হবে।", "Enter your account's email or mobile number. We'll send a code.")}
                  </Text>
                  <Text style={styles.label}>{tr("ইমেইল বা মোবাইল নম্বর", "Email or mobile number")}</Text>
                  <TextInput
                    value={identifier}
                    onChangeText={(v) => { setIdentifier(v); setCodeSent(""); }}
                    autoCapitalize="none"
                    keyboardType="email-address"
                    placeholder="example@gmail.com / 017xxxxxxxx"
                    placeholderTextColor={colors.placeholder}
                    style={styles.input}
                  />
                  {codeSent ? (
                    <>
                      <Text style={styles.label}>{tr("কোড", "Code")}</Text>
                      <TextInput value={code} onChangeText={setCode} keyboardType="number-pad" maxLength={6} autoComplete="one-time-code" placeholder="123456" placeholderTextColor={colors.placeholder} style={[styles.input, { letterSpacing: 6, fontSize: 20 }]} />
                      <Text style={styles.label}>{tr("নতুন পাসওয়ার্ড (অন্তত ৮ অক্ষর)", "New password (at least 8 characters)")}</Text>
                      <PasswordInput value={password} onChange={setPassword} show={showPassword} onToggle={() => setShowPassword((v) => !v)} onSubmit={resetPassword} newPassword />
                    </>
                  ) : null}
                  {error ? <Text style={styles.error}>{error}</Text> : null}
                  {codeSent ? (
                    <>
                      <Button label={tr("নতুন পাসওয়ার্ড সেট করে লগইন", "Set new password and log in")} onPress={resetPassword} loading={busy} style={{ marginTop: 8 }} />
                      <Pressable onPress={sendCode} disabled={busy} style={{ alignSelf: "center", padding: 12 }}>
                        <Text style={styles.link}>{tr("কোড আবার পাঠান", "Send the code again")}</Text>
                      </Pressable>
                    </>
                  ) : (
                    <Button label={tr("কোড পাঠান", "Send code")} onPress={sendCode} loading={busy} style={{ marginTop: 8 }} />
                  )}
                  <Pressable onPress={() => go("login")} style={{ alignSelf: "center", padding: 12 }}>
                    <Text style={styles.link}>{tr("← লগইনে ফিরে যান", "← Back to log in")}</Text>
                  </Pressable>
                </>
              ) : (
                <>
                  <Text style={styles.title}>{tr("১৪ দিন ফ্রি শুরু করুন", "Start 14 days free")}</Text>
                  <Text style={styles.label}>{tr("দোকান বা পেজের নাম", "Shop or page name")}</Text>
                  <TextInput value={storeName} onChangeText={setStoreName} placeholder={tr("যেমন: রহিম ফ্যাশন", "e.g. Rahim Fashion")} placeholderTextColor={colors.placeholder} style={styles.input} />
                  <Text style={styles.label}>{tr("আপনার নাম", "Your name")}</Text>
                  <TextInput value={ownerName} onChangeText={setOwnerName} autoComplete="name" placeholderTextColor={colors.placeholder} style={styles.input} />
                  <Text style={styles.label}>{tr("মোবাইল নম্বর", "Mobile number")}</Text>
                  <TextInput value={phone} onChangeText={setPhone} keyboardType="phone-pad" autoComplete="tel" placeholder="017xxxxxxxx" placeholderTextColor={colors.placeholder} style={styles.input} />
                  <Text style={styles.label}>{tr("ইমেইল", "Email")}</Text>
                  <TextInput value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoComplete="email" placeholder="example@gmail.com" placeholderTextColor={colors.placeholder} style={styles.input} />
                  <Text style={styles.label}>{tr("পাসওয়ার্ড (অন্তত ৮ অক্ষর)", "Password (at least 8 characters)")}</Text>
                  <PasswordInput value={password} onChange={setPassword} show={showPassword} onToggle={() => setShowPassword((v) => !v)} newPassword />
                  <Text style={styles.label}>{tr("কোথায় বিক্রি করেন? (একাধিক বাছতে পারেন)", "Where do you sell? (you can pick several)")}</Text>
                  <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 6 }}>
                    {SIGNUP_PLATFORMS.map((p) => {
                      const on = platforms.includes(p.id);
                      return (
                        <Pressable
                          key={p.id}
                          onPress={() => setPlatforms((list) => (on ? (list.length > 1 ? list.filter((x) => x !== p.id) : list) : SIGNUP_PLATFORMS.map((x) => x.id).filter((x) => x === p.id || list.includes(x))))}
                          style={[styles.chip, on && { backgroundColor: colors.brand, borderColor: colors.brand }]}
                        >
                          <Ionicons name={on ? "checkmark-circle" : "ellipse-outline"} size={16} color={on ? "#fff" : colors.muted} />
                          <Text style={{ color: on ? "#fff" : colors.text, fontWeight: "600" }}>{p.label}</Text>
                        </Pressable>
                      );
                    })}
                  </View>
                  {error ? <Text style={styles.error}>{error}</Text> : null}
                  <Button label={tr("অ্যাকাউন্ট খুলুন", "Create account")} onPress={signup} loading={busy} style={{ marginTop: 12 }} />
                  <View style={styles.signupRow}>
                    <Text style={{ color: colors.muted, fontSize: 15 }}>{tr("অ্যাকাউন্ট আছে?", "Have an account?")}</Text>
                    <Pressable onPress={() => go("login")}>
                      <Text style={[styles.link, { marginLeft: 6 }]}>{tr("লগইন করুন", "Log in")}</Text>
                    </Pressable>
                  </View>
                </>
              )}
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
}

const SIGNUP_PLATFORMS = [
  { id: "facebook", get label() { return tr("Facebook পেজ", "Facebook page"); } },
  { id: "woocommerce", label: "WooCommerce" },
  { id: "shopify", label: "Shopify" },
  { id: "custom", get label() { return tr("নিজের ওয়েবসাইট", "Own website"); } },
];

function PasswordInput({ value, onChange, show, onToggle, onSubmit, newPassword }: { value: string; onChange: (v: string) => void; show: boolean; onToggle: () => void; onSubmit?: () => void; newPassword?: boolean }) {
  return (
    <View>
      <TextInput
        value={value}
        onChangeText={onChange}
        secureTextEntry={!show}
        autoComplete={newPassword ? "new-password" : "password"}
        placeholder="••••••••"
        placeholderTextColor={colors.placeholder}
        style={[styles.input, { paddingRight: 52 }]}
        onSubmitEditing={onSubmit}
      />
      <Pressable onPress={onToggle} style={styles.eye} hitSlop={10}>
        <Ionicons name={show ? "eye-off-outline" : "eye-outline"} size={22} color={colors.muted} />
      </Pressable>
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
  chip: { flexDirection: "row", alignItems: "center", gap: 6, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8 },
  signupRow: { flexDirection: "row", justifyContent: "center", marginTop: 4 },
  }),
);
