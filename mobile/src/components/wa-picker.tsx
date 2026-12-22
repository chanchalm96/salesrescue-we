import { useEffect, useState } from "react";
import { Linking, Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { whatsappNumber } from "@/lib/leads";
import { renderWaTemplate, type WaTemplate } from "@/lib/shared/wa-templates";
import { useSession } from "@/lib/session";
import { colors, themed } from "@/lib/theme";
import { waTemplates } from "@/lib/wa";
import { tr } from "@/lib/prefs";

type Target = { phone: string; name?: string | null; product?: string | null; price?: number };

/** Bottom sheet: pick a ready message, then WhatsApp opens with it typed in. */
export function WaPicker({ target, onClose }: { target: Target | null; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  const { store } = useSession();
  const [list, setList] = useState<WaTemplate[]>([]);

  useEffect(() => {
    if (target) void waTemplates().then(setList);
  }, [target]);

  function open(text: string | null) {
    if (!target) return;
    const number = whatsappNumber(target.phone);
    void Linking.openURL(`https://wa.me/${number}${text ? `?text=${encodeURIComponent(text)}` : ""}`);
    onClose();
  }

  return (
    <Modal visible={Boolean(target)} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} />
      <View style={[styles.sheet, { paddingBottom: insets.bottom + 16 }]}>
        <View style={styles.handle} />
        <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 6 }}>
          <Text style={{ flex: 1, fontSize: 18, fontWeight: "800", color: colors.text }}>{tr("WhatsApp মেসেজ বেছে নিন", "Pick a WhatsApp message")}</Text>
          <Pressable
            hitSlop={10}
            onPress={() => {
              onClose();
              router.push("/wa-templates");
            }}
          >
            <Text style={{ color: colors.brand, fontWeight: "700" }}>{tr("বদলান", "Edit")}</Text>
          </Pressable>
        </View>
        <ScrollView style={{ maxHeight: 420 }} contentContainerStyle={{ gap: 8 }}>
          {list.map((t) => {
            const text = renderWaTemplate(t.body, { name: target?.name, product: target?.product, price: target?.price, store: store?.name });
            return (
              <Pressable key={t.id} onPress={() => open(text)} style={styles.item}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                  <Ionicons name="logo-whatsapp" size={18} color={colors.whatsapp} />
                  <Text style={{ flex: 1, fontWeight: "800", fontSize: 15, color: colors.text }}>{t.title}</Text>
                  <Ionicons name="send" size={16} color={colors.brand} />
                </View>
                <Text style={{ fontSize: 13.5, color: colors.muted }} numberOfLines={3}>
                  {text}
                </Text>
              </Pressable>
            );
          })}
          <Pressable onPress={() => open(null)} style={[styles.item, { alignItems: "center" }]}>
            <Text style={{ fontWeight: "700", color: colors.text }}>{tr("খালি চ্যাট খুলুন", "Open an empty chat")}</Text>
          </Pressable>
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = themed(() =>
  StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.4)" },
  sheet: { backgroundColor: colors.card, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 16, gap: 8 },
  handle: { alignSelf: "center", width: 44, height: 5, borderRadius: 3, backgroundColor: colors.border, marginBottom: 6 },
  item: { backgroundColor: colors.soft, borderRadius: 14, padding: 12, gap: 4 },
  }),
);
