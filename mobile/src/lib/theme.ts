/** SalesRescue colours, matched to the web panel. */
const light = {
  brand: "#0f766e",
  brandDark: "#0d5e57",
  brandSoft: "#e6f4f1",
  /** The big green header on home and login. */
  hero: "#0f766e",
  heroText: "#d1f0ea",
  bg: "#f4f7f6",
  card: "#ffffff",
  soft: "#f8faf9",
  soft2: "#f1f5f9",
  divider: "#eef2f1",
  text: "#0f172a",
  muted: "#64748b",
  placeholder: "#94a3b8",
  track: "#cbd5e1",
  border: "#e2e8f0",
  outlineBorder: "#b7ddd6",
  red: "#dc2626",
  redSoft: "#fdecec",
  redBorder: "#f6c9c9",
  amber: "#d97706",
  amberSoft: "#fef6e4",
  blue: "#2563eb",
  blueSoft: "#e8f0fe",
  green: "#16a34a",
  greenSoft: "#e7f6ec",
  whatsapp: "#22c55e",
};

export type Palette = typeof light;

const dark: Palette = {
  brand: "#14a394",
  brandDark: "#0f766e",
  brandSoft: "#12332f",
  hero: "#0c4f49",
  heroText: "#b9e4dc",
  bg: "#0b1312",
  card: "#141d1c",
  soft: "#1a2523",
  soft2: "#1c2726",
  divider: "#223230",
  text: "#e7efed",
  muted: "#97a8a5",
  placeholder: "#62726f",
  track: "#3a4846",
  border: "#2a3735",
  outlineBorder: "#2b5a53",
  red: "#f87171",
  redSoft: "#3a1b1b",
  redBorder: "#5c2a2a",
  amber: "#fbbf24",
  amberSoft: "#33280f",
  blue: "#60a5fa",
  blueSoft: "#16233b",
  green: "#4ade80",
  greenSoft: "#13301f",
  whatsapp: "#22c55e",
};

export type ThemeMode = "light" | "dark";

/** The current colours. Changed in place by applyTheme; the app then re-renders everything. */
export const colors: Palette = { ...light };
let mode: ThemeMode = "light";
let version = 0;

export function applyTheme(next: ThemeMode) {
  mode = next;
  Object.assign(colors, next === "dark" ? dark : light);
  version += 1;
}

export function themeMode(): ThemeMode {
  return mode;
}

/** A style sheet that is rebuilt from the current colours after a theme change. */
export function themed<T extends object>(build: () => T): T {
  let built: T | null = null;
  let builtFor = -1;
  return new Proxy({} as T, {
    get(_target, key) {
      if (!built || builtFor !== version) {
        built = build();
        builtFor = version;
      }
      return (built as Record<string | symbol, unknown>)[key];
    },
  });
}

export const radius = { card: 20, button: 14, pill: 999 };
