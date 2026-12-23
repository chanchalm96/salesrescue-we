import { useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { api } from "@/lib/api";
import { tr } from "@/lib/prefs";
import { colors } from "@/lib/theme";

type Suggestion = { label: string; address: string; kind: string };
type Check = { complete: boolean; askPart: string | null; askThana: boolean; suggestions: Suggestion[] };

/** Same as the web: when the address is short, offers one-tap fuller addresses ("Mirpur" → Mirpur 10…). */
export function AddressHelp({ address, onPick }: { address: string; onPick: (address: string) => void }) {
  const [check, setCheck] = useState<Check | null>(null);
  const [hidden, setHidden] = useState("");

  useEffect(() => {
    const text = address.trim();
    if (text.length < 3) return;
    let alive = true;
    const timer = setTimeout(() => {
      api<Check>(`/api/public/places?q=${encodeURIComponent(text)}`)
        .then((data) => { if (alive) setCheck(data); })
        .catch(() => undefined);
    }, 500);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [address]);

  if (address.trim().length < 3 || !check) return null;
  if (check.complete) {
    const found = (check as Check & { found?: string | null }).found;
    return found ? <Text style={{ color: colors.muted, fontSize: 13 }}><Text style={{ color: colors.green, fontWeight: "600" }}>✓ {tr("পাওয়া গেছে", "Found")}:</Text> {found}</Text> : null;
  }
  if (hidden === address) return null;
  if (!check.suggestions?.length) {
    if ((check as Check & { district?: string | null }).district) return null;
    return <Text style={{ color: colors.amber, fontSize: 13 }}>{tr("ঠিকানায় থানা আর জেলার নাম নেই। কাস্টমারকে জিজ্ঞেস করে লিখুন।", "The address has no thana or district. Ask the customer and add them.")}</Text>;
  }
  const title = check.askPart
    ? tr(`${check.askPart}-এর কোন এলাকা? কাস্টমারকে জিজ্ঞেস করে বাছুন।`, `Which part of ${check.askPart}? Ask the customer and pick.`)
    : check.askThana
      ? tr("কোন থানা/উপজেলা? কাস্টমারকে জিজ্ঞেস করে বাছুন।", "Which thana/upazila? Ask the customer and pick.")
      : tr("ঠিকানা কি এর মধ্যে কোনটা?", "Is the address one of these?");
  return (
    <View style={{ gap: 8, borderWidth: 1, borderColor: colors.border, borderRadius: 14, padding: 10, marginTop: 4 }}>
      <Text style={{ color: colors.text, fontSize: 13, fontWeight: "600" }}>{title}</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
        {check.suggestions.map((s) => (
          <Pressable
            key={s.label}
            onPress={() => {
              onPick(s.address);
              setHidden(s.address);
            }}
            style={{ borderWidth: 1, borderColor: colors.border, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 }}
          >
            <Text style={{ color: colors.text, fontSize: 13 }}>{s.label}</Text>
          </Pressable>
        ))}
      </View>
      <Pressable onPress={() => setHidden(address)} hitSlop={6}>
        <Text style={{ color: colors.muted, fontSize: 12 }}>{tr("কোনটাই না, এটাই ঠিক", "None of these, it's right")}</Text>
      </Pressable>
    </View>
  );
}
