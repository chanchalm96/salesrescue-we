"use client";

import { useEffect, useRef, useState } from "react";
import { useI18n } from "@/components/dashboard/prefs";
import { darkField } from "@/components/dashboard/theme";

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

/**
 * The "product" box of the order forms: typing shows the shop's products with photo and price
 * (its website's when WooCommerce or Shopify is connected, else the ones kept in the panel).
 * Picking one fills the name and, through onPrice, the price. Typing freely still works.
 */
export function ProductPicker({
  id,
  label,
  value,
  onChange,
  onPrice,
  picked,
  onPicked,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (name: string) => void;
  onPrice: (price: number) => void;
  picked: PickedProduct | null;
  onPicked: (item: PickedProduct | null) => void;
}) {
  const { tr, count } = useI18n();
  const [hits, setHits] = useState<Hit[]>([]);
  const [source, setSource] = useState<string | null>(null);
  const [focus, setFocus] = useState(false);
  const chosen = useRef(picked?.name ?? "");

  useEffect(() => {
    const q = value.trim();
    if (q.length < 2 || q === chosen.current) {
      setHits([]);
      return;
    }
    let live = true;
    const timer = window.setTimeout(() => {
      void fetch(`/api/dashboard/site-products?q=${encodeURIComponent(q)}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (!live || !d) return;
          setSource(d.source ?? null);
          setHits(Array.isArray(d.products) ? d.products : []);
        })
        .catch(() => undefined);
    }, 350);
    return () => {
      live = false;
      window.clearTimeout(timer);
    };
  }, [value]);

  function pick(name: string, hit: Hit, variant: string) {
    chosen.current = name;
    onChange(name);
    onPicked({ name, image: hit.image, source: hit.source, productId: hit.source === "panel" ? 0 : Number(hit.id) || 0, variationId: Number(variant) || 0 });
    if (hit.price > 0) onPrice(hit.price);
    setHits([]);
  }

  const onSite = picked && picked.source !== "panel";
  return (
    <div className="relative grid content-start gap-1.5 text-sm font-medium text-white/80 sm:col-span-2">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        className={darkField}
        value={value}
        autoComplete="off"
        placeholder={source && source !== "panel" ? tr("নাম লিখুন, সাইটের পণ্য দেখাবে", "Type to see your site's products") : tr("নাম লিখুন, আপনার পণ্য দেখাবে", "Type to see your products")}
        onFocus={() => setFocus(true)}
        onBlur={() => window.setTimeout(() => setFocus(false), 150)}
        onChange={(event) => {
          onChange(event.target.value);
          if (event.target.value !== chosen.current) onPicked(null);
        }}
      />
      {picked ? (
        <span className="flex items-center gap-3 rounded-xl border border-[#10B981]/30 bg-[#10B981]/10 p-2 text-xs font-normal text-[#34D399]">
          {picked.image ? (
            // eslint-disable-next-line @next/next/no-img-element -- the shop's own product photo
            <img src={picked.image} alt="" className="h-14 w-14 flex-none rounded-lg bg-white object-cover" />
          ) : null}
          <span>
            {onSite
              ? tr("ওয়েবসাইটের পণ্য বাছা হয়েছে, এই লিড থেকে WooCommerce অর্ডার বানানো যাবে", "Website product picked: this lead can become a WooCommerce order")
              : tr("আপনার পণ্য বাছা হয়েছে", "Your product is picked")}
          </span>
        </span>
      ) : null}
      {focus && hits.length ? (
        <ul role="listbox" className="absolute left-0 right-0 top-full z-20 mt-1 max-h-72 overflow-auto rounded-2xl border border-white/10 bg-[#101614] p-1 shadow-2xl">
          {hits.flatMap((hit) =>
            (hit.options.length
              ? hit.options.map((o) => ({ key: `${hit.id}-${o.variantId || o.label}`, label: `${hit.name} - ${o.label}`, variant: o.variantId }))
              : [{ key: hit.id, label: hit.name, variant: "" }]
            ).map((row) => (
              <li key={row.key}>
                <button
                  type="button"
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => pick(row.label, hit, row.variant)}
                  className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left hover:bg-white/5"
                >
                  {hit.image ? (
                    // eslint-disable-next-line @next/next/no-img-element -- the shop's own product photo, shown small
                    <img src={hit.image} alt="" loading="lazy" className="h-12 w-12 flex-none rounded-lg bg-white object-cover" />
                  ) : (
                    <span className="h-12 w-12 flex-none rounded-lg bg-white/5" />
                  )}
                  <span className="min-w-0 flex-1 text-white [overflow-wrap:anywhere]">{row.label}</span>
                  {hit.price > 0 ? <span className="font-numeric text-[#34D399]">৳{count(hit.price)}</span> : null}
                  {!hit.inStock ? <span className="text-xs text-[#FCA5A5]">{tr("স্টক নেই", "Out of stock")}</span> : null}
                </button>
              </li>
            )),
          )}
        </ul>
      ) : null}
    </div>
  );
}

/** The cart line sent with an order when a website product was picked (priced at what was agreed). */
export function pickedItems(picked: PickedProduct | null, name: string, price: string) {
  if (!picked || picked.source === "panel" || !picked.productId || picked.name !== name) return undefined;
  return [{ productId: picked.productId, variationId: picked.variationId, qty: 1, name: picked.name, price: Number(price) || 0 }];
}
