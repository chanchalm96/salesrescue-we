import { useCallback, useState } from "react";
import { Alert, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect } from "expo-router";
import { Button, Card, Chip } from "@/components/ui";
import { api, errorText } from "@/lib/api";
import { bn } from "@/lib/format";
import { loadLabels, markPrinted, printLabels, type LabelSize } from "@/lib/labels";
import { announceNewLeads } from "@/lib/leads";
import { tr } from "@/lib/prefs";
import { colors, themed } from "@/lib/theme";

type Status = { connected: boolean; waiting: number };
type BulkResult = { id: string; ok: boolean; error?: string };

export default function Parcels() {
  const [status, setStatus] = useState<Status | null>(null);
  const [unprinted, setUnprinted] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [printing, setPrinting] = useState(false);
  const [size, setSize] = useState<LabelSize>("a4");
  const [result, setResult] = useState<{ booked: number; failed: BulkResult[]; remaining: number } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [c, l] = await Promise.all([
        api<Status>("/api/dashboard/courier"),
        api<{ unprinted: number }>("/api/dashboard/labels").catch(() => ({ unprinted: 0 })),
      ]);
      setStatus({ connected: c.connected, waiting: c.waiting ?? 0 });
      setUnprinted(l.unprinted);
    } catch (e) {
      Alert.alert(tr("লোড হয়নি", "Couldn't load"), errorText(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  function askSendAll() {
    if (!status?.waiting) return;
    Alert.alert(
      tr("সব পাঠাবেন?", "Send them all?"),
      tr(`কনফার্ম হওয়া ${bn(status.waiting)}টি অর্ডার কুরিয়ারে পার্সেল হিসেবে বুক হবে।`, `${status.waiting} confirmed orders will be booked as courier parcels.`),
      [
        { text: tr("না", "No"), style: "cancel" },
        { text: tr("পাঠান", "Send"), onPress: () => void sendAll() },
      ],
    );
  }

  async function sendAll() {
    setSending(true);
    setResult(null);
    try {
      const r = await api<{ booked: number; results: BulkResult[]; remaining: number }>("/api/dashboard/courier/bulk", { body: {} });
      setResult({ booked: r.booked, failed: r.results.filter((x) => !x.ok), remaining: r.remaining });
      announceNewLeads();
      await load();
    } catch (e) {
      Alert.alert(tr("পাঠানো যায়নি", "Couldn't send"), errorText(e));
    } finally {
      setSending(false);
    }
  }

  async function print() {
    setPrinting(true);
    try {
      const data = await loadLabels();
      if (!data.leads.length) {
        Alert.alert(tr("নতুন লেবেল নেই", "No new labels"), tr("সব লেবেল আগেই প্রিন্ট হয়েছে, অথবা এখনো কোনো পার্সেল বুক হয়নি।", "All labels are printed already, or no parcel is booked yet."));
        return;
      }
      await printLabels(data.leads, data.store, size);
      const ids = data.leads.map((l) => l.id);
      Alert.alert(tr("প্রিন্ট হয়েছে?", "Did it print?"), tr("হ্যাঁ চাপলে পরের বার শুধু নতুন লেবেলগুলো আসবে।", "Tap Yes and next time only new labels will come."), [
        { text: tr("না, পরে আবার", "No, later"), style: "cancel" },
        {
          text: tr("হ্যাঁ", "Yes"),
          onPress: async () => {
            try {
              const r = await markPrinted(ids);
              setUnprinted(r.unprinted);
            } catch {
              // Not marking is harmless: they just show up again next time.
            }
          },
        },
      ]);
    } catch (e) {
      Alert.alert(tr("প্রিন্ট করা যায়নি", "Couldn't print"), errorText(e));
    } finally {
      setPrinting(false);
    }
  }

  if (status && !status.connected) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg, padding: 16 }}>
        <Card style={{ gap: 10, alignItems: "center", paddingVertical: 24 }}>
          <Ionicons name="cube-outline" size={40} color={colors.brand} />
          <Text style={styles.section}>{tr("কুরিয়ার যুক্ত করা নেই", "No courier connected")}</Text>
          <Text style={[styles.muted, { textAlign: "center" }]}>{tr("পার্সেল পাঠাতে আগে কানেকশন পাতায় Steadfast বা Pathao যুক্ত করুন।", "To send parcels, first connect Steadfast or Pathao on the Connections page.")}</Text>
          <Button label={tr("কানেকশনে যান", "Go to Connections")} icon="link" onPress={() => router.push("/connections")} />
        </Card>
      </View>
    );
  }

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 40 }}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={() => void load()} colors={[colors.brand]} />}
    >
      <Card style={{ gap: 10 }}>
        <Text style={styles.section}>{tr("কনফার্ম অর্ডার কুরিয়ারে পাঠান", "Send confirmed orders to the courier")}</Text>
        <Text style={styles.big}>{status ? bn(status.waiting) : "…"}</Text>
        <Text style={styles.muted}>{tr("টি কনফার্ম অর্ডার এখনো কুরিয়ারে যায়নি (গত ৩০ দিনের)", "confirmed orders not yet sent to the courier (last 30 days)")}</Text>
        <Button
          label={status?.waiting ? tr(`সব পাঠান (${bn(Math.min(status.waiting, 30))})`, `Send all (${Math.min(status.waiting, 30)})`) : tr("পাঠানোর মতো কিছু নেই", "Nothing to send")}
          icon="paper-plane"
          onPress={askSendAll}
          loading={sending}
          disabled={!status?.waiting}
        />
        <Text style={styles.small}>{tr("একবারে সর্বোচ্চ ৩০টি যায়। বেশি থাকলে আবার চাপুন।", "Up to 30 go at once. Tap again if there are more.")}</Text>
        {result ? (
          <View style={styles.result}>
            <Text style={{ color: colors.green, fontWeight: "800", fontSize: 15 }}>{tr(`${bn(result.booked)}টি পার্সেল বুক হয়েছে`, `${result.booked} parcels booked`)}</Text>
            {result.failed.length ? (
              <>
                <Text style={{ color: colors.red, fontWeight: "700" }}>{tr(`${bn(result.failed.length)}টি যায়নি:`, `${result.failed.length} didn't go:`)}</Text>
                {result.failed.slice(0, 8).map((f) => (
                  <Text key={f.id} style={styles.small} onPress={() => router.push(`/lead/${f.id}`)}>
                    • {f.error ? errorText(new Error(f.error)) : tr("পাঠানো যায়নি", "Couldn't send")} ({tr("দেখুন", "open")})
                  </Text>
                ))}
              </>
            ) : null}
            {result.remaining > 0 ? <Text style={styles.small}>{tr(`আরো ${bn(result.remaining)}টি বাকি, আবার "সব পাঠান" চাপুন।`, `${result.remaining} more left, tap "Send all" again.`)}</Text> : null}
          </View>
        ) : null}
      </Card>

      <Card style={{ gap: 10 }}>
        <Text style={styles.section}>{tr("পার্সেলের লেবেল প্রিন্ট", "Print parcel labels")}</Text>
        <Text style={styles.muted}>
          {unprinted === null ? "…" : tr(`${bn(unprinted)}টি নতুন লেবেল প্রিন্টের অপেক্ষায়`, `${unprinted} new labels waiting to print`)}
        </Text>
        <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
          <Chip label={tr("A4 কাগজ (৮টা)", "A4 paper (8)")} active={size === "a4"} onPress={() => setSize("a4")} />
          <Chip label={tr("স্টিকার ৪×৩ ইঞ্চি", "Sticker 4×3 in")} active={size === "sticker"} onPress={() => setSize("sticker")} />
        </View>
        <Button label={tr("লেবেল প্রিন্ট করুন", "Print labels")} icon="print" tone="outline" onPress={() => void print()} loading={printing} disabled={!unprinted} />
        <Text style={styles.small}>{tr("প্রিন্টার না থাকলে প্রিন্ট পাতায় \"Save as PDF\" বেছে নিয়ে PDF রাখতে পারবেন।", "No printer? Pick \"Save as PDF\" on the print screen to keep a PDF.")}</Text>
      </Card>
    </ScrollView>
  );
}

const styles = themed(() =>
  StyleSheet.create({
    section: { fontSize: 17, fontWeight: "800", color: colors.text },
    big: { fontSize: 34, fontWeight: "800", color: colors.brand },
    muted: { fontSize: 13.5, color: colors.muted },
    small: { fontSize: 12.5, color: colors.muted },
    result: { backgroundColor: colors.soft, borderRadius: 12, padding: 12, gap: 4 },
  }),
);
