import { useEffect, useRef, useState } from "react";
import { Animated, AppState, Pressable, StyleSheet, Text, Vibration, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { api } from "@/lib/api";
import { bn, taka } from "@/lib/format";
import { announceNewLeads } from "@/lib/leads";
import { colors, themed } from "@/lib/theme";
import { tr } from "@/lib/prefs";

type LiveLead = { id: string; customerName: string; phone: string; status: string; productSummary: string; cartValue: number; source: string };

const EVERY_MS = 30_000;

/** While the app is open, checks for new orders and shows a banner at the top. */
export function LiveAlerts() {
  const insets = useSafeAreaInsets();
  const since = useRef<string | null>(null);
  const [alert, setAlert] = useState<{ lead: LiveLead; total: number } | null>(null);
  const slide = useRef(new Animated.Value(-160)).current;
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    let timer: ReturnType<typeof setInterval> | null = null;
    let busy = false;
    async function tick() {
      if (busy) return;
      busy = true;
      try {
        const q = since.current ? `?since=${encodeURIComponent(since.current)}` : "";
        const r = await api<{ now: string; leads: LiveLead[]; total: number }>(`/api/dashboard/live${q}`);
        const hadBaseline = Boolean(since.current);
        since.current = r.now;
        if (hadBaseline && r.leads.length) {
          setAlert({ lead: r.leads[0], total: r.total || r.leads.length });
          Vibration.vibrate(250);
          announceNewLeads();
        }
      } catch {
        // Offline for a moment: try again next time.
      } finally {
        busy = false;
      }
    }
    function start() {
      if (timer) return;
      void tick();
      timer = setInterval(() => void tick(), EVERY_MS);
    }
    function stop() {
      if (timer) clearInterval(timer);
      timer = null;
    }
    start();
    const sub = AppState.addEventListener("change", (s) => (s === "active" ? start() : stop()));
    return () => {
      stop();
      sub.remove();
    };
  }, []);

  useEffect(() => {
    if (!alert) return;
    Animated.spring(slide, { toValue: 0, useNativeDriver: true }).start();
    if (hideTimer.current) clearTimeout(hideTimer.current);
    hideTimer.current = setTimeout(() => close(), 8000);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [alert]);

  function close() {
    Animated.timing(slide, { toValue: -160, duration: 200, useNativeDriver: true }).start(() => setAlert(null));
  }

  if (!alert) return null;
  const { lead, total } = alert;
  const title = lead.status === "incomplete" ? tr("নতুন অসম্পূর্ণ অর্ডার", "New incomplete order") : tr("নতুন অর্ডার", "New order");
  return (
    <Animated.View style={[styles.wrap, { top: insets.top + 8, transform: [{ translateY: slide }] }]}>
      <Pressable
        style={styles.card}
        onPress={() => {
          close();
          router.push({ pathname: "/leads", params: lead.status === "incomplete" ? { status: "incomplete" } : {} });
        }}
      >
        <View style={styles.icon}>
          <Ionicons name="notifications" size={20} color="#fff" />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>
            {title}
            {total > 1 ? ` (+${bn(total - 1)})` : ""}
          </Text>
          <Text style={styles.sub} numberOfLines={1}>
            {[lead.customerName || lead.phone, lead.cartValue ? taka(lead.cartValue) : "", lead.productSummary].filter(Boolean).join(" · ")}
          </Text>
        </View>
        <Pressable onPress={close} hitSlop={10}>
          <Ionicons name="close" size={20} color={colors.muted} />
        </Pressable>
      </Pressable>
    </Animated.View>
  );
}

const styles = themed(() =>
  StyleSheet.create({
  wrap: { position: "absolute", left: 12, right: 12, zIndex: 100 },
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: colors.card,
    borderRadius: 18,
    padding: 12,
    shadowColor: "#000",
    shadowOpacity: 0.15,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 8,
  },
  icon: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.brand, alignItems: "center", justifyContent: "center" },
  title: { fontSize: 15.5, fontWeight: "800", color: colors.text },
  sub: { fontSize: 13.5, color: colors.muted },
  }),
);
