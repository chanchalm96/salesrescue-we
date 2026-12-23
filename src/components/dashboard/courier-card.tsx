"use client";

import { courierColor, courierLabel } from "@/components/dashboard/courier-ship";
import { useI18n } from "@/components/dashboard/prefs";
import { darkField, panel } from "@/components/dashboard/theme";
import { api } from "@/lib/api-client";
import { Check, CheckCircle2, ChevronDown, Copy, Eye, EyeOff, Truck } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

type Settings = {
  connected: boolean;
  provider: string | null;
  balance: number | null;
  balanceError: string | null;
  webhookUrl: string;
  webhookToken: string | null;
  apiKeyHint: string | null;
  pathaoStores?: { id: number; name: string; address: string; active: boolean; isDefault: boolean }[] | null;
  pathaoStoreId?: number | null;
  pathaoStoresError?: string | null;
  stores?: { id: string; name: string; address: string; active: boolean; isDefault: boolean }[] | null;
  storeId?: string | null;
  storesError?: string | null;
  usernameHint?: string | null;
  waiting: number;
  parcelSms?: boolean;
  ndrSms?: boolean;
  smsReady?: boolean;
  autoBook?: boolean;
};

/** The two buyer SMS the parcel flow can send, each with an on/off switch. */
function ParcelSmsPrefs({ settings, onChange }: { settings: Settings; onChange: (next: Partial<Settings>) => void }) {
  const { tr } = useI18n();
  const [saving, setSaving] = useState("");
  async function toggle(key: "parcelSms" | "ndrSms" | "autoBook", value: boolean) {
    setSaving(key);
    onChange({ [key]: value });
    try {
      await api("/api/dashboard/courier", { method: "POST", body: JSON.stringify({ action: "prefs", [key]: value }) });
    } catch {
      onChange({ [key]: !value });
    } finally {
      setSaving("");
    }
  }
  const autoOn = settings.autoBook === true;
  const rows = [
    {
      key: "parcelSms" as const,
      title: tr("পার্সেল পাঠালে কাস্টমারকে SMS", "SMS the customer when the parcel is sent"),
      body: tr("কত টাকা রেডি রাখতে হবে আর ট্র্যাকিং লিংক যাবে। কাস্টমার পার্সেলের জন্য অপেক্ষা করেন, ফেরত কম হয়।", "Tells them the amount to keep ready, with a tracking link. Buyers who expect the parcel return fewer."),
    },
    {
      key: "ndrSms" as const,
      title: tr("ডেলিভারি না হলে কাস্টমারকে SMS", "SMS the customer when delivery fails"),
      body: tr("ডেলিভারিম্যান কাস্টমারকে না পেলে আপনার নম্বরে কল করতে বলা হবে, যাতে পার্সেল ফেরত না আসে। আপনার ফোনেও notification যাবে।", "Asks them to call your number before the parcel goes back. You get a phone notification too."),
    },
  ];
  return (
    <>
    <label className="mt-4 flex cursor-pointer items-start justify-between gap-4 rounded-2xl border border-white/10 p-4">
      <span className="min-w-0">
        <span className="block text-sm font-semibold text-white">{tr("কল কনফার্ম হলেই নিজে থেকে পার্সেল বুক", "Book the parcel as soon as a call is confirmed")}</span>
        <span className="mt-0.5 block text-xs leading-5 text-[#94A3B8]">
          {tr("লিডে কলের অবস্থা “কনফার্ম” দিলেই কুরিয়ারে পার্সেল চলে যাবে, আলাদা করে বুক করতে হবে না। ঠিকানা অসম্পূর্ণ থাকলে বুক হবে না, আপনাকে জানানো হবে।", "When you mark a lead's call as confirmed, the parcel goes to Steadfast right away. If the address is incomplete it is not booked and you are told.")}
        </span>
      </span>
      <input
        type="checkbox"
        className="mt-1 h-5 w-5 shrink-0 accent-[#10B981]"
        checked={autoOn}
        disabled={saving === "autoBook"}
        onChange={(event) => void toggle("autoBook", event.target.checked)}
      />
    </label>
    <div className="mt-4 grid gap-3 rounded-2xl border border-white/10 p-4">
      <p className="text-sm font-semibold text-white">{tr("কাস্টমারকে পার্সেলের খবর", "Parcel updates to the customer")}</p>
      {rows.map((row) => {
        const on = settings[row.key] !== false;
        return (
          <label key={row.key} className="flex cursor-pointer items-start justify-between gap-4">
            <span className="min-w-0">
              <span className="block text-sm font-semibold text-white">{row.title}</span>
              <span className="mt-0.5 block text-xs leading-5 text-[#94A3B8]">{row.body}</span>
            </span>
            <input
              type="checkbox"
              className="mt-1 h-5 w-5 shrink-0 accent-[#10B981]"
              checked={on}
              disabled={saving === row.key}
              onChange={(event) => void toggle(row.key, event.target.checked)}
            />
          </label>
        );
      })}
      {settings.smsReady === false ? (
        <p className="rounded-xl bg-[#F59E0B]/10 px-3 py-2 text-xs leading-5 text-[#FBBF24]">
          {tr("SMS যেতে হলে সেটিংসে আপনার SMS গেটওয়ে (Greenweb বা BulkSMSBD) যুক্ত করুন। SMS খরচ আপনার SMS অ্যাকাউন্ট থেকে কাটবে।", "To send these, add your SMS gateway (Greenweb or BulkSMSBD) in Settings. SMS cost comes from your SMS account.")}
        </p>
      ) : (
        <p className="text-xs leading-5 text-[#94A3B8]">{tr("SMS খরচ আপনার নিজের SMS অ্যাকাউন্ট থেকে কাটবে। প্রতি পার্সেলে প্রতিটা SMS একবারই যায়।", "SMS cost comes from your own SMS account. Each SMS goes at most once per parcel.")}</p>
      )}
    </div>
    </>
  );
}

function CopyField({ label, value }: { label: string; value: string }) {
  const { tr } = useI18n();
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }
  return (
    <div className="grid gap-1">
      <span className="text-xs font-semibold text-[#94A3B8]">{label}</span>
      <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-black/30 p-2">
        <code className="font-numeric min-w-0 flex-1 truncate text-xs text-white">{value}</code>
        <button type="button" className="inline-flex min-h-9 shrink-0 items-center gap-1 rounded-full border border-white/10 px-3 text-xs font-semibold text-white" onClick={() => void copy()}>
          {copied ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <Copy className="h-3.5 w-3.5" aria-hidden="true" />}
          {copied ? tr("কপি হয়েছে", "Copied") : tr("কপি", "Copy")}
        </button>
      </div>
    </div>
  );
}

type Provider = "steadfast" | "pathao" | "carrybee";
const PROVIDERS: Provider[] = ["steadfast", "pathao", "carrybee"];
const asProvider = (value: string | null | undefined): Provider => (value === "pathao" || value === "carrybee" ? value : "steadfast");

/** Connections hub: connect the shop's Steadfast, Pathao or Carrybee account so leads can be booked from the panel. */
export function CourierCard({ onOpenLeads }: { onOpenLeads?: () => void }) {
  const { tr, taka, count, message } = useI18n();
  const router = useRouter();
  const [settings, setSettings] = useState<Settings | null>(null);
  const [choice, setChoice] = useState<Provider>("steadfast");
  const [apiKey, setApiKey] = useState("");
  const [secretKey, setSecretKey] = useState("");
  const [clientId, setClientId] = useState("");
  const [clientSecret, setClientSecret] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [clientContext, setClientContext] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [editing, setEditing] = useState(false);
  const [confirmOff, setConfirmOff] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    api<Settings>("/api/dashboard/courier?balance=1", { signal: controller.signal })
      .then((next) => {
        setSettings(next);
        if (next.provider) setChoice(asProvider(next.provider));
      })
      .catch(() => undefined);
    return () => controller.abort();
  }, []);

  const connected = Boolean(settings?.connected);
  const provider: Provider = connected ? asProvider(settings?.provider) : choice;
  const formProvider: Provider = editing ? choice : provider;
  const name = courierLabel(provider);
  const color = courierColor(connected ? provider : choice);

  async function connect() {
    setBusy("connect");
    setError("");
    setNotice("");
    try {
      const body =
        formProvider === "pathao"
          ? { action: "pathao", clientId, clientSecret, username, password }
          : formProvider === "carrybee"
            ? { action: "carrybee", clientId, clientSecret, clientContext }
            : { apiKey, secretKey };
      const next = await api<Settings>("/api/dashboard/courier", { method: "POST", body: JSON.stringify(body) });
      setSettings(next);
      setApiKey("");
      setSecretKey("");
      setClientId("");
      setClientSecret("");
      setPassword("");
      setClientContext("");
      setEditing(false);
      const label = courierLabel(formProvider);
      setNotice(tr(`${label} যুক্ত হয়েছে। এখন লিডে "কুরিয়ারে পাঠান" বোতাম দেখাবে।`, `${label} is connected. Leads now show "Send to courier".`));
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "যুক্ত করা যায়নি।");
    } finally {
      setBusy("");
    }
  }

  async function chooseStore(id: string) {
    setBusy("store");
    setError("");
    setNotice("");
    try {
      const next = await api<Settings>("/api/dashboard/courier", { method: "POST", body: JSON.stringify({ action: "pickup-store", storeId: id }) });
      setSettings(next);
      setNotice(tr("এখন থেকে পার্সেল এই স্টোর থেকে যাবে।", "Parcels now go from this store."));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "কাজটি হয়নি।");
    } finally {
      setBusy("");
    }
  }

  async function disconnect() {
    setBusy("disconnect");
    setError("");
    setNotice("");
    try {
      const next = await api<Settings>("/api/dashboard/courier", { method: "POST", body: JSON.stringify({ action: "disconnect" }) });
      setSettings(next);
      setConfirmOff(false);
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "কাজটি হয়নি।");
    } finally {
      setBusy("");
    }
  }

  const showForm = !connected || editing;
  const formReady =
    formProvider === "pathao"
      ? clientId.trim() !== "" && clientSecret.trim() !== "" && username.trim() !== "" && password !== ""
      : formProvider === "carrybee"
        ? clientId.trim() !== "" && clientSecret.trim() !== "" && clientContext.trim() !== ""
        : apiKey.trim().length >= 8 && secretKey.trim().length >= 8;
  const activeStores = (settings?.stores ?? []).filter((store) => store.active);
  const storesError = settings?.storesError ?? settings?.pathaoStoresError ?? null;

  return (
    <section className={`${panel} p-5 sm:p-6`} style={{ borderColor: `${color}66` }} aria-labelledby="courier-card-title">
      <div className="flex items-start gap-3">
        <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-white" style={{ background: color }}>
          <Truck className="h-5 w-5" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <p className="text-xs font-semibold tracking-wide text-[#5EEAD4]">{tr("কুরিয়ার বুকিং", "Courier booking")}</p>
          <h2 id="courier-card-title" className="mt-0.5 text-lg font-semibold text-white">
            {connected ? tr(`${name} অ্যাকাউন্ট যুক্ত`, `${name} account connected`) : tr("কুরিয়ার অ্যাকাউন্ট যুক্ত করুন", "Connect your courier account")}
          </h2>
          <p className="mt-1 max-w-2xl text-sm leading-6 text-[#94A3B8]">
            {tr(
              "কল করে কনফার্ম করার পর লিড থেকে এক ক্লিকে পার্সেল বুক হবে। কুরিয়ারের সাইটে আবার টাইপ করতে হবে না। ডেলিভারি বা ফেরতের খবর এখানে নিজে থেকে আসবে।",
              "After a call confirms the order, book the parcel from the lead in one click, without typing it again on the courier's site. Delivery and returns update here on their own.",
            )}
          </p>
        </div>
      </div>

      {connected && settings ? (
        <div className="mt-4 rounded-2xl border border-[#10B981]/30 bg-[#10B981]/10 p-4 text-sm">
          <p className="flex flex-wrap items-center gap-2 font-semibold text-[#34D399]">
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            {tr(`${name} যুক্ত আছে`, `${name} is connected`)}
            {settings.apiKeyHint ? <span className="font-numeric text-xs font-normal text-[#94A3B8]">API Key {settings.apiKeyHint}</span> : null}
            {settings.usernameHint ? <span className="font-numeric text-xs font-normal text-[#94A3B8]">{settings.usernameHint}</span> : null}
          </p>
          {settings.balance !== null ? (
            <p className="mt-1 text-white">
              {tr("Steadfast ব্যালান্স", "Steadfast balance")}: <span className="font-numeric font-semibold">{taka(settings.balance)}</span>
            </p>
          ) : null}
          {settings.balanceError ? <p className="mt-1 text-[#FBBF24]">{message(settings.balanceError)}</p> : null}
          {(provider === "pathao" || provider === "carrybee") && activeStores.length > 0 ? (
            <label className="mt-3 grid max-w-md gap-1 text-sm font-semibold text-white">
              {tr("কোন স্টোর থেকে পার্সেল যাবে (পিকআপ)", "Pickup store for parcels")}
              <select
                className={darkField}
                value={settings.storeId ?? ""}
                disabled={busy !== ""}
                onChange={(event) => void chooseStore(event.target.value)}
              >
                {activeStores.map((store) => (
                  <option key={store.id} value={store.id}>
                    {store.name}
                    {store.address ? ` · ${store.address}` : ""}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
          {storesError ? <p className="mt-1 text-[#FBBF24]">{message(storesError)}</p> : null}
          {settings.waiting > 0 ? (
            <button type="button" className="mt-3 inline-flex min-h-10 items-center gap-1.5 rounded-full px-4 text-sm font-semibold text-white" style={{ background: color }} onClick={() => onOpenLeads?.()}>
              <Truck className="h-4 w-4" aria-hidden="true" />
              {tr(`${count(settings.waiting)}টা কনফার্ম লিড পাঠানো বাকি · লিডে যান`, `${settings.waiting} confirmed leads waiting · open Leads`)}
            </button>
          ) : null}
        </div>
      ) : null}

      {connected && settings && !editing ? (
        <ParcelSmsPrefs settings={settings} onChange={(next) => setSettings((current) => (current ? { ...current, ...next } : current))} />
      ) : null}

      {showForm ? (
        <div className="mt-4 grid gap-3">
          <div role="radiogroup" aria-label={tr("কুরিয়ার বাছাই করুন", "Choose a courier")} className="flex flex-wrap gap-2">
            {PROVIDERS.map((option) => (
              <button
                key={option}
                type="button"
                role="radio"
                aria-checked={choice === option}
                onClick={() => setChoice(option)}
                className={`inline-flex min-h-11 items-center gap-2 rounded-full border px-5 text-sm font-semibold ${
                  choice === option ? "border-transparent text-white" : "border-white/10 text-[#CBD5E1]"
                }`}
                style={choice === option ? { background: courierColor(option) } : undefined}
              >
                {choice === option ? <Check className="h-4 w-4" aria-hidden="true" /> : null}
                {courierLabel(option)}
              </button>
            ))}
          </div>
          {editing && connected && choice !== provider ? (
            <p className="rounded-2xl border border-[#F59E0B]/30 bg-[#F59E0B]/10 px-4 py-3 text-sm leading-6 text-[#FBBF24]">
              {tr(
                `${courierLabel(choice)} যুক্ত করলে নতুন পার্সেল সেখানে যাবে। আগে ${name}-এ পাঠানো পার্সেলের খবর ${name}-এর প্যানেলে দেখবেন।`,
                `New parcels will go to ${courierLabel(choice)}. Check parcels already sent to ${name} in ${name}'s own panel.`,
              )}
            </p>
          ) : null}

          {choice === "carrybee" ? (
            <>
              <ol className="grid list-decimal gap-1 pl-5 text-sm leading-6 text-[#CBD5E1]">
                <li>{tr("merchant.carrybee.com-এ লগইন করুন।", "Log in at merchant.carrybee.com.")}</li>
                <li>{tr("সেটিংস বা Developer API অংশে Client ID, Client Secret আর Client Context পাবেন। না পেলে Carrybee-র সাপোর্টে API চালু করতে বলুন।", "Settings or Developer API shows your Client ID, Client Secret and Client Context. If you can't find them, ask Carrybee support to turn on API access.")}</li>
                <li>{tr("তিনটা নিচে বসিয়ে \"যুক্ত করুন\" চাপুন।", "Paste all three below and press \"Connect\".")}</li>
              </ol>
              <label className="grid gap-1 text-sm font-semibold text-white">
                Client ID
                <input className={`${darkField} font-numeric`} type="text" autoComplete="off" value={clientId} onChange={(event) => setClientId(event.target.value)} />
              </label>
              <label className="grid gap-1 text-sm font-semibold text-white">
                Client Secret
                <input className={`${darkField} font-numeric`} type={show ? "text" : "password"} autoComplete="off" value={clientSecret} onChange={(event) => setClientSecret(event.target.value)} />
              </label>
              <label className="grid gap-1 text-sm font-semibold text-white">
                Client Context
                <input className={`${darkField} font-numeric`} type={show ? "text" : "password"} autoComplete="off" value={clientContext} onChange={(event) => setClientContext(event.target.value)} />
              </label>
            </>
          ) : choice === "pathao" ? (
            <>
              <ol className="grid list-decimal gap-1 pl-5 text-sm leading-6 text-[#CBD5E1]">
                <li>{tr("merchant.pathao.com-এ লগইন করুন।", "Log in at merchant.pathao.com.")}</li>
                <li>{tr("মেনু থেকে Developer's API-তে যান। Merchant API Credentials-এ Client ID আর Client Secret পাবেন।", "Open Developer's API in the menu. Merchant API Credentials shows your Client ID and Client Secret.")}</li>
                <li>{tr("দুটো নিচে বসান, সাথে Pathao-তে লগইন করার ইমেইল আর পাসওয়ার্ড দিন। তারপর \"যুক্ত করুন\" চাপুন।", "Paste both below with the email and password you log in to Pathao with, then press \"Connect\".")}</li>
              </ol>
              <label className="grid gap-1 text-sm font-semibold text-white">
                Client ID
                <input className={`${darkField} font-numeric`} type="text" autoComplete="off" value={clientId} onChange={(event) => setClientId(event.target.value)} />
              </label>
              <label className="grid gap-1 text-sm font-semibold text-white">
                Client Secret
                <input className={`${darkField} font-numeric`} type={show ? "text" : "password"} autoComplete="off" value={clientSecret} onChange={(event) => setClientSecret(event.target.value)} />
              </label>
              <label className="grid gap-1 text-sm font-semibold text-white">
                {tr("Pathao লগইন ইমেইল", "Pathao login email")}
                <input className={darkField} type="email" autoComplete="off" value={username} onChange={(event) => setUsername(event.target.value)} />
              </label>
              <label className="grid gap-1 text-sm font-semibold text-white">
                {tr("Pathao পাসওয়ার্ড", "Pathao password")}
                <input className={darkField} type={show ? "text" : "password"} autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} />
              </label>
            </>
          ) : (
            <>
              <ol className="grid list-decimal gap-1 pl-5 text-sm leading-6 text-[#CBD5E1]">
                <li>{tr("steadfast.com.bd-তে লগইন করুন।", "Log in at steadfast.com.bd.")}</li>
                <li>{tr("বাম মেনু থেকে API-তে যান। সেখানে API Key আর Secret Key পাবেন (না থাকলে Generate চাপুন)।", "Open API in the left menu to find your API Key and Secret Key (press Generate if there are none).")}</li>
                <li>{tr("দুটো কপি করে নিচে বসিয়ে \"যুক্ত করুন\" চাপুন।", "Copy both below and press \"Connect\".")}</li>
              </ol>
              <label className="grid gap-1 text-sm font-semibold text-white">
                API Key
                <input className={`${darkField} font-numeric`} type={show ? "text" : "password"} autoComplete="off" value={apiKey} onChange={(event) => setApiKey(event.target.value)} />
              </label>
              <label className="grid gap-1 text-sm font-semibold text-white">
                Secret Key
                <input className={`${darkField} font-numeric`} type={show ? "text" : "password"} autoComplete="off" value={secretKey} onChange={(event) => setSecretKey(event.target.value)} />
              </label>
            </>
          )}
          <button type="button" className="inline-flex w-fit items-center gap-1.5 text-xs font-semibold text-[#94A3B8]" onClick={() => setShow((value) => !value)}>
            {show ? <EyeOff className="h-3.5 w-3.5" aria-hidden="true" /> : <Eye className="h-3.5 w-3.5" aria-hidden="true" />}
            {show ? tr("লুকান", "Hide") : tr("দেখান", "Show")}
          </button>
          <p className="text-xs leading-5 text-[#94A3B8]">{tr("এগুলো গোপন অবস্থায় (encrypted) রাখা হয়, শুধু পার্সেল বুক করতে ব্যবহার হয়। কারও সাথে শেয়ার করবেন না।", "These are stored encrypted and only used to book parcels. Don't share them with anyone.")}</p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className="inline-flex min-h-11 items-center justify-center rounded-full px-5 text-sm font-semibold text-white disabled:opacity-60"
              style={{ background: courierColor(choice) }}
              disabled={busy !== "" || !formReady}
              onClick={() => void connect()}
            >
              {busy === "connect" ? tr("যাচাই করা হচ্ছে…", "Checking…") : tr("যুক্ত করুন", "Connect")}
            </button>
            {editing ? (
              <button type="button" className="min-h-11 rounded-full border border-white/10 px-4 text-sm font-semibold text-white" onClick={() => setEditing(false)}>
                {tr("বাতিল", "Cancel")}
              </button>
            ) : null}
          </div>
        </div>
      ) : null}

      {connected && settings?.webhookToken && !editing ? (
        <details className="group mt-4 rounded-2xl border border-white/10 p-4">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-semibold text-white">
            {tr("ডেলিভারির খবর সাথে সাথে পেতে (Webhook, প্রস্তাবিত)", "Get delivery updates instantly (webhook, recommended)")}
            <ChevronDown className="h-4 w-4 shrink-0 text-[#94A3B8] transition group-open:rotate-180" aria-hidden="true" />
          </summary>
          <p className="mt-2 text-sm leading-6 text-[#94A3B8]">
            {tr(
              "এটা না দিলেও প্যানেল খোলা থাকলে কিছুক্ষণ পরপর স্ট্যাটাস আপডেট হবে। দিলে ডেলিভারি বা ফেরত হওয়ামাত্র খবর আসবে, ফোনে notification-ও যাবে।",
              "Without it, statuses still update every so often while the panel is open. With it, deliveries and returns arrive the moment they happen, with a phone notification.",
            )}
          </p>
          {provider === "carrybee" ? (
            <ol className="mt-2 grid list-decimal gap-1 pl-5 text-sm leading-6 text-[#CBD5E1]">
              <li>{tr("Carrybee প্যানেলে সেটিংস → Webhook-এ যান।", "In Carrybee, open Settings → Webhook.")}</li>
              <li>{tr("Webhook URL-এ নিচের লিংক, আর Secret-এ নিচের টোকেন বসান।", "Paste the link below as the Webhook URL and the token as the Secret.")}</li>
              <li>{tr("Save চাপুন। Carrybee একবার যাচাই করে নেবে, তারপর চালু হবে।", "Press Save. Carrybee checks it once, then it turns on.")}</li>
            </ol>
          ) : provider === "pathao" ? (
            <ol className="mt-2 grid list-decimal gap-1 pl-5 text-sm leading-6 text-[#CBD5E1]">
              <li>{tr("Pathao প্যানেলে Developer's API → Webhook Integration-এ যান।", "In Pathao, open Developer's API → Webhook Integration.")}</li>
              <li>{tr("Callback URL-এ নিচের লিংক, আর Secret-এ নিচের টোকেন বসান।", "Paste the link below as the Callback URL and the token as the Secret.")}</li>
              <li>{tr("সব ইভেন্ট (Events) চালু রেখে Save চাপুন।", "Keep all events ticked and press Save.")}</li>
            </ol>
          ) : (
            <ol className="mt-2 grid list-decimal gap-1 pl-5 text-sm leading-6 text-[#CBD5E1]">
              <li>{tr("Steadfast প্যানেলে API → Webhook-এ যান।", "In Steadfast, open API → Webhook.")}</li>
              <li>{tr("Callback URL-এ নিচের লিংক, আর Auth Token-এ নিচের টোকেন বসান।", "Paste the link below as the Callback URL and the token as the Auth Token.")}</li>
              <li>{tr("Save চাপুন।", "Press Save.")}</li>
            </ol>
          )}
          <div className="mt-3 grid gap-3">
            <CopyField label="Callback URL" value={settings.webhookUrl} />
            <CopyField label={provider === "steadfast" ? "Auth Token" : "Secret"} value={settings.webhookToken} />
          </div>
        </details>
      ) : null}

      {connected && !editing ? (
        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            className="min-h-10 rounded-full border border-white/10 px-4 text-sm font-semibold text-white"
            onClick={() => {
              setChoice(provider);
              setEditing(true);
            }}
          >
            {tr("Key বা কুরিয়ার বদলান", "Change keys or courier")}
          </button>
          {confirmOff ? (
            <>
              <button type="button" className="min-h-10 rounded-full border border-[#EF4444]/40 bg-[#EF4444]/10 px-4 text-sm font-semibold text-[#FCA5A5] disabled:opacity-60" disabled={busy !== ""} onClick={() => void disconnect()}>
                {busy === "disconnect" ? tr("সরানো হচ্ছে…", "Removing…") : tr("হ্যাঁ, সংযোগ সরান", "Yes, disconnect")}
              </button>
              <button type="button" className="min-h-10 rounded-full border border-white/10 px-4 text-sm font-semibold text-white" onClick={() => setConfirmOff(false)}>
                {tr("না", "No")}
              </button>
            </>
          ) : (
            <button type="button" className="min-h-10 rounded-full border border-[#EF4444]/40 px-4 text-sm font-semibold text-[#FCA5A5]" onClick={() => setConfirmOff(true)}>
              {tr("সংযোগ সরান", "Disconnect")}
            </button>
          )}
        </div>
      ) : null}

      {notice ? (
        <p role="status" className="mt-4 rounded-2xl border border-[#10B981]/30 bg-[#10B981]/10 px-4 py-3 text-sm leading-6 text-[#34D399]">
          {notice}
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="mt-4 rounded-2xl border border-[#EF4444]/30 bg-[#EF4444]/10 px-4 py-3 text-sm leading-6 text-[#FCA5A5]">
          {message(error)}
        </p>
      ) : null}
    </section>
  );
}
