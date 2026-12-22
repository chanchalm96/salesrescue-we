import type { ComponentProps, ReactNode } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { colors, radius, themed } from "@/lib/theme";

export type IconName = ComponentProps<typeof Ionicons>["name"];

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function Button({
  label,
  onPress,
  icon,
  tone = "brand",
  loading,
  disabled,
  style,
  small,
}: {
  label: string;
  onPress: () => void;
  icon?: IconName;
  tone?: "brand" | "outline" | "soft" | "danger" | "whatsapp";
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  small?: boolean;
}) {
  const palette = {
    brand: { bg: colors.brand, fg: "#fff", border: colors.brand },
    outline: { bg: colors.card, fg: colors.brand, border: colors.outlineBorder },
    soft: { bg: colors.soft2, fg: colors.text, border: colors.border },
    danger: { bg: colors.redSoft, fg: colors.red, border: colors.redBorder },
    whatsapp: { bg: colors.whatsapp, fg: "#fff", border: colors.whatsapp },
  }[tone];
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        styles.button,
        small && styles.buttonSmall,
        { backgroundColor: palette.bg, borderColor: palette.border, opacity: disabled ? 0.5 : pressed ? 0.85 : 1 },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={palette.fg} />
      ) : (
        <>
          {icon ? <Ionicons name={icon} size={small ? 16 : 18} color={palette.fg} /> : null}
          <Text style={[styles.buttonText, small && { fontSize: 14 }, { color: palette.fg }]}>{label}</Text>
        </>
      )}
    </Pressable>
  );
}

export function Chip({ label, active, onPress }: { label: string; active?: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={[styles.chip, active && styles.chipActive]}>
      <Text style={[styles.chipText, active && { color: "#fff" }]}>{label}</Text>
    </Pressable>
  );
}

export function Badge({ label, tone }: { label: string; tone: "green" | "red" | "amber" | "blue" | "gray" }) {
  const map = {
    green: [colors.greenSoft, colors.green],
    red: [colors.redSoft, colors.red],
    amber: [colors.amberSoft, colors.amber],
    blue: [colors.blueSoft, colors.blue],
    gray: [colors.soft2, colors.muted],
  }[tone];
  return (
    <View style={[styles.badge, { backgroundColor: map[0] }]}>
      <Text style={[styles.badgeText, { color: map[1] }]}>{label}</Text>
    </View>
  );
}

export function IconTile({ icon, bg, fg, size = 52 }: { icon: IconName; bg: string; fg: string; size?: number }) {
  return (
    <View style={{ width: size, height: size, borderRadius: size * 0.3, backgroundColor: bg, alignItems: "center", justifyContent: "center" }}>
      <Ionicons name={icon} size={size * 0.46} color={fg} />
    </View>
  );
}

export function EmptyState({ icon, title, text }: { icon: IconName; title: string; text?: string }) {
  return (
    <View style={{ alignItems: "center", padding: 32, gap: 10 }}>
      <IconTile icon={icon} bg={colors.brandSoft} fg={colors.brand} size={64} />
      <Text style={{ fontSize: 17, fontWeight: "700", color: colors.text }}>{title}</Text>
      {text ? <Text style={{ fontSize: 14, color: colors.muted, textAlign: "center" }}>{text}</Text> : null}
    </View>
  );
}

const styles = themed(() =>
  StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.card,
    padding: 18,
    shadowColor: "#0f172a",
    shadowOpacity: 0.06,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  button: {
    minHeight: 48,
    borderRadius: radius.button,
    borderWidth: 1,
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  buttonSmall: { minHeight: 40, paddingHorizontal: 12, borderRadius: 12 },
  buttonText: { fontSize: 16, fontWeight: "700" },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
  },
  chipActive: { backgroundColor: colors.brand, borderColor: colors.brand },
  chipText: { fontSize: 14, fontWeight: "600", color: colors.text },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.pill },
  badgeText: { fontSize: 12, fontWeight: "700" },
  }),
);
