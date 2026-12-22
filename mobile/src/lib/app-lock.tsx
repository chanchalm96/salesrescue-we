import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { AppState, Pressable, StyleSheet, Text, View } from "react-native";
import * as LocalAuthentication from "expo-local-authentication";
import * as SecureStore from "expo-secure-store";
import { Ionicons } from "@expo/vector-icons";
import { colors } from "./theme";

/** Optional fingerprint / face / PIN lock. Off unless the owner turns it on in "More". */
const KEY = "sr-app-lock";
/** Only ask again after the app was in the background this long. */
const AWAY_MS = 60_000;

type Lock = { enabled: boolean; available: boolean; setEnabled: (on: boolean) => Promise<boolean> };
const LockContext = createContext<Lock>({ enabled: false, available: false, setEnabled: async () => false });

export function useAppLock() {
  return useContext(LockContext);
}

async function ask(reason: string): Promise<boolean> {
  const r = await LocalAuthentication.authenticateAsync({ promptMessage: reason, cancelLabel: "বাতিল", disableDeviceFallback: false });
  return r.success;
}

export function AppLockProvider({ children }: { children: ReactNode }) {
  const [enabled, setEnabledState] = useState(false);
  const [available, setAvailable] = useState(false);
  const [locked, setLocked] = useState(false);
  const awayAt = useRef<number | null>(null);

  useEffect(() => {
    void (async () => {
      const [hw, enrolled, saved] = await Promise.all([
        LocalAuthentication.hasHardwareAsync().catch(() => false),
        LocalAuthentication.isEnrolledAsync().catch(() => false),
        SecureStore.getItemAsync(KEY).catch(() => null),
      ]);
      setAvailable(hw && enrolled);
      if (saved === "1") {
        setEnabledState(true);
        setLocked(true);
      }
    })();
  }, []);

  const unlock = useCallback(async () => {
    if (await ask("SalesRescue খুলতে আঙুলের ছাপ দিন")) setLocked(false);
  }, []);

  useEffect(() => {
    if (locked) void unlock();
  }, [locked, unlock]);

  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => {
      if (!enabled) return;
      if (state === "background") awayAt.current = Date.now();
      if (state === "active" && awayAt.current && Date.now() - awayAt.current > AWAY_MS) setLocked(true);
      if (state === "active") awayAt.current = null;
    });
    return () => sub.remove();
  }, [enabled]);

  const setEnabled = useCallback(async (on: boolean) => {
    // Confirm with the fingerprint before changing it, so someone else can't switch it off.
    if (!(await ask(on ? "অ্যাপ লক চালু করতে আঙুলের ছাপ দিন" : "অ্যাপ লক বন্ধ করতে আঙুলের ছাপ দিন"))) return false;
    await SecureStore.setItemAsync(KEY, on ? "1" : "0");
    setEnabledState(on);
    return true;
  }, []);

  return (
    <LockContext.Provider value={{ enabled, available, setEnabled }}>
      {children}
      {locked ? (
        <View style={styles.cover}>
          <View style={styles.icon}>
            <Ionicons name="finger-print" size={46} color={colors.brand} />
          </View>
          <Text style={styles.title}>SalesRescue লক করা</Text>
          <Text style={styles.sub}>খুলতে আঙুলের ছাপ বা ফোনের লক দিন</Text>
          <Pressable onPress={() => void unlock()} style={styles.btn}>
            <Text style={{ color: "#fff", fontWeight: "700", fontSize: 16 }}>আনলক করুন</Text>
          </Pressable>
        </View>
      ) : null}
    </LockContext.Provider>
  );
}

const styles = StyleSheet.create({
  cover: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: colors.bg, alignItems: "center", justifyContent: "center", gap: 12, padding: 24 },
  icon: { width: 96, height: 96, borderRadius: 48, backgroundColor: colors.brandSoft, alignItems: "center", justifyContent: "center", marginBottom: 8 },
  title: { fontSize: 22, fontWeight: "800", color: colors.text },
  sub: { fontSize: 15, color: colors.muted },
  btn: { backgroundColor: colors.brand, borderRadius: 16, paddingHorizontal: 28, paddingVertical: 14, marginTop: 12 },
});
