import { ActivityIndicator, View } from "react-native";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { LiveAlerts } from "@/components/live-alerts";
import { OrderNotifications } from "@/components/order-notifications";
import { AppLockProvider } from "@/lib/app-lock";
import { PrefsProvider, Repaint, tr, usePrefs } from "@/lib/prefs";
import { SessionProvider, useSession } from "@/lib/session";
import { colors } from "@/lib/theme";

function RootStack() {
  const { store } = useSession();
  if (store === undefined) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.bg }}>
        <ActivityIndicator size="large" color={colors.brand} />
      </View>
    );
  }
  const signedIn = Boolean(store);
  return (
    <>
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.bg },
        headerStyle: { backgroundColor: colors.card },
        headerTitleStyle: { color: colors.text },
        headerTintColor: colors.brand,
      }}
    >
      <Stack.Protected guard={signedIn}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="lead/[id]" options={{ headerShown: true, title: tr("অর্ডার", "Order"), headerTintColor: colors.brand }} />
        <Stack.Screen name="courier-record" options={{ headerShown: true, title: tr("কুরিয়ার রেকর্ড", "Courier record"), headerTintColor: colors.brand }} />
        <Stack.Screen name="new-lead" options={{ headerShown: true, title: tr("নতুন লিড", "New lead"), headerTintColor: colors.brand }} />
        <Stack.Screen name="risk" options={{ headerShown: true, title: tr("ঝুঁকি ও ব্ল্যাকলিস্ট", "Risk & blacklist"), headerTintColor: colors.brand }} />
        <Stack.Screen name="stock" options={{ headerShown: true, title: tr("স্টক", "Stock"), headerTintColor: colors.brand }} />
        <Stack.Screen name="landing-new" options={{ headerShown: true, title: tr("নতুন ল্যান্ডিং পেজ", "New landing page"), headerTintColor: colors.brand }} />
        <Stack.Screen name="landing-edit" options={{ headerShown: true, title: tr("পেজ এডিট", "Edit page"), headerTintColor: colors.brand }} />
        <Stack.Screen name="delivery-calc" options={{ headerShown: true, title: tr("ডেলিভারি চার্জ", "Delivery charge"), headerTintColor: colors.brand }} />
        <Stack.Screen name="returns" options={{ headerShown: true, title: tr("ফেরত পার্সেল", "Returned parcels"), headerTintColor: colors.brand }} />
        <Stack.Screen name="tutorials" options={{ headerShown: true, title: tr("টিউটোরিয়াল", "Tutorials"), headerTintColor: colors.brand }} />
        <Stack.Screen name="landing" options={{ headerShown: true, title: tr("ল্যান্ডিং পেজ", "Landing pages"), headerTintColor: colors.brand }} />
        <Stack.Screen name="shops" options={{ headerShown: true, title: tr("আমার দোকানগুলো", "My shops"), headerTintColor: colors.brand }} />
        <Stack.Screen name="team" options={{ headerShown: true, title: tr("টিম", "Team"), headerTintColor: colors.brand }} />
        <Stack.Screen name="money" options={{ headerShown: true, title: tr("টাকার হিসাব", "Money"), headerTintColor: colors.brand }} />
        <Stack.Screen name="campaigns" options={{ headerShown: true, title: tr("ক্যাম্পেইন", "Campaigns"), headerTintColor: colors.brand }} />
        <Stack.Screen name="settings" options={{ headerShown: true, title: tr("সেটিংস", "Settings"), headerTintColor: colors.brand }} />
        <Stack.Screen name="billing" options={{ headerShown: true, title: tr("প্ল্যান ও বিল", "Plan & billing"), headerTintColor: colors.brand }} />
        <Stack.Screen name="parcels" options={{ headerShown: true, title: tr("পার্সেল ও লেবেল", "Parcels & labels"), headerTintColor: colors.brand }} />
        <Stack.Screen name="connections" options={{ headerShown: true, title: tr("কানেকশন", "Connections"), headerTintColor: colors.brand }} />
        <Stack.Screen name="wa-templates" options={{ headerShown: true, title: tr("WhatsApp মেসেজ", "WhatsApp messages"), headerTintColor: colors.brand }} />
        <Stack.Screen name="notifications" options={{ headerShown: true, title: tr("নোটিফিকেশন", "Notifications"), headerTintColor: colors.brand }} />
        <Stack.Screen name="support" options={{ headerShown: true, title: tr("সাহায্য", "Help") }} />
        <Stack.Screen name="account" options={{ headerShown: true, title: tr("অ্যাকাউন্ট", "Account"), headerTintColor: colors.brand }} />
        <Stack.Screen name="web" options={{ headerShown: true, title: "" , headerTintColor: colors.brand }} />
      </Stack.Protected>
      <Stack.Protected guard={!signedIn}>
        <Stack.Screen name="login" />
      </Stack.Protected>
    </Stack>
    {signedIn ? <LiveAlerts /> : null}
    {signedIn ? <OrderNotifications /> : null}
    </>
  );
}

function ThemedStatusBar() {
  const { theme } = usePrefs();
  return <StatusBar style={theme === "dark" ? "light" : "dark"} />;
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <PrefsProvider>
        <SessionProvider>
          <ThemedStatusBar />
          <AppLockProvider>
            <Repaint>
              <RootStack />
            </Repaint>
          </AppLockProvider>
        </SessionProvider>
      </PrefsProvider>
    </SafeAreaProvider>
  );
}
