import { ActivityIndicator, View } from "react-native";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { LiveAlerts } from "@/components/live-alerts";
import { AppLockProvider } from "@/lib/app-lock";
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
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
      <Stack.Protected guard={signedIn}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="lead/[id]" options={{ headerShown: true, title: "অর্ডার", headerTintColor: colors.brand }} />
        <Stack.Screen name="new-lead" options={{ headerShown: true, title: "নতুন লিড", headerTintColor: colors.brand }} />
        <Stack.Screen name="risk" options={{ headerShown: true, title: "ঝুঁকি ও ব্ল্যাকলিস্ট", headerTintColor: colors.brand }} />
        <Stack.Screen name="money" options={{ headerShown: true, title: "টাকার হিসাব", headerTintColor: colors.brand }} />
        <Stack.Screen name="campaigns" options={{ headerShown: true, title: "ক্যাম্পেইন", headerTintColor: colors.brand }} />
        <Stack.Screen name="settings" options={{ headerShown: true, title: "সেটিংস", headerTintColor: colors.brand }} />
        <Stack.Screen name="billing" options={{ headerShown: true, title: "প্ল্যান ও বিল", headerTintColor: colors.brand }} />
        <Stack.Screen name="connections" options={{ headerShown: true, title: "কানেকশন", headerTintColor: colors.brand }} />
        <Stack.Screen name="wa-templates" options={{ headerShown: true, title: "WhatsApp মেসেজ", headerTintColor: colors.brand }} />
        <Stack.Screen name="account" options={{ headerShown: true, title: "অ্যাকাউন্ট ও সাহায্য", headerTintColor: colors.brand }} />
        <Stack.Screen name="web" options={{ headerShown: true, title: "" , headerTintColor: colors.brand }} />
      </Stack.Protected>
      <Stack.Protected guard={!signedIn}>
        <Stack.Screen name="login" />
      </Stack.Protected>
    </Stack>
    {signedIn ? <LiveAlerts /> : null}
    </>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <SessionProvider>
        <StatusBar style="dark" />
        <AppLockProvider>
          <RootStack />
        </AppLockProvider>
      </SessionProvider>
    </SafeAreaProvider>
  );
}
