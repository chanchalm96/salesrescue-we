"use client";

import { api } from "@/lib/api-client";
import { DEFAULT_SMS_TEMPLATE } from "@/lib/sms-template";
import { darkField, panel } from "@/components/dashboard/theme";
import type { StoreSettings } from "@/lib/view-types";
import { MessageSquare, Send, Store, Truck, Wallet } from "lucide-react";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";

export function SettingsTab({ focus = null, jump = 0 }: { focus?: "cod" | "telegram" | null; jump?: number }) {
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

  useEffect(() => {
    if (!focus || !settings) return;
    document.getElementById(`settings-${focus}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [focus, jump, settings]);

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

  if (!settings && !error) return <p className="text-sm text-[#94A3B8]">সেটিংস লোড হচ্ছে…</p>;
  if (!settings) return <p className="text-sm text-[#FCA5A5]">{error}</p>;

  return (
    <form className="grid gap-4" onSubmit={onSubmit}>
      <Section id="settings-profile" icon={<Store className="h-5 w-5" aria-hidden="true" />} title="স্টোর প্রোফাইল" subtitle="নাম, মালিক ও যে প্ল্যাটফর্মে বিক্রি করেন">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="স্টোরের নাম">
            <input className={darkField} value={settings.name} onChange={(event) => update("name", event.target.value)} />
          </Field>
          <Field label="আপনার নাম">
            <input className={darkField} value={settings.ownerName} onChange={(event) => update("ownerName", event.target.value)} />
          </Field>
        </div>
        <Field label="ফোন">
          <input className={darkField} value={settings.phone ?? ""} onChange={(event) => update("phone", event.target.value)} />
        </Field>
        <p className="text-sm text-[#94A3B8]">
          ইমেইল: <span className="font-medium text-white">{settings.email}</span>
        </p>
        <Field label="প্ল্যাটফর্ম">
          <select className={darkField} value={settings.platform} onChange={(event) => update("platform", event.target.value)}>
            <option value="woocommerce">WooCommerce</option>
            <option value="shopify">Shopify</option>
            <option value="custom">কাস্টম ওয়েবসাইট</option>
            <option value="facebook">Facebook পেজ</option>
          </select>
        </Field>
        <Field label="গড় রিটার্ন খরচ (৳)">
          <input className={darkField} inputMode="numeric" value={settings.avgReturnCost} onChange={(event) => update("avgReturnCost", Number(event.target.value) || 0)} />
        </Field>
      </Section>

      <Section id="settings-cod" icon={<Wallet className="h-5 w-5" aria-hidden="true" />} title="স্মার্ট আংশিক COD ও bKash/Nagad" subtitle="ঝুঁকিপূর্ণ অর্ডারে কত অগ্রিম লাগবে">
        <label className="flex min-h-12 items-center gap-3 rounded-2xl border border-white/10 bg-white/5 px-3 text-sm font-medium text-white">
          <input className="h-4 w-4 accent-emerald" type="checkbox" checked={settings.partialCodEnabled} onChange={(event) => update("partialCodEnabled", event.target.checked)} />
          আংশিক COD চালু
        </label>
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="রিস্ক থ্রেশহোল্ড (%)">
            <input className={darkField} inputMode="numeric" value={settings.riskThreshold} onChange={(event) => update("riskThreshold", Number(event.target.value) || 0)} />
          </Field>
          <Field label="ঢাকার অগ্রিম (৳)">
            <input className={darkField} inputMode="numeric" value={settings.dhakaAdvance} onChange={(event) => update("dhakaAdvance", Number(event.target.value) || 0)} />
          </Field>
          <Field label="ঢাকার বাইরের অগ্রিম (৳)">
            <input className={darkField} inputMode="numeric" value={settings.outsideDhakaAdvance} onChange={(event) => update("outsideDhakaAdvance", Number(event.target.value) || 0)} />
          </Field>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="bKash নম্বর">
            <input className={darkField} value={settings.bkashNumber} onChange={(event) => update("bkashNumber", event.target.value)} />
          </Field>
          <Field label="Nagad নম্বর">
            <input className={darkField} value={settings.nagadNumber} onChange={(event) => update("nagadNumber", event.target.value)} />
          </Field>
        </div>
      </Section>

      <Section id="settings-courier" icon={<Truck className="h-5 w-5" aria-hidden="true" />} title="কুরিয়ার রেশিও API" subtitle="কী না থাকলে চেক স্টোর হিস্ট্রি / আনভেরিফায়েড থাকবে">
        <Field label="প্রোভাইডার">
          <select className={darkField} value={settings.courierApiProvider} onChange={(event) => update("courierApiProvider", event.target.value)}>
            <option value="manual">ম্যানুয়াল / স্টোর হিস্ট্রি</option>
            <option value="bdcourier">BD Courier</option>
          </select>
        </Field>
        <Field label="API কী">
          <input className={darkField} value={settings.courierApiKey} onChange={(event) => update("courierApiKey", event.target.value)} />
        </Field>
      </Section>

      <Section id="settings-sms" icon={<MessageSquare className="h-5 w-5" aria-hidden="true" />} title="৩০-মিনিট বাংলা SMS গেটওয়ে" subtitle="অসম্পূর্ণ লিডে বাংলা বার্তা">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="প্রোভাইডার">
            <select className={darkField} value={settings.smsProvider} onChange={(event) => update("smsProvider", event.target.value)}>
              <option value="none">কোনোটি নয়</option>
              <option value="greenweb">Greenweb</option>
              <option value="bulksmsbd">BulkSMSBD</option>
              <option value="custom_http">কাস্টম HTTP</option>
            </select>
          </Field>
          <Field label="কত মিনিট পর SMS">
            <input className={darkField} inputMode="numeric" value={settings.smsDelayMinutes} onChange={(event) => update("smsDelayMinutes", Number(event.target.value) || 30)} />
          </Field>
        </div>
        <Field label="API কী বা কাস্টম URL">
          <input className={darkField} value={settings.smsApiKey} onChange={(event) => update("smsApiKey", event.target.value)} />
        </Field>
        <Field label="সেন্ডার আইডি">
          <input className={darkField} value={settings.smsSenderId} onChange={(event) => update("smsSenderId", event.target.value)} />
        </Field>
        <Field label="বাংলা টেমপ্লেট">
          <textarea className={`${darkField} min-h-28 py-3`} value={settings.smsTemplateBn} placeholder={DEFAULT_SMS_TEMPLATE} onChange={(event) => update("smsTemplateBn", event.target.value)} />
        </Field>
        <p className="text-sm text-[#94A3B8]">
          {"{name}"}, {"{store}"} ও {"{amount}"} বসবে।
        </p>
      </Section>

      <Section id="settings-telegram" icon={<Send className="h-5 w-5" aria-hidden="true" />} title="সাপ্তাহিক Telegram ROI রিপোর্ট" subtitle="আসল সংখ্যা পাঠায়, নমুনা নয়">
        <Field label="বট টোকেন">
          <input className={darkField} value={settings.telegramBotToken} onChange={(event) => update("telegramBotToken", event.target.value)} />
        </Field>
        <Field label="চ্যাট আইডি">
          <input className={darkField} value={settings.telegramChatId} onChange={(event) => update("telegramChatId", event.target.value)} />
        </Field>
        <button type="button" className="glow-btn w-full sm:w-auto" onClick={() => void sendTest()} disabled={testing}>
          {testing ? "পাঠানো হচ্ছে…" : "টেস্ট রিপোর্ট পাঠান"}
        </button>
      </Section>

      {notice ? (
        <p role="status" className="notice-pop rounded-2xl border border-[#10B981]/30 bg-[#10B981]/10 px-4 py-3 text-sm leading-6 text-[#34D399]">
          {notice}
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="rounded-2xl border border-[#EF4444]/30 bg-[#EF4444]/10 px-4 py-3 text-sm leading-6 text-[#FCA5A5]">
          {error}
        </p>
      ) : null}
      <button className="glow-btn w-full sm:w-auto" type="submit" disabled={pending}>
        {pending ? "সেভ হচ্ছে…" : "সেটিংস সেভ করুন"}
      </button>
    </form>
  );
}

function Section({
  id,
  icon,
  title,
  subtitle,
  children,
}: {
  id: string;
  icon: ReactNode;
  title: string;
  subtitle: string;
  children: ReactNode;
}) {
  return (
    <section id={id} className={`${panel} scroll-mt-40 p-5 sm:p-6`}>
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#10B981]/15 text-[#34D399]">{icon}</span>
        <div>
          <h2 className="text-lg font-semibold text-white">{title}</h2>
          <p className="mt-1 text-sm leading-6 text-[#94A3B8]">{subtitle}</p>
        </div>
      </div>
      <div className="mt-5 grid gap-3">{children}</div>
    </section>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="grid gap-1.5 text-sm font-medium text-white/80">
      {label}
      {children}
    </label>
  );
}
