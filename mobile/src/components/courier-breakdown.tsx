import { Image, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Card } from "@/components/ui";
import { bn, timeAgo } from "@/lib/format";
import { tr } from "@/lib/prefs";
import { colors, themed } from "@/lib/theme";

export type CourierStat = { total?: number; delivered?: number; cancelled?: number; ratio?: number | null; name?: string; range?: string; ratioOnly?: boolean };
export type FraudReport = { id?: string; name?: string; details?: string; courierName?: string | null; createdAt?: string };
export type CourierSummary = {
  source?: string;
  successRatio?: number | null;
  totalOrders?: number;
  deliveredOrders?: number;
  cancelledOrders?: number;
  providerBreakdown?: Record<string, CourierStat>;
  reports?: FraudReport[];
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

export function toneOf(ratio: number | null | undefined): string {
  if (ratio === null || ratio === undefined) return colors.placeholder;
  if (ratio >= 80) return colors.green;
  if (ratio >= 50) return colors.amber;
  return colors.red;
}

/** Each courier's record for a number, and fraud reports (number check and an order's ratio). */
export function CourierBreakdown({ data, emptyHint }: { data: CourierSummary; emptyHint: string }) {
  const entries = Object.entries(data.providerBreakdown ?? {})
    .filter(([key]) => key !== "store")
    .sort(([a, sa], [b, sb]) => {
      const wa = sa.ratioOnly ? 0.5 : sa.total ?? 0;
      const wb = sb.ratioOnly ? 0.5 : sb.total ?? 0;
      if (wa !== wb) return wb - wa;
      const ia = COURIER_ORDER.indexOf(a.toLowerCase());
      const ib = COURIER_ORDER.indexOf(b.toLowerCase());
      return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
    });
  const reports = data.reports ?? [];
  return (
    <>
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
            {emptyHint}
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

    </>
  );
}

const styles = themed(() =>
  StyleSheet.create({
    muted: { fontSize: 13, color: colors.muted },
    section: { fontSize: 15, fontWeight: "700", color: colors.text, marginTop: 4 },
    courier: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12 },
    logo: { width: 42, height: 42, borderRadius: 12, backgroundColor: "#ffffff", borderWidth: 1, borderColor: colors.border, alignItems: "center", justifyContent: "center" },
    courierName: { fontSize: 15, fontWeight: "700", color: colors.text },
    courierRatio: { fontSize: 17, fontWeight: "800" },
    report: { flexDirection: "row", gap: 10, alignItems: "flex-start" },
  }),
);
