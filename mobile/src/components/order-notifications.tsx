import { useEffect } from "react";
import { listenForNotificationTaps, registerForOrderNotifications } from "@/lib/notifications";

/** Signed-in only: registers this phone for order notifications and opens tapped ones. */
export function OrderNotifications() {
  useEffect(() => {
    void registerForOrderNotifications();
    return listenForNotificationTaps();
  }, []);
  return null;
}
