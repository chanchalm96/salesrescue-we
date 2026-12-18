"use client";

import { api } from "@/lib/api-client";
import { DEFAULT_SMS_TEMPLATE } from "@/lib/sms-template";
import { card, primaryBtn, secondaryBtn, textField } from "@/lib/ui";
import type { StoreSettings } from "@/lib/view-types";
import { useEffect, useState, type FormEvent } from "react";

export function SettingsTab() {
  const [settings, setSettings] = useState<StoreSettings | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [pending, setPending] = useState(false);
  const [testing, setTesting] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    api<{ settings: StoreSettings }>("/api/dashboard/settings", { signal: controller.signal })
      .then((data) => setSettings(data.settings))
      .catch((caught: unknown) => {
        if (!controller.signal.aborted) setError(caught instanceof Error ? caught.message : "সেটিংস লোড করা যায়নি।");
      });
    return () => controller.abort();
  }, []);

  function update<K extends keyof StoreSettings>(key: K, value: StoreSettings[K]) {
    setSettings((current) => (current ? { ...current, [key]: value } : current));
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!settings) return;
    setPending(true);
    setError("");
    setNotice("");
    try {
      const data = await api<{ settings: StoreSettings }>("/api/dashboard/settings", {
        method: "PATCH",
        body: JSON.stringify(settings),
      });
      setSettings(data.settings);
      setNotice("সেটিংস সেভ হয়েছে।");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "সেভ করা যায়নি।");
    } finally {
      setPending(false);
    }
  }

  async function sendTest() {
    setTesting(true);
    setError("");
    setNotice("");
    try {
      await api("/api/reports/telegram", { method: "POST", body: "{}" });
      setNotice("টেস্ট রিপোর্ট পাঠানো হয়েছে।");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "রিপোর্ট পাঠানো যায়নি।");
    } finally {
      setTesting(false);
    }
  }

  if (!settings && !error) return <p className="text-sm text-muted">সেটিংস লোড হচ্ছে…</p>;
  if (!settings) return <p className="text-sm text-danger">{error}</p>;

  return (
    <form className="grid gap-4" onSubmit={onSubmit}>
      <section className={`${card} grid gap-3 p-5`}>
        <h2 className="text-lg font-semibold text-ink">স্টোর প্রোফাইল</h2>
        <label className="grid gap-1 text-sm font-medium">স্টোরের নাম<input className={textField} value={settings.name} onChange={(event) => update("name", event.target.value)} /></label>
        <label className="grid gap-1 text-sm font-medium">আপনার নাম<input className={textField} value={settings.ownerName} onChange={(event) => update("ownerName", event.target.value)} /></label>
        <label className="grid gap-1 text-sm font-medium">ফোন<input className={textField} value={settings.phone ?? ""} onChange={(event) => update("phone", event.target.value)} /></label>
        <p className="text-sm text-muted">ইমেইল: {settings.email}</p>
        <label className="grid gap-1 text-sm font-medium">
          প্ল্যাটফর্ম
          <select className={textField} value={settings.platform} onChange={(event) => update("platform", event.target.value)}>
            <option value="woocommerce">WooCommerce</option>
            <option value="shopify">Shopify</option>
            <option value="custom">কাস্টম ওয়েবসাইট</option>
            <option value="facebook">Facebook পেজ</option>
          </select>
        </label>
        <label className="grid gap-1 text-sm font-medium">
          গড় রিটার্ন খরচ (৳)
          <input className={textField} inputMode="numeric" value={settings.avgReturnCost} onChange={(event) => update("avgReturnCost", Number(event.target.value) || 0)} />
        </label>
      </section>

      <section className={`${card} grid gap-3 p-5`}>
        <h2 className="text-lg font-semibold text-ink">স্মার্ট আংশিক COD</h2>
        <label className="flex min-h-11 items-center gap-2 text-sm">
          <input type="checkbox" checked={settings.partialCodEnabled} onChange={(event) => update("partialCodEnabled", event.target.checked)} />
          আংশিক COD চালু
        </label>
        <label className="grid gap-1 text-sm font-medium">রিস্ক থ্রেশহোল্ড (%)<input className={textField} inputMode="numeric" value={settings.riskThreshold} onChange={(event) => update("riskThreshold", Number(event.target.value) || 0)} /></label>
        <label className="grid gap-1 text-sm font-medium">ঢাকার অগ্রিম (৳)<input className={textField} inputMode="numeric" value={settings.dhakaAdvance} onChange={(event) => update("dhakaAdvance", Number(event.target.value) || 0)} /></label>
        <label className="grid gap-1 text-sm font-medium">ঢাকার বাইরের অগ্রিম (৳)<input className={textField} inputMode="numeric" value={settings.outsideDhakaAdvance} onChange={(event) => update("outsideDhakaAdvance", Number(event.target.value) || 0)} /></label>
        <label className="grid gap-1 text-sm font-medium">bKash নম্বর<input className={textField} value={settings.bkashNumber} onChange={(event) => update("bkashNumber", event.target.value)} /></label>
        <label className="grid gap-1 text-sm font-medium">Nagad নম্বর<input className={textField} value={settings.nagadNumber} onChange={(event) => update("nagadNumber", event.target.value)} /></label>
      </section>

      <section className={`${card} grid gap-3 p-5`}>
        <h2 className="text-lg font-semibold text-ink">কুরিয়ার API</h2>
        <label className="grid gap-1 text-sm font-medium">
          প্রোভাইডার
          <select className={textField} value={settings.courierApiProvider} onChange={(event) => update("courierApiProvider", event.target.value)}>
            <option value="manual">ম্যানুয়াল / স্টোর হিস্ট্রি</option>
            <option value="bdcourier">BD Courier</option>
          </select>
        </label>
        <label className="grid gap-1 text-sm font-medium">API কী<input className={textField} value={settings.courierApiKey} onChange={(event) => update("courierApiKey", event.target.value)} /></label>
        <p className="text-sm leading-6 text-muted">কী না থাকলে চেক স্টোর হিস্ট্রি / আনভেরিফায়েড থাকবে।</p>
      </section>

      <section className={`${card} grid gap-3 p-5`}>
        <h2 className="text-lg font-semibold text-ink">SMS গেটওয়ে</h2>
        <label className="grid gap-1 text-sm font-medium">
          প্রোভাইডার
          <select className={textField} value={settings.smsProvider} onChange={(event) => update("smsProvider", event.target.value)}>
            <option value="none">কোনোটি নয়</option>
            <option value="greenweb">Greenweb</option>
            <option value="bulksmsbd">BulkSMSBD</option>
            <option value="custom_http">কাস্টম HTTP</option>
          </select>
        </label>
        <label className="grid gap-1 text-sm font-medium">API কী বা কাস্টম URL<input className={textField} value={settings.smsApiKey} onChange={(event) => update("smsApiKey", event.target.value)} /></label>
        <label className="grid gap-1 text-sm font-medium">সেন্ডার আইডি<input className={textField} value={settings.smsSenderId} onChange={(event) => update("smsSenderId", event.target.value)} /></label>
        <label className="grid gap-1 text-sm font-medium">কত মিনিট পর SMS<input className={textField} inputMode="numeric" value={settings.smsDelayMinutes} onChange={(event) => update("smsDelayMinutes", Number(event.target.value) || 30)} /></label>
        <label className="grid gap-1 text-sm font-medium">
          বাংলা টেমপ্লেট
          <textarea className={`${textField} min-h-28 py-3`} value={settings.smsTemplateBn} placeholder={DEFAULT_SMS_TEMPLATE} onChange={(event) => update("smsTemplateBn", event.target.value)} />
        </label>
        <p className="text-sm text-muted">{"{name}"}, {"{store}"} ও {"{amount}"} বসবে।</p>
      </section>

      <section className={`${card} grid gap-3 p-5`}>
        <h2 className="text-lg font-semibold text-ink">টেলিগ্রাম</h2>
        <label className="grid gap-1 text-sm font-medium">বট টোকেন<input className={textField} value={settings.telegramBotToken} onChange={(event) => update("telegramBotToken", event.target.value)} /></label>
        <label className="grid gap-1 text-sm font-medium">চ্যাট আইডি<input className={textField} value={settings.telegramChatId} onChange={(event) => update("telegramChatId", event.target.value)} /></label>
        <button type="button" className={secondaryBtn} onClick={() => void sendTest()} disabled={testing}>
          {testing ? "পাঠানো হচ্ছে…" : "টেস্ট রিপোর্ট পাঠান"}
        </button>
      </section>

      {notice ? <p className="text-sm text-ink">{notice}</p> : null}
      {error ? <p className="text-sm text-danger">{error}</p> : null}
      <button className={primaryBtn} type="submit" disabled={pending}>{pending ? "সেভ হচ্ছে…" : "সেটিংস সেভ করুন"}</button>
    </form>
  );
}
