import { useCallback, useState } from "react";
import { Alert, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "expo-router";
import { Button, Card } from "@/components/ui";
import { api, errorText } from "@/lib/api";
import { bn } from "@/lib/format";
import { colors, themed } from "@/lib/theme";
import { tr } from "@/lib/prefs";

type Item = { id: string; customer: string | null; phone: string | null; product: string | null; code: string | null; returnedAt: string | null; state: "received" | "lost" | null; late: boolean };
type Payload = { items: Item[]; waiting: number; late: number };

/** Parcels the courier returned: mark each one received (back in stock) or lost/damaged. */
export default function ReturnsScreen() {
  const [data, setData] = useState<Payload | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [busy, setBusy] = useState("");
  const [showDone, setShowDone] = useState(false);

  const load = useCallback(async () => {
    try {
      setData(await api<Payload>("/api/dashboard/returns"));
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

  async function mark(id: string, state: "received" | "lost" | null) {
    setBusy(id);
    try {
      setData(await api<Payload>("/api/dashboard/returns", { method: "POST", body: { id, state } }));
    } catch (e) {
      Alert.alert(tr("হয়নি", "Failed"), errorText(e));
    } finally {
      setBusy("");
    }
  }

  const items = data?.items ?? [];
  const list = showDone ? items : items.filter((i) => !i.state);
  const doneCount = items.filter((i) => i.state).length;

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 40 }}
      refreshControl={<RefreshControl refreshing={refreshing || data === null} onRefresh={() => { setRefreshing(true); void load(); }} />}
    >
      <Card style={{ gap: 6 }}>
        <Text style={styles.title}>{tr("ফেরত পার্সেল হাতে পেয়েছেন?", "Got your returned parcels back?")}</Text>
        <Text style={styles.muted}>
          {tr(
            "কুরিয়ার যেগুলো ফেরত দিয়েছে বলেছে। হাতে পেলে \"পেয়েছি\" দিন। হারিয়ে গেলে বা নষ্ট হলে \"পাইনি/নষ্ট\" দিন, তাহলে সেটা স্টকে ফেরত গোনা হবে না।",
            "Parcels the courier says it returned. Mark \"Got it\" when it's in hand, or \"Lost/damaged\" so it doesn't count back into stock.",
          )}
        </Text>
      </Card>

      {data?.late ? (
        <Card style={{ flexDirection: "row", gap: 10, alignItems: "flex-start", backgroundColor: colors.redSoft }}>
          <Ionicons name="alert-circle" size={20} color={colors.red} />
          <Text style={[styles.muted, { flex: 1, color: colors.text }]}>
            {tr(`${bn(data.late)}টা পার্সেল ফেরত বলার ৭ দিন পরেও হাতে পাননি। কুরিয়ারের সাথে যোগাযোগ করুন।`, `${data.late} parcels still not back 7 days after the courier said returned. Contact the courier.`)}
          </Text>
        </Card>
      ) : null}

      {data && list.length === 0 ? (
        <Card>
          <Text style={styles.muted}>{items.length ? tr("সব ফেরত পার্সেল হাতে পেয়েছেন।", "All returned parcels are back in hand.") : tr("গত ৯০ দিনে কোনো পার্সেল ফেরত আসেনি।", "No parcels returned in the last 90 days.")}</Text>
        </Card>
      ) : null}

      {list.map((i) => (
        <Card key={i.id} style={[{ gap: 8 }, i.late ? { borderWidth: 1, borderColor: colors.red } : null]}>
          <Text style={styles.label}>{i.customer || i.phone || "—"}</Text>
          {i.product ? <Text style={styles.muted}>{i.product}</Text> : null}
          <Text style={styles.small}>
            {i.code ?? ""}
            {i.returnedAt ? ` · ${tr("ফেরত", "returned")} ${new Date(i.returnedAt).toLocaleDateString("en-GB")}` : ""}
          </Text>
          {i.state ? (
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
              <Text style={[styles.label, { color: i.state === "received" ? colors.green : colors.red, flex: 1 }]}>
                {i.state === "received" ? tr("হাতে পেয়েছি", "Got it") : tr("পাইনি/নষ্ট", "Lost/damaged")}
              </Text>
              <Button small tone="soft" label={tr("বদলান", "Change")} loading={busy === i.id} onPress={() => void mark(i.id, null)} />
            </View>
          ) : (
            <View style={{ flexDirection: "row", gap: 8 }}>
              <Button small icon="checkmark-circle" label={tr("পেয়েছি", "Got it")} loading={busy === i.id} onPress={() => void mark(i.id, "received")} style={{ flex: 1 }} />
              <Button small tone="soft" icon="close-circle" label={tr("পাইনি/নষ্ট", "Lost/damaged")} disabled={busy === i.id} onPress={() => void mark(i.id, "lost")} style={{ flex: 1 }} />
            </View>
          )}
        </Card>
      ))}

      {doneCount ? (
        <Button
          tone="soft"
          label={showDone ? tr("শুধু বাকিগুলো দেখান", "Show only the open ones") : tr(`আগে চিহ্ন দেওয়া ${bn(doneCount)}টাও দেখান`, `Also show the ${doneCount} already marked`)}
          onPress={() => setShowDone((v) => !v)}
        />
      ) : null}
    </ScrollView>
  );
}

const styles = themed(() =>
  StyleSheet.create({
    title: { fontSize: 17, fontWeight: "800", color: colors.text },
    label: { fontSize: 15, fontWeight: "700", color: colors.text },
    muted: { fontSize: 14, color: colors.muted, lineHeight: 20 },
    small: { fontSize: 12, color: colors.muted, lineHeight: 17 },
  }),
);
