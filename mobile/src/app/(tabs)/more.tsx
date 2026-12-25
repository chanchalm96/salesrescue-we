import { Alert, Image, Pressable, ScrollView, Share, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { SafeAreaView } from "react-native-safe-area-context";
import { Card, IconTile, type IconName } from "@/components/ui";
import { isMember, useSession } from "@/lib/session";
import { logoSource } from "@/lib/logo";
import { colors, themed } from "@/lib/theme";
import { useAppLock } from "@/lib/app-lock";
import { tr, usePrefs } from "@/lib/prefs";
import { fetchAccess, planLine, type Access } from "@/lib/plan-status";

type Item = { icon: IconName; label: string; sub: string; bg: string; fg: string; path?: string; route?: string; onPress?: () => void };

export default function MoreScreen() {
  const lock = useAppLock();
  const { store, logout } = useSession();
  const member = isMember(store);
  const { theme, locale, setTheme, setLocale } = usePrefs();
  const [access, setAccess] = useState<Access | null>(null);
  useFocusEffect(
    useCallback(() => {
      if (!member) void fetchAccess().then(setAccess);
    }, [member]),
  );

  // A moderator works on orders only: the shop's money, settings and plan stay with the owner.
  const memberPanel: Item[] = store?.courierBooking
    ? [{ icon: "cube", label: tr("পার্সেল ও লেবেল", "Parcels & labels"), sub: tr("কনফার্ম অর্ডার পাঠান, লেবেল প্রিন্ট", "Send confirmed orders, print labels"), bg: colors.brandSoft, fg: colors.brand, route: "/parcels" }]
    : [];
  const hasWebsite = (store?.platforms?.length ? store.platforms : [store?.platform ?? ""]).some((p) => p === "woocommerce" || p === "shopify" || p === "custom");
  const ownerPanel: Item[] = [
    { icon: "shield", label: tr("ঝুঁকি ও ব্ল্যাকলিস্ট", "Risk & blacklist"), sub: tr("ঝুঁকির নিয়ম, ব্লক করা নম্বর", "Risk rules, blocked numbers"), bg: colors.redSoft, fg: colors.red, route: "/risk" },
    { icon: "megaphone", label: tr("ক্যাম্পেইন", "Campaigns"), sub: tr("পুরনো কাস্টমারকে SMS / Messenger", "SMS / Messenger to past customers"), bg: colors.blueSoft, fg: colors.blue, route: "/campaigns" },
    // A shop with a website keeps stock on its website (synced in the background).
    ...(hasWebsite ? [] : [{ icon: "cube" as const, label: tr("স্টক", "Stock"), sub: tr("কোন পণ্য কতগুলো আছে, কী ফুরিয়ে আসছে", "What's in stock and what's running out"), bg: colors.amberSoft, fg: colors.amber, route: "/stock" }]),
    { icon: "browsers", label: tr("ল্যান্ডিং পেজ", "Landing pages"), sub: tr("কতজন দেখল, কত অর্ডার, লিংক কপি", "Views, orders, copy link"), bg: colors.greenSoft, fg: colors.green, route: "/landing" },
    { icon: "people", label: tr("টিম", "Team"), sub: tr("মডারেটর, অর্ডার ভাগ, কাজের হিসাব", "Moderators, order sharing, work report"), bg: colors.blueSoft, fg: colors.blue, route: "/team" },
    { icon: "wallet", label: tr("টাকার হিসাব", "Money"), sub: tr("COD পাওনা, লাভ-ক্ষতি", "COD due, profit and loss"), bg: colors.greenSoft, fg: colors.green, route: "/money" },
    ...(store?.courierBooking ? [{ icon: "cube" as const, label: tr("পার্সেল ও লেবেল", "Parcels & labels"), sub: tr("সব কনফার্ম অর্ডার একসাথে পাঠান, লেবেল প্রিন্ট", "Send all confirmed orders, print labels"), bg: colors.brandSoft, fg: colors.brand, route: "/parcels" }] : []),
    ...(store?.courierBooking ? [{ icon: "return-down-back" as const, label: tr("ফেরত পার্সেল", "Returned parcels"), sub: tr("হাতে পেয়েছেন কিনা চিহ্ন দিন, দেরি হলে সতর্ক করবে", "Mark them received; late ones are flagged"), bg: colors.amberSoft, fg: colors.amber, route: "/returns" }] : []),
    { icon: "git-network", label: tr("কানেকশন", "Connections"), sub: tr("ওয়েবসাইট, Facebook পেজ, কুরিয়ার", "Website, Facebook page, courier"), bg: colors.amberSoft, fg: colors.amber, route: "/connections" },
    { icon: "storefront", label: tr("আমার দোকানগুলো", "My shops"), sub: tr("একাধিক দোকান এক লগইনে, এক চাপে বদলান", "Several shops under one login"), bg: colors.greenSoft, fg: colors.green, route: "/shops" },
    { icon: "settings", label: tr("সেটিংস", "Settings"), sub: tr("SMS, অগ্রিম টাকা, নোটিফিকেশন", "SMS, advance, notifications"), bg: colors.soft2, fg: colors.muted, route: "/settings" },
    { icon: "card", label: tr("প্ল্যান ও বিল", "Plan & billing"), sub: access ? planLine(access).text : tr("আপনার প্ল্যান, পেমেন্ট", "Your plan, payments"), bg: colors.soft2, fg: colors.muted, route: "/billing" },
  ];

  const panel = member ? memberPanel : ownerPanel;

  const lockRow: Item | null = lock.available
    ? {
        icon: "finger-print",
        label: tr("আঙুলের ছাপে অ্যাপ লক", "Fingerprint app lock"),
        sub: lock.enabled ? tr("চালু · অ্যাপ খুলতে আঙুলের ছাপ লাগবে", "On · fingerprint needed to open") : tr("বন্ধ · চালু করলে অন্য কেউ অ্যাপ খুলতে পারবে না", "Off · turn on so no one else can open the app"),
        bg: colors.brandSoft,
        fg: colors.brand,
        onPress: () => void lock.setEnabled(!lock.enabled),
      }
    : null;

  // Moderators have no Home tab, where these two toggles live for the owner.
  const look: Item[] = member
    ? [
        { icon: "language", label: locale === "en" ? "বাংলায় দেখুন" : "Switch to English", sub: locale === "en" ? "Language: English" : "ভাষা: বাংলা", bg: colors.blueSoft, fg: colors.blue, onPress: () => setLocale(locale === "en" ? "bn" : "en") },
        { icon: theme === "dark" ? "sunny" : "moon", label: theme === "dark" ? tr("লাইট মোড", "Light mode") : tr("ডার্ক মোড", "Dark mode"), sub: tr("অ্যাপের রং বদলান", "Change the app's colours"), bg: colors.soft2, fg: colors.muted, onPress: () => setTheme(theme === "dark" ? "light" : "dark") },
      ]
    : [];

  const help: Item[] = [
    ...look,
    { icon: "calculator", label: tr("ডেলিভারি চার্জ ক্যালকুলেটর", "Delivery charge calculator"), sub: tr("কুরিয়ার চার্জ আর COD বাদে হাতে কত আসবে", "What reaches you after courier and COD charges"), bg: colors.blueSoft, fg: colors.blue, path: "/delivery-charge" },
    { icon: "play-circle", label: tr("টিউটোরিয়াল", "Tutorials"), sub: tr("কোন কাজ কীভাবে করবেন, ভিডিওতে দেখুন", "Short how-to videos"), bg: colors.redSoft, fg: colors.red, route: "/tutorials" },
    ...(lockRow ? [lockRow] : []),
    { icon: "bug", label: tr("সমস্যা বা বাগ জানান", "Report a problem"), sub: tr("কিছু কাজ না করলে লিখে পাঠান, উত্তর অ্যাপেই পাবেন", "Tell us what's not working; the reply shows in the app"), bg: colors.amberSoft, fg: colors.amber, route: "/support?report=1" },
    { icon: "chatbubbles", label: tr("সাহায্য দরকার?", "Need help?"), sub: tr("WhatsApp, ফোন, সমস্যা জানান", "WhatsApp, phone, report a problem"), bg: colors.greenSoft, fg: colors.green, route: "/support" },
    {
      icon: "share-social",
      label: tr("অ্যাপ শেয়ার করুন", "Share the app"),
      sub: tr("অন্য দোকানদার বন্ধুদের পাঠান", "Send it to other shop owners"),
      bg: colors.brandSoft,
      fg: colors.brand,
      onPress: () =>
        void Share.share({
          message: tr(
            "হারানো অর্ডার ফেরত আনুন, ফেক অর্ডার আটকান। আমি SalesRescue ব্যবহার করি, ১৪ দিন ফ্রি: https://salesrescue.com/app",
            "Win back lost orders and stop fake ones. I use SalesRescue, 14 days free: https://salesrescue.com/app",
          ),
        }),
    },
    ...(member
      ? []
      : [{ icon: "person-circle" as const, label: tr("অ্যাকাউন্ট", "Account"), sub: tr("লোগো, পাসওয়ার্ড, অ্যাকাউন্ট মুছে ফেলা", "Logo, password, delete account"), bg: colors.soft2, fg: colors.muted, route: "/account" }]),
    {
      icon: "log-out",
      label: tr("লগআউট", "Log out"),
      sub: member ? (store?.memberName ?? "") : (store?.email ?? ""),
      bg: colors.redSoft,
      fg: colors.red,
      onPress: () =>
        Alert.alert(tr("লগআউট করবেন?", "Log out?"), "", [
          { text: tr("না", "No"), style: "cancel" },
          { text: tr("লগআউট", "Log out"), style: "destructive", onPress: () => void logout() },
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
            <Ionicons name="chevron-forward" size={20} color={colors.placeholder} />
          </Pressable>
        ))}
      </Card>
    );
  }

  return (
    <SafeAreaView edges={["top"]} style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: 32 }}>
        <View style={styles.profile}>
          <Pressable onPress={() => !member && router.push("/account")} style={styles.avatar}>
            {logoSource(store?.logoUrl) ? (
              <Image source={logoSource(store?.logoUrl)!} style={{ width: 56, height: 56, borderRadius: 28 }} />
            ) : (
              <Text style={styles.avatarText}>{(store?.ownerName || store?.name || "S").charAt(0).toUpperCase()}</Text>
            )}
            {member ? null : (
              <View style={styles.avatarEdit}>
                <Ionicons name="camera" size={12} color="#fff" />
              </View>
            )}
          </Pressable>
          <View style={{ flex: 1 }}>
            <Text style={styles.name} numberOfLines={1}>{member ? store?.memberName : store?.ownerName || store?.name}</Text>
            <Text style={styles.sub} numberOfLines={1}>{member ? `${tr("মডারেটর", "Moderator")} · ${store?.name}` : store?.name}</Text>
          </View>
        </View>
        {panel.length ? group(panel) : null}
        {group(help)}
        {/* Everything is in the app now; the browser panel stays only as a quiet fallback. */}
        <Pressable onPress={() => router.push({ pathname: "/web", params: { path: "/dashboard", title: tr("ওয়েব প্যানেল", "Web panel") } })} style={{ alignItems: "center", paddingVertical: 6 }}>
          <Text style={{ color: colors.muted, fontSize: 13 }}>{tr("কম্পিউটারের প্যানেল খুলুন", "Open the computer panel")}</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = themed(() =>
  StyleSheet.create({
  profile: { flexDirection: "row", alignItems: "center", gap: 14, marginTop: 8 },
  avatar: { width: 56, height: 56, borderRadius: 28, backgroundColor: colors.brand, alignItems: "center", justifyContent: "center", overflow: "visible" },
  avatarEdit: { position: "absolute", right: -2, bottom: -2, width: 22, height: 22, borderRadius: 11, backgroundColor: colors.brandDark, borderWidth: 2, borderColor: colors.bg, alignItems: "center", justifyContent: "center" },
  avatarText: { color: "#fff", fontSize: 22, fontWeight: "800" },
  name: { fontSize: 20, fontWeight: "800", color: colors.text },
  row: { flexDirection: "row", alignItems: "center", gap: 14, paddingVertical: 12 },
  border: { borderBottomWidth: 1, borderBottomColor: colors.divider },
  label: { fontSize: 16, fontWeight: "700", color: colors.text },
  sub: { fontSize: 13, color: colors.muted, marginTop: 1 },
  }),
);
