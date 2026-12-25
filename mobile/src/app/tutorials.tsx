import { useCallback, useState } from "react";
import { Alert, Image, Linking, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "expo-router";
import { Card, EmptyState } from "@/components/ui";
import { api, errorText } from "@/lib/api";
import { colors, themed } from "@/lib/theme";
import { tr } from "@/lib/prefs";

type Tutorial = { id: string; youtubeId: string; titleBn: string; titleEn: string };

/** How-to videos. A tap opens the video in the phone's YouTube app (or the browser). */
export default function TutorialsScreen() {
  const [list, setList] = useState<Tutorial[] | null>(null);
  const [channel, setChannel] = useState("https://www.youtube.com/@SalesRescue");
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const data = await api<{ tutorials: Tutorial[]; channel: string }>("/api/public/tutorials");
      setList(data.tutorials);
      if (data.channel) setChannel(data.channel);
    } catch (e) {
      Alert.alert(tr("লোড হয়নি", "Couldn't load"), errorText(e));
      setList((current) => current ?? []);
    } finally {
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const play = (t: Tutorial) => void Linking.openURL(`https://www.youtube.com/watch?v=${t.youtubeId}`);

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 32 }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); void load(); }} />}
    >
      {list === null ? <Text style={styles.muted}>{tr("লোড হচ্ছে…", "Loading…")}</Text> : null}
      {list && list.length === 0 ? <EmptyState icon="play-circle" title={tr("শীঘ্রই ভিডিও আসছে", "Videos are coming soon")} /> : null}
      {list?.map((t) => (
        <Pressable key={t.id} onPress={() => play(t)}>
          <Card style={{ padding: 0, overflow: "hidden" }}>
            <View>
              <Image source={{ uri: `https://i.ytimg.com/vi/${t.youtubeId}/hqdefault.jpg` }} style={styles.thumb} resizeMode="cover" />
              <View style={styles.playWrap}>
                <View style={styles.play}>
                  <Ionicons name="play" size={26} color="#fff" style={{ marginLeft: 3 }} />
                </View>
              </View>
            </View>
            <Text style={styles.title}>{tr(t.titleBn, t.titleEn || t.titleBn)}</Text>
          </Card>
        </Pressable>
      ))}
      <Pressable onPress={() => void Linking.openURL(channel)}>
        <Card style={styles.channel}>
          <Ionicons name="logo-youtube" size={28} color="#EF4444" />
          <View style={{ flex: 1 }}>
            <Text style={styles.channelTitle}>{tr("ইউটিউব চ্যানেল", "YouTube channel")}</Text>
            <Text style={styles.muted}>{tr("সাবস্ক্রাইব করলে নতুন ভিডিও আগে পাবেন", "Subscribe to see new videos first")}</Text>
          </View>
          <Ionicons name="open-outline" size={18} color={colors.muted} />
        </Card>
      </Pressable>
    </ScrollView>
  );
}

const styles = themed(() =>
  StyleSheet.create({
    thumb: { width: "100%", aspectRatio: 16 / 9, backgroundColor: colors.soft2 },
    playWrap: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, alignItems: "center", justifyContent: "center" },
    play: { width: 60, height: 60, borderRadius: 30, backgroundColor: "rgba(0,0,0,0.6)", alignItems: "center", justifyContent: "center" },
    title: { fontSize: 15, fontWeight: "700", color: colors.text, padding: 14, lineHeight: 22 },
    channel: { flexDirection: "row", alignItems: "center", gap: 12 },
    channelTitle: { fontSize: 15, fontWeight: "700", color: colors.text },
    muted: { fontSize: 13, color: colors.muted },
  }),
);
