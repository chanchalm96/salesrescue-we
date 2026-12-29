import { useState } from "react";
import { Alert, Linking, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import * as Clipboard from "expo-clipboard";
import { router } from "expo-router";
import { Button, Card, Chip } from "@/components/ui";
import { api, errorText } from "@/lib/api";
import { colors, themed } from "@/lib/theme";
import { tr } from "@/lib/prefs";

export type DomainRecord = { type: string; name: string; value: string };
export type LandingDomain = {
  domain: string;
  pageId: string | null;
  status: string;
  note?: string | null;
  checkedAt?: string | null;
  record?: DomainRecord;
  records?: DomainRecord[];
};
type PageLite = { id: string; slug: string; published: boolean; content: { headline: string; products: { name: string }[] } };

/** The shop's own domain for its landing pages: add, DNS records to copy, check, change, remove (same API as the web panel). */
export function LandingDomainCard({ pages, initial, allowed, onChanged }: { pages: PageLite[]; initial: LandingDomain | null; allowed: boolean; onChanged: () => void }) {
  const [domain, setDomain] = useState<LandingDomain | null>(initial);
  const [text, setText] = useState(initial?.domain ?? "");
  const [home, setHome] = useState(initial?.pageId ?? pages.find((p) => p.published)?.id ?? pages[0]?.id ?? "");
  const [editing, setEditing] = useState(!initial);
  const [busy, setBusy] = useState(false);
  const pageName = (p: PageLite) => p.content.products[0]?.name || p.content.headline || p.slug;
  const records = domain ? (domain.records ?? (domain.record ? [domain.record] : [])) : [];
  const live = pages.filter((p) => p.published);

  if (!allowed && !initial) {
    return (
      <Card style={{ gap: 10 }}>
        <Text style={styles.title}>{tr("নিজের ডোমেইনে পেজ চালান", "Use your own domain")}</Text>
        <Text style={styles.muted}>{tr("order.myshop.com-এর মতো নিজের ঠিকানায় পেজ চালানো গ্রোথ আর প্রো প্যাকেজে আছে।", "Running pages on your own address, like order.myshop.com, is part of the Growth and Pro plans.")}</Text>
        <Button label={tr("প্যাকেজ দেখুন", "See plans")} tone="outline" small onPress={() => router.push("/billing")} />
      </Card>
    );
  }

  async function run(method: "PUT" | "POST" | "DELETE", body?: Record<string, unknown>) {
    setBusy(true);
    try {
      const result = await api<{ domain?: LandingDomain }>("/api/dashboard/landing/domain", { method, body });
      const next = result.domain ?? null;
      setDomain(next);
      if (method === "DELETE") setText("");
      setEditing(method === "DELETE");
      if (method === "POST" && next && next.status !== "active" && next.note === "dns") {
        Alert.alert(tr("এখনো আসেনি", "Not yet"), tr("ডোমেইন এখনো আমাদের দিকে আসেনি। রেকর্ডটা ঠিকমতো বসিয়েছেন কিনা দেখে কিছুক্ষণ পর আবার চেক করুন।", "Your domain doesn't point to us yet. Check the record, then try again in a while."));
      }
      onChanged();
    } catch (e) {
      Alert.alert(tr("হয়নি", "Failed"), errorText(e));
    } finally {
      setBusy(false);
    }
  }

  const chip =
    domain?.status === "active"
      ? { bg: colors.greenSoft, fg: colors.green, label: tr("চালু", "Live") }
      : domain?.status === "requested"
        ? { bg: colors.soft2, fg: colors.muted, label: tr("জোড়া হচ্ছে", "Connecting") }
        : { bg: colors.soft2, fg: colors.muted, label: tr("DNS-এর অপেক্ষায়", "Waiting for DNS") };

  return (
    <Card style={{ gap: 12 }}>
      <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 10 }}>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>{tr("নিজের ডোমেইনে পেজ চালান", "Use your own domain")}</Text>
          <Text style={styles.muted}>{tr("যেমন order.myshop.com — ক্রেতারা ঠিকানায় আপনার দোকানের নামই দেখবেন।", "Like order.myshop.com — buyers see your shop's name in the address.")}</Text>
        </View>
        {domain && !editing ? (
          <View style={[styles.pill, { backgroundColor: chip.bg }]}>
            <Text style={{ color: chip.fg, fontWeight: "700", fontSize: 12 }}>{chip.label}</Text>
          </View>
        ) : null}
      </View>

      {editing ? (
        <View style={{ gap: 10 }}>
          <Text style={styles.label}>{tr("ডোমেইন", "Domain")}</Text>
          <TextInput
            style={styles.input}
            value={text}
            onChangeText={setText}
            placeholder="order.myshop.com"
            placeholderTextColor={colors.placeholder}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
          />
          <Text style={styles.small}>{tr("পুরো ডোমেইনও দিতে পারেন (myshop.com), তবে তখন সেখানে আর অন্য সাইট চলবে না।", "A whole domain (myshop.com) works too, but then nothing else can run on it.")}</Text>
          {pages.length > 1 ? (
            <>
              <Text style={styles.label}>{tr("ডোমেইন খুললে কোন পেজ দেখাবে", "Page shown on the domain")}</Text>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                {pages.map((p) => (
                  <Chip key={p.id} label={`${pageName(p)}${p.published ? "" : ` (${tr("বন্ধ", "off")})`}`} active={home === p.id} onPress={() => setHome(p.id)} />
                ))}
              </View>
              <Text style={styles.small}>{tr("অন্য পেজগুলো ডোমেইন/পেজের-লিংক ঠিকানায় খুলবে।", "Other pages open at domain/page-link.")}</Text>
            </>
          ) : null}
          <View style={{ flexDirection: "row", gap: 8 }}>
            <View style={{ flex: 1 }}>
              <Button label={tr("সেভ করুন", "Save")} loading={busy} disabled={!text.trim()} onPress={() => void run("PUT", { domain: text, pageId: home })} />
            </View>
            {domain ? (
              <View style={{ flex: 1 }}>
                <Button label={tr("বাতিল", "Cancel")} tone="outline" onPress={() => { setEditing(false); setText(domain.domain); }} />
              </View>
            ) : null}
          </View>
        </View>
      ) : domain ? (
        <View style={{ gap: 10 }}>
          {domain.status === "active" ? (
            <Pressable onPress={() => void Linking.openURL(`https://${domain.domain}`)}>
              <Text style={{ color: colors.brand, fontWeight: "700", fontSize: 15 }}>https://{domain.domain} ↗</Text>
            </Pressable>
          ) : domain.status === "requested" ? (
            <Text style={styles.note}>
              {tr("আপনার ডোমেইন ঠিকমতো আমাদের দিকে এসেছে। আমরা এটা জুড়ে দিচ্ছি, সাধারণত কয়েক ঘণ্টার মধ্যে হয়ে যায়। পরে \"চেক করুন\" চাপলে চালু দেখাবে।", "Your domain points to us. We are connecting it, usually within a few hours. Press Check later to see it live.")}
            </Text>
          ) : (
            <>
              <Text style={styles.body}>
                <Text style={{ fontWeight: "800" }}>{domain.domain}</Text> —{" "}
                {records.length > 1
                  ? tr("ডোমেইন যেখান থেকে কিনেছেন (যেমন Namecheap, GoDaddy, Hostinger) সেখানে DNS সেটিংসে এই দুটো রেকর্ড যোগ করুন। দুটো বসানোর পর \"চেক করুন\" চাপুন:", "Add both of these records in your domain's DNS settings (where you bought it, e.g. Namecheap, GoDaddy). Press Check after adding both:")
                  : tr("ডোমেইন যেখান থেকে কিনেছেন (যেমন Namecheap, GoDaddy, Hostinger) সেখানে DNS সেটিংসে এই রেকর্ডটা যোগ করুন:", "Add this record in your domain's DNS settings (where you bought it, e.g. Namecheap, GoDaddy):")}
              </Text>
              {records.map((record, i) => (
                <View key={record.name} style={{ gap: 6 }}>
                  {records.length > 1 ? <Text style={styles.label}>{tr(`রেকর্ড ${i === 0 ? "১" : "২"}`, `Record ${i + 1}`)}</Text> : null}
                  <View style={{ flexDirection: "row", gap: 6 }}>
                    {[
                      [tr("ধরন", "Type"), record.type],
                      [tr("নাম (Host)", "Name"), record.name],
                      [tr("মান (Value)", "Value"), record.value],
                    ].map(([k, v]) => (
                      <Pressable key={k} style={styles.cell} onPress={() => void Clipboard.setStringAsync(v).then(() => Alert.alert(tr("কপি হয়েছে", "Copied"), v))}>
                        <Text style={styles.small}>{k}</Text>
                        <Text style={styles.cellValue} numberOfLines={1} adjustsFontSizeToFit>{v}</Text>
                        <Text style={{ fontSize: 10, color: colors.brand }}>{tr("চাপলে কপি", "Tap to copy")}</Text>
                      </Pressable>
                    ))}
                  </View>
                </View>
              ))}
              <Text style={styles.small}>
                {tr("ঐ নামে আগে থেকে অন্য A, ALIAS বা CNAME রেকর্ড থাকলে সেটা মুছে দিন (MX/TXT রাখুন, ওগুলো ইমেইলের)। কিছু জায়গায় @ এর বদলে নামের ঘর খালি রাখতে হয়। Cloudflare হলে কমলা মেঘ (Proxy) বন্ধ রাখুন। যোগ করার পর চালু হতে ৫ মিনিট থেকে কয়েক ঘণ্টা লাগতে পারে।", "Remove any other A, ALIAS or CNAME record with that name (keep MX/TXT, they are for email). Some providers want the name left empty instead of @. On Cloudflare, turn the orange cloud (proxy) off. It can take 5 minutes to a few hours.")}
              </Text>
            </>
          )}
          {!live.length ? <Text style={{ color: colors.red, fontSize: 13 }}>{tr("ডোমেইনে দেখানোর জন্য অন্তত একটা পেজ চালু করুন।", "Turn at least one page on to show it on the domain.")}</Text> : null}
          <View style={{ flexDirection: "row", gap: 8 }}>
            {domain.status !== "active" ? (
              <View style={{ flex: 1 }}>
                <Button icon="refresh" label={tr("চেক করুন", "Check")} small loading={busy} onPress={() => void run("POST")} />
              </View>
            ) : null}
            <View style={{ flex: 1 }}>
              <Button label={tr("বদলান", "Change")} tone="outline" small onPress={() => setEditing(true)} />
            </View>
            <View style={{ flex: 1 }}>
              <Button
                label={tr("সরান", "Remove")}
                tone="danger"
                small
                disabled={busy}
                onPress={() =>
                  Alert.alert(tr("ডোমেইন সরাবেন?", "Remove the domain?"), tr("পেজগুলো আগের SalesRescue লিংকে চলতে থাকবে।", "Pages keep working on the SalesRescue link."), [
                    { text: tr("না", "No"), style: "cancel" },
                    { text: tr("সরান", "Remove"), style: "destructive", onPress: () => void run("DELETE") },
                  ])
                }
              />
            </View>
          </View>
        </View>
      ) : null}
    </Card>
  );
}

const styles = themed(() =>
  StyleSheet.create({
    title: { fontSize: 16, fontWeight: "800", color: colors.text },
    muted: { fontSize: 13, color: colors.muted, marginTop: 2 },
    small: { fontSize: 12, color: colors.muted },
    body: { fontSize: 14, color: colors.text, lineHeight: 21 },
    label: { fontSize: 13, fontWeight: "700", color: colors.text },
    note: { fontSize: 13, color: colors.text, backgroundColor: colors.soft2, borderRadius: 12, padding: 10, lineHeight: 20 },
    pill: { borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 },
    input: { borderWidth: 1, borderColor: colors.border, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, fontSize: 15, color: colors.text, backgroundColor: colors.card },
    cell: { flex: 1, backgroundColor: colors.soft2, borderRadius: 10, padding: 8, gap: 2 },
    cellValue: { fontSize: 14, fontWeight: "800", color: colors.text },
  }),
);
