import { useCallback, useEffect, useState } from "react";
import { Alert, Linking, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import * as SecureStore from "expo-secure-store";
import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect } from "expo-router";
import { Button, Card, Chip } from "@/components/ui";
import { api, errorText } from "@/lib/api";
import { bn } from "@/lib/format";
import { loadLabels, markPrinted, printLabels, type LabelSize } from "@/lib/labels";
import { announceNewLeads } from "@/lib/leads";
import { tr } from "@/lib/prefs";
import { colors, themed } from "@/lib/theme";

type Status = { connected: boolean; waiting: number };
type Place = { address: string; phone: string; stationId: number; stationName: string; district: string; addressId?: number | null };
type TodayParcel = { id: string; name: string | null; phone: string | null; consignmentId: string; cod: number | null; labelPrinted: boolean; bookedAt?: string };
type PickupView = { supported: boolean; place: Place | null; today: TodayParcel[]; pickupsToday: { id: string; quantity: number; createdAt: string }[] };
type Station = { id: number; name: string; district: string };
type BulkResult = { id: string; ok: boolean; error?: string };

export default function Parcels() {
  const [status, setStatus] = useState<Status | null>(null);
  const [unprinted, setUnprinted] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [printing, setPrinting] = useState(false);
  const [size, setSize] = useState<LabelSize>("a4");
  const [result, setResult] = useState<{ booked: number; failed: BulkResult[]; remaining: number } | null>(null);
  const [pickup, setPickup] = useState<PickupView | null>(null);
  const [pickupMode, setPickupMode] = useState<PickupMode>("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [c, l] = await Promise.all([
        api<Status>("/api/dashboard/courier"),
        api<{ unprinted: number }>("/api/dashboard/labels").catch(() => ({ unprinted: 0 })),
      ]);
      setStatus({ connected: c.connected, waiting: c.waiting ?? 0 });
      setUnprinted(l.unprinted);
      api<PickupView>("/api/dashboard/courier/pickup")
        .then(setPickup)
        .catch(() => setPickup(null));
    } catch (e) {
      Alert.alert(tr("লোড হয়নি", "Couldn't load"), errorText(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  function askSendAll() {
    if (!status?.waiting) return;
    Alert.alert(
      tr("সব পাঠাবেন?", "Send them all?"),
      tr(`কনফার্ম হওয়া ${bn(status.waiting)}টি অর্ডার কুরিয়ারে পার্সেল হিসেবে বুক হবে।`, `${status.waiting} confirmed orders will be booked as courier parcels.`),
      [
        { text: tr("না", "No"), style: "cancel" },
        { text: tr("পাঠান", "Send"), onPress: () => void sendAll() },
      ],
    );
  }

  async function sendAll() {
    setSending(true);
    setResult(null);
    try {
      const r = await api<{ booked: number; results: BulkResult[]; remaining: number }>("/api/dashboard/courier/bulk", { body: {} });
      setResult({ booked: r.booked, failed: r.results.filter((x) => !x.ok), remaining: r.remaining });
      announceNewLeads();
      await load();
    } catch (e) {
      Alert.alert(tr("পাঠানো যায়নি", "Couldn't send"), errorText(e));
    } finally {
      setSending(false);
    }
  }

  async function print() {
    setPrinting(true);
    try {
      const data = await loadLabels();
      if (!data.leads.length) {
        Alert.alert(tr("নতুন লেবেল নেই", "No new labels"), tr("সব লেবেল আগেই প্রিন্ট হয়েছে, অথবা এখনো কোনো পার্সেল বুক হয়নি।", "All labels are printed already, or no parcel is booked yet."));
        return;
      }
      await printLabels(data.leads, data.store, size);
      const ids = data.leads.map((l) => l.id);
      Alert.alert(tr("প্রিন্ট হয়েছে?", "Did it print?"), tr("হ্যাঁ চাপলে পরের বার শুধু নতুন লেবেলগুলো আসবে।", "Tap Yes and next time only new labels will come."), [
        { text: tr("না, পরে আবার", "No, later"), style: "cancel" },
        {
          text: tr("হ্যাঁ", "Yes"),
          onPress: async () => {
            try {
              const r = await markPrinted(ids);
              setUnprinted(r.unprinted);
            } catch {
              // Not marking is harmless: they just show up again next time.
            }
          },
        },
      ]);
    } catch (e) {
      Alert.alert(tr("প্রিন্ট করা যায়নি", "Couldn't print"), errorText(e));
    } finally {
      setPrinting(false);
    }
  }

  if (status && !status.connected) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg, padding: 16 }}>
        <Card style={{ gap: 10, alignItems: "center", paddingVertical: 24 }}>
          <Ionicons name="cube-outline" size={40} color={colors.brand} />
          <Text style={styles.section}>{tr("কুরিয়ার যুক্ত করা নেই", "No courier connected")}</Text>
          <Text style={[styles.muted, { textAlign: "center" }]}>{tr("পার্সেল পাঠাতে আগে কানেকশন পাতায় Steadfast বা Pathao যুক্ত করুন।", "To send parcels, first connect Steadfast or Pathao on the Connections page.")}</Text>
          <Button label={tr("কানেকশনে যান", "Go to Connections")} icon="link" onPress={() => router.push("/connections")} />
        </Card>
      </View>
    );
  }

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 40 }}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={() => void load()} colors={[colors.brand]} />}
    >
      <Card style={{ gap: 10 }}>
        <Text style={styles.section}>{tr("কনফার্ম অর্ডার কুরিয়ারে পাঠান", "Send confirmed orders to the courier")}</Text>
        <Text style={styles.big}>{status ? bn(status.waiting) : "…"}</Text>
        <Text style={styles.muted}>{tr("টি কনফার্ম অর্ডার এখনো কুরিয়ারে যায়নি (গত ৩০ দিনের)", "confirmed orders not yet sent to the courier (last 30 days)")}</Text>
        <Button
          label={status?.waiting ? tr(`সব পাঠান (${bn(Math.min(status.waiting, 30))})`, `Send all (${Math.min(status.waiting, 30)})`) : tr("পাঠানোর মতো কিছু নেই", "Nothing to send")}
          icon="paper-plane"
          onPress={askSendAll}
          loading={sending}
          disabled={!status?.waiting}
        />
        <Text style={styles.small}>{tr("একবারে সর্বোচ্চ ৩০টি যায়। বেশি থাকলে আবার চাপুন।", "Up to 30 go at once. Tap again if there are more.")}</Text>
        {result ? (
          <View style={styles.result}>
            <Text style={{ color: colors.green, fontWeight: "800", fontSize: 15 }}>{tr(`${bn(result.booked)}টি পার্সেল বুক হয়েছে`, `${result.booked} parcels booked`)}</Text>
            {result.failed.length ? (
              <>
                <Text style={{ color: colors.red, fontWeight: "700" }}>{tr(`${bn(result.failed.length)}টি যায়নি:`, `${result.failed.length} didn't go:`)}</Text>
                {result.failed.slice(0, 8).map((f) => (
                  <Text key={f.id} style={styles.small} onPress={() => router.push(`/lead/${f.id}`)}>
                    • {f.error ? errorText(new Error(f.error)) : tr("পাঠানো যায়নি", "Couldn't send")} ({tr("দেখুন", "open")})
                  </Text>
                ))}
              </>
            ) : null}
            {result.remaining > 0 ? <Text style={styles.small}>{tr(`আরো ${bn(result.remaining)}টি বাকি, আবার "সব পাঠান" চাপুন।`, `${result.remaining} more left, tap "Send all" again.`)}</Text> : null}
          </View>
        ) : null}
      </Card>

      {pickup?.supported ? (
        <PickupCard
          view={pickup}
          mode={pickupMode}
          setMode={setPickupMode}
          onChange={(next) => {
            setPickup(next);
          }}
        />
      ) : null}

      <Card style={{ gap: 10 }}>
        <Text style={styles.section}>{tr("পার্সেলের লেবেল প্রিন্ট", "Print parcel labels")}</Text>
        <Text style={styles.muted}>
          {unprinted === null ? "…" : tr(`${bn(unprinted)}টি নতুন লেবেল প্রিন্টের অপেক্ষায়`, `${unprinted} new labels waiting to print`)}
        </Text>
        <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
          <Chip label={tr("A4 কাগজ (৮টা)", "A4 paper (8)")} active={size === "a4"} onPress={() => setSize("a4")} />
          <Chip label={tr("স্টিকার ৪×৩ ইঞ্চি", "Sticker 4×3 in")} active={size === "sticker"} onPress={() => setSize("sticker")} />
        </View>
        <Button label={tr("লেবেল প্রিন্ট করুন", "Print labels")} icon="print" tone="outline" onPress={() => void print()} loading={printing} disabled={!unprinted} />
        <Text style={styles.small}>{tr("প্রিন্টার না থাকলে প্রিন্ট পাতায় \"Save as PDF\" বেছে নিয়ে PDF রাখতে পারবেন।", "No printer? Pick \"Save as PDF\" on the print screen to keep a PDF.")}</Text>
      </Card>
    </ScrollView>
  );
}

type PickupMode = "" | "rider" | "place" | "drop" | "link";

/** Steadfast's own "request pickup" page: the shop is logged in there and the address is saved already. */
const STEADFAST_PICKUP_PAGE = "https://steadfast.com.bd/user/pickup-request";
const HIDE_KEY = "sr_pickup_hidden";
const dhakaDate = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: "Asia/Dhaka" });

function PickupCard({ view, mode, setMode, onChange }: { view: PickupView; mode: PickupMode; setMode: (m: PickupMode) => void; onChange: (v: PickupView) => void }) {
  const last = view.pickupsToday[0];
  const time = (iso: string) => new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Dhaka" });
  const [hiddenAt, setHiddenAt] = useState<string | null>(null);

  useEffect(() => {
    SecureStore.getItemAsync(HIDE_KEY)
      .then((at) => setHiddenAt(at && dhakaDate(new Date(at)) === dhakaDate(new Date()) ? at : null))
      .catch(() => undefined);
  }, []);

  // Once the rider is called (or the card is closed) it steps aside until new parcels are booked.
  const since = [last?.createdAt, hiddenAt].filter(Boolean).sort().pop() ?? null;
  const fresh = since ? view.today.filter((p) => (p.bookedAt ?? "") > since) : view.today;
  const resting = !mode && Boolean(since) && !fresh.length;

  function close() {
    const at = new Date().toISOString();
    SecureStore.setItemAsync(HIDE_KEY, at).catch(() => undefined);
    setHiddenAt(at);
    setMode("");
  }

  async function openSteadfast() {
    await Linking.openURL(STEADFAST_PICKUP_PAGE).catch(() => undefined);
    try {
      onChange(await api<PickupView>("/api/dashboard/courier/pickup", { body: { action: "outside", quantity: Math.max(fresh.length, 1) } }));
      setMode("");
    } catch {
      close();
    }
  }

  if (resting) {
    return last ? (
      <Card>
        <Text style={{ color: colors.green, fontWeight: "700" }}>
          {tr(`✓ আজ ${bn(time(last.createdAt))}-এ রাইডার ডাকা হয়েছে (${bn(last.quantity)}টা)`, `✓ Rider called today at ${time(last.createdAt)} (${last.quantity})`)}
        </Text>
      </Card>
    ) : null;
  }
  return (
    <Card style={{ gap: 10 }}>
      <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 8 }}>
        <View style={{ flex: 1, gap: 4 }}>
          <Text style={styles.section}>{tr("আজকের পার্সেল Steadfast-কে দিন", "Hand today's parcels to Steadfast")}</Text>
          <Text style={styles.muted}>
            {since
              ? tr(`আরও ${bn(fresh.length)}টা নতুন পার্সেল বুক হয়েছে।`, `${fresh.length} more parcels booked.`)
              : tr(`আজ ${bn(view.today.length)}টা পার্সেল বুক হয়েছে।`, `${view.today.length} parcels booked today.`)}
          </Text>
        </View>
        <Pressable hitSlop={10} onPress={close} accessibilityLabel={tr("আজকের জন্য বন্ধ করুন", "Close for today")}>
          <Ionicons name="close" size={22} color={colors.muted} />
        </Pressable>
      </View>
      <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
        <Chip
          label={tr("রাইডার ডাকুন", "Call a rider")}
          active={mode === "rider" || mode === "place" || mode === "link"}
          onPress={() => setMode(mode === "rider" || mode === "place" || mode === "link" ? "" : view.place?.addressId ? "rider" : "link")}
        />
        <Chip label={tr("নিজে পয়েন্টে দেব", "I'll drop them off")} active={mode === "drop"} onPress={() => setMode(mode === "drop" ? "" : "drop")} />
      </View>
      {mode === "link" ? (
        <View style={{ gap: 8 }}>
          <Text style={styles.muted}>
            {tr(
              `Steadfast-এর পাতায় "Request pickup" চাপলেই রাইডার আসবে। আপনার ঠিকানা Steadfast-এ আগে থেকেই সেভ আছে, তাই এখানে কিছু বসাতে হবে না। পার্সেল: ${bn(Math.max(fresh.length, 1))}টা।`,
              `Tap "Request pickup" on Steadfast's page and a rider comes. Your address is already saved with Steadfast. Parcels: ${Math.max(fresh.length, 1)}.`,
            )}
          </Text>
          <Button label={tr("Steadfast-এ রাইডার ডাকুন", "Call a rider on Steadfast")} icon="bicycle" onPress={() => void openSteadfast()} />
          <Text style={{ color: colors.brand, fontWeight: "700", fontSize: 13 }} onPress={() => setMode("place")}>
            {tr("Steadfast পিকআপ ঠিকানার আইডি জানা থাকলে এখান থেকেই ডাকুন", "Know your Steadfast pickup address ID? Call from here")}
          </Text>
        </View>
      ) : null}
      {mode === "place" ? <PlaceForm place={view.place} onSaved={(v) => { onChange(v); setMode("rider"); }} onCancel={() => setMode(view.place?.addressId ? "rider" : "link")} /> : null}
      {mode === "rider" && view.place ? <RiderForm view={view} onEdit={() => setMode("place")} onDone={(v) => { onChange(v); setMode(""); }} /> : null}
      {mode === "drop" ? (
        <View style={{ gap: 6 }}>
          <Text style={styles.muted}>
            {tr("পার্সেলগুলো কাছের যেকোনো Steadfast পয়েন্ট বা হাবে দিয়ে আসুন। বুকিং আগেই হয়ে আছে। জমা দেওয়ার সময় আইডিগুলো মিলিয়ে নিন।", "Take the parcels to any nearby Steadfast point or hub. They're booked already. Match the IDs when you hand them over.")}
          </Text>
          {view.today.map((p) => (
            <View key={p.id} style={styles.row}>
              <Text style={{ width: 96, fontWeight: "700", color: colors.text }}>{p.consignmentId}</Text>
              <Text style={{ flex: 1, color: colors.muted }} numberOfLines={1}>
                {p.name || p.phone || "—"}
              </Text>
            </View>
          ))}
          {!view.today.length ? <Text style={styles.small}>{tr("আজ এখনো কোনো পার্সেল বুক হয়নি।", "No parcels booked today yet.")}</Text> : null}
        </View>
      ) : null}
    </Card>
  );
}

function RiderForm({ view, onEdit, onDone }: { view: PickupView; onEdit: () => void; onDone: (v: PickupView) => void }) {
  const place = view.place!;
  const [quantity, setQuantity] = useState(String(Math.max(1, view.today.length)));
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  async function send(again: boolean) {
    setBusy(true);
    try {
      const next = await api<PickupView>("/api/dashboard/courier/pickup", { body: { action: "request", quantity: Number(quantity || 0), note: note.trim(), again } });
      Alert.alert(tr("রাইডার ডাকা হয়েছে", "Rider called"), tr("Steadfast-এর কাছে পিকআপ রিকোয়েস্ট গেছে।", "The pickup request went to Steadfast."));
      onDone(next);
    } catch (e) {
      const raw = e instanceof Error ? e.message : "";
      if (!again && raw.startsWith("আজ একবার রাইডার ডাকা হয়েছে")) {
        Alert.alert(tr("আবার ডাকবেন?", "Call again?"), errorText(e), [
          { text: tr("না", "No"), style: "cancel" },
          { text: tr("হ্যাঁ, আবার ডাকুন", "Yes, call again"), onPress: () => void send(true) },
        ]);
      } else {
        Alert.alert(tr("রাইডার ডাকা যায়নি", "Couldn't call a rider"), errorText(e));
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={{ gap: 8 }}>
      <View style={[styles.result, { flexDirection: "row", gap: 8 }]}>
        <Ionicons name="location-outline" size={18} color={colors.brand} />
        <View style={{ flex: 1 }}>
          <Text style={{ color: colors.text, fontWeight: "600" }}>{place.address}</Text>
          <Text style={styles.small}>{`${place.stationName}, ${place.district} · ${place.phone}`}</Text>
        </View>
        <Text style={{ color: colors.brand, fontWeight: "700" }} onPress={onEdit}>{tr("বদলান", "Change")}</Text>
      </View>
      <Text style={styles.label}>{tr("কয়টা পার্সেল", "How many parcels")}</Text>
      <TextInput value={quantity} onChangeText={(v) => setQuantity(v.replace(/[^0-9]/g, "").slice(0, 3))} keyboardType="numeric" style={styles.input} />
      <Text style={styles.label}>{tr("রাইডারের জন্য নোট (ঐচ্ছিক)", "Note for the rider (optional)")}</Text>
      <TextInput value={note} onChangeText={(v) => setNote(v.slice(0, 200))} placeholder={tr("যেমন: বিকেল ৩টার পরে আসবেন", "e.g. come after 3 pm")} placeholderTextColor={colors.placeholder} style={styles.input} />
      <Button label={tr(`${bn(Number(quantity || 0))}টা পার্সেলের জন্য রাইডার ডাকুন`, `Call a rider for ${quantity || 0} parcels`)} icon="bicycle" loading={busy} disabled={Number(quantity || 0) < 1} onPress={() => void send(false)} />
    </View>
  );
}

function PlaceForm({ place, onSaved, onCancel }: { place: Place | null; onSaved: (v: PickupView) => void; onCancel: () => void }) {
  const [address, setAddress] = useState(place?.address ?? "");
  const [phone, setPhone] = useState(place?.phone ?? "");
  const [stationId, setStationId] = useState(place?.stationId ?? 0);
  const [addressId, setAddressId] = useState(place?.addressId ? String(place.addressId) : "");
  const [search, setSearch] = useState("");
  const [stations, setStations] = useState<Station[] | null>(null);
  const [busy, setBusy] = useState(false);

  useFocusEffect(
    useCallback(() => {
      api<{ stations: Station[] }>("/api/dashboard/courier/pickup?stations=1")
        .then((d) => setStations(d.stations))
        .catch((e) => Alert.alert(tr("থানার তালিকা আসেনি", "Couldn't load thanas"), errorText(e)));
    }, []),
  );

  const chosen = stations?.find((s) => s.id === stationId) ?? null;
  const q = search.trim().toLowerCase();
  const matches = q && stations ? findStations(stations, q).slice(0, 8) : [];

  async function save() {
    setBusy(true);
    try {
      onSaved(await api<PickupView>("/api/dashboard/courier/pickup", { body: { action: "place", address: address.trim(), phone: phone.trim(), stationId, addressId: Number(addressId || 0) } }));
    } catch (e) {
      Alert.alert(tr("সেভ হয়নি", "Not saved"), errorText(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={{ gap: 8 }}>
      <Text style={styles.muted}>{tr("রাইডার কোথা থেকে পার্সেল নেবে, একবার সেভ করলেই হবে।", "Where the rider collects from. Save it once.")}</Text>
      <Text style={styles.label}>{tr("পিকআপের ঠিকানা", "Pickup address")}</Text>
      <TextInput value={address} onChangeText={setAddress} placeholder={tr("যেমন: দোকান ১২, রোড ৩, মিরপুর ১০", "e.g. Shop 12, Road 3, Mirpur 10")} placeholderTextColor={colors.placeholder} style={styles.input} />
      <Text style={styles.label}>{tr("রাইডার যে নম্বরে কল দেবে", "Number the rider calls")}</Text>
      <TextInput value={phone} onChangeText={(v) => setPhone(v.replace(/[^0-9+]/g, ""))} keyboardType="phone-pad" placeholder="01XXXXXXXXX" placeholderTextColor={colors.placeholder} style={styles.input} />
      <Text style={styles.label}>{tr("থানা", "Police station (thana)")}</Text>
      {chosen ? <Text style={{ color: colors.green, fontWeight: "700" }}>{`✓ ${chosen.name}, ${chosen.district}`}</Text> : null}
      <TextInput value={search} onChangeText={setSearch} placeholder={stations ? tr("থানার নাম লিখে খুঁজুন (যেমন Mirpur)", "Type to search (e.g. Mirpur)") : tr("তালিকা আসছে…", "Loading…")} placeholderTextColor={colors.placeholder} style={styles.input} />
      {q && stations && !matches.length ? (
        <Text style={styles.small}>{tr("এই নামে থানা পাওয়া যায়নি। অন্যভাবে লিখে দেখুন, যেমন জেলার নাম।", "No thana by that name. Try another spelling or the district name.")}</Text>
      ) : null}
      {matches.map((s) => (
        <Text
          key={s.id}
          style={[styles.row, { color: colors.text, paddingVertical: 8 }]}
          onPress={() => {
            setStationId(s.id);
            setSearch("");
          }}
        >
          {`${s.name} · ${s.district}`}
        </Text>
      ))}
      <Text style={styles.label}>{tr("Steadfast পিকআপ ঠিকানার আইডি", "Steadfast pickup address ID")}</Text>
      <TextInput value={addressId} onChangeText={(v) => setAddressId(v.replace(/[^0-9]/g, "").slice(0, 10))} keyboardType="numeric" placeholder={tr("যেমন 42", "e.g. 42")} placeholderTextColor={colors.placeholder} style={styles.input} />
      <Text style={styles.small}>{tr("Steadfast প্যানেলে Pickup Addresses পাতায় আপনার ঠিকানার যে আইডি নম্বর, সেটা।", "The ID of your address on the Pickup Addresses page in the Steadfast panel.")}</Text>
      <Button label={tr("সেভ করুন", "Save")} loading={busy} disabled={!stationId || !address.trim() || !phone.trim() || !Number(addressId)} onPress={() => void save()} />
      <Button label={tr("বাতিল", "Cancel")} tone="outline" onPress={onCancel} />
    </View>
  );
}

/** Thana search that forgives spelling: letters first, then the consonants alone (Netrakona = Netrokona). */
function findStations(stations: Station[], query: string): Station[] {
  const norm = (v: string) => v.toLowerCase().replace(/[^a-z0-9\u0980-\u09ff]/g, "");
  const skeleton = (v: string) => norm(v).replace(/[aeiouy]/g, "").replace(/(.)\1+/g, "$1");
  const q = norm(query);
  if (!q) return [];
  const direct = stations.filter((s) => norm(`${s.name}${s.district}`).includes(q));
  if (direct.length) return direct;
  const k = skeleton(query);
  return k.length >= 2 ? stations.filter((s) => skeleton(s.name).includes(k) || skeleton(s.district).includes(k)) : [];
}

const styles = themed(() =>
  StyleSheet.create({
    section: { fontSize: 17, fontWeight: "800", color: colors.text },
    big: { fontSize: 34, fontWeight: "800", color: colors.brand },
    muted: { fontSize: 13.5, color: colors.muted },
    small: { fontSize: 12.5, color: colors.muted },
    result: { backgroundColor: colors.soft, borderRadius: 12, padding: 12, gap: 4 },
    label: { fontSize: 14, fontWeight: "700", color: colors.text },
    input: { borderWidth: 1, borderColor: colors.divider, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, fontSize: 15, color: colors.text, backgroundColor: colors.card },
    row: { flexDirection: "row", alignItems: "center", gap: 8, borderTopWidth: 1, borderTopColor: colors.divider, paddingTop: 8 },
  }),
);
