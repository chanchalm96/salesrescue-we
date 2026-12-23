import { Linking, Platform } from "react-native";
import * as Notifications from "expo-notifications";
import * as SecureStore from "expo-secure-store";
import { router } from "expo-router";
import { api } from "./api";
import { currentVersion } from "./app-update";
import { tr } from "./prefs";

const TOKEN_KEY = "sr-push-token";

// While the app is open the in-app banner already shows new orders, so no system banner then.
Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: false, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
});

/**
 * Asks once for permission and sends this phone's Firebase token to the server, so new orders
 * arrive with the app closed. Does nothing (and says nothing) when Firebase isn't in this build.
 */
export async function registerForOrderNotifications(): Promise<void> {
  if (Platform.OS !== "android") return;
  try {
    await Notifications.setNotificationChannelAsync("orders", {
      name: tr("নতুন অর্ডার", "New orders"),
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 250, 150, 250],
      lightColor: "#0F766E",
    });
    let { status } = await Notifications.getPermissionsAsync();
    if (status !== "granted") status = (await Notifications.requestPermissionsAsync()).status;
    if (status !== "granted") return;
    const { data: token } = await Notifications.getDevicePushTokenAsync();
    if (typeof token !== "string" || !token) return;
    await api("/api/dashboard/app-push", { body: { token, platform: "android", version: currentVersion() } });
    await SecureStore.setItemAsync(TOKEN_KEY, token);
  } catch {
    // No Firebase in this build, no Google Play services, or offline: the in-app banner still works.
  }
}

/** Whether this phone lets the app show notifications (Android only; elsewhere false). */
export async function notificationsAllowed(): Promise<boolean> {
  if (Platform.OS !== "android") return false;
  try {
    return (await Notifications.getPermissionsAsync()).status === "granted";
  } catch {
    return false;
  }
}

/** On logout, so a shared phone stops getting this shop's orders. */
export async function unregisterOrderNotifications(): Promise<void> {
  try {
    const token = await SecureStore.getItemAsync(TOKEN_KEY);
    if (!token) return;
    await api("/api/dashboard/app-push", { method: "DELETE", body: { token } }).catch(() => undefined);
    await SecureStore.deleteItemAsync(TOKEN_KEY);
  } catch {
    // ignore
  }
}

/** Taps already acted on, so a screen remount (theme or language change) doesn't reopen one. */
const handled = new Set<string>();

/** Opens the order when a notification is tapped. Returns a cleanup function. */
export function listenForNotificationTaps(): () => void {
  const open = (id: string, data: Record<string, unknown> | undefined) => {
    if (handled.has(id)) return;
    handled.add(id);
    // "Update is out": open the download on the site.
    if (data?.kind === "update" && typeof data.url === "string" && data.url.startsWith("https://salesrescue.com/")) {
      void Linking.openURL(data.url);
      return;
    }
    const leadId = typeof data?.leadId === "string" ? data.leadId : "";
    if (leadId) router.push(`/lead/${leadId}`);
    else router.push("/leads");
  };
  const last = Notifications.getLastNotificationResponse();
  if (last) open(last.notification.request.identifier, last.notification.request.content.data as Record<string, unknown>);
  const sub = Notifications.addNotificationResponseReceivedListener((r) => open(r.notification.request.identifier, r.notification.request.content.data as Record<string, unknown>));
  return () => sub.remove();
}
