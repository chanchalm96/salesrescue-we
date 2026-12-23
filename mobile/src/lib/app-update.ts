import Constants from "expo-constants";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";
import { SITE } from "@/lib/api";

export type AppUpdate = { version: string; url: string; sizeMb: number };

const SKIP_KEY = "sr_update_skipped";

/** The version this app was built as, e.g. "2.1.5". */
export function currentVersion(): string {
  return Constants.expoConfig?.version ?? "0";
}

/** True when a is a newer version than b ("2.1.10" is newer than "2.1.9"). */
export function isNewer(a: string, b: string): boolean {
  const x = a.split(".").map((n) => Number(n) || 0);
  const y = b.split(".").map((n) => Number(n) || 0);
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) > (y[i] ?? 0);
  }
  return false;
}

let checked: Promise<AppUpdate | null> | null = null;

/**
 * A newer app on the site, checked once per app start. Android only (the APK comes from the
 * site). Null when there is none, when the owner tapped "later" for that version, or offline.
 */
export function findUpdate(): Promise<AppUpdate | null> {
  if (Platform.OS !== "android") return Promise.resolve(null);
  checked ??= (async () => {
    try {
      const response = await fetch(`${SITE}/api/public/app-version`);
      if (!response.ok) return null;
      const data = (await response.json()) as Partial<AppUpdate>;
      if (!data.version || !data.url || !isNewer(data.version, currentVersion())) return null;
      const skipped = await SecureStore.getItemAsync(SKIP_KEY).catch(() => null);
      if (skipped === data.version) return null;
      return { version: data.version, url: data.url, sizeMb: Number(data.sizeMb) || 0 };
    } catch {
      return null;
    }
  })();
  return checked;
}

/** "Later": hide this version's banner until an even newer one comes out. */
export async function skipUpdate(version: string): Promise<void> {
  checked = Promise.resolve(null);
  await SecureStore.setItemAsync(SKIP_KEY, version).catch(() => undefined);
}
