import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Tabs } from "expo-router/tabs";
import type { ColorValue } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { tr } from "@/lib/prefs";
import { colors } from "@/lib/theme";
import type { IconName } from "@/components/ui";

function icon(name: IconName, active: IconName) {
  return ({ color, focused }: { color: ColorValue; focused: boolean }) => (
    <Ionicons name={focused ? active : name} size={24} color={color as string} />
  );
}

export default function TabsLayout() {
  const insets = useSafeAreaInsets();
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
      <Tabs.Screen name="index" options={{ title: tr("হোম", "Home"), tabBarIcon: icon("home-outline", "home") }} />
      <Tabs.Screen name="leads" options={{ title: tr("অর্ডার", "Orders"), tabBarIcon: icon("call-outline", "call") }} />
      <Tabs.Screen name="check" options={{ title: tr("চেক", "Check"), tabBarIcon: icon("shield-checkmark-outline", "shield-checkmark") }} />
      <Tabs.Screen name="more" options={{ title: tr("আরো", "More"), tabBarIcon: icon("grid-outline", "grid") }} />
    </Tabs>
  );
}
