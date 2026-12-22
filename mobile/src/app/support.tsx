import type React from "react";
import { useCallback, useRef, useState } from "react";
import { Alert, KeyboardAvoidingView, Linking, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useLocalSearchParams } from "expo-router";
import { Badge, Button, Card, Chip, type IconName } from "@/components/ui";
import { api, errorText } from "@/lib/api";
import { timeAgo } from "@/lib/format";
import { tr } from "@/lib/prefs";
import { useSession } from "@/lib/session";
import { colors, themed } from "@/lib/theme";

/** Same numbers as the website's support panel (src/lib/support.ts). */
const CONTACT = {
  whatsappDisplay: "+88 01830 848339",
  whatsappHref: "https://wa.me/8801830848339",
  phoneDisplay: "+88 01830 848339",
  phoneHref: "tel:+8801830848339",
  email: "support@salesrescue.com",
  emailHref: "mailto:support@salesrescue.com",
};

type Kind = "bug" | "question" | "idea";
type Report = { id: string; kind: string; subject: string; message: string; status: "open" | "in_progress" | "resolved"; adminReply: string | null; repliedAt: string | null; createdAt: string };

function kinds(): { id: Kind; label: string }[] {
  return [
    { id: "bug", label: tr("সমস্যা / বাগ", "Problem / bug") },
    { id: "question", label: tr("প্রশ্ন", "Question") },
    { id: "idea", label: tr("নতুন আইডিয়া", "Idea") },
  ];
}

function statusBadge(status: Report["status"]) {
  if (status === "resolved") return <Badge label={tr("সমাধান হয়েছে", "Resolved")} tone="green" />;
  if (status === "in_progress") return <Badge label={tr("কাজ চলছে", "In progress")} tone="blue" />;
  return <Badge label={tr("পাঠানো হয়েছে", "Sent")} tone="gray" />;
}

export default function Support() {
  const { store } = useSession();
  const [kind, setKind] = useState<Kind>("bug");
  // Opened from "Report a problem": jump straight to the form.
  const { report } = useLocalSearchParams<{ report?: string }>();
  const scroller = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const jumped = useRef(false);
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [contact, setContact] = useState(store?.phone ?? "");
  const [busy, setBusy] = useState(false);
  const [reports, setReports] = useState<Report[] | null>(null);

  const load = useCallback(async () => {
    try {
      const r = await api<{ reports: Report[] }>("/api/dashboard/reports?seen=1");
      setReports(r.reports.filter((x) => x.kind !== "deletion"));
    } catch {
      setReports([]);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  async function send() {
    setBusy(true);
    try {
      await api("/api/dashboard/reports", { body: { kind, subject: subject.trim(), message: message.trim(), contactPhone: contact.trim(), page: "app" } });
      setSubject("");
      setMessage("");
      void load();
      Alert.alert(tr("পাঠানো হয়েছে", "Sent"), tr("আমরা সাধারণত কয়েক ঘণ্টার মধ্যে উত্তর দিই। উত্তর এই পাতার নিচে দেখবেন।", "We usually reply within a few hours. You'll see the reply at the bottom of this page."));
    } catch (e) {
      Alert.alert(tr("পাঠানো যায়নি", "Couldn't send"), errorText(e));
    } finally {
      setBusy(false);
    }
  }

  const canSend = subject.trim().length >= 3 && message.trim().length >= 10;
  const lines: { icon: IconName; color: string; title: string; sub: string; value: string; href: string }[] = [
    { icon: "logo-whatsapp", color: colors.whatsapp, title: "WhatsApp", sub: tr("সবচেয়ে দ্রুত উত্তর", "Fastest response"), value: CONTACT.whatsappDisplay, href: CONTACT.whatsappHref },
    { icon: "call", color: colors.brand, title: tr("ফোন", "Phone"), sub: tr("সরাসরি কথা বলুন", "Talk to us directly"), value: CONTACT.phoneDisplay, href: CONTACT.phoneHref },
    { icon: "mail", color: colors.blue, title: tr("ইমেইল", "Email"), sub: tr("বিস্তারিত লিখে পাঠান", "Write to us in detail"), value: CONTACT.email, href: CONTACT.emailHref },
  ];

  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }} keyboardVerticalOffset={90}>
      <ScrollView ref={scroller} style={{ flex: 1, backgroundColor: colors.bg }} contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        <Card style={{ gap: 10 }}>
          <Text style={styles.section}>{tr("আমাদের সাথে যোগাযোগ", "Contact us")}</Text>
          <Text style={styles.muted}>{tr("সেটআপ বা অর্ডার নিয়ে আটকে গেলে এখানে যোগাযোগ করুন।", "Stuck on setup or orders? Reach us here.")}</Text>
          {lines.map((l) => (
            <Pressable key={l.title} onPress={() => void Linking.openURL(l.href)} style={styles.line}>
              <View style={[styles.lineIcon, { backgroundColor: l.color + "22" }]}>
                <Ionicons name={l.icon} size={22} color={l.color} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.lineTitle}>{l.title}</Text>
                <Text style={styles.small}>{l.sub}</Text>
                <Text style={styles.lineValue}>{l.value}</Text>
              </View>
              <Ionicons name="open-outline" size={18} color={colors.placeholder} />
            </Pressable>
          ))}
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            <Ionicons name="time-outline" size={16} color={colors.muted} />
            <Text style={styles.muted}>
              {tr("সাপোর্টের সময়", "Support hours")}: <Text style={{ fontWeight: "700", color: colors.text }}>{tr("সকাল ১০টা – রাত ১০টা", "10 AM – 10 PM")}</Text>
            </Text>
          </View>
        </Card>

        <View
          onLayout={(e) => {
            if (report === "1" && !jumped.current) {
              jumped.current = true;
              scroller.current?.scrollTo({ y: Math.max(0, e.nativeEvent.layout.y - 8), animated: true });
            }
          }}
        >
        <Card style={{ gap: 10 }}>
          <Text style={styles.section}>{tr("সমস্যা বা বাগ জানান", "Report a problem or bug")}</Text>
          <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
            {kinds().map((k) => (
              <Chip key={k.id} label={k.label} active={kind === k.id} onPress={() => setKind(k.id)} />
            ))}
          </View>
          <TextInput value={subject} onChangeText={setSubject} placeholder={tr("এক লাইনে লিখুন", "In one line")} placeholderTextColor={colors.placeholder} style={styles.input} maxLength={120} />
          <TextInput
            value={message}
            onChangeText={setMessage}
            placeholder={tr("কী হয়েছে, কোন পাতায়, একটু বিস্তারিত লিখুন", "What happened, on which page, in a bit of detail")}
            placeholderTextColor={colors.placeholder}
            multiline
            style={[styles.input, { minHeight: 110, textAlignVertical: "top" }]}
            maxLength={2000}
          />
          <TextInput value={contact} onChangeText={setContact} placeholder={tr("যোগাযোগের নম্বর (ইচ্ছা হলে)", "Contact number (optional)")} placeholderTextColor={colors.placeholder} keyboardType="phone-pad" style={styles.input} />
          <Button label={tr("পাঠান", "Send")} icon="send" onPress={() => void send()} loading={busy} disabled={!canSend} />
        </Card>
        </View>

        <Card style={{ gap: 10 }}>
          <Text style={styles.section}>{tr("আমার রিপোর্ট", "My reports")}</Text>
          {reports === null ? (
            <Text style={styles.muted}>{tr("লোড হচ্ছে…", "Loading…")}</Text>
          ) : reports.length === 0 ? (
            <Text style={styles.muted}>{tr("এখনো কোনো রিপোর্ট পাঠাননি।", "You haven't sent any reports yet.")}</Text>
          ) : (
            reports.map((r) => (
              <View key={r.id} style={styles.report}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                  <Text style={{ flex: 1, fontWeight: "700", color: colors.text, fontSize: 15 }} numberOfLines={2}>
                    {r.subject}
                  </Text>
                  {statusBadge(r.status)}
                </View>
                <Text style={styles.small}>{timeAgo(r.createdAt)}</Text>
                {r.adminReply ? (
                  <View style={styles.reply}>
                    <Text style={{ fontWeight: "700", color: colors.brand, fontSize: 13 }}>{tr("SalesRescue-এর উত্তর", "Reply from SalesRescue")}</Text>
                    <Text style={{ color: colors.text, fontSize: 14 }}>{r.adminReply}</Text>
                  </View>
                ) : null}
              </View>
            ))
          )}
        </Card>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = themed(() =>
  StyleSheet.create({
    section: { fontSize: 17, fontWeight: "800", color: colors.text },
    muted: { fontSize: 13.5, color: colors.muted },
    small: { fontSize: 12.5, color: colors.muted },
    line: { flexDirection: "row", alignItems: "center", gap: 12, borderWidth: 1, borderColor: colors.border, borderRadius: 16, padding: 12, backgroundColor: colors.soft },
    lineIcon: { width: 44, height: 44, borderRadius: 14, alignItems: "center", justifyContent: "center" },
    lineTitle: { fontSize: 15.5, fontWeight: "800", color: colors.text },
    lineValue: { fontSize: 15, fontWeight: "600", color: colors.text, marginTop: 2 },
    input: { borderWidth: 1, borderColor: colors.border, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 12, fontSize: 15, color: colors.text, backgroundColor: colors.card },
    report: { borderTopWidth: 1, borderTopColor: colors.divider, paddingTop: 10, gap: 4 },
    reply: { backgroundColor: colors.brandSoft, borderRadius: 12, padding: 10, gap: 2, marginTop: 4 },
  }),
);
