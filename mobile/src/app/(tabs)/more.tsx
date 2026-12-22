import { Alert, Linking, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Card, IconTile, type IconName } from "@/components/ui";
import { useSession } from "@/lib/session";
import { colors } from "@/lib/theme";
import { useAppLock } from "@/lib/app-lock";

type Item = { icon: IconName; label: string; sub: string; bg: string; fg: string; path?: string; route?: string; onPress?: () => void };

export default function MoreScreen() {
  const lock = useAppLock();
  const { store, logout } = useSession();

  const panel: Item[] = [
    { icon: "grid", label: "পুরো প্যানেল", sub: "ওয়েবের সব ফিচার এক জায়গায়", bg: colors.brandSoft, fg: colors.brand, path: "/dashboard" },
    { icon: "shield", label: "ঝুঁকি ও ব্ল্যাকলিস্ট", sub: "ঝুঁকির নিয়ম, ব্লক করা নম্বর", bg: colors.redSoft, fg: colors.red, route: "/risk" },
    { icon: "megaphone", label: "ক্যাম্পেইন", sub: "পুরনো কাস্টমারকে SMS / Messenger", bg: colors.blueSoft, fg: colors.blue, route: "/campaigns" },
    { icon: "wallet", label: "টাকার হিসাব", sub: "COD পাওনা, লাভ-ক্ষতি", bg: colors.greenSoft, fg: colors.green, route: "/money" },
    { icon: "git-network", label: "কানেকশন", sub: "ওয়েবসাইট, Facebook পেজ, কুরিয়ার", bg: colors.amberSoft, fg: colors.amber, route: "/connections" },
    { icon: "settings", label: "সেটিংস", sub: "SMS, অগ্রিম টাকা, নোটিফিকেশন", bg: "#f1f5f9", fg: colors.muted, route: "/settings" },
    { icon: "card", label: "প্ল্যান ও বিল", sub: "আপনার প্ল্যান, পেমেন্ট", bg: "#f1f5f9", fg: colors.muted, route: "/billing" },
  ];

  const lockRow: Item | null = lock.available
    ? {
        icon: "finger-print",
        label: "আঙুলের ছাপে অ্যাপ লক",
        sub: lock.enabled ? "চালু · অ্যাপ খুলতে আঙুলের ছাপ লাগবে" : "বন্ধ · চালু করলে অন্য কেউ অ্যাপ খুলতে পারবে না",
        bg: colors.brandSoft,
        fg: colors.brand,
        onPress: () => void lock.setEnabled(!lock.enabled),
      }
    : null;

  const help: Item[] = [
    ...(lockRow ? [lockRow] : []),
    { icon: "mail", label: "সাহায্য দরকার?", sub: "support@salesrescue.com", bg: colors.greenSoft, fg: colors.green, onPress: () => Linking.openURL("mailto:support@salesrescue.com") },
    {
      icon: "log-out",
      label: "লগআউট",
      sub: store?.email ?? "",
      bg: colors.redSoft,
      fg: colors.red,
      onPress: () =>
        Alert.alert("লগআউট করবেন?", "", [
          { text: "না", style: "cancel" },
          { text: "লগআউট", style: "destructive", onPress: () => void logout() },
        ]),
    },
  ];

  function open(item: Item) {
    if (item.onPress) item.onPress();
    else if (item.route) router.push(item.route as never);
    else if (item.path) router.push({ pathname: "/web", params: { path: item.path, title: item.label } });
  }

  function group(items: Item[]) {
    return (
      <Card style={{ paddingVertical: 4 }}>
        {items.map((item, i) => (
          <Pressable key={item.label} onPress={() => open(item)} style={[styles.row, i < items.length - 1 && styles.border]}>
            <IconTile icon={item.icon} bg={item.bg} fg={item.fg} size={44} />
            <View style={{ flex: 1 }}>
              <Text style={styles.label}>{item.label}</Text>
              {item.sub ? <Text style={styles.sub} numberOfLines={1}>{item.sub}</Text> : null}
            </View>
            <Ionicons name="chevron-forward" size={20} color="#94a3b8" />
          </Pressable>
        ))}
      </Card>
    );
  }

  return (
    <SafeAreaView edges={["top"]} style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: 32 }}>
        <View style={styles.profile}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{(store?.ownerName || store?.name || "S").charAt(0).toUpperCase()}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.name} numberOfLines={1}>{store?.ownerName || store?.name}</Text>
            <Text style={styles.sub} numberOfLines={1}>{store?.name}</Text>
          </View>
        </View>
        {group(panel)}
        {group(help)}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  profile: { flexDirection: "row", alignItems: "center", gap: 14, marginTop: 8 },
  avatar: { width: 56, height: 56, borderRadius: 28, backgroundColor: colors.brand, alignItems: "center", justifyContent: "center" },
  avatarText: { color: "#fff", fontSize: 22, fontWeight: "800" },
  name: { fontSize: 20, fontWeight: "800", color: colors.text },
  row: { flexDirection: "row", alignItems: "center", gap: 14, paddingVertical: 12 },
  border: { borderBottomWidth: 1, borderBottomColor: "#eef2f1" },
  label: { fontSize: 16, fontWeight: "700", color: colors.text },
  sub: { fontSize: 13, color: colors.muted, marginTop: 1 },
});
