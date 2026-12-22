import { useState } from "react";
import { ActivityIndicator, Alert, Image, KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Button, Card } from "@/components/ui";
import { api, errorText } from "@/lib/api";
import { useSession } from "@/lib/session";
import { logoSource, pickAndUploadLogo, removeLogo } from "@/lib/logo";
import { colors, themed } from "@/lib/theme";
import { tr } from "@/lib/prefs";


export default function Account() {
  const { store, refresh } = useSession();
  const [logoBusy, setLogoBusy] = useState(false);
  const logo = logoSource(store?.logoUrl);

  async function changeLogo() {
    setLogoBusy(true);
    try {
      if (await pickAndUploadLogo()) await refresh();
    } catch (e) {
      Alert.alert(tr("ছবি বসানো যায়নি", "Couldn't set the picture"), errorText(e));
    } finally {
      setLogoBusy(false);
    }
  }

  function askRemoveLogo() {
    Alert.alert(tr("লোগো সরাবেন?", "Remove the logo?"), undefined, [
      { text: tr("না", "No"), style: "cancel" },
      {
        text: tr("সরান", "Remove"),
        style: "destructive",
        onPress: async () => {
          setLogoBusy(true);
          try {
            await removeLogo();
            await refresh();
          } catch (e) {
            Alert.alert(tr("হয়নি", "Failed"), errorText(e));
          } finally {
            setLogoBusy(false);
          }
        },
      },
    ]);
  }

  // password
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [show, setShow] = useState(false);
  const [pwBusy, setPwBusy] = useState(false);

  async function changePassword() {
    if (next.length < 8) return Alert.alert(tr("নতুন পাসওয়ার্ড ছোট", "New password too short"), tr("অন্তত ৮ অক্ষর দিন।", "Use at least 8 characters."));
    setPwBusy(true);
    try {
      await api("/api/dashboard/password", { body: { current, next } });
      setCurrent("");
      setNext("");
      Alert.alert(tr("বদলানো হয়েছে", "Changed"), tr("পরের বার নতুন পাসওয়ার্ড দিয়ে লগইন করবেন।", "Use the new password next time you log in."));
    } catch (e) {
      Alert.alert(tr("বদলানো যায়নি", "Couldn't change it"), errorText(e));
    } finally {
      setPwBusy(false);
    }
  }

  function askDelete() {
    Alert.alert(
      tr("পুরো অ্যাকাউন্ট মুছে ফেলবেন?", "Delete the whole account?"),
      tr("আপনার দোকান, সব লিড, কাস্টমারের তথ্য আর সেটিংস মুছে যাবে, ফেরত আনা যাবে না। অনুরোধ পাঠালে আমরা ফোনে নিশ্চিত হয়ে ৭ দিনের মধ্যে মুছে দেব।", "Your shop, all leads, customer data and settings will be deleted and can't be brought back. After your request we confirm by phone and delete it within 7 days."),
      [
        { text: tr("না", "No"), style: "cancel" },
        {
          text: tr("মুছে ফেলার অনুরোধ পাঠান", "Send delete request"),
          style: "destructive",
          onPress: async () => {
            try {
              await api("/api/dashboard/reports", {
                body: {
                  kind: "deletion",
                  subject: tr("অ্যাকাউন্ট মুছে ফেলার অনুরোধ", "Request account deletion"),
                  message: "দোকানের মালিক মোবাইল অ্যাপ থেকে পুরো অ্যাকাউন্ট মুছে ফেলতে চেয়েছেন।",
                  page: "app",
                },
              });
              Alert.alert(tr("অনুরোধ পাঠানো হয়েছে", "Request sent"), tr("আমরা যোগাযোগ করে অ্যাকাউন্ট মুছে দেব।", "We'll contact you and delete the account."));
            } catch (e) {
              Alert.alert(tr("পাঠানো যায়নি", "Couldn't send"), errorText(e));
            }
          },
        },
      ],
    );
  }


  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }} keyboardVerticalOffset={90}>
      <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        <Card style={{ gap: 12 }}>
          <Text style={styles.section}>{tr("দোকানের লোগো", "Shop logo")}</Text>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
            <Pressable onPress={() => void changeLogo()} disabled={logoBusy} style={styles.logo}>
              {logo ? <Image source={logo} style={{ width: 84, height: 84 }} /> : <Ionicons name="storefront" size={34} color={colors.brand} />}
              {logoBusy ? (
                <View style={styles.logoBusy}>
                  <ActivityIndicator color="#fff" />
                </View>
              ) : null}
            </Pressable>
            <View style={{ flex: 1, gap: 8 }}>
              <Text style={{ color: colors.muted, fontSize: 13.5 }}>{tr("লোগো বা নিজের ছবি দিন। অ্যাপে আপনার নামের পাশে দেখাবে।", "Add a logo or your photo. It shows next to your name in the app.")}</Text>
              <View style={{ flexDirection: "row", gap: 8 }}>
                <Button label={logo ? tr("বদলান", "Change") : tr("ছবি দিন", "Add picture")} icon="image" small onPress={() => void changeLogo()} disabled={logoBusy} style={{ flex: 1 }} />
                {logo ? <Button label={tr("সরান", "Remove")} tone="soft" small onPress={askRemoveLogo} disabled={logoBusy} /> : null}
              </View>
            </View>
          </View>
        </Card>

        <Card style={{ gap: 10 }}>
          <Text style={styles.section}>{tr("পাসওয়ার্ড বদলান", "Change password")}</Text>
          <TextInput value={current} onChangeText={setCurrent} placeholder={tr("বর্তমান পাসওয়ার্ড", "Current password")} placeholderTextColor={colors.placeholder} secureTextEntry={!show} autoCapitalize="none" style={styles.input} />
          <View style={[styles.input, { flexDirection: "row", alignItems: "center", paddingVertical: 0 }]}>
            <TextInput
              value={next}
              onChangeText={setNext}
              placeholder={tr("নতুন পাসওয়ার্ড (অন্তত ৮ অক্ষর)", "New password (at least 8 characters)")}
              placeholderTextColor={colors.placeholder}
              secureTextEntry={!show}
              autoCapitalize="none"
              style={{ flex: 1, fontSize: 15, color: colors.text, paddingVertical: 12 }}
            />
            <Pressable onPress={() => setShow(!show)} hitSlop={8}>
              <Ionicons name={show ? "eye-off" : "eye"} size={20} color={colors.muted} />
            </Pressable>
          </View>
          <Button label={tr("পাসওয়ার্ড বদলান", "Change password")} icon="key" tone="outline" onPress={() => void changePassword()} loading={pwBusy} disabled={!current || !next} />
        </Card>

        <Card style={{ gap: 8 }}>
          <Text style={styles.section}>{tr("অ্যাকাউন্ট মুছে ফেলা", "Delete account")}</Text>
          <Text style={{ color: colors.muted, fontSize: 13.5 }}>{tr("দোকান আর সব তথ্য স্থায়ীভাবে মুছে ফেলতে চাইলে অনুরোধ পাঠান।", "Send a request to permanently delete your shop and all data.")}</Text>
          <Button label={tr("অ্যাকাউন্ট মুছে ফেলার অনুরোধ", "Request account deletion")} icon="trash-outline" tone="danger" small onPress={askDelete} />
        </Card>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = themed(() =>
  StyleSheet.create({
    logo: { width: 84, height: 84, borderRadius: 42, overflow: "hidden", backgroundColor: colors.brandSoft, alignItems: "center", justifyContent: "center", borderWidth: 2, borderColor: colors.outlineBorder },
    logoBusy: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "rgba(0,0,0,0.35)", alignItems: "center", justifyContent: "center" },
  section: { fontSize: 17, fontWeight: "800", color: colors.text },
  input: { borderWidth: 1, borderColor: colors.border, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 12, fontSize: 15, color: colors.text, backgroundColor: colors.card },
  }),
);
