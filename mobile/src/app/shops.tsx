import { useCallback, useState } from "react";
import { Alert, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect } from "expo-router";
import { Button, Card } from "@/components/ui";
import { api, errorText } from "@/lib/api";
import { useSession } from "@/lib/session";
import { colors, themed } from "@/lib/theme";
import { tr } from "@/lib/prefs";

type Shop = { id: string; name: string; current: boolean };

/** The owner's linked shops: tap one to open it, or link another with its own login. */
export default function ShopsScreen() {
  const { refresh } = useSession();
  const [shops, setShops] = useState<Shop[] | null>(null);
  const [canLink, setCanLink] = useState(false);
  const [busy, setBusy] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [login, setLogin] = useState("");
  const [password, setPassword] = useState("");

  async function link() {
    setBusy("link");
    try {
      const data = await api<{ shops: Shop[] }>("/api/dashboard/shops", { body: { email: login.trim(), password } });
      setShops(data.shops);
      setLogin("");
      setPassword("");
      Alert.alert(tr("দোকান যোগ হয়েছে", "Shop added"), tr("এখন তালিকা থেকে চাপ দিয়ে খুলুন।", "Tap it in the list to open it."));
    } catch (e) {
      Alert.alert(tr("যোগ করা যায়নি", "Couldn't add"), errorText(e));
    } finally {
      setBusy("");
    }
  }

  const load = useCallback(async () => {
    try {
      const data = await api<{ shops: Shop[]; canLink: boolean }>("/api/dashboard/shops");
      setShops(data.shops);
      setCanLink(data.canLink);
    } catch (e) {
      Alert.alert(tr("লোড হয়নি", "Couldn't load"), errorText(e));
      setShops((s) => s ?? []);
    } finally {
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  async function open(shop: Shop) {
    if (shop.current || busy) return;
    setBusy(shop.id);
    try {
      await api("/api/dashboard/shops/switch", { body: { storeId: shop.id } });
      await refresh();
      router.replace("/");
    } catch (e) {
      Alert.alert(tr("বদলানো যায়নি", "Couldn't switch"), errorText(e));
    } finally {
      setBusy("");
    }
  }

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 32 }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); void load(); }} />}
    >
      {shops === null ? <Text style={styles.muted}>{tr("লোড হচ্ছে…", "Loading…")}</Text> : null}
      {shops?.map((s) => (
        <Pressable key={s.id} onPress={() => void open(s)} disabled={s.current || Boolean(busy)}>
          <Card style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
            <Ionicons name="storefront" size={22} color={s.current ? colors.green : colors.muted} />
            <View style={{ flex: 1 }}>
              <Text style={styles.name}>{s.name}</Text>
              <Text style={styles.muted}>{s.current ? tr("এখন খোলা", "Open now") : busy === s.id ? tr("খুলছে…", "Opening…") : tr("চাপ দিয়ে খুলুন", "Tap to open")}</Text>
            </View>
            {s.current ? <Ionicons name="checkmark-circle" size={22} color={colors.green} /> : <Ionicons name="chevron-forward" size={20} color={colors.muted} />}
          </Card>
        </Pressable>
      ))}
      {shops ? (
        <Card style={{ gap: 10 }}>
          <Text style={styles.name}>{tr("আরেকটা দোকান যোগ করুন", "Add another shop")}</Text>
          {canLink ? (
            <>
              <Text style={styles.muted}>{tr("ঐ দোকানের SalesRescue লগইন (ইমেইল বা মোবাইল) আর পাসওয়ার্ড দিন। একবার যোগ করলে এখান থেকে এক চাপে বদলাতে পারবেন।", "Enter that shop's SalesRescue login (email or mobile) and password. Once added, switch here in one tap.")}</Text>
              <TextInput value={login} onChangeText={setLogin} autoCapitalize="none" keyboardType="email-address" placeholder={tr("ইমেইল বা মোবাইল নম্বর", "Email or mobile number")} placeholderTextColor={colors.placeholder} style={styles.input} />
              <TextInput value={password} onChangeText={setPassword} secureTextEntry placeholder={tr("পাসওয়ার্ড", "Password")} placeholderTextColor={colors.placeholder} style={styles.input} />
              <Button label={tr("দোকান যোগ করুন", "Add shop")} icon="add-circle" loading={busy === "link"} disabled={!login.trim() || !password} onPress={() => void link()} />
            </>
          ) : (
            <>
              <Text style={styles.muted}>{tr("একাধিক দোকান এক লগইনে রাখার সুবিধা প্রো প্যাকেজে আছে।", "Several shops under one login comes with the Pro plan.")}</Text>
              <Pressable onPress={() => router.push("/billing")}>
                <Text style={styles.link}>{tr("প্যাকেজ দেখুন", "See plans")}</Text>
              </Pressable>
            </>
          )}
        </Card>
      ) : null}
    </ScrollView>
  );
}

const styles = themed(() =>
  StyleSheet.create({
    name: { fontSize: 16, fontWeight: "700", color: colors.text },
    muted: { fontSize: 13.5, color: colors.muted, lineHeight: 20 },
    link: { marginTop: 8, fontSize: 14.5, fontWeight: "700", color: colors.brand },
    input: { borderWidth: 1, borderColor: colors.border, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, fontSize: 15, color: colors.text, backgroundColor: colors.card },
  }),
);
