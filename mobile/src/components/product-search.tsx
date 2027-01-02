import { useEffect, useRef, useState } from "react";
import { Image, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { api, SITE } from "@/lib/api";
import { bn } from "@/lib/format";
import { tr } from "@/lib/prefs";
import { colors, themed } from "@/lib/theme";

type Hit = {
  id: string;
  name: string;
  price: number;
  image: string;
  inStock: boolean;
  source: "woo" | "shopify" | "panel";
  options: { label: string; variantId: string }[];
};

/** What was picked: website products carry their IDs, so a WooCommerce order can be made from the lead. */
export type PickedProduct = { name: string; image: string; source: Hit["source"]; productId: number; variationId: number };

const photo = (url: string) => (url.startsWith("/") ? SITE + url : url);

/**
 * The "product" box of the order forms, same as the web panel: typing shows the shop's products
 * with photo and price (its website's when WooCommerce or Shopify is connected, else the ones kept
 * in the panel). Picking one fills the name and the price. Typing freely still works.
 */
export function ProductSearch({
  label,
  value,
  onChange,
  onPrice,
  picked,
  onPicked,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (name: string) => void;
  onPrice: (price: number) => void;
  picked: PickedProduct | null;
  onPicked: (item: PickedProduct | null) => void;
  placeholder?: string;
}) {
  const [hits, setHits] = useState<Hit[]>([]);
  const chosen = useRef(picked?.name ?? "");

  useEffect(() => {
    const q = value.trim();
    if (q.length < 2 || q === chosen.current) {
      setHits([]);
      return;
    }
    let live = true;
    const timer = setTimeout(() => {
      api<{ products?: Hit[] }>(`/api/dashboard/site-products?q=${encodeURIComponent(q)}`)
        .then((d) => {
          if (live) setHits(Array.isArray(d.products) ? d.products : []);
        })
        .catch(() => undefined);
    }, 350);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [value]);

  function pick(name: string, hit: Hit, variant: string) {
    chosen.current = name;
    onChange(name);
    onPicked({ name, image: photo(hit.image), source: hit.source, productId: hit.source === "panel" ? 0 : Number(hit.id) || 0, variationId: Number(variant) || 0 });
    if (hit.price > 0) onPrice(hit.price);
    setHits([]);
  }

  const rows = hits.flatMap((hit) =>
    hit.options.length
      ? hit.options.map((o) => ({ key: `${hit.id}-${o.variantId || o.label}`, label: `${hit.name} - ${o.label}`, variant: o.variantId, hit }))
      : [{ key: hit.id, label: hit.name, variant: "", hit }],
  );

  return (
    <View style={{ gap: 6 }}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={(v) => {
          onChange(v);
          if (v !== chosen.current) onPicked(null);
        }}
        placeholder={placeholder ?? tr("নাম লিখুন, আপনার পণ্য দেখাবে", "Type to see your products")}
        placeholderTextColor={colors.placeholder}
        autoCorrect={false}
        style={styles.input}
      />
      {rows.length ? (
        <View style={styles.list}>
          {rows.slice(0, 10).map((row) => (
            <Pressable key={row.key} onPress={() => pick(row.label, row.hit, row.variant)} style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.card }]}>
              {row.hit.image ? <Image source={{ uri: photo(row.hit.image) }} style={styles.thumb} /> : <View style={[styles.thumb, { backgroundColor: colors.card }]} />}
              <Text style={styles.name}>{row.label}</Text>
              <View style={{ alignItems: "flex-end" }}>
                {row.hit.price > 0 ? <Text style={styles.price}>৳{bn(row.hit.price)}</Text> : null}
                {!row.hit.inStock ? <Text style={{ color: colors.red, fontSize: 12 }}>{tr("স্টক নেই", "Out of stock")}</Text> : null}
              </View>
            </Pressable>
          ))}
        </View>
      ) : null}
      {picked ? (
        <View style={styles.picked}>
          {picked.image ? <Image source={{ uri: picked.image }} style={[styles.thumb, { width: 52, height: 52 }]} /> : null}
          <Text style={{ flex: 1, color: colors.brand, fontSize: 13 }}>
            {picked.source === "panel"
              ? tr("আপনার পণ্য বাছা হয়েছে", "Your product is picked")
              : tr("ওয়েবসাইটের পণ্য বাছা হয়েছে, এই লিড থেকে WooCommerce অর্ডার বানানো যাবে", "Website product picked: this lead can become a WooCommerce order")}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

/** The cart line sent with an order when a website product was picked (priced at what was agreed). */
export function pickedItems(picked: PickedProduct | null, name: string, price: string) {
  if (!picked || picked.source === "panel" || !picked.productId || picked.name !== name) return undefined;
  return [{ productId: picked.productId, variationId: picked.variationId, qty: 1, name: picked.name, price: Number(price) || 0 }];
}

const styles = themed(() =>
  StyleSheet.create({
    label: { fontSize: 14, fontWeight: "700", color: colors.text },
    input: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: 14, paddingHorizontal: 14, minHeight: 50, fontSize: 16, color: colors.text },
    list: { borderWidth: 1, borderColor: colors.border, borderRadius: 14, backgroundColor: colors.bg, padding: 4 },
    row: { flexDirection: "row", alignItems: "center", gap: 10, padding: 8, borderRadius: 10 },
    thumb: { width: 44, height: 44, borderRadius: 8, backgroundColor: "#ffffff" },
    name: { flex: 1, color: colors.text, fontSize: 15 },
    price: { color: colors.brand, fontWeight: "700" },
    picked: { flexDirection: "row", alignItems: "center", gap: 10, padding: 8, borderRadius: 12, borderWidth: 1, borderColor: colors.brand },
  }),
);
