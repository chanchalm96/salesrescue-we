import { useCallback, useState } from "react";
import { Alert, Linking, Pressable, RefreshControl, ScrollView, Share, StyleSheet, Text, View } from "react-native";
import * as Clipboard from "expo-clipboard";
import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect } from "expo-router";
import { Button, Card, EmptyState } from "@/components/ui";
import { LandingDomainCard, type LandingDomain } from "@/components/landing-domain";
import { api, errorText, SITE } from "@/lib/api";
import { bn, taka } from "@/lib/format";
import { colors, themed } from "@/lib/theme";
import { tr } from "@/lib/prefs";

type Stat = { design: string; views: number; orders: number; sales: number };
type Page = {
  id: string;
  slug: string;
  design: string;
  designB: string | null;
  published: boolean;
  content: { headline: string; products: { name: string; price: number }[] };
  stats: Stat[];
};
type Payload = { storeSlug: string; pages: Page[]; domain: LandingDomain | null; domainAllowed?: boolean };

/** The shop's landing pages: how each is doing (last 30 days), its link, on/off, and make or edit one. */
export default function LandingScreen() {
  const [data, setData] = useState<Payload | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [busy, setBusy] = useState("");

  const load = useCallback(async () => {
    try {
      setData(await api<Payload>("/api/dashboard/landing"));
    } catch (e) {
      Alert.alert(tr("লোড হয়নি", "Couldn't load"), errorText(e));
    } finally {
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  function link(page: Page) {
    const d = data?.domain;
    if (d?.status === "active") return d.pageId === page.id ? `https://${d.domain}/` : `https://${d.domain}/${encodeURIComponent(page.slug)}`;
    return `${SITE}/p/${data?.storeSlug}/${encodeURIComponent(page.slug)}`;
  }

  async function toggle(page: Page) {
    setBusy(page.id);
    try {
      await api(`/api/dashboard/landing/${page.id}`, { method: "PATCH", body: { published: !page.published } });
      await load();
    } catch (e) {
      Alert.alert(tr("হয়নি", "Failed"), errorText(e));
    } finally {
      setBusy("");
    }
  }


  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 32 }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); void load(); }} />}
    >
      {!data ? <Text style={styles.muted}>{tr("লোড হচ্ছে…", "Loading…")}</Text> : null}
      {data ? <Button icon="add-circle" label={tr("নতুন পেজ বানান", "Make a new page")} onPress={() => router.push("/landing-new")} /> : null}
      {data && data.pages.length === 0 ? (
        <EmptyState icon="browsers" title={tr("এখনো কোনো ল্যান্ডিং পেজ নেই", "No landing pages yet")} text={tr("উপরের বোতাম চেপে ১২টা ডিজাইনের একটা বেছে পেজ বানান।", "Tap the button above and pick one of 12 designs.")} />
      ) : null}
      {data?.pages.map((page) => {
        const views = page.stats.reduce((s, x) => s + x.views, 0);
        const orders = page.stats.reduce((s, x) => s + x.orders, 0);
        const sales = page.stats.reduce((s, x) => s + x.sales, 0);
        const rate = views > 0 ? Math.round((orders / views) * 1000) / 10 : 0;
        const url = link(page);
        const name = page.content.products[0]?.name || page.content.headline || page.slug;
        return (
          <Card key={page.id} style={{ gap: 12 }}>
            <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 10 }}>
              <View style={{ flex: 1 }}>
                <Text style={styles.name} numberOfLines={2}>{name}</Text>
                <Text style={styles.muted} numberOfLines={1}>{url.replace(/^https:\/\//, "")}</Text>
              </View>
              <Pressable onPress={() => void toggle(page)} disabled={busy === page.id} style={[styles.pill, { backgroundColor: page.published ? colors.greenSoft : colors.soft2 }]}>
                <Text style={{ color: page.published ? colors.green : colors.muted, fontWeight: "700", fontSize: 12 }}>
                  {busy === page.id ? "…" : page.published ? tr("চালু", "Live") : tr("বন্ধ", "Off")}
                </Text>
              </Pressable>
            </View>
            <View style={styles.stats}>
              <StatBox label={tr("দেখেছে", "Views")} value={bn(views)} />
              <StatBox label={tr("অর্ডার", "Orders")} value={bn(orders)} />
              <StatBox label={tr("অর্ডারের হার", "Order rate")} value={`${bn(rate)}%`} />
              <StatBox label={tr("বিক্রি", "Sales")} value={taka(sales)} />
            </View>
            <Text style={styles.small}>{tr("গত ৩০ দিনের হিসাব", "Last 30 days")}{page.designB ? tr(" · দুই ডিজাইনের তুলনা চলছে", " · two-design test running") : ""}</Text>
            <View style={styles.actions}>
              <Action icon="copy-outline" label={tr("লিংক কপি", "Copy link")} onPress={() => void Clipboard.setStringAsync(url).then(() => Alert.alert(tr("লিংক কপি হয়েছে", "Link copied")))} />
              <Action icon="share-social-outline" label={tr("শেয়ার", "Share")} onPress={() => void Share.share({ message: url })} />
              <Action icon="open-outline" label={tr("দেখুন", "Open")} onPress={() => void Linking.openURL(url)} />
              <Action icon="create-outline" label={tr("এডিট", "Edit")} onPress={() => router.push({ pathname: "/landing-edit", params: { id: page.id } })} />
            </View>
            {!page.published ? <Text style={styles.small}>{tr("পেজ বন্ধ থাকলে ক্রেতারা খুলতে পারবেন না। উপরের \"বন্ধ\" চাপলে চালু হবে।", "Buyers can't open it while it's off. Tap \"Off\" above to make it live.")}</Text> : null}
          </Card>
        );
      })}
      {data && data.pages.length ? (
        <LandingDomainCard key={data.domain ? `${data.domain.domain}:${data.domain.status}` : "none"} pages={data.pages} initial={data.domain} allowed={data.domainAllowed !== false} onChanged={() => void load()} />
      ) : null}
    </ScrollView>
  );
}

function StatBox({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.statBox}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.small}>{label}</Text>
    </View>
  );
}

function Action({ icon, label, onPress }: { icon: React.ComponentProps<typeof Ionicons>["name"]; label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={styles.action}>
      <Ionicons name={icon} size={18} color={colors.brand} />
      <Text style={{ color: colors.brand, fontWeight: "700", fontSize: 13 }}>{label}</Text>
    </Pressable>
  );
}

const styles = themed(() =>
  StyleSheet.create({
    name: { fontSize: 16, fontWeight: "800", color: colors.text },
    muted: { fontSize: 13, color: colors.muted, marginTop: 2 },
    small: { fontSize: 12, color: colors.muted },
    pill: { borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 },
    stats: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
    statBox: { flexGrow: 1, flexBasis: "45%", backgroundColor: colors.soft2, borderRadius: 12, padding: 10 },
    statValue: { fontSize: 17, fontWeight: "800", color: colors.text },
    actions: { flexDirection: "row", gap: 8 },
    action: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 4, borderWidth: 1, borderColor: colors.divider, borderRadius: 12, paddingVertical: 10 },
  }),
);
