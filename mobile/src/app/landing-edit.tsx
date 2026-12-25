import { useCallback, useEffect, useState } from "react";
import { Alert, Image, KeyboardAvoidingView, Linking, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router, useLocalSearchParams, usePreventRemove } from "expo-router";
import { Button, Card, Chip } from "@/components/ui";
import { api, errorText, SITE } from "@/lib/api";
import { LANDING_DESIGNS, landingImageUrl, pickLandingImage } from "@/lib/landing-image";
import { bn } from "@/lib/format";
import { tr } from "@/lib/prefs";
import { colors, themed } from "@/lib/theme";

type Product = { id: string; name: string; price: number; oldPrice: number; image: string; options: string[]; stockProductId?: string; [k: string]: unknown };
type StockOption = { id: string; name: string; available: number };
type Pair = { title: string; text: string };
type Content = {
  brand: string;
  announcement: string;
  headline: string;
  highlight: string;
  subheadline: string;
  heroImage: string;
  cta: string;
  products: Product[];
  pick: "one" | "many";
  featuresTitle: string;
  features: Pair[];
  benefitsTitle: string;
  benefits: string[];
  reviewsTitle: string;
  reviews: { name: string; text: string; rating: number }[];
  faq: { q: string; a: string }[];
  offerText: string;
  phone: string;
  whatsapp: string;
  deliveryInside: number;
  deliveryOutside: number;
  freeDeliveryFrom: number;
  qtyOffers?: { qty: number; off: number }[];
  sections: Record<string, boolean>;
  [k: string]: unknown;
};
type Page = { id: string; design: string; published: boolean; content: Content };

const num = (v: string) => Number(v.replace(/[০-৯]/g, (d) => String("০১২৩৪৫৬৭৮৯".indexOf(d))).replace(/[^0-9]/g, "")) || 0;
const SECTION_NAMES: [string, string, string][] = [
  ["features", "কেন আমাদের পণ্য", "Why us"],
  ["benefits", "উপকারিতা", "Benefits"],
  ["stories", "পণ্যের গল্প", "Stories"],
  ["comparison", "তুলনা", "Comparison"],
  ["steps", "ব্যবহারের নিয়ম", "How to use"],
  ["specs", "বিস্তারিত তথ্য", "Details"],
  ["gallery", "ছবির গ্যালারি", "Gallery"],
  ["video", "ভিডিও", "Video"],
  ["reviews", "রিভিউ", "Reviews"],
  ["countdown", "অফারের সময়", "Offer timer"],
  ["faq", "প্রশ্ন-উত্তর", "FAQ"],
  ["contact", "যোগাযোগ", "Contact"],
];

/** Edit a landing page on the phone: photos, text, products, prices, delivery, offers, FAQ. */
export default function LandingEditScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [page, setPage] = useState<Page | null>(null);
  const [c, setC] = useState<Content | null>(null);
  const [design, setDesign] = useState("");
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState("");
  const [stock, setStock] = useState<StockOption[]>([]);

  const load = useCallback(async () => {
    // The stock list (Facebook-page shops only) for "link to stock"; a failure just hides it.
    api<{ stock?: StockOption[] }>("/api/dashboard/landing")
      .then((res) => setStock(res.stock ?? []))
      .catch(() => undefined);
    try {
      const res = await api<{ page: Page }>(`/api/dashboard/landing/${id}`);
      setPage(res.page);
      setC(res.page.content);
      setDesign(res.page.design);
      setDirty(false);
    } catch (e) {
      Alert.alert(tr("লোড হয়নি", "Couldn't load"), errorText(e));
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  // Ask before leaving with unsaved changes. "Leave" first turns the guard off, then goes back
  // (dispatching the blocked action straight away was stopped by the guard again).
  usePreventRemove(dirty, () => {
    Alert.alert(tr("পরিবর্তন সেভ হয়নি", "Changes not saved"), tr("সেভ না করে বের হবেন?", "Leave without saving?"), [
      { text: tr("থাকুন", "Stay"), style: "cancel" },
      {
        text: tr("বের হন", "Leave"),
        style: "destructive",
        onPress: () => {
          setDirty(false);
          setTimeout(() => (router.canGoBack() ? router.back() : router.replace("/landing")), 50);
        },
      },
    ]);
  });

  function set<K extends keyof Content>(key: K, value: Content[K]) {
    setC((x) => (x ? { ...x, [key]: value } : x));
    setDirty(true);
  }
  function setProduct(i: number, patch: Partial<Product>) {
    if (!c) return;
    set("products", c.products.map((p, k) => (k === i ? { ...p, ...patch } : p)));
  }

  async function photo(key: string, apply: (id: string) => void, square = false) {
    setBusy(key);
    try {
      const imageId = await pickLandingImage(square);
      if (imageId) apply(imageId);
    } catch (e) {
      Alert.alert(tr("ছবি তোলা যায়নি", "Couldn't upload the photo"), errorText(e));
    } finally {
      setBusy("");
    }
  }

  async function save() {
    if (!c) return;
    setBusy("save");
    try {
      const res = await api<{ page: Page }>(`/api/dashboard/landing/${id}`, { method: "PATCH", body: { content: c, design } });
      setPage(res.page);
      setC(res.page.content);
      setDirty(false);
      Alert.alert(tr("সেভ হয়েছে", "Saved"));
    } catch (e) {
      Alert.alert(tr("সেভ হয়নি", "Couldn't save"), errorText(e));
    } finally {
      setBusy("");
    }
  }

  function remove() {
    Alert.alert(tr("পেজটা মুছবেন?", "Delete this page?"), tr("লিংক আর কাজ করবে না। আগের অর্ডারগুলো থেকে যাবে।", "The link stops working. Past orders stay."), [
      { text: tr("না", "No"), style: "cancel" },
      {
        text: tr("মুছুন", "Delete"),
        style: "destructive",
        onPress: () =>
          void api(`/api/dashboard/landing/${id}`, { method: "DELETE" })
            .then(() => {
              setDirty(false);
              setTimeout(() => router.back(), 0);
            })
            .catch((e) => Alert.alert(tr("হয়নি", "Failed"), errorText(e))),
      },
    ]);
  }

  if (!c || !page) return <View style={{ flex: 1, backgroundColor: colors.bg, padding: 16 }}><Text style={styles.small}>{tr("লোড হচ্ছে…", "Loading…")}</Text></View>;
  const offers = c.qtyOffers ?? [];

  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
      <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 120 }} keyboardShouldPersistTaps="handled">
        {(() => {
          const d = LANDING_DESIGNS.find((x) => x.id === design);
          return (
            <Card style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
              <Image source={{ uri: `${SITE}/landing-designs/${design}.jpg` }} style={{ width: 96, height: 72, borderRadius: 10, backgroundColor: colors.soft2 }} />
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={styles.small}>{tr("ডিজাইন", "Design")}</Text>
                <Text style={styles.title}>{d ? tr(d.name[0], d.name[1]) : design}</Text>
                <Pressable onPress={() => void Linking.openURL(`${SITE}/landing-demo/${design}`)} hitSlop={8} style={{ flexDirection: "row", alignItems: "center", gap: 4, marginTop: 2 }}>
                  <Ionicons name="eye-outline" size={16} color={colors.brand} />
                  <Text style={{ color: colors.brand, fontWeight: "700" }}>{tr("ডেমো দেখুন", "See demo")}</Text>
                </Pressable>
              </View>
            </Card>
          );
        })()}

        <Card style={{ gap: 10 }}>
          <Text style={styles.title}>{tr("উপরের অংশ", "Top of the page")}</Text>
          <PhotoBox label={tr("প্রধান ছবি", "Main photo")} id={c.heroImage} busy={busy === "hero"} onPick={() => void photo("hero", (x) => set("heroImage", x))} />
          <Field label={tr("দোকানের নাম", "Shop name")} value={c.brand} onChange={(v) => set("brand", v)} />
          <Field label={tr("একদম উপরের ঘোষণা (ঐচ্ছিক)", "Top announcement (optional)")} value={c.announcement} onChange={(v) => set("announcement", v)} />
          <Field label={tr("শিরোনাম", "Headline")} value={c.headline} onChange={(v) => set("headline", v)} />
          <Field label={tr("শিরোনামের যে অংশ রঙিন হবে", "Part of the headline in colour")} value={c.highlight} onChange={(v) => set("highlight", v)} />
          <Field label={tr("ছোট বর্ণনা", "Short description")} value={c.subheadline} onChange={(v) => set("subheadline", v)} multiline />
          <Field label={tr("বোতামের লেখা", "Button text")} value={c.cta} onChange={(v) => set("cta", v)} />
          <Field label={tr("অফারের লেখা (ঐচ্ছিক)", "Offer text (optional)")} value={c.offerText} onChange={(v) => set("offerText", v)} />
        </Card>

        <Card style={{ gap: 12 }}>
          <Text style={styles.title}>{tr("পণ্য ও দাম", "Products and prices")}</Text>
          {c.products.map((p, i) => (
            <View key={p.id || i} style={styles.box}>
              <View style={{ flexDirection: "row", alignItems: "center" }}>
                <Text style={[styles.label, { flex: 1 }]}>{tr(`পণ্য ${i + 1}`, `Product ${i + 1}`)}</Text>
                {c.products.length > 1 ? (
                  <Pressable onPress={() => set("products", c.products.filter((_, k) => k !== i))} hitSlop={8}>
                    <Ionicons name="trash" size={18} color={colors.red} />
                  </Pressable>
                ) : null}
              </View>
              <PhotoBox label={tr("পণ্যের ছবি", "Product photo")} id={p.image} busy={busy === `p${i}`} square onPick={() => void photo(`p${i}`, (x) => setProduct(i, { image: x }), true)} />
              <Field label={tr("নাম", "Name")} value={p.name} onChange={(v) => setProduct(i, { name: v })} />
              <View style={{ flexDirection: "row", gap: 10 }}>
                <View style={{ flex: 1 }}><Field label={tr("দাম ৳", "Price ৳")} value={p.price ? String(p.price) : ""} onChange={(v) => setProduct(i, { price: num(v) })} numeric /></View>
                <View style={{ flex: 1 }}><Field label={tr("আগের দাম ৳", "Old price ৳")} value={p.oldPrice ? String(p.oldPrice) : ""} onChange={(v) => setProduct(i, { oldPrice: num(v) })} numeric /></View>
              </View>
              <Field
                label={tr("সাইজ/রং (কমা দিয়ে, ঐচ্ছিক)", "Sizes/colours (comma separated, optional)")}
                value={p.options.join(", ")}
                onChange={(v) => setProduct(i, { options: v.split(/[,،]/).map((x) => x.trim()).filter(Boolean) })}
              />
              {stock.length ? (
                <View style={{ gap: 6 }}>
                  <Text style={styles.small}>{tr("স্টকের সাথে যুক্ত করুন (স্টক শেষ হলে পেজে নিজে থেকেই \"স্টক শেষ\" দেখাবে)", "Link to stock (shows \"out of stock\" by itself when it runs out)")}</Text>
                  <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                    <Chip label={tr("যুক্ত নয়", "Not linked")} active={!p.stockProductId} onPress={() => setProduct(i, { stockProductId: "" })} />
                    {stock.map((s) => (
                      <Chip key={s.id} label={`${s.name} (${bn(s.available)})`} active={p.stockProductId === s.id} onPress={() => setProduct(i, { stockProductId: s.id })} />
                    ))}
                  </View>
                </View>
              ) : null}
            </View>
          ))}
          {c.products.length < 12 ? (
            <Button tone="soft" icon="add-circle" label={tr("আরেকটা পণ্য", "Add a product")} onPress={() => set("products", [...c.products, { id: Math.random().toString(36).slice(2, 10), name: "", price: 0, oldPrice: 0, image: "", options: [] }])} />
          ) : null}
          {c.products.length > 1 ? (
            <View style={{ flexDirection: "row", gap: 8 }}>
              <Chip label={tr("ক্রেতা যেকোনো একটা নেবেন", "Buyer takes one")} active={c.pick === "one"} onPress={() => set("pick", "one")} />
              <Chip label={tr("একসাথে একাধিক", "Several together")} active={c.pick === "many"} onPress={() => set("pick", "many")} />
            </View>
          ) : null}
        </Card>

        <Card style={{ gap: 10 }}>
          <Text style={styles.title}>{tr("ডেলিভারি চার্জ ও অফার", "Delivery charge and offers")}</Text>
          <View style={{ flexDirection: "row", gap: 10 }}>
            <View style={{ flex: 1 }}><Field label={tr("ঢাকার ভেতরে ৳", "Inside Dhaka ৳")} value={String(c.deliveryInside)} onChange={(v) => set("deliveryInside", num(v))} numeric /></View>
            <View style={{ flex: 1 }}><Field label={tr("ঢাকার বাইরে ৳", "Outside Dhaka ৳")} value={String(c.deliveryOutside)} onChange={(v) => set("deliveryOutside", num(v))} numeric /></View>
          </View>
          <Field label={tr("কত টাকার বেশি কিনলে ফ্রি ডেলিভারি (ফাঁকা = কখনো না)", "Free delivery from ৳ (empty = never)")} value={c.freeDeliveryFrom ? String(c.freeDeliveryFrom) : ""} onChange={(v) => set("freeDeliveryFrom", num(v))} numeric />
          <Text style={styles.label}>{tr("বেশি নিলে ছাড় (ঐচ্ছিক)", "Discount for taking more (optional)")}</Text>
          {offers.map((o, i) => (
            <View key={i} style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <TextInput value={o.qty ? String(o.qty) : ""} onChangeText={(v) => set("qtyOffers", offers.map((x, k) => (k === i ? { ...x, qty: num(v) } : x)))} keyboardType="numeric" style={[styles.input, { width: 60 }]} placeholder="2" placeholderTextColor={colors.placeholder} />
              <Text style={styles.small}>{tr("টা নিলে ৳", "pcs: ৳")}</Text>
              <TextInput value={o.off ? String(o.off) : ""} onChangeText={(v) => set("qtyOffers", offers.map((x, k) => (k === i ? { ...x, off: num(v) } : x)))} keyboardType="numeric" style={[styles.input, { flex: 1 }]} placeholder="100" placeholderTextColor={colors.placeholder} />
              <Text style={styles.small}>{tr("ছাড়", "off")}</Text>
              <Pressable onPress={() => set("qtyOffers", offers.filter((_, k) => k !== i))} hitSlop={8}>
                <Ionicons name="close-circle" size={20} color={colors.red} />
              </Pressable>
            </View>
          ))}
          {offers.length < 3 ? <Button small tone="soft" icon="add" label={tr("অফার যোগ করুন", "Add an offer")} onPress={() => set("qtyOffers", [...offers, { qty: offers.length ? offers[offers.length - 1].qty + 1 : 2, off: 0 }])} /> : null}
        </Card>

        <Card style={{ gap: 10 }}>
          <Text style={styles.title}>{tr("কেন আমাদের পণ্য", "Why us")}</Text>
          <Field label={tr("সেকশনের শিরোনাম", "Section title")} value={c.featuresTitle} onChange={(v) => set("featuresTitle", v)} />
          {c.features.map((f, i) => (
            <View key={i} style={styles.box}>
              <RowHead label={tr(`পয়েন্ট ${i + 1}`, `Point ${i + 1}`)} onRemove={() => set("features", c.features.filter((_, k) => k !== i))} />
              <Field label={tr("শিরোনাম", "Title")} value={f.title} onChange={(v) => set("features", c.features.map((x, k) => (k === i ? { ...x, title: v } : x)))} />
              <Field label={tr("লেখা", "Text")} value={f.text} onChange={(v) => set("features", c.features.map((x, k) => (k === i ? { ...x, text: v } : x)))} multiline />
            </View>
          ))}
          {c.features.length < 8 ? <Button small tone="soft" icon="add" label={tr("পয়েন্ট যোগ করুন", "Add a point")} onPress={() => set("features", [...c.features, { title: "", text: "" }])} /> : null}
        </Card>

        <Card style={{ gap: 10 }}>
          <Text style={styles.title}>{tr("উপকারিতা", "Benefits")}</Text>
          <Field label={tr("সেকশনের শিরোনাম", "Section title")} value={c.benefitsTitle} onChange={(v) => set("benefitsTitle", v)} />
          <Field label={tr("প্রতি লাইনে একটা", "One per line")} value={c.benefits.join("\n")} onChange={(v) => set("benefits", v.split("\n"))} multiline />
        </Card>

        <Card style={{ gap: 10 }}>
          <Text style={styles.title}>{tr("রিভিউ", "Reviews")}</Text>
          <Text style={styles.small}>{tr("শুধু আসল ক্রেতার কথা দিন।", "Only real buyers' words, please.")}</Text>
          {c.reviews.map((r, i) => (
            <View key={i} style={styles.box}>
              <RowHead label={tr(`রিভিউ ${i + 1}`, `Review ${i + 1}`)} onRemove={() => set("reviews", c.reviews.filter((_, k) => k !== i))} />
              <Field label={tr("নাম", "Name")} value={r.name} onChange={(v) => set("reviews", c.reviews.map((x, k) => (k === i ? { ...x, name: v } : x)))} />
              <Field label={tr("কী বলেছেন", "What they said")} value={r.text} onChange={(v) => set("reviews", c.reviews.map((x, k) => (k === i ? { ...x, text: v } : x)))} multiline />
            </View>
          ))}
          {c.reviews.length < 12 ? <Button small tone="soft" icon="add" label={tr("রিভিউ যোগ করুন", "Add a review")} onPress={() => set("reviews", [...c.reviews, { name: "", text: "", rating: 5 }])} /> : null}
        </Card>

        <Card style={{ gap: 10 }}>
          <Text style={styles.title}>{tr("প্রশ্ন-উত্তর", "FAQ")}</Text>
          {c.faq.map((f, i) => (
            <View key={i} style={styles.box}>
              <RowHead label={tr(`প্রশ্ন ${i + 1}`, `Question ${i + 1}`)} onRemove={() => set("faq", c.faq.filter((_, k) => k !== i))} />
              <Field label={tr("প্রশ্ন", "Question")} value={f.q} onChange={(v) => set("faq", c.faq.map((x, k) => (k === i ? { ...x, q: v } : x)))} />
              <Field label={tr("উত্তর", "Answer")} value={f.a} onChange={(v) => set("faq", c.faq.map((x, k) => (k === i ? { ...x, a: v } : x)))} multiline />
            </View>
          ))}
          {c.faq.length < 12 ? <Button small tone="soft" icon="add" label={tr("প্রশ্ন যোগ করুন", "Add a question")} onPress={() => set("faq", [...c.faq, { q: "", a: "" }])} /> : null}
        </Card>

        <Card style={{ gap: 10 }}>
          <Text style={styles.title}>{tr("যোগাযোগ", "Contact")}</Text>
          <Field label={tr("ফোন", "Phone")} value={c.phone} onChange={(v) => set("phone", v)} phone />
          <Field label="WhatsApp" value={c.whatsapp} onChange={(v) => set("whatsapp", v)} phone />
        </Card>

        <Card style={{ gap: 4 }}>
          <Text style={styles.title}>{tr("কোন অংশ দেখাবে", "Which parts show")}</Text>
          {SECTION_NAMES.map(([key, bnName, enName]) => (
            <View key={key} style={{ flexDirection: "row", alignItems: "center", paddingVertical: 4 }}>
              <Text style={[styles.label, { flex: 1, fontWeight: "500" }]}>{tr(bnName, enName)}</Text>
              <Switch value={c.sections?.[key] !== false} onValueChange={(v) => set("sections", { ...c.sections, [key]: v })} trackColor={{ true: colors.brand, false: colors.track }} thumbColor="#fff" />
            </View>
          ))}
        </Card>

        <Button tone="danger" icon="trash" label={tr("পেজ মুছে ফেলুন", "Delete page")} onPress={remove} />
      </ScrollView>
      <View style={styles.bar}>
        <Button label={dirty ? tr("সেভ করুন", "Save") : tr("সব সেভ করা আছে", "All saved")} icon="checkmark" loading={busy === "save"} disabled={!dirty} onPress={() => void save()} />
      </View>
    </KeyboardAvoidingView>
  );
}

function Field({ label, value, onChange, multiline, numeric, phone }: { label: string; value: string; onChange: (v: string) => void; multiline?: boolean; numeric?: boolean; phone?: boolean }) {
  return (
    <View style={{ gap: 4 }}>
      <Text style={styles.small}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChange}
        multiline={multiline}
        keyboardType={numeric ? "numeric" : phone ? "phone-pad" : "default"}
        style={[styles.input, multiline ? { minHeight: 80, textAlignVertical: "top" } : null]}
        placeholderTextColor={colors.placeholder}
      />
    </View>
  );
}

function RowHead({ label, onRemove }: { label: string; onRemove: () => void }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center" }}>
      <Text style={[styles.label, { flex: 1 }]}>{label}</Text>
      <Pressable onPress={onRemove} hitSlop={8}>
        <Ionicons name="trash" size={18} color={colors.red} />
      </Pressable>
    </View>
  );
}

function PhotoBox({ label, id, busy, onPick, square }: { label: string; id: string; busy: boolean; onPick: () => void; square?: boolean }) {
  const url = landingImageUrl(id);
  return (
    <Pressable onPress={onPick} disabled={busy} style={styles.photo}>
      {url ? <Image source={{ uri: url }} style={{ width: square ? 72 : 112, height: 72, borderRadius: 10 }} /> : <View style={[styles.photoEmpty, { width: square ? 72 : 112 }]}><Ionicons name="image" size={24} color={colors.muted} /></View>}
      <View style={{ flex: 1 }}>
        <Text style={styles.label}>{label}</Text>
        <Text style={styles.small}>{busy ? tr("তোলা হচ্ছে…", "Uploading…") : id?.startsWith("s:") ? tr("নমুনা ছবি। চাপ দিয়ে নিজের ছবি দিন।", "Sample photo. Tap to use your own.") : tr("চাপ দিয়ে ছবি বদলান", "Tap to change the photo")}</Text>
      </View>
    </Pressable>
  );
}

const styles = themed(() =>
  StyleSheet.create({
    title: { fontSize: 16, fontWeight: "800", color: colors.text },
    label: { fontSize: 14.5, fontWeight: "700", color: colors.text },
    small: { fontSize: 12.5, color: colors.muted, lineHeight: 18 },
    input: { borderWidth: 1, borderColor: colors.border, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, fontSize: 15, color: colors.text, backgroundColor: colors.card },
    box: { gap: 8, padding: 12, borderRadius: 14, borderWidth: 1, borderColor: colors.border },
    photo: { flexDirection: "row", alignItems: "center", gap: 12 },
    photoEmpty: { height: 72, borderRadius: 10, backgroundColor: colors.soft2, alignItems: "center", justifyContent: "center" },
    bar: { position: "absolute", left: 0, right: 0, bottom: 0, padding: 12, backgroundColor: colors.bg, borderTopWidth: 1, borderTopColor: colors.divider },
  }),
);
