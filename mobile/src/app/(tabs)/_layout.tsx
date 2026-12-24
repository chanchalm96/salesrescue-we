import { useEffect, useState } from "react";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Tabs } from "expo-router/tabs";
import type { ColorValue } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { tr } from "@/lib/prefs";
import { colors } from "@/lib/theme";
import { api } from "@/lib/api";
import { onIncompleteCount, onNewLeads, setIncompleteCount } from "@/lib/leads";
import type { IconName } from "@/components/ui";
import { isMember, useSession } from "@/lib/session";

function icon(name: IconName, active: IconName) {
  return ({ color, focused }: { color: ColorValue; focused: boolean }) => (
    <Ionicons name={focused ? active : name} size={24} color={color as string} />
  );
}

export default function TabsLayout() {
  const insets = useSafeAreaInsets();
  const { store } = useSession();
  const member = isMember(store);
  const [incomplete, setIncomplete] = useState(0);
  useEffect(() => onIncompleteCount(setIncomplete), []);
  // Keep the Orders badge right even before the Orders tab is opened.
  useEffect(() => {
    const refresh = () =>
      void api<{ leads: { status: string }[] }>("/api/dashboard/leads?status=incomplete")
        .then((d) => setIncompleteCount(d.leads.length))
        .catch(() => undefined);
    refresh();
    return onNewLeads(refresh);
  }, []);
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.brand,
        tabBarInactiveTintColor: colors.placeholder,
        tabBarLabelStyle: { fontSize: 12, fontWeight: "600" },
        // Room for the phone's gesture bar so labels are never hidden under it.
        tabBarStyle: { height: 62 + insets.bottom, paddingTop: 6, paddingBottom: insets.bottom + 6, borderTopColor: colors.border, backgroundColor: colors.card },
        sceneStyle: { backgroundColor: colors.bg },
      }}
    >
      <Tabs.Screen name="index" options={{ title: tr("হোম", "Home"), tabBarIcon: icon("home-outline", "home"), href: member ? null : undefined }} />
      <Tabs.Screen name="leads" options={{ title: tr("অর্ডার", "Orders"), tabBarIcon: icon("receipt-outline", "receipt"), tabBarBadge: incomplete > 0 ? (incomplete > 99 ? "99+" : incomplete) : undefined, tabBarBadgeStyle: { backgroundColor: "#ea580c", color: "#fff", fontSize: 11 } }} />
      <Tabs.Screen name="check" options={{ title: tr("ঝুঁকি চেক", "Fraud check"), tabBarIcon: icon("shield-checkmark-outline", "shield-checkmark") }} />
      <Tabs.Screen name="more" options={{ title: tr("আরো", "More"), tabBarIcon: icon("grid-outline", "grid") }} />
    </Tabs>
  );
}
