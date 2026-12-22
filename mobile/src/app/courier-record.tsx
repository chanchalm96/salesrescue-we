import { useState } from "react";
import { Alert, Image, ScrollView, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams } from "expo-router";
import { Button, Card, EmptyState } from "@/components/ui";
import { api, errorText } from "@/lib/api";
import { bn, prettyPhone, timeAgo } from "@/lib/format";
import { cachedLead } from "@/lib/leads";
import { tr } from "@/lib/prefs";
import { colors, themed } from "@/lib/theme";

type Stat = { total?: number; delivered?: number; cancelled?: number; ratio?: number | null; name?: string; range?: string; ratioOnly?: boolean };
type Report = { id?: string; name?: string; details?: string; courierName?: string | null; createdAt?: string };
type Summary = {
  source?: string;
  successRatio?: number | null;
  totalOrders?: number;
  deliveredOrders?: number;
  cancelledOrders?: number;
  providerBreakdown?: Record<string, Stat>;
  reports?: Report[];
};

const COURIER_ORDER = ["steadfast", "pathao", "redx", "paperfly", "carrybee"];

const LOGOS: Record<string, number> = {
  steadfast: require("../../assets/couriers/steadfast.png"),
  pathao: require("../../assets/couriers/pathao.png"),
  redx: require("../../assets/couriers/redx.png"),
  paperfly: require("../../assets/couriers/paperfly.png"),
  carrybee: require("../../assets/couriers/carrybee.png"),
};

/** The courier's logo, or its first letters in a tile when we don't have one. */
function CourierLogo({ id, label, dim }: { id: string; label: string; dim: boolean }) {
  const logo = LOGOS[id.toLowerCase()];
  return (
    <View style={[styles.logo, dim && { opacity: 0.45 }]}>
      {logo ? (
        <Image source={logo} style={{ width: 34, height: 34, borderRadius: 8 }} resizeMode="contain" />
      ) : (
        <Text style={{ fontWeight: "800", color: colors.muted, fontSize: 13 }}>{label.replace(/[^A-Za-z]/g, "").slice(0, 2).toUpperCase() || "?"}</Text>
      )}
    </View>
  );
}

function toneOf(ratio: number | null | undefined): string {
  if (ratio === null || ratio === undefined) return colors.placeholder;
  if (ratio >= 80) return colors.green;
  if (ratio >= 50) return colors.amber;
  return colors.red;
}

/** Tapping a lead's ratio: each courier's delivery record and fraud reports for that number. */
export default function CourierRecord() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const lead = cachedLead(id);
  const [data, setData] = useState<Summary>((lead?.courierSummary ?? {}) as Summary);
  const [busy, setBusy] = useState(false);
  const [fresh, setFresh] = useState(false);

  if (!lead) return <EmptyState icon="alert-circle-outline" title={tr("অর্ডারটি পাওয়া যায়নি", "Order not found")} />;
  const phone = lead.phoneNormalized || lead.phoneRaw || "";

  async function refresh() {
    setBusy(true);
    try {
      const body = await api<{ risk: { courier: Summary } }>("/api/dashboard/risk-check", { method: "POST", body: { phone, isDhaka: lead!.isDhaka } });
      setData(body.risk.courier);
      setFresh(true);
    } catch (e) {
      Alert.alert(tr("চেক করা যায়নি", "Couldn't check"), errorText(e));
    } finally {
      setBusy(false);
    }
  }

  const ratio = typeof data.successRatio === "number" ? data.successRatio : null;
  const entries = Object.entries(data.providerBreakdown ?? {})
    .filter(([key]) => key !== "store")
    .sort(([a], [b]) => {
      const ia = COURIER_ORDER.indexOf(a.toLowerCase());
      const ib = COURIER_ORDER.indexOf(b.toLowerCase());
      return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
    });
  const reports = data.reports ?? [];
  const verdict =
    ratio === null
      ? tr("কুরিয়ারে এই নম্বরের কোনো রেকর্ড নেই। নতুন কাস্টমার হতে পারে, কল করে নিশ্চিত হয়ে নিন।", "No courier record for this number. Possibly a new customer; confirm with a call.")
      : ratio >= 80
        ? tr("ভালো কাস্টমার। নিশ্চিন্তে পুরো COD-তে পাঠাতে পারেন।", "Good customer. Safe to ship on full COD.")
        : ratio >= 50
          ? tr("মাঝারি ঝুঁকি। কল করে কনফার্ম করুন বা অল্প অগ্রিম নিন।", "Medium risk. Confirm with a call or take a small advance.")
          : tr("ঝুঁকি বেশি। পাঠানোর আগে অগ্রিম নিন।", "High risk. Take an advance before shipping.");

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 40 }}>
      <Card style={{ gap: 12 }}>
        <Text style={styles.muted}>{[lead.customerName, prettyPhone(phone)].filter(Boolean).join(" · ")}</Text>
        <View style={styles.row}>
          <Text style={[styles.big, { color: toneOf(ratio) }]}>{ratio === null ? "—" : `${bn(Math.round(ratio))}%`}</Text>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={styles.title}>{tr("সফল ডেলিভারির হার", "Delivery success rate")}</Text>
            <Text style={styles.muted}>
              {tr(
                `মোট ${bn(data.totalOrders ?? 0)} · সফল ${bn(data.deliveredOrders ?? 0)} · বাতিল ${bn(data.cancelledOrders ?? 0)}`,
                `Total ${data.totalOrders ?? 0} · Delivered ${data.deliveredOrders ?? 0} · Returned ${data.cancelledOrders ?? 0}`,
              )}
            </Text>
          </View>
        </View>
        <View style={styles.track}>
          <View style={{ width: `${Math.max(0, Math.min(100, ratio ?? 0))}%`, height: "100%", backgroundColor: toneOf(ratio), borderRadius: 4 }} />
        </View>
        <Text style={styles.verdict}>{verdict}</Text>
        {data.source === "store_history" ? (
          <Text style={styles.muted}>{tr("এই হিসাব আপনার দোকানের নিজের অর্ডার থেকে।", "This is from your own shop's orders.")}</Text>
        ) : null}
      </Card>

      <Text style={styles.section}>{tr("কুরিয়ার অনুযায়ী", "By courier")}</Text>
      <Card style={{ gap: 0, paddingVertical: 4 }}>
        {entries.length ? (
          entries.map(([key, stat], i) => {
            const label = stat.name?.trim() || key;
            const empty = !stat.ratioOnly && !(stat.total ?? 0);
            const tone = empty ? colors.placeholder : toneOf(stat.ratio);
            return (
              <View key={key} style={[styles.courier, i > 0 && { borderTopWidth: 1, borderTopColor: colors.divider }]}>
                <CourierLogo id={key} label={label} dim={empty} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.courierName}>{label.charAt(0).toUpperCase() + label.slice(1)}</Text>
                  <Text style={styles.muted}>
                    {stat.ratioOnly
                      ? tr(`পার্সেল ${stat.range ?? "—"} · শুধু হার জানিয়েছে`, `${stat.range ?? "—"} parcels · rate only`)
                      : empty
                        ? tr("কোনো পার্সেল নেই", "No parcels")
                        : tr(
                            `${bn(stat.delivered ?? 0)} সফল · ${bn(stat.cancelled ?? 0)} বাতিল · মোট ${bn(stat.total ?? 0)}`,
                            `${stat.delivered ?? 0} delivered · ${stat.cancelled ?? 0} returned · ${stat.total ?? 0} total`,
                          )}
                  </Text>
                </View>
                <Text style={[styles.courierRatio, { color: tone }]}>
                  {empty || stat.ratio === null || stat.ratio === undefined ? "—" : `${bn(Math.round(stat.ratio))}%`}
                </Text>
              </View>
            );
          })
        ) : (
          <Text style={[styles.muted, { paddingVertical: 12 }]}>
            {tr("কুরিয়ার অনুযায়ী হিসাব নেই। নিচে \"আবার চেক করুন\" চাপলে নতুন করে আনা হবে।", "No per-courier record. Tap \"Check again\" below to fetch it.")}
          </Text>
        )}
      </Card>

      {reports.length ? (
        <>
          <Text style={styles.section}>{tr(`ফ্রড রিপোর্ট (${bn(reports.length)})`, `Fraud reports (${reports.length})`)}</Text>
          <Card style={{ gap: 10 }}>
            {reports.map((r, i) => (
              <View key={r.id ?? i} style={styles.report}>
                <Ionicons name="warning" size={16} color={colors.red} />
                <View style={{ flex: 1 }}>
                  <Text style={{ color: colors.text, fontWeight: "600" }}>{r.details || r.name || tr("রিপোর্ট", "Report")}</Text>
                  <Text style={styles.muted}>{[r.courierName, r.createdAt ? timeAgo(r.createdAt) : ""].filter(Boolean).join(" · ")}</Text>
                </View>
              </View>
            ))}
          </Card>
        </>
      ) : null}

      <Button
        label={fresh ? tr("নতুন করে চেক হয়েছে", "Checked just now") : tr("আবার চেক করুন", "Check again")}
        icon="refresh"
        tone="outline"
        loading={busy}
        disabled={fresh}
        onPress={() => void refresh()}
      />
    </ScrollView>
  );
}

const styles = themed(() =>
  StyleSheet.create({
    row: { flexDirection: "row", alignItems: "center", gap: 14 },
    big: { fontSize: 38, fontWeight: "800" },
    title: { fontSize: 16, fontWeight: "700", color: colors.text },
    muted: { fontSize: 13, color: colors.muted },
    track: { height: 8, borderRadius: 4, backgroundColor: colors.divider, overflow: "hidden" },
    verdict: { fontSize: 14.5, color: colors.text, lineHeight: 21 },
    section: { fontSize: 15, fontWeight: "700", color: colors.text, marginTop: 4 },
    courier: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12 },
    dot: { width: 10, height: 10, borderRadius: 5 },
    logo: { width: 42, height: 42, borderRadius: 12, backgroundColor: "#ffffff", borderWidth: 1, borderColor: colors.border, alignItems: "center", justifyContent: "center" },
    courierName: { fontSize: 15, fontWeight: "700", color: colors.text },
    courierRatio: { fontSize: 17, fontWeight: "800" },
    report: { flexDirection: "row", gap: 10, alignItems: "flex-start" },
  }),
);
