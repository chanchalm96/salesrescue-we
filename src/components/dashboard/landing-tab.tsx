"use client";

import { useI18n } from "@/components/dashboard/prefs";
import { darkField, panel, quietBtn } from "@/components/dashboard/theme";
import { api } from "@/lib/api-client";
import {
  LANDING_DESIGNS,
  imageUrl,
  isSample,
  sampleCount,
  type LandingContent,
  type LandingProduct,
  type LandingStory,
  type SectionKey,
} from "@/lib/landing/content";
import {
  ArrowLeft,
  Check,
  Copy,
  ExternalLink,
  Eye,
  ImagePlus,
  LayoutTemplate,
  Monitor,
  Plus,
  RefreshCw,
  Search,
  Smartphone,
  Trash2,
  X,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";

type Stats = { design: string; views: number; orders: number; sales: number }[];
type Page = {
  id: string;
  slug: string;
  design: string;
  designB: string | null;
  content: LandingContent;
  published: boolean;
  updatedAt: string;
  stats?: Stats;
};
type Domain = { domain: string; pageId: string | null; status: "waiting" | "requested" | "active"; note: string | null; checkedAt: string | null; record: { type: string; name: string; value: string }; records?: { type: string; name: string; value: string }[] };
type ListPayload = {
  storeSlug: string;
  logoUrl: string | null;
  pages: Page[];
  stock: { id: string; name: string; available: number }[];
  site: "woo" | "shopify" | null;
  domain: Domain | null;
  /** The plan includes the own-domain feature (Growth, Pro, trial). */
  domainAllowed?: boolean;
};

type SiteProduct = { id: string; name: string; price: number; oldPrice: number; imageUrl: string; options: { label: string; variantId: string }[]; inStock: boolean };

const primaryBtn =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-[#10B981] px-5 text-sm font-semibold text-white transition hover:bg-[#059669] disabled:opacity-50 sr-on-fill";
const label = "mb-1.5 block text-sm font-semibold text-white/80";
const hint = "mt-1 text-xs text-white/60";

function pageLink(storeSlug: string, slug: string, domain?: Domain | null) {
  if (domain?.status === "active") return `https://${domain.domain}/${encodeURIComponent(slug)}`;
  return `${typeof window === "undefined" ? "" : window.location.origin}/p/${storeSlug}/${encodeURIComponent(slug)}`;
}

/** Shrinks a photo in the browser (longest side 1400px, JPEG) before upload, so pages stay fast on phones. */
async function shrink(file: File, max = 1400): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = () => reject(new Error("ছবিটা খোলা যায়নি।"));
      i.src = url;
    });
    const scale = Math.min(1, max / Math.max(img.width, img.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(img.width * scale);
    canvas.height = Math.round(img.height * scale);
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("ছবিটা খোলা যায়নি।");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    let quality = 0.84;
    let data = canvas.toDataURL("image/jpeg", quality);
    while (data.length > 560_000 && quality > 0.45) {
      quality -= 0.1;
      data = canvas.toDataURL("image/jpeg", quality);
    }
    return data;
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function uploadImage(file: File): Promise<string> {
  const image = await shrink(file);
  const result = await api<{ id: string }>("/api/dashboard/landing/images", { method: "POST", body: JSON.stringify({ image }) });
  return result.id;
}

export function LandingTab() {
  const { tr } = useI18n();
  const [data, setData] = useState<ListPayload | null>(null);
  const [error, setError] = useState("");
  const [mode, setMode] = useState<{ kind: "list" } | { kind: "new" } | { kind: "edit"; id: string }>({ kind: "list" });

  const load = useCallback(async () => {
    try {
      setData(await api<ListPayload>("/api/dashboard/landing"));
      setError("");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "লোড করা যায়নি।");
    }
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    api<ListPayload>("/api/dashboard/landing", { signal: controller.signal })
      .then(setData)
      .catch((caught: unknown) => {
        if (!controller.signal.aborted) setError(caught instanceof Error ? caught.message : "লোড করা যায়নি।");
      });
    return () => controller.abort();
  }, []);

  if (!data) {
    return <div className={`${panel} p-6 text-white/60`}>{error || tr("লোড হচ্ছে…", "Loading…")}</div>;
  }
  if (mode.kind === "new") {
    return (
      <NewPage
        onCancel={() => setMode({ kind: "list" })}
        onCreated={async (page) => {
          await load();
          setMode({ kind: "edit", id: page.id });
        }}
      />
    );
  }
  if (mode.kind === "edit") {
    const page = data.pages.find((p) => p.id === mode.id);
    if (page) {
      return (
        <Editor
          key={page.id}
          initial={page}
          storeSlug={data.storeSlug}
          stock={data.stock}
          site={data.site}
          onBack={async () => {
            await load();
            setMode({ kind: "list" });
          }}
        />
      );
    }
  }
  return <PageList data={data} onNew={() => setMode({ kind: "new" })} onEdit={(id) => setMode({ kind: "edit", id })} onChanged={load} />;
}

// ---------------- list ----------------

function rate(views: number, orders: number) {
  return views > 0 ? Math.round((orders / views) * 1000) / 10 : 0;
}

function PageList({ data, onNew, onEdit, onChanged }: { data: ListPayload; onNew: () => void; onEdit: (id: string) => void; onChanged: () => void }) {
  const { tr, count, taka, digits } = useI18n();
  const [copied, setCopied] = useState("");
  const [busy, setBusy] = useState("");

  async function act(id: string, run: () => Promise<unknown>) {
    setBusy(id);
    try {
      await run();
      onChanged();
    } catch (caught) {
      alert(caught instanceof Error ? caught.message : "হয়নি।");
    } finally {
      setBusy("");
    }
  }

  return (
    <div className="space-y-4">
      <div className={`${panel} flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between`}>
        <div>
          <h2 className="text-lg font-bold text-white">{tr("পণ্যের ল্যান্ডিং পেজ", "Product landing pages")}</h2>
          <p className="mt-1 text-sm text-white/60">
            {tr(
              "রেডি ডিজাইন বেছে নিন, নিজের ছবি আর লেখা দিন। অর্ডার সরাসরি লিড তালিকায় আসবে — ঝুঁকি চেক, অসম্পূর্ণ অর্ডারের SMS সব চলবে।",
              "Pick a ready design, add your photos and text. Orders land in your leads with risk checks and recovery SMS.",
            )}
          </p>
        </div>
        <button type="button" className={primaryBtn} onClick={onNew}>
          <Plus className="h-4 w-4" aria-hidden /> {tr("নতুন পেজ বানান", "New page")}
        </button>
      </div>

      {!data.pages.length ? (
        <div className={`${panel} flex flex-col items-center gap-3 p-10 text-center`}>
          <LayoutTemplate className="h-10 w-10 text-[#10B981]" aria-hidden />
          <p className="max-w-md text-white/70">{tr("এখনো কোনো পেজ নেই। ২ মিনিটে প্রথম পেজটা বানিয়ে ফেলুন, তারপর লিংকটা ফেসবুক বিজ্ঞাপনে দিন।", "No pages yet. Make your first one in two minutes, then use the link in your Facebook ads.")}</p>
        </div>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-2">
        {data.pages.map((p) => {
          const link = pageLink(data.storeSlug, p.slug, data.domain);
          const stats = p.stats ?? [];
          const totals = stats.reduce((a, s) => ({ views: a.views + s.views, orders: a.orders + s.orders, sales: a.sales + s.sales }), { views: 0, orders: 0, sales: 0 });
          const designName = (id: string) => tr(...(LANDING_DESIGNS.find((d) => d.id === id)?.name ?? ["", ""]));
          return (
            <div key={p.id} className={`${panel} p-5`}>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate text-base font-bold text-white">{p.content.products[0]?.name || p.content.headline || p.slug}</p>
                  <p className="mt-0.5 text-xs text-white/60">
                    {tr("ডিজাইন", "Design")}: {designName(p.design)}
                    {p.designB ? ` + ${designName(p.designB)} (${tr("তুলনা চলছে", "split test")})` : ""}
                  </p>
                </div>
                <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${p.published ? "bg-[#10B981]/15 text-[#34D399]" : "bg-white/10 text-white/60"}`}>
                  {p.published ? tr("চালু", "Live") : tr("বন্ধ", "Off")}
                </span>
              </div>
              <div className="mt-4 grid grid-cols-3 gap-2 text-center">
                {[
                  [tr("ভিজিট", "Visits"), count(totals.views)],
                  [tr("অর্ডার", "Orders"), count(totals.orders)],
                  [tr("অর্ডার হার", "Order rate"), `${digits(String(rate(totals.views, totals.orders)))}%`],
                ].map(([k, v]) => (
                  <div key={k} className="rounded-xl bg-white/[0.04] px-2 py-2.5">
                    <p className="text-lg font-bold text-white">{v}</p>
                    <p className="text-[11px] text-white/60">{k}</p>
                  </div>
                ))}
              </div>
              {p.designB && stats.length ? (
                <div className="mt-3 space-y-1 rounded-xl border border-white/[0.06] p-3 text-xs text-white/70">
                  {[p.design, p.designB].map((d) => {
                    const s = stats.find((x) => x.design === d) ?? { views: 0, orders: 0, sales: 0 };
                    return (
                      <div key={d} className="flex justify-between gap-2">
                        <span>{designName(d)}</span>
                        <span>
                          {count(s.views)} {tr("ভিজিট", "visits")} · {count(s.orders)} {tr("অর্ডার", "orders")} · {digits(String(rate(s.views, s.orders)))}%
                        </span>
                      </div>
                    );
                  })}
                </div>
              ) : null}
              <p className="mt-2 text-[11px] text-white/35">
                {tr("গত ৩০ দিন", "Last 30 days")} · {tr("বিক্রি", "Sales")} {taka(totals.sales)}
              </p>
              <div className="mt-4 flex items-center gap-2 rounded-xl bg-white/5 px-3 py-2">
                <span className="min-w-0 flex-1 truncate text-xs text-white/60">{link}</span>
                <button
                  type="button"
                  className="shrink-0 text-xs font-semibold text-[#34D399]"
                  onClick={() => {
                    void navigator.clipboard?.writeText(link);
                    setCopied(p.id);
                    setTimeout(() => setCopied(""), 1500);
                  }}
                >
                  {copied === p.id ? tr("কপি হয়েছে", "Copied") : tr("লিংক কপি", "Copy link")}
                </button>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <button type="button" className={primaryBtn} onClick={() => onEdit(p.id)}>
                  {tr("এডিট", "Edit")}
                </button>
                <a className={quietBtn} href={`${pageLink(data.storeSlug, p.slug)}?preview=1`} target="_blank" rel="noopener noreferrer">
                  <Eye className="mr-1.5 h-4 w-4" aria-hidden /> {tr("দেখুন", "View")}
                </a>
                <button type="button" className={quietBtn} disabled={busy === p.id} onClick={() => act(p.id, () => api(`/api/dashboard/landing/${p.id}`, { method: "POST" }))}>
                  <Copy className="mr-1.5 h-4 w-4" aria-hidden /> {tr("কপি বানান", "Duplicate")}
                </button>
                <button
                  type="button"
                  className={`${quietBtn} text-[#FCA5A5]`}
                  disabled={busy === p.id}
                  onClick={() => {
                    if (confirm(tr("পেজটা মুছে ফেলবেন? লিংকটা আর কাজ করবে না।", "Delete this page? Its link will stop working."))) {
                      void act(p.id, () => api(`/api/dashboard/landing/${p.id}`, { method: "DELETE" }));
                    }
                  }}
                >
                  <Trash2 className="h-4 w-4" aria-label={tr("মুছুন", "Delete")} />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {data.pages.length && (data.domainAllowed !== false || data.domain) ? <DomainCard pages={data.pages} initial={data.domain} onChanged={onChanged} /> : null}
      {data.pages.length && data.domainAllowed === false && !data.domain ? (
        <div className={`${panel} flex flex-wrap items-center justify-between gap-3 p-5`}>
          <div>
            <h3 className="text-base font-bold text-white">{tr("নিজের ডোমেইনে পেজ চালান", "Use your own domain")}</h3>
            <p className="mt-1 text-sm text-white/60">
              {tr("order.myshop.com-এর মতো নিজের ঠিকানায় পেজ চালানো গ্রোথ আর প্রো প্যাকেজে আছে।", "Running pages on your own address, like order.myshop.com, is part of the Growth and Pro plans.")}
            </p>
          </div>
          <a href="/dashboard?tab=billing" className={primaryBtn}>
            {tr("প্যাকেজ দেখুন", "See plans")}
          </a>
        </div>
      ) : null}
    </div>
  );
}

function DomainCard({ pages, initial, onChanged }: { pages: Page[]; initial: Domain | null; onChanged: () => void }) {
  const { tr } = useI18n();
  const [domain, setDomain] = useState<Domain | null>(initial);
  const [text, setText] = useState(initial?.domain ?? "");
  const [home, setHome] = useState(initial?.pageId ?? pages.find((p) => p.published)?.id ?? pages[0]?.id ?? "");
  const [editing, setEditing] = useState(!initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState("");
  const live = pages.filter((p) => p.published);
  const records = domain ? (domain.records ?? [domain.record]) : [];
  const pageName = (p: Page) => p.content.products[0]?.name || p.content.headline || p.slug;

  async function run(method: "PUT" | "POST" | "DELETE", body?: unknown) {
    setBusy(true);
    setError("");
    try {
      const result = await api<{ domain?: Domain }>("/api/dashboard/landing/domain", { method, body: body ? JSON.stringify(body) : undefined });
      setDomain(result.domain ?? null);
      if (method === "DELETE") setText("");
      setEditing(method === "DELETE");
      onChanged();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : tr("হয়নি।", "Failed."));
    } finally {
      setBusy(false);
    }
  }

  function copy(value: string, key: string) {
    void navigator.clipboard?.writeText(value);
    setCopied(key);
    setTimeout(() => setCopied(""), 1500);
  }

  const chip =
    domain?.status === "active"
      ? ["bg-[#10B981]/15 text-[#34D399]", tr("চালু", "Live")]
      : domain?.status === "requested"
        ? ["bg-[#F59E0B]/15 text-[#FBBF24]", tr("জোড়া হচ্ছে", "Connecting")]
        : ["bg-white/10 text-white/60", tr("DNS-এর অপেক্ষায়", "Waiting for DNS")];

  return (
    <div className={`${panel} p-5`}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-base font-bold text-white">{tr("নিজের ডোমেইনে পেজ চালান", "Use your own domain")}</h3>
          <p className="mt-1 text-sm text-white/60">
            {tr("যেমন order.myshop.com — ক্রেতারা ঠিকানায় আপনার দোকানের নামই দেখবেন।", "Like order.myshop.com — buyers see your shop's name in the address.")}
          </p>
        </div>
        {domain && !editing ? <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${chip[0]}`}>{chip[1]}</span> : null}
      </div>

      {editing ? (
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <div>
            <label className={label} htmlFor="lp-domain">{tr("ডোমেইন", "Domain")}</label>
            <input id="lp-domain" className={darkField} value={text} onChange={(e) => setText(e.target.value)} placeholder="order.myshop.com" autoCapitalize="none" spellCheck={false} />
            <p className={hint}>{tr("পুরো ডোমেইনও দিতে পারেন (myshop.com), তবে তখন সেখানে আর অন্য সাইট চলবে না।", "A whole domain (myshop.com) works too, but then nothing else can run on it.")}</p>
          </div>
          <div>
            <label className={label} htmlFor="lp-home">{tr("ডোমেইন খুললে কোন পেজ দেখাবে", "Page shown on the domain")}</label>
            <select id="lp-home" className={darkField} value={home} onChange={(e) => setHome(e.target.value)}>
              {pages.map((p) => (
                <option key={p.id} value={p.id}>
                  {pageName(p)}
                  {p.published ? "" : ` (${tr("বন্ধ", "off")})`}
                </option>
              ))}
            </select>
            <p className={hint}>{tr("অন্য পেজগুলো ডোমেইন/পেজের-লিংক ঠিকানায় খুলবে।", "Other pages open at domain/page-link.")}</p>
          </div>
          <div className="flex flex-wrap gap-2 sm:col-span-2">
            <button type="button" className={primaryBtn} disabled={busy || !text.trim()} onClick={() => run("PUT", { domain: text, pageId: home })}>
              {tr("সেভ করুন", "Save")}
            </button>
            {domain ? (
              <button type="button" className={quietBtn} onClick={() => { setEditing(false); setText(domain.domain); }}>
                {tr("বাতিল", "Cancel")}
              </button>
            ) : null}
          </div>
        </div>
      ) : domain ? (
        <div className="mt-4 space-y-3">
          {domain.status === "active" ? (
            <a href={`https://${domain.domain}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#34D399]">
              https://{domain.domain} <ExternalLink className="h-3.5 w-3.5" aria-hidden />
            </a>
          ) : domain.status === "requested" ? (
            <p className="rounded-xl bg-[#F59E0B]/10 p-3 text-sm text-[#FDE68A]">
              {tr(
                "আপনার ডোমেইন ঠিকমতো আমাদের দিকে এসেছে। আমরা এটা জুড়ে দিচ্ছি, সাধারণত কয়েক ঘণ্টার মধ্যে হয়ে যায়। পরে \"চেক করুন\" চাপলে চালু দেখাবে।",
                "Your domain points to us. We are connecting it, usually within a few hours. Press Check later to see it live.",
              )}
            </p>
          ) : (
            <>
              <p className="text-sm text-white/70">
                <b className="text-white">{domain.domain}</b> —{" "}
                {records.length > 1
                  ? tr(
                      "ডোমেইন যেখান থেকে কিনেছেন (যেমন Namecheap, GoDaddy, Hostinger) সেখানে DNS সেটিংসে এই দুটো রেকর্ড যোগ করুন। দুটো বসানোর পর \"চেক করুন\" চাপুন, তাহলে www দিয়েও তালাসহ খুলবে:",
                      "Add both of these records in your domain's DNS settings (where you bought it, e.g. Namecheap, GoDaddy). Press Check after adding both, so www also opens with the lock:",
                    )
                  : tr("ডোমেইন যেখান থেকে কিনেছেন (যেমন Namecheap, GoDaddy, Hostinger) সেখানে DNS সেটিংসে এই রেকর্ডটা যোগ করুন:", "Add this record in your domain's DNS settings (where you bought it, e.g. Namecheap, GoDaddy):")}
              </p>
              {records.map((record, i) => (
                <div key={record.name} className="space-y-1.5">
                  {records.length > 1 ? <p className="text-xs font-semibold text-white/60">{tr(`রেকর্ড ${i === 0 ? "১" : "২"}`, `Record ${i + 1}`)}</p> : null}
                  <div className="grid gap-2 text-sm sm:grid-cols-3">
                    {[
                      [tr("ধরন (Type)", "Type"), record.type],
                      [tr("নাম (Name/Host)", "Name"), record.name],
                      [tr("মান (Value)", "Value"), record.value],
                    ].map(([k, v]) => (
                      <button key={k} type="button" onClick={() => copy(v, `${i}:${k}`)} className="rounded-xl bg-white/[0.05] px-3 py-2.5 text-left">
                        <span className="block text-[11px] text-white/50">{k}</span>
                        <span className="block font-mono font-semibold text-white">{v}</span>
                        <span className="block text-[10px] text-[#34D399]">{copied === `${i}:${k}` ? tr("কপি হয়েছে", "Copied") : tr("চাপলে কপি", "Tap to copy")}</span>
                      </button>
                    ))}
                  </div>
                </div>
              ))}
              <p className={hint}>
                {tr(
                  "ঐ নামে আগে থেকে অন্য A, ALIAS বা CNAME রেকর্ড থাকলে সেটা মুছে দিন (MX/TXT রাখুন, ওগুলো ইমেইলের)। কিছু জায়গায় @ এর বদলে নামের ঘর খালি রাখতে হয়। Cloudflare হলে কমলা মেঘ (Proxy) বন্ধ রাখুন। যোগ করার পর চালু হতে ৫ মিনিট থেকে কয়েক ঘণ্টা লাগতে পারে।",
                  "Remove any other A, ALIAS or CNAME record with that name (keep MX/TXT, they are for email). Some providers want the name left empty instead of @. On Cloudflare, turn the orange cloud (proxy) off. It can take 5 minutes to a few hours.",
                )}
              </p>
              {domain.note === "dns" && domain.checkedAt ? (
                <p className="rounded-xl bg-white/[0.05] p-3 text-sm text-white/70">
                  {tr("এখনো আমাদের দিকে আসেনি। রেকর্ডটা ঠিকমতো বসিয়েছেন কিনা দেখে কিছুক্ষণ পর আবার চেক করুন।", "Not pointing to us yet. Check the record, then try again in a while.")}
                </p>
              ) : null}
            </>
          )}
          {!live.length ? <p className="text-sm text-[#FCA5A5]">{tr("ডোমেইনে দেখানোর জন্য অন্তত একটা পেজ চালু করুন।", "Turn at least one page on to show it on the domain.")}</p> : null}
          <div className="flex flex-wrap gap-2">
            {domain.status !== "active" ? (
              <button type="button" className={primaryBtn} disabled={busy} onClick={() => run("POST")}>
                <RefreshCw className={`h-4 w-4 ${busy ? "animate-spin" : ""}`} aria-hidden /> {tr("চেক করুন", "Check")}
              </button>
            ) : null}
            <button type="button" className={quietBtn} onClick={() => setEditing(true)}>
              {tr("বদলান", "Change")}
            </button>
            <button
              type="button"
              className={`${quietBtn} text-[#FCA5A5]`}
              disabled={busy}
              onClick={() => {
                if (confirm(tr("ডোমেইনটা সরিয়ে দেবেন? পেজগুলো আগের SalesRescue লিংকে চলতে থাকবে।", "Remove the domain? Pages keep working on the SalesRescue link."))) void run("DELETE");
              }}
            >
              {tr("সরান", "Remove")}
            </button>
          </div>
        </div>
      ) : null}
      {error ? <p className="mt-3 text-sm text-[#FCA5A5]">{error}</p> : null}
    </div>
  );
}

// ---------------- new page ----------------

function DesignCard({ id, selected, onPick }: { id: string; selected: boolean; onPick: () => void }) {
  const { tr } = useI18n();
  const d = LANDING_DESIGNS.find((x) => x.id === id);
  if (!d) return null;
  return (
    <div className={`overflow-hidden rounded-2xl border transition ${selected ? "border-[#10B981] ring-2 ring-[#10B981]/40" : "border-white/10"}`}>
    <button type="button" onClick={onPick} className="block w-full text-left">
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-white/5">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`/landing-designs/${d.id}.jpg`} alt="" className="h-full w-full object-cover object-top" loading="lazy" />
        {selected ? (
          <span className="absolute right-2 top-2 grid h-7 w-7 place-items-center rounded-full bg-[#10B981] text-white">
            <Check className="h-4 w-4" aria-hidden />
          </span>
        ) : null}
      </div>
      <div className="flex items-center gap-2 p-3">
        <span className="h-4 w-4 rounded-full" style={{ background: d.primary }} aria-hidden />
        <span className="h-4 w-4 rounded-full" style={{ background: d.accent }} aria-hidden />
        <span className="min-w-0">
          <span className="block font-bold text-white">{tr(...d.name)}</span>
          <span className="block truncate text-xs text-white/60">{tr(...d.category)}</span>
        </span>
      </div>
    </button>
      <div className="flex gap-2 px-3 pb-3">
        <a
          href={`/landing-demo/${d.id}`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-3 text-sm font-semibold text-white hover:bg-white/10"
        >
          <Eye className="h-4 w-4" aria-hidden /> {tr("পুরো ডেমো দেখুন", "See full demo")}
        </a>
        {!selected ? (
          <button type="button" onClick={onPick} className="inline-flex min-h-10 items-center justify-center rounded-full bg-[#10B981] px-4 text-sm font-semibold text-white">
            {tr("এটা নেব", "Use this")}
          </button>
        ) : null}
      </div>
    </div>
  );
}

function NewPage({ onCancel, onCreated }: { onCancel: () => void; onCreated: (page: Page) => void }) {
  const { tr } = useI18n();
  const [design, setDesign] = useState("");
  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const [oldPrice, setOldPrice] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function create() {
    setBusy(true);
    setError("");
    try {
      const result = await api<{ page: Page }>("/api/dashboard/landing", {
        method: "POST",
        body: JSON.stringify({ design, productName: name, price: toNum(price), oldPrice: toNum(oldPrice) }),
      });
      onCreated(result.page);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "হয়নি।");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <button type="button" className={quietBtn} onClick={onCancel}>
        <ArrowLeft className="mr-1.5 h-4 w-4" aria-hidden /> {tr("ফিরে যান", "Back")}
      </button>
      <div className={`${panel} p-5`}>
        <h2 className="text-lg font-bold text-white">১. {tr("ডিজাইন বেছে নিন", "Pick a design")}</h2>
        <p className="mt-1 text-sm text-white/60">{tr("পরে যেকোনো সময় বদলানো যাবে, লেখা আর ছবি থেকে যাবে।", "You can switch later; your text and photos stay.")}</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {LANDING_DESIGNS.map((d) => (
            <DesignCard key={d.id} id={d.id} selected={design === d.id} onPick={() => setDesign(d.id)} />
          ))}
        </div>
      </div>
      {design ? (
        <div className={`${panel} p-5`}>
          <h2 className="text-lg font-bold text-white">২. {tr("পণ্যের নাম আর দাম", "Product name and price")}</h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-[2fr_1fr_1fr]">
            <label>
              <span className={label}>{tr("পণ্যের নাম", "Product name")}</span>
              <input className={darkField} value={name} onChange={(e) => setName(e.target.value)} placeholder="যেমন: সুন্দরবনের মধু ১ কেজি" />
            </label>
            <label>
              <span className={label}>{tr("দাম (৳)", "Price (৳)")}</span>
              <input className={darkField} inputMode="numeric" value={price} onChange={(e) => setPrice(e.target.value)} placeholder="৯৫০" />
            </label>
            <label>
              <span className={label}>{tr("আগের দাম (না দিলেও চলবে)", "Old price (optional)")}</span>
              <input className={darkField} inputMode="numeric" value={oldPrice} onChange={(e) => setOldPrice(e.target.value)} placeholder="১২০০" />
            </label>
          </div>
          <p className="mt-3 rounded-xl border border-[#10B981]/30 bg-[#10B981]/10 px-3 py-2.5 text-sm text-[#34D399]">
            {tr(
              "“পেজ বানান” চাপলেই এডিটর খুলবে। সেখানে লোগো, শিরোনাম, লেখা, ছবি, রঙ, দাম — সব নিজের মতো বদলাতে পারবেন। শুরুর লেখা আর নমুনা ছবি আমরা বসিয়ে দিচ্ছি।",
              "Press “Create page” to open the editor, where you can change the logo, headline, text, photos, colours and price. We fill in starter text and sample photos.",
            )}
          </p>
          {error ? <p className="mt-3 text-sm text-[#FCA5A5]">{error}</p> : null}
          <button type="button" className={`${primaryBtn} mt-4`} disabled={busy || !name.trim() || toNum(price) <= 0} onClick={create}>
            {busy ? tr("বানানো হচ্ছে…", "Creating…") : tr("পেজ বানান", "Create page")}
          </button>
        </div>
      ) : null}
    </div>
  );
}

function toNum(text: string): number {
  return Number(text.replace(/[০-৯]/g, (d) => String("০১২৩৪৫৬৭৮৯".indexOf(d))).replace(/[^\d.]/g, "")) || 0;
}

// ---------------- editor ----------------

function Section({ title, children, open = false, toggle }: { title: string; children: ReactNode; open?: boolean; toggle?: { on: boolean; set: (v: boolean) => void } }) {
  return (
    <details className={`${panel} group`} open={open}>
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-4">
        <span className="font-bold text-white">{title}</span>
        <span className="flex items-center gap-3">
          {toggle ? (
            <span
              role="switch"
              aria-checked={toggle.on}
              tabIndex={0}
              onClick={(e) => {
                e.preventDefault();
                toggle.set(!toggle.on);
              }}
              onKeyDown={(e) => {
                if (e.key === " " || e.key === "Enter") {
                  e.preventDefault();
                  toggle.set(!toggle.on);
                }
              }}
              className={`relative h-6 w-11 rounded-full transition ${toggle.on ? "bg-[#10B981]" : "bg-white/10"}`}
            >
              <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition ${toggle.on ? "left-[22px]" : "left-0.5"}`} />
            </span>
          ) : null}
          <span className="text-white/40 transition group-open:rotate-180" aria-hidden>
            ▾
          </span>
        </span>
      </summary>
      <div className="space-y-4 border-t border-white/[0.06] p-4">{children}</div>
    </details>
  );
}

function Field({ title, value, onChange, placeholder, area, help, numeric }: { title: string; value: string | number; onChange: (v: string) => void; placeholder?: string; area?: boolean; help?: string; numeric?: boolean }) {
  return (
    <label className="block">
      <span className={label}>{title}</span>
      {area ? (
        <textarea className={`${darkField} min-h-[84px] py-2.5`} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} />
      ) : (
        <input className={darkField} value={value} inputMode={numeric ? "numeric" : undefined} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} />
      )}
      {help ? <span className={hint}>{help}</span> : null}
    </label>
  );
}

function SampleTag() {
  return <span className="absolute inset-x-0 bottom-0 rounded-b-lg bg-[#F59E0B] py-0.5 text-center text-[10px] font-bold text-black">নমুনা</span>;
}

/** Photo + heading + text blocks (shown side by side on the page). */
function StoryList({ value, onChange }: { value: LandingStory[]; onChange: (v: LandingStory[]) => void }) {
  const { tr } = useI18n();
  const patch = (i: number, p: Partial<LandingStory>) => onChange(value.map((x, j) => (j === i ? { ...x, ...p } : x)));
  return (
    <div className="space-y-3">
      {value.map((st, i) => (
        <div key={i} className="relative grid gap-3 rounded-xl border border-white/[0.08] p-3 pr-9 sm:grid-cols-[auto_1fr]">
          <ImageField title={tr("ছবি", "Photo")} value={st.image} onChange={(v) => patch(i, { image: v })} />
          <div className="space-y-2">
            <input className={darkField} value={st.title} placeholder={tr("ছোট শিরোনাম", "Heading")} onChange={(e) => patch(i, { title: e.target.value })} />
            <textarea className={`${darkField} min-h-[80px] py-2`} value={st.text} placeholder={tr("২-৩ লাইনে লিখুন", "Two or three lines")} onChange={(e) => patch(i, { text: e.target.value })} />
          </div>
          <button type="button" aria-label={tr("মুছুন", "Remove")} className="absolute right-2 top-2 text-white/40 hover:text-white" onClick={() => onChange(value.filter((_, j) => j !== i))}>
            <X className="h-4 w-4" />
          </button>
        </div>
      ))}
      {value.length < 6 ? (
        <button type="button" className="text-sm font-semibold text-[#34D399]" onClick={() => onChange([...value, { title: "", text: "", image: "" }])}>
          + {tr("আরেকটা যোগ করুন", "Add one")}
        </button>
      ) : null}
    </div>
  );
}

const BLANK_PRODUCT: LandingProduct = {
  id: "",
  name: "",
  price: 0,
  oldPrice: 0,
  image: "",
  options: [],
  stockProductId: "",
  siteSource: "",
  siteProductId: "",
  siteVariants: {},
};

/** Search the shop's WooCommerce products and put one on the page (name, price, photo, sizes). */
function SitePicker({ siteName, onPick }: { siteName: string; onPick: (product: SiteProduct, image: string) => void }) {
  const { tr, digits } = useI18n();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [items, setItems] = useState<SiteProduct[] | null>(null);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");

  async function search(text: string) {
    setBusy("search");
    setError("");
    try {
      const result = await api<{ products: SiteProduct[] }>(`/api/dashboard/landing/site-products?q=${encodeURIComponent(text)}`);
      setItems(result.products);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "পণ্যের তালিকা আনা গেল না।");
    } finally {
      setBusy("");
    }
  }

  async function take(product: SiteProduct) {
    setBusy(product.id);
    setError("");
    try {
      const result = await api<{ product: SiteProduct & { image: string } }>("/api/dashboard/landing/site-products", {
        method: "POST",
        body: JSON.stringify({ id: product.id }),
      });
      onPick(result.product, result.product.image);
      setOpen(false);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "পণ্যটা আনা গেল না।");
    } finally {
      setBusy("");
    }
  }

  if (!open) {
    return (
      <button
        type="button"
        className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-[#10B981]/40 bg-[#10B981]/10 px-4 text-sm font-semibold text-[#34D399]"
        onClick={() => {
          setOpen(true);
          if (!items) void search("");
        }}
      >
        <Plus className="h-4 w-4" aria-hidden /> {tr(`আপনার ${siteName} সাইট থেকে পণ্য নিন`, `Take a product from your ${siteName} site`)}
      </button>
    );
  }
  return (
    <div className="space-y-3 rounded-xl border border-[#10B981]/30 p-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-semibold text-white">{tr(`${siteName}-এর পণ্য`, `${siteName} products`)}</p>
        <button type="button" className="text-white/60" onClick={() => setOpen(false)} aria-label={tr("বন্ধ করুন", "Close")}>
          <X className="h-4 w-4" aria-hidden />
        </button>
      </div>
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          void search(q);
        }}
      >
        <input className={darkField} value={q} onChange={(e) => setQ(e.target.value)} placeholder={tr("পণ্যের নাম লিখে খুঁজুন", "Search by product name")} />
        <button type="submit" className={quietBtn} disabled={busy === "search"}>
          <Search className="h-4 w-4" aria-hidden />
        </button>
      </form>
      {error ? <p className="text-sm text-[#FCA5A5]">{error}</p> : null}
      {busy === "search" ? <p className={hint}>{tr("খোঁজা হচ্ছে…", "Searching…")}</p> : null}
      {items && !items.length && busy !== "search" ? <p className={hint}>{tr("কোনো পণ্য পাওয়া যায়নি। শুধু প্রকাশ (publish) করা পণ্য দেখায়।", "No products found. Only published products show.")}</p> : null}
      <div className="max-h-96 space-y-2 overflow-y-auto">
        {(items ?? []).map((item) => (
          <div key={item.id} className="flex items-center gap-3 rounded-xl border border-white/[0.08] p-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {item.imageUrl ? <img src={item.imageUrl} alt="" className="h-12 w-12 shrink-0 rounded-lg object-cover" loading="lazy" /> : <span className="h-12 w-12 shrink-0 rounded-lg bg-white/5" />}
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold text-white">{item.name}</span>
              <span className="block text-xs text-white/60">
                ৳{digits(String(item.price))}
                {item.options.length ? ` · ${tr(`${digits(String(item.options.length))}টা সাইজ/রং`, `${item.options.length} options`)}` : ""}
                {!item.inStock ? ` · ${tr("স্টকে নেই", "out of stock")}` : ""}
              </span>
            </span>
            <button type="button" className="inline-flex min-h-10 items-center rounded-full bg-[#10B981] px-4 text-sm font-semibold text-white disabled:opacity-60" disabled={Boolean(busy)} onClick={() => void take(item)}>
              {busy === item.id ? "…" : tr("নিন", "Take")}
            </button>
          </div>
        ))}
      </div>
      <p className={hint}>
        {tr(
          `নাম, দাম, ছবি আর সাইজ/রং নিজে থেকে বসবে, পরে বদলাতে পারবেন। ক্রেতা অর্ডার দিলে সেটা আপনার ${siteName}-এ অর্ডার হয়ে যাবে, স্টকও কমবে।`,
          `Name, price, photo and options fill in by themselves; you can change them. Orders become ${siteName} orders and stock goes down.`,
        )}
      </p>
    </div>
  );
}

export function ImageField({ title, value, onChange, help }: { title: string; value: string; onChange: (id: string) => void; help?: string }) {
  const { tr } = useI18n();
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  return (
    <div>
      <span className={label}>{title}</span>
      <div className="flex items-center gap-3">
        {value ? (
          <span className="relative">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={imageUrl(value)} alt="" className="h-20 w-20 rounded-lg object-cover" />
            {isSample(value) ? <SampleTag /> : null}
          </span>
        ) : (
          <span className="grid h-20 w-20 place-items-center rounded-lg border border-dashed border-white/10 text-white/35">
            <ImagePlus className="h-6 w-6" aria-hidden />
          </span>
        )}
        <div className="flex flex-col gap-1.5">
          <button type="button" className={quietBtn} disabled={busy} onClick={() => input.current?.click()}>
            {busy ? tr("আপলোড হচ্ছে…", "Uploading…") : value ? tr("ছবি বদলান", "Change") : tr("ছবি দিন", "Add photo")}
          </button>
          {value ? (
            <button type="button" className="text-left text-xs text-white/60 hover:text-white" onClick={() => onChange("")}>
              {tr("সরিয়ে দিন", "Remove")}
            </button>
          ) : null}
        </div>
      </div>
      {help ? <p className={hint}>{help}</p> : null}
      <input
        ref={input}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={async (e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (!file) return;
          setBusy(true);
          try {
            onChange(await uploadImage(file));
          } catch (caught) {
            alert(caught instanceof Error ? caught.message : "ছবি আপলোড হয়নি।");
          } finally {
            setBusy(false);
          }
        }}
      />
    </div>
  );
}

function ImageList({ title, value, onChange, max, help }: { title: string; value: string[]; onChange: (ids: string[]) => void; max: number; help?: string }) {
  const { tr } = useI18n();
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  return (
    <div>
      <span className={label}>{title}</span>
      <div className="flex flex-wrap gap-2">
        {value.map((id) => (
          <span key={id} className="relative">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={imageUrl(id)} alt="" className="h-20 w-20 rounded-lg object-cover" />
            {isSample(id) ? <SampleTag /> : null}
            <button
              type="button"
              aria-label={tr("সরিয়ে দিন", "Remove")}
              className="absolute -right-1.5 -top-1.5 grid h-6 w-6 place-items-center rounded-full bg-black text-white"
              onClick={() => onChange(value.filter((x) => x !== id))}
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </span>
        ))}
        {value.length < max ? (
          <button type="button" disabled={busy} onClick={() => input.current?.click()} className="grid h-20 w-20 place-items-center rounded-lg border border-dashed border-white/10 text-xs text-white/60">
            {busy ? "…" : <Plus className="h-5 w-5" aria-label={tr("ছবি দিন", "Add")} />}
          </button>
        ) : null}
      </div>
      {help ? <p className={hint}>{help}</p> : null}
      <input
        ref={input}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={async (e) => {
          const files = Array.from(e.target.files ?? []).slice(0, max - value.length);
          e.target.value = "";
          if (!files.length) return;
          setBusy(true);
          try {
            const ids: string[] = [];
            for (const f of files) ids.push(await uploadImage(f));
            onChange([...value, ...ids]);
          } catch (caught) {
            alert(caught instanceof Error ? caught.message : "ছবি আপলোড হয়নি।");
          } finally {
            setBusy(false);
          }
        }}
      />
    </div>
  );
}

function LineList({ title, value, onChange, max, placeholder }: { title: string; value: string[]; onChange: (v: string[]) => void; max: number; placeholder?: string }) {
  const { tr } = useI18n();
  return (
    <div>
      <span className={label}>{title}</span>
      <div className="space-y-2">
        {value.map((line, i) => (
          <div key={i} className="flex gap-2">
            <input className={darkField} value={line} placeholder={placeholder} onChange={(e) => onChange(value.map((x, j) => (j === i ? e.target.value : x)))} />
            <button type="button" aria-label={tr("মুছুন", "Remove")} className="shrink-0 px-2 text-white/40 hover:text-white" onClick={() => onChange(value.filter((_, j) => j !== i))}>
              <X className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>
      {value.length < max ? (
        <button type="button" className="mt-2 text-sm font-semibold text-[#34D399]" onClick={() => onChange([...value, ""])}>
          + {tr("আরেকটা যোগ করুন", "Add one")}
        </button>
      ) : null}
    </div>
  );
}

function PairList<T extends Record<string, string | number>>({
  title,
  value,
  onChange,
  max,
  fields,
  blank,
}: {
  title: string;
  value: T[];
  onChange: (v: T[]) => void;
  max: number;
  fields: { key: keyof T; label: string; area?: boolean; placeholder?: string }[];
  blank: T;
}) {
  const { tr } = useI18n();
  return (
    <div>
      <span className={label}>{title}</span>
      <div className="space-y-3">
        {value.map((item, i) => (
          <div key={i} className="relative space-y-2 rounded-xl border border-white/[0.08] p-3 pr-9">
            {fields.map((f) =>
              f.area ? (
                <textarea
                  key={String(f.key)}
                  className={`${darkField} min-h-[70px] py-2`}
                  value={String(item[f.key] ?? "")}
                  placeholder={f.placeholder ?? f.label}
                  onChange={(e) => onChange(value.map((x, j) => (j === i ? { ...x, [f.key]: e.target.value } : x)))}
                />
              ) : (
                <input
                  key={String(f.key)}
                  className={darkField}
                  value={String(item[f.key] ?? "")}
                  placeholder={f.placeholder ?? f.label}
                  onChange={(e) => onChange(value.map((x, j) => (j === i ? { ...x, [f.key]: e.target.value } : x)))}
                />
              ),
            )}
            <button type="button" aria-label={tr("মুছুন", "Remove")} className="absolute right-2 top-3 text-white/40 hover:text-white" onClick={() => onChange(value.filter((_, j) => j !== i))}>
              <X className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>
      {value.length < max ? (
        <button type="button" className="mt-2 text-sm font-semibold text-[#34D399]" onClick={() => onChange([...value, { ...blank }])}>
          + {tr("আরেকটা যোগ করুন", "Add one")}
        </button>
      ) : null}
    </div>
  );
}

function Editor({ initial, storeSlug, stock, site, onBack }: { initial: Page; storeSlug: string; stock: ListPayload["stock"]; site: ListPayload["site"]; onBack: () => void }) {
  const { tr, digits } = useI18n();
  const [page, setPage] = useState<Page>(initial);
  const [c, setC] = useState<LandingContent>(initial.content);
  const samples = sampleCount(c);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [version, setVersion] = useState(0);
  const [device, setDevice] = useState<"phone" | "desktop">("phone");
  const [slug, setSlug] = useState(initial.slug);
  const link = pageLink(storeSlug, page.slug);
  const siteName = site === "shopify" ? "Shopify" : "WooCommerce";

  const set = <K extends keyof LandingContent>(key: K, value: LandingContent[K]) => {
    setC((prev) => ({ ...prev, [key]: value }));
    setDirty(true);
  };
  const sec = (key: SectionKey) => ({ on: c.sections[key] !== false, set: (v: boolean) => set("sections", { ...c.sections, [key]: v }) });
  const setProduct = (i: number, patch: Partial<LandingProduct>) =>
    set(
      "products",
      c.products.map((p, j) => (j === i ? { ...p, ...patch } : p)),
    );

  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (dirty) e.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  async function save(extra: Record<string, unknown> = {}) {
    setSaving(true);
    setError("");
    try {
      const result = await api<{ page: Page }>(`/api/dashboard/landing/${page.id}`, {
        method: "PATCH",
        body: JSON.stringify({ content: c, ...extra }),
      });
      setPage(result.page);
      setC(result.page.content);
      setSlug(result.page.slug);
      setDirty(false);
      setVersion((v) => v + 1);
      return true;
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "সেভ হয়নি।");
      return false;
    } finally {
      setSaving(false);
    }
  }

  const previewSrc = useMemo(() => `/p/${storeSlug}/${encodeURIComponent(page.slug)}?preview=1&v=${version}`, [storeSlug, page.slug, version]);

  return (
    <div className="space-y-4">
      <div className={`${panel} sticky top-2 z-20 flex flex-wrap items-center gap-2 p-3`}>
        <button
          type="button"
          className={quietBtn}
          onClick={() => {
            if (!dirty || confirm(tr("সেভ না করা পরিবর্তন হারিয়ে যাবে। ফিরে যাবেন?", "Unsaved changes will be lost. Go back?"))) onBack();
          }}
        >
          <ArrowLeft className="mr-1.5 h-4 w-4" aria-hidden /> {tr("সব পেজ", "All pages")}
        </button>
        <span className="min-w-0 flex-1 truncate px-2 text-sm text-white/60">{link}</span>
        <a className={quietBtn} href={`${link}?preview=1`} target="_blank" rel="noopener noreferrer">
          <ExternalLink className="mr-1.5 h-4 w-4" aria-hidden /> {tr("নতুন ট্যাবে", "Open")}
        </a>
        <button
          type="button"
          className={quietBtn}
          disabled={saving}
          onClick={() => {
            if (!page.published && samples > 0 && !confirm(tr("পেজে এখনো নমুনা ছবি আছে। নিজের পণ্যের ছবি না দিয়েই চালু করবেন?", "The page still has sample photos. Go live without your own photos?"))) return;
            void save({ published: !page.published });
          }}
        >
          {page.published ? tr("পেজ বন্ধ করুন", "Turn off") : tr("পেজ চালু করুন", "Go live")}
        </button>
        <button type="button" className={primaryBtn} disabled={saving || !dirty} onClick={() => save()}>
          {saving ? tr("সেভ হচ্ছে…", "Saving…") : dirty ? tr("সেভ করুন", "Save") : tr("সেভ হয়েছে", "Saved")}
        </button>
      </div>
      {error ? <p className="rounded-xl bg-[#7F1D1D]/40 p-3 text-sm text-[#FCA5A5]">{error}</p> : null}
      {samples > 0 ? (
        <p className="rounded-xl border border-[#F59E0B]/30 bg-[#F59E0B]/10 p-3 text-sm text-[#FCD34D]">
          {tr(
            `পেজে এখনো ${digits(String(samples))}টা নমুনা ছবি আছে (“নমুনা” লেখা)। এগুলো শুধু দেখানোর জন্য — নিজের পণ্যের আসল ছবি দিন।`,
            `The page still has ${samples} sample photo(s) (marked “নমুনা”). They're only examples — add your own product photos.`,
          )}
        </p>
      ) : null}
      {!page.published ? (
        <p className="rounded-xl border border-[#F59E0B]/30 bg-[#F59E0B]/10 p-3 text-sm text-[#FCD34D]">
          {tr("পেজটা এখনো বন্ধ — শুধু আপনি দেখছেন। লেখা আর ছবি ঠিক করে “পেজ চালু করুন” চাপুন।", "This page is off — only you can see it. Fix the text and photos, then press “Go live”.")}
        </p>
      ) : null}

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_420px]">
        <div className="space-y-3">
          <Section title={tr("ডিজাইন ও রঙ", "Design and colours")}>
            <div className="grid gap-3 sm:grid-cols-3">
              {LANDING_DESIGNS.map((d) => (
                <DesignCard
                  key={d.id}
                  id={d.id}
                  selected={page.design === d.id}
                  onPick={() => {
                    setPage((p) => ({ ...p, design: d.id, designB: p.designB === d.id ? null : p.designB }));
                    void save({ design: d.id });
                  }}
                />
              ))}
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <label>
                <span className={label}>{tr("প্রধান রঙ", "Main colour")}</span>
                <span className="flex items-center gap-2">
                  <input type="color" value={c.primary || LANDING_DESIGNS.find((d) => d.id === page.design)?.primary} onChange={(e) => set("primary", e.target.value)} className="h-11 w-14 rounded-lg bg-transparent" />
                  {c.primary ? (
                    <button type="button" className="text-xs text-white/60" onClick={() => set("primary", "")}>
                      <RefreshCw className="mr-1 inline h-3 w-3" /> {tr("আগের মতো", "Reset")}
                    </button>
                  ) : null}
                </span>
              </label>
              <label>
                <span className={label}>{tr("হাইলাইট রঙ", "Highlight colour")}</span>
                <span className="flex items-center gap-2">
                  <input type="color" value={c.accent || LANDING_DESIGNS.find((d) => d.id === page.design)?.accent} onChange={(e) => set("accent", e.target.value)} className="h-11 w-14 rounded-lg bg-transparent" />
                  {c.accent ? (
                    <button type="button" className="text-xs text-white/60" onClick={() => set("accent", "")}>
                      <RefreshCw className="mr-1 inline h-3 w-3" /> {tr("আগের মতো", "Reset")}
                    </button>
                  ) : null}
                </span>
              </label>
            </div>
            <div className="rounded-xl border border-white/[0.08] p-3">
              <p className="text-sm font-semibold text-white">{tr("দুই ডিজাইনের তুলনা (ঐচ্ছিক)", "Compare two designs (optional)")}</p>
              <p className={hint}>
                {tr(
                  "আরেকটা ডিজাইন বেছে নিলে অর্ধেক ক্রেতা এটা, অর্ধেক ওটা দেখবেন। কয়েক দিন পর পেজ তালিকায় দেখবেন কোনটায় বেশি অর্ডার আসে।",
                  "Half the visitors see one design, half the other. After a few days the page list shows which gets more orders.",
                )}
              </p>
              <select
                className={`${darkField} mt-2`}
                value={page.designB ?? ""}
                onChange={(e) => {
                  const value = e.target.value || null;
                  setPage((p) => ({ ...p, designB: value }));
                  void save({ designB: value ?? "" });
                }}
              >
                <option value="">{tr("বন্ধ — একটাই ডিজাইন", "Off — one design")}</option>
                {LANDING_DESIGNS.filter((d) => d.id !== page.design).map((d) => (
                  <option key={d.id} value={d.id}>
                    {tr(...d.name)} — {tr(...d.category)}
                  </option>
                ))}
              </select>
            </div>
          </Section>

          <Section title={tr("উপরের অংশ (প্রথমে যা দেখা যায়)", "Top of the page")} open>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field title={tr("দোকান/ব্র্যান্ডের নাম", "Shop or brand name")} value={c.brand} onChange={(v) => set("brand", v)} />
              <ImageField title={tr("লোগো (না দিলে দোকানের লোগো)", "Logo (shop logo if empty)")} value={c.logo} onChange={(v) => set("logo", v)} />
            </div>
            <Field title={tr("সবার উপরের ঘোষণা", "Top announcement")} value={c.announcement} onChange={(v) => set("announcement", v)} />
            <Field title={tr("শিরোনাম", "Headline")} value={c.headline} onChange={(v) => set("headline", v)} area />
            <Field
              title={tr("শিরোনামের যে অংশ রঙিন হবে", "Part of the headline to colour")}
              value={c.highlight}
              onChange={(v) => set("highlight", v)}
              help={tr("শিরোনাম থেকে হুবহু ২-৩টা শব্দ লিখুন।", "Copy 2–3 words exactly from the headline.")}
            />
            <Field title={tr("ছোট বর্ণনা", "Short description")} value={c.subheadline} onChange={(v) => set("subheadline", v)} area />
            <ImageField
              title={tr("প্রধান ছবি", "Main photo")}
              value={c.heroImage}
              onChange={(v) => set("heroImage", v)}
              help={tr("পরিষ্কার আলোতে তোলা পণ্যের আসল ছবি দিন। এই ছবিটাই ফেসবুকে লিংক শেয়ার করলে দেখাবে।", "Use a clear real photo. It's also shown when the link is shared on Facebook.")}
            />
            <ImageList
              title={tr("আরও ছবি (সর্বোচ্চ ৮টা)", "More photos (up to 8)")}
              value={c.heroPhotos}
              onChange={(v) => set("heroPhotos", v)}
              max={8}
              help={tr("বিভিন্ন দিক থেকে, হাতে নিয়ে বা ব্যবহার করার ছবি দিন। ক্রেতা ছোট ছবিতে চাপ দিয়ে বড় করে দেখবে।", "Photos from other angles or in use. Buyers tap to see each one big.")}
            />
            <LineList title={tr("ভরসার ছোট লেখা (যেমন: ১০০% খাঁটি)", "Trust badges")} value={c.badges} onChange={(v) => set("badges", v)} max={6} />
            <div className="grid gap-3 sm:grid-cols-2">
              <Field title={tr("বোতামের লেখা", "Button text")} value={c.cta} onChange={(v) => set("cta", v)} />
              <Field
                title={tr("স্টক বার (কয়টা বাকি)", "Stock bar (units left)")}
                numeric
                value={c.stockLeft || ""}
                onChange={(v) => set("stockLeft", toNum(v))}
                help={tr("ফাঁকা রাখলে দেখাবে না। সত্যি সংখ্যাটাই দিন।", "Leave empty to hide. Use the real number.")}
              />
            </div>
          </Section>

          <Section title={tr("পণ্য, দাম ও ডেলিভারি চার্জ", "Products, price and delivery")} open>
            {c.products.map((p, i) => (
              <div key={p.id} className="space-y-3 rounded-xl border border-white/[0.08] p-3">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-semibold text-white">
                    {tr("পণ্য", "Product")} {i + 1}
                    {p.siteSource ? (
                      <span className="ml-2 rounded-full bg-[#10B981]/15 px-2 py-0.5 text-xs font-semibold text-[#34D399]">
                        {p.siteSource === "shopify" ? tr("Shopify-র পণ্য", "Shopify product") : tr("WooCommerce-এর পণ্য", "WooCommerce product")}
                      </span>
                    ) : null}
                  </p>
                  {c.products.length > 1 ? (
                    <button type="button" className="text-xs text-[#FCA5A5]" onClick={() => set("products", c.products.filter((_, j) => j !== i))}>
                      {tr("মুছুন", "Remove")}
                    </button>
                  ) : null}
                </div>
                <div className="grid gap-3 sm:grid-cols-[2fr_1fr_1fr]">
                  <Field title={tr("নাম", "Name")} value={p.name} onChange={(v) => setProduct(i, { name: v })} />
                  <Field title={tr("দাম (৳)", "Price")} numeric value={p.price || ""} onChange={(v) => setProduct(i, { price: toNum(v) })} />
                  <Field title={tr("আগের দাম", "Old price")} numeric value={p.oldPrice || ""} onChange={(v) => setProduct(i, { oldPrice: toNum(v) })} />
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <ImageField title={tr("পণ্যের ছবি", "Photo")} value={p.image} onChange={(v) => setProduct(i, { image: v })} />
                  <div className="space-y-3">
                    <Field
                      title={tr("সাইজ/রং/ওজন (কমা দিয়ে)", "Sizes/colours (comma separated)")}
                      value={p.options.join(", ")}
                      onChange={(v) =>
                        setProduct(i, {
                          options: v
                            .split(/[,،]/)
                            .map((x) => x.trim())
                            .filter(Boolean),
                        })
                      }
                      placeholder="M, L, XL"
                    />
                    {stock.length ? (
                      <label className="block">
                        <span className={label}>{tr("স্টকের সাথে যুক্ত করুন", "Link to stock")}</span>
                        <select className={darkField} value={p.stockProductId} onChange={(e) => setProduct(i, { stockProductId: e.target.value })}>
                          <option value="">{tr("যুক্ত নয়", "Not linked")}</option>
                          {stock.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.name} ({s.available})
                            </option>
                          ))}
                        </select>
                        <span className={hint}>{tr("স্টক শেষ হলে পেজে নিজে থেকেই “স্টক শেষ” দেখাবে।", "Shows “out of stock” by itself when it runs out.")}</span>
                      </label>
                    ) : null}
                  </div>
                </div>
              </div>
            ))}
            {site && c.products.length < 12 ? (
              <SitePicker
                siteName={siteName}
                onPick={(product, image) => {
                  const next: LandingProduct = {
                    ...BLANK_PRODUCT,
                    id: Math.random().toString(36).slice(2, 10),
                    name: product.name,
                    price: product.price,
                    oldPrice: product.oldPrice,
                    image,
                    options: product.options.map((o) => o.label),
                    siteSource: site ?? "woo",
                    siteProductId: product.id,
                    siteVariants: Object.fromEntries(product.options.map((o) => [o.label, o.variantId])),
                  };
                  // Starter products with sample photos make way; products with the shop's own photos stay.
                  const keep = c.products.filter((x) => x.siteSource || (x.image && !isSample(x.image)));
                  setC((prev) => ({
                    ...prev,
                    products: [...keep, next].slice(0, 12),
                    heroImage: image && (!prev.heroImage || isSample(prev.heroImage)) ? image : prev.heroImage,
                  }));
                  setDirty(true);
                }}
              />
            ) : null}
            {site && c.products.some((x) => x.siteSource === site) ? (
              <label className="flex items-start gap-3 rounded-xl border border-white/[0.08] p-3">
                <input type="checkbox" className="mt-1 h-4 w-4 accent-[#10B981]" checked={c.sendToSite} onChange={(e) => set("sendToSite", e.target.checked)} />
                <span>
                  <span className="block text-sm font-semibold text-white">{tr(`অর্ডার এলেই ${siteName}-এ পাঠান`, `Send each order to ${siteName} right away`)}</span>
                  <span className={hint}>
                    {tr(
                      "বন্ধ থাকলে: কল করে “কনফার্ম” করলে পাঠানো হবে (সেটিংসে চালু থাকলে), অথবা লিডের পাতা থেকে নিজে পাঠাবেন। ব্লক করা বা অগ্রিম বাকি থাকা অর্ডার কখনো পাঠানো হয় না।",
                      "Off: it goes when you mark the call “confirmed” (if that setting is on), or you send it from the lead. Blocked orders or ones waiting for an advance are never sent.",
                    )}
                  </span>
                </span>
              </label>
            ) : null}
            {c.products.length < 12 ? (
              <button
                type="button"
                className="text-sm font-semibold text-[#34D399]"
                onClick={() => set("products", [...c.products, { ...BLANK_PRODUCT, id: Math.random().toString(36).slice(2, 10) }])}
              >
                + {tr("আরেকটা পণ্য যোগ করুন (একই পেজে)", "Add another product (same page)")}
              </button>
            ) : null}
            {c.products.length > 1 ? (
              <label className="block">
                <span className={label}>{tr("ক্রেতা কয়টা নিতে পারবেন", "How many can a buyer pick")}</span>
                <select className={darkField} value={c.pick} onChange={(e) => set("pick", e.target.value === "many" ? "many" : "one")}>
                  <option value="one">{tr("যেকোনো একটা", "Any one")}</option>
                  <option value="many">{tr("একসাথে একাধিক", "Several together")}</option>
                </select>
              </label>
            ) : null}
            <div className="grid gap-3 sm:grid-cols-3">
              <Field title={tr("ঢাকার ভেতরে চার্জ", "Inside Dhaka")} numeric value={c.deliveryInside} onChange={(v) => set("deliveryInside", toNum(v))} />
              <Field title={tr("ঢাকার বাইরে চার্জ", "Outside Dhaka")} numeric value={c.deliveryOutside} onChange={(v) => set("deliveryOutside", toNum(v))} />
              <Field
                title={tr("কত টাকার বেশি কিনলে ফ্রি", "Free delivery from")}
                numeric
                value={c.freeDeliveryFrom || ""}
                onChange={(v) => set("freeDeliveryFrom", toNum(v))}
                help={tr("ফাঁকা = কখনো ফ্রি না", "Empty = never free")}
              />
            </div>
            <QtyOffers value={c.qtyOffers ?? []} onChange={(v) => set("qtyOffers", v)} />
          </Section>

          <Section title={tr("কেন আমাদের পণ্য", "Why us")} toggle={sec("features")}>
            <Field title={tr("সেকশনের শিরোনাম", "Section title")} value={c.featuresTitle} onChange={(v) => set("featuresTitle", v)} />
            <PairList
              title={tr("পয়েন্টগুলো", "Points")}
              value={c.features}
              onChange={(v) => set("features", v)}
              max={8}
              fields={[
                { key: "title", label: tr("ছোট শিরোনাম", "Title") },
                { key: "text", label: tr("এক লাইনে ব্যাখ্যা", "One-line detail") },
              ]}
              blank={{ title: "", text: "" }}
            />
          </Section>

          <Section title={tr("ছবি আর লেখা পাশাপাশি", "Photo and text blocks")} toggle={sec("stories")}>
            <p className={hint}>{tr("পণ্যের এক একটা ভালো দিক ছবিসহ বুঝিয়ে বলুন। পেজে ছবি একবার বামে, একবার ডানে বসবে।", "Explain one good point per block with a photo. Photos alternate left and right.")}</p>
            <StoryList value={c.stories} onChange={(v) => set("stories", v)} />
          </Section>

          <Section title={tr("উপকারিতা", "Benefits")} toggle={sec("benefits")}>
            <Field title={tr("সেকশনের শিরোনাম", "Section title")} value={c.benefitsTitle} onChange={(v) => set("benefitsTitle", v)} />
            <LineList title={tr("উপকারিতার তালিকা", "List")} value={c.benefits} onChange={(v) => set("benefits", v)} max={14} />
            <ImageField title={tr("পাশের ছবি", "Side photo")} value={c.benefitsImage} onChange={(v) => set("benefitsImage", v)} />
          </Section>

          <Section title={tr("আমাদের বনাম বাজারের পণ্য", "Ours vs the market")} toggle={sec("comparison")}>
            <Field title={tr("সেকশনের শিরোনাম", "Section title")} value={c.comparisonTitle} onChange={(v) => set("comparisonTitle", v)} />
            <div className="grid gap-3 sm:grid-cols-2">
              <LineList title={tr("আমাদের পণ্যে", "Ours")} value={c.ours} onChange={(v) => set("ours", v)} max={10} />
              <LineList title={tr("বাজারের সাধারণ পণ্যে", "Others")} value={c.others} onChange={(v) => set("others", v)} max={10} />
            </div>
          </Section>

          <Section title={tr("ব্যবহারের নিয়ম", "How to use")} toggle={sec("steps")}>
            <Field title={tr("সেকশনের শিরোনাম", "Section title")} value={c.stepsTitle} onChange={(v) => set("stepsTitle", v)} />
            <LineList title={tr("ধাপগুলো", "Steps")} value={c.steps} onChange={(v) => set("steps", v)} max={8} />
          </Section>

          <Section title={tr("পণ্যের বিবরণ", "Details table")} toggle={sec("specs")}>
            <PairList
              title={tr("বিবরণ", "Rows")}
              value={c.specs}
              onChange={(v) => set("specs", v)}
              max={14}
              fields={[
                { key: "label", label: tr("যেমন: ওজন", "e.g. Weight") },
                { key: "value", label: tr("যেমন: ৫০০ গ্রাম", "e.g. 500 g") },
              ]}
              blank={{ label: "", value: "" }}
            />
          </Section>

          <Section title={tr("আরও ছবি ও ভিডিও", "More photos and video")} toggle={sec("gallery")}>
            <Field title={tr("সেকশনের শিরোনাম", "Section title")} value={c.galleryTitle} onChange={(v) => set("galleryTitle", v)} />
            <ImageList title={tr("ছবি (সর্বোচ্চ ১২টা)", "Photos (up to 12)")} value={c.gallery} onChange={(v) => set("gallery", v)} max={12} />
            <Field
              title={tr("YouTube ভিডিও লিংক", "YouTube link")}
              value={c.video}
              onChange={(v) => set("video", v)}
              placeholder="https://youtu.be/..."
              help={tr("ফেসবুক ভিডিও হলে YouTube-এ আপলোড করে লিংক দিন।", "For a Facebook video, upload it to YouTube and paste the link.")}
            />
          </Section>

          <Section title={tr("ক্রেতাদের রিভিউ", "Customer reviews")} toggle={sec("reviews")}>
            <p className="rounded-lg bg-white/[0.04] p-3 text-xs leading-relaxed text-white/60">
              {tr(
                "শুধু আসল ক্রেতার রিভিউ দিন। সবচেয়ে ভালো কাজ করে ক্রেতার Messenger মেসেজের স্ক্রিনশট — নাম/নম্বর ঢেকে দিয়ে আপলোড করুন।",
                "Only real reviews. Screenshots of buyer messages work best — hide names and numbers first.",
              )}
            </p>
            <Field title={tr("সেকশনের শিরোনাম", "Section title")} value={c.reviewsTitle} onChange={(v) => set("reviewsTitle", v)} />
            <ImageList
              title={tr("মেসেজের স্ক্রিনশট", "Message screenshots")}
              value={c.reviewShots}
              onChange={(v) => set("reviewShots", v)}
              max={9}
              help={tr("Messenger, WhatsApp বা কমেন্টে ক্রেতারা যা লিখেছেন তার আসল স্ক্রিনশট দিন। ক্রেতারা আসল স্ক্রিনশটই বেশি বিশ্বাস করেন।", "Real screenshots of what buyers wrote on Messenger, WhatsApp or in comments. Buyers trust real ones most.")}
            />
            <PairList
              title={tr("লেখা রিভিউ", "Written reviews")}
              value={c.reviews.map((r) => ({ ...r, rating: String(r.rating) }))}
              onChange={(v) => set("reviews", v.map((r) => ({ name: String(r.name), text: String(r.text), rating: Math.min(5, Math.max(1, Number(r.rating) || 5)) })))}
              max={12}
              fields={[
                { key: "name", label: tr("ক্রেতার নাম (যেমন: রুমানা, ঢাকা)", "Name") },
                { key: "text", label: tr("রিভিউ", "Review"), area: true },
                { key: "rating", label: tr("তারা (১-৫)", "Stars (1-5)") },
              ]}
              blank={{ name: "", text: "", rating: "5" }}
            />
          </Section>

          <Section title={tr("অফারের সময় (কাউন্টডাউন)", "Offer countdown")} toggle={sec("countdown")}>
            <Field title={tr("অফারের লেখা", "Offer text")} value={c.offerText} onChange={(v) => set("offerText", v)} placeholder="ঈদ অফার শেষ হচ্ছে" />
            <label className="block">
              <span className={label}>{tr("অফার কবে শেষ", "Offer ends")}</span>
              <input
                type="datetime-local"
                className={darkField}
                value={c.offerEndsAt ? toLocalInput(c.offerEndsAt) : ""}
                onChange={(e) => set("offerEndsAt", e.target.value ? new Date(e.target.value).toISOString() : "")}
              />
              <span className={hint}>{tr("সত্যিকারের শেষ সময় দিন। সময় পার হলে টাইমার নিজে থেকেই লুকিয়ে যাবে।", "Use the real end time. The timer hides itself afterwards.")}</span>
            </label>
          </Section>

          <Section title={tr("প্রশ্ন-উত্তর", "Questions and answers")} toggle={sec("faq")}>
            <PairList
              title={tr("প্রশ্নগুলো", "Questions")}
              value={c.faq}
              onChange={(v) => set("faq", v)}
              max={12}
              fields={[
                { key: "q", label: tr("প্রশ্ন", "Question") },
                { key: "a", label: tr("উত্তর", "Answer"), area: true },
              ]}
              blank={{ q: "", a: "" }}
            />
          </Section>

          <Section title={tr("যোগাযোগ", "Contact")} toggle={sec("contact")}>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field title={tr("ফোন নম্বর", "Phone")} value={c.phone} onChange={(v) => set("phone", v)} placeholder="01XXXXXXXXX" />
              <Field title="WhatsApp" value={c.whatsapp} onChange={(v) => set("whatsapp", v)} placeholder="01XXXXXXXXX" />
            </div>
            <Field title={tr("Messenger লিংক", "Messenger link")} value={c.messenger} onChange={(v) => set("messenger", v)} placeholder="https://m.me/yourpage" />
          </Section>

          <Section title={tr("লিংক, Facebook Pixel ও নিচের লেখা", "Link, Facebook Pixel and footer")}>
            <label className="block">
              <span className={label}>{tr("পেজের লিংক", "Page link")}</span>
              <span className="flex gap-2">
                <input className={darkField} value={slug} onChange={(e) => setSlug(e.target.value)} />
                <button type="button" className={quietBtn} disabled={saving || slug === page.slug} onClick={() => save({ slug })}>
                  {tr("বদলান", "Change")}
                </button>
              </span>
              <span className={hint}>{tr("লিংক বদলালে আগের লিংক আর কাজ করবে না।", "The old link stops working after a change.")}</span>
            </label>
            <Field
              title="Facebook Pixel ID"
              value={c.pixelId}
              onChange={(v) => set("pixelId", v.replace(/\D/g, ""))}
              placeholder="১৫-১৬ সংখ্যার নম্বর"
              help={tr("দিলে বিজ্ঞাপনে কোন অর্ডার এসেছে Facebook বুঝতে পারবে (PageView, InitiateCheckout, Purchase)।", "Lets Facebook count orders from your ads (PageView, InitiateCheckout, Purchase).")}
            />
            <Field title={tr("একদম নিচের লেখা", "Footer text")} value={c.footer} onChange={(v) => set("footer", v)} />
          </Section>
        </div>

        <div className="xl:sticky xl:top-20 xl:self-start">
          <div className={`${panel} p-3`}>
            <div className="mb-2 flex items-center justify-between gap-2">
              <p className="text-sm font-semibold text-white">{tr("প্রিভিউ", "Preview")}</p>
              <div className="flex items-center gap-1">
                <button type="button" aria-label={tr("ফোন", "Phone")} onClick={() => setDevice("phone")} className={`rounded-md p-1.5 ${device === "phone" ? "bg-white/10 text-white" : "text-white/60"}`}>
                  <Smartphone className="h-4 w-4" />
                </button>
                <button type="button" aria-label={tr("কম্পিউটার", "Desktop")} onClick={() => setDevice("desktop")} className={`rounded-md p-1.5 ${device === "desktop" ? "bg-white/10 text-white" : "text-white/60"}`}>
                  <Monitor className="h-4 w-4" />
                </button>
              </div>
            </div>
            {dirty ? <p className="mb-2 text-xs text-[#FCD34D]">{tr("নতুন পরিবর্তন দেখতে সেভ করুন", "Save to see your changes")}</p> : null}
            <div className="overflow-hidden rounded-xl border border-white/10 bg-white">
              <div style={device === "desktop" ? { width: 1280, height: 1600, transform: "scale(0.31)", transformOrigin: "top left", marginBottom: -1100 } : undefined}>
                <iframe key={previewSrc + device} src={previewSrc} title={tr("পেজের প্রিভিউ", "Page preview")} className={device === "desktop" ? "h-[1600px] w-[1280px]" : "h-[720px] w-full"} />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function toLocalInput(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}


/** "Take 2, save ৳100" rows (up to 3). Empty rows are dropped when saved. */
function QtyOffers({ value, onChange }: { value: { qty: number; off: number }[]; onChange: (v: { qty: number; off: number }[]) => void }) {
  const { tr } = useI18n();
  const rows = value.length ? value : [];
  const update = (i: number, patch: Partial<{ qty: number; off: number }>) => onChange(rows.map((r, k) => (k === i ? { ...r, ...patch } : r)));
  return (
    <div className="grid gap-2">
      <span className={label}>{tr("বেশি নিলে ছাড় (ঐচ্ছিক)", "Discount for taking more (optional)")}</span>
      {rows.map((r, i) => (
        <div key={i} className="flex flex-wrap items-center gap-2 text-sm text-[#CBD5E1]">
          <input className={`${darkField} w-20`} inputMode="numeric" value={r.qty || ""} placeholder="2" onChange={(e) => update(i, { qty: toNum(e.target.value) })} />
          <span>{tr("টা বা বেশি নিলে ৳", "or more pieces: ৳")}</span>
          <input className={`${darkField} w-28`} inputMode="numeric" value={r.off || ""} placeholder="100" onChange={(e) => update(i, { off: toNum(e.target.value) })} />
          <span>{tr("ছাড়", "off")}</span>
          <button type="button" className="text-xs text-[#F87171] underline" onClick={() => onChange(rows.filter((_, k) => k !== i))}>
            {tr("সরান", "Remove")}
          </button>
        </div>
      ))}
      {rows.length < 3 ? (
        <button
          type="button"
          className="w-fit rounded-full border border-white/15 px-3 py-1.5 text-xs font-semibold text-[#CBD5E1]"
          onClick={() => onChange([...rows, { qty: rows.length ? rows[rows.length - 1].qty + 1 : 2, off: 0 }])}
        >
          {tr("+ অফার যোগ করুন", "+ Add an offer")}
        </button>
      ) : null}
      <p className="text-xs text-[#94A3B8]">{tr("যেমন: ২টা নিলে ৳১০০ ছাড়, ৩টা নিলে ৳২০০ ছাড়। অর্ডার ফর্মে ক্রেতা নিজেই দেখবেন।", "E.g. 2 pieces: ৳100 off, 3 pieces: ৳200 off. Buyers see it on the order form.")}</p>
    </div>
  );
}
