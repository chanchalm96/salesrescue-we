import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { Appearance, View } from "react-native";
import * as SplashScreen from "expo-splash-screen";
import * as SecureStore from "expo-secure-store";
import { setStatusBarStyle } from "expo-status-bar";
import { applyTheme, colors, type ThemeMode } from "./theme";

export type Locale = "bn" | "en";

const THEME_KEY = "sr-theme";
const LOCALE_KEY = "sr-locale";

let locale: Locale = "bn";

// Keep the logo screen up until the saved theme is known, so the app never flashes white before going dark.
void SplashScreen.preventAutoHideAsync().catch(() => undefined);

/** Bangla or English, by the owner's choice. Bangla is the default. */
export function tr(bnText: string, enText: string): string {
  return locale === "en" ? enText : bnText;
}

export function currentLocale(): Locale {
  return locale;
}

type Prefs = {
  theme: ThemeMode;
  locale: Locale;
  setTheme: (t: ThemeMode) => void;
  setLocale: (l: Locale) => void;
  version: number;
};

const PrefsContext = createContext<Prefs>({ theme: "light", locale: "bn", setTheme: () => undefined, setLocale: () => undefined, version: 0 });

export function usePrefs() {
  return useContext(PrefsContext);
}

export function PrefsProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [theme, setThemeState] = useState<ThemeMode>("light");
  const [loc, setLocState] = useState<Locale>("bn");
  // Bumped on every change so the whole app re-renders with the new colours and words.
  const [version, setVersion] = useState(0);

  useEffect(() => {
    void (async () => {
      const [t, l] = await Promise.all([SecureStore.getItemAsync(THEME_KEY).catch(() => null), SecureStore.getItemAsync(LOCALE_KEY).catch(() => null)]);
      // No choice saved yet: follow the phone (its dark mode also picks the dark logo screen).
      const nextTheme: ThemeMode = t === "dark" || t === "light" ? t : Appearance.getColorScheme() === "dark" ? "dark" : "light";
      Appearance.setColorScheme(nextTheme);
      const nextLoc: Locale = l === "en" ? "en" : "bn";
      applyTheme(nextTheme);
      locale = nextLoc;
      setThemeState(nextTheme);
      setLocState(nextLoc);
      setReady(true);
      void SplashScreen.hideAsync().catch(() => undefined);
    })();
  }, []);

  const setTheme = useCallback((t: ThemeMode) => {
    applyTheme(t);
    Appearance.setColorScheme(t);
    setThemeState(t);
    setStatusBarStyle(t === "dark" ? "light" : "dark");
    setVersion((v) => v + 1);
    void SecureStore.setItemAsync(THEME_KEY, t);
  }, []);

  const setLocale = useCallback((l: Locale) => {
    locale = l;
    setLocState(l);
    setVersion((v) => v + 1);
    void SecureStore.setItemAsync(LOCALE_KEY, l);
  }, []);

  if (!ready) return <View style={{ flex: 1, backgroundColor: colors.bg }} />;
  return (
    <PrefsContext.Provider value={{ theme, locale: loc, setTheme, setLocale, version }}>{children}</PrefsContext.Provider>
  );
}

/** Re-creates what is inside it after a theme or language change, so every screen picks up the new look. */
export function Repaint({ children }: { children: ReactNode }) {
  const { version } = usePrefs();
  return (
    <View key={version} style={{ flex: 1, backgroundColor: colors.bg }}>
      {children}
    </View>
  );
}
