"use client";

import { useEffect, useState } from "react";
import { Store as StoreIcon, Trash2 } from "lucide-react";
import { useI18n } from "@/components/dashboard/prefs";
import { darkField, panel } from "@/components/dashboard/theme";

type Shop = { id: string; name: string; current: boolean };
type ShopsPayload = { shops: Shop[]; canLink: boolean; isOwner: boolean };

async function call<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, { cache: "no-store", ...init, headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) } });
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) throw new Error(data.error || "আবার চেষ্টা করুন।");
  return data;
}

let cached: Promise<ShopsPayload> | null = null;
function loadShops(fresh = false): Promise<ShopsPayload> {
  if (!cached || fresh) cached = call<ShopsPayload>("/api/dashboard/shops").catch((e) => {
    cached = null;
    throw e;
  });
  return cached;
}

async function switchTo(id: string) {
  await call("/api/dashboard/shops/switch", { method: "POST", body: JSON.stringify({ storeId: id }) });
  // A full reload, so every tab starts fresh with the other shop's data.
  window.location.replace(`${window.location.origin}/dashboard`);
}

/** Shown only when the owner has more than one shop linked: pick one to open it. */
export function ShopSwitcher({ className = "" }: { className?: string }) {
  const { tr } = useI18n();
  const [shops, setShops] = useState<Shop[]>([]);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let live = true;
    loadShops().then((d) => live && setShops(d.shops)).catch(() => undefined);
    return () => {
      live = false;
    };
  }, []);
  if (shops.length < 2) return null;
  const current = shops.find((s) => s.current)?.id ?? "";
  return (
    <label className={`flex items-center gap-2 text-xs text-[#94A3B8] ${className}`}>
      <StoreIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span className="sr-only">{tr("দোকান বদলান", "Switch shop")}</span>
      <select
        className="min-h-9 w-full min-w-0 rounded-xl border border-white/10 bg-white/5 px-2 text-sm font-semibold text-white disabled:opacity-60"
        value={current}
        disabled={busy}
        onChange={(e) => {
          setBusy(true);
          void switchTo(e.target.value).catch(() => setBusy(false));
        }}
        aria-label={tr("দোকান বদলান", "Switch shop")}
      >
        {shops.map((s) => (
          <option key={s.id} value={s.id} className="bg-[#101614]">
            {s.name}
          </option>
        ))}
      </select>
    </label>
  );
}

/** Settings card: the owner's shops, link another with its own login, take one off the list. */
export function ShopsSection() {
  const { tr } = useI18n();
  const [data, setData] = useState<ShopsPayload | null>(null);
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let live = true;
    loadShops().then((d) => live && setData(d)).catch(() => undefined);
    return () => {
      live = false;
    };
  }, []);
  if (!data || !data.isOwner) return null;
  const many = data.shops.length > 1;

  async function link() {
    if (!email.trim() || !password) return setError(tr("অন্য দোকানের ইমেইল/মোবাইল নম্বর ও পাসওয়ার্ড দিন।", "Enter the other shop's email/mobile and password."));
    setBusy(true);
    setError("");
    try {
      const res = await call<{ shops: Shop[] }>("/api/dashboard/shops", { method: "POST", body: JSON.stringify({ email: email.trim(), password }) });
      setData((d) => (d ? { ...d, shops: res.shops } : d));
      void loadShops(true);
      setOpen(false);
      setEmail("");
      setPassword("");
      setNotice(tr("দোকান যোগ হয়েছে। দোকানের নামের তালিকা থেকে এক চাপে বদলাতে পারবেন।", "Shop added. Switch to it in one tap from the shop list."));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  async function remove(shop: Shop) {
    if (!window.confirm(tr(`"${shop.name}" তালিকা থেকে সরাবেন? দোকানটা নিজের লগইনে আগের মতোই চলবে।`, `Remove "${shop.name}" from the list? It keeps working with its own login.`))) return;
    try {
      const res = await call<{ shops: Shop[] }>(`/api/dashboard/shops?id=${shop.id}`, { method: "DELETE" });
      setData((d) => (d ? { ...d, shops: res.shops } : d));
      void loadShops(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  return (
    <section id="settings-shops" className={`${panel} scroll-mt-40 p-5 sm:p-6`}>
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#10B981]/15 text-[#34D399]">
          <StoreIcon className="h-5 w-5" aria-hidden="true" />
        </span>
        <div>
          <h2 className="text-lg font-semibold text-white">{tr("আমার দোকানগুলো", "My shops")}</h2>
          <p className="mt-1 text-sm leading-6 text-[#94A3B8]">
            {tr(
              "একাধিক পেজ বা দোকান থাকলে সব এক লগইনে রাখুন, এক চাপে বদলান। প্রতিটা দোকানের প্যাকেজ, লিড আর সেটিংস আলাদা থাকে।",
              "Have several pages or shops? Keep them under one login and switch in one tap. Each shop keeps its own plan, leads and settings.",
            )}
          </p>
        </div>
      </div>

      {many ? (
        <ul className="mt-4 grid gap-2">
          {data.shops.map((s) => (
            <li key={s.id} className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm">
              <span className="min-w-0 truncate font-semibold text-white">
                {s.name}
                {s.current ? <span className="ml-2 text-xs font-normal text-[#34D399]">{tr("(এখন খোলা)", "(open now)")}</span> : null}
              </span>
              <span className="flex shrink-0 items-center gap-1">
                {s.current ? null : (
                  <>
                    <button type="button" className="rounded-full border border-white/10 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/5" onClick={() => void switchTo(s.id)}>
                      {tr("খুলুন", "Open")}
                    </button>
                    <button type="button" className="rounded-full p-1.5 text-[#FCA5A5] hover:bg-[#EF4444]/10" onClick={() => void remove(s)} aria-label={tr("তালিকা থেকে সরান", "Remove from list")}>
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </>
                )}
              </span>
            </li>
          ))}
        </ul>
      ) : null}

      {data.canLink ? (
        open ? (
          <div className="mt-4 grid max-w-md gap-3">
            <p className="text-sm text-[#94A3B8]">{tr("যে দোকান যোগ করবেন, সেই দোকানের লগইন দিন:", "Enter the login of the shop to add:")}</p>
            <input className={darkField} placeholder={tr("ঐ দোকানের ইমেইল বা মোবাইল নম্বর", "That shop's email or mobile")} value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="off" />
            <input
              className={darkField}
              type="password"
              placeholder={tr("ঐ দোকানের পাসওয়ার্ড", "That shop's password")}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  void link();
                }
              }}
              autoComplete="new-password"
            />
            <div className="flex flex-wrap gap-2">
              <button type="button" disabled={busy} className="sr-on-fill rounded-full bg-[#10B981] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#059669] disabled:opacity-60" onClick={() => void link()}>
                {busy ? tr("যোগ হচ্ছে…", "Adding…") : tr("দোকান যোগ করুন", "Add shop")}
              </button>
              <button type="button" className="rounded-full border border-white/10 px-5 py-2.5 text-sm font-semibold text-white hover:bg-white/5" onClick={() => { setOpen(false); setError(""); }}>
                {tr("বাদ দিন", "Cancel")}
              </button>
            </div>
            <p className="text-xs text-[#94A3B8]">
              {tr("নতুন দোকান খুলতে চাইলে আগে লগআউট করে নতুন অ্যাকাউন্ট খুলুন (অন্য ইমেইল দিয়ে), তারপর এখানে যোগ করুন।", "For a brand-new shop, log out and sign up with another email first, then add it here.")}
            </p>
          </div>
        ) : (
          <button type="button" className="mt-4 rounded-full border border-white/10 px-5 py-2.5 text-sm font-semibold text-white hover:bg-white/5" onClick={() => { setOpen(true); setNotice(""); }}>
            {tr("আরেকটা দোকান যোগ করুন", "Add another shop")}
          </button>
        )
      ) : many ? null : (
        <p className="mt-4 text-sm text-[#94A3B8]">
          {tr("এই সুবিধা প্রো প্যাকেজে আছে।", "This comes with the Pro plan.")}{" "}
          <a className="font-semibold text-[#34D399] hover:underline" href="/dashboard?tab=billing">
            {tr("প্যাকেজ দেখুন", "See plans")}
          </a>
        </p>
      )}
      {notice ? <p role="status" className="mt-3 text-sm text-[#34D399]">{notice}</p> : null}
      {error ? <p role="alert" className="mt-3 text-sm text-[#FCA5A5]">{error}</p> : null}
    </section>
  );
}
