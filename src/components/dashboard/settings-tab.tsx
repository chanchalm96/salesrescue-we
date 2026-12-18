"use client";

import { CourierPlanBadge } from "@/components/dashboard/courier-plan";
import { useI18n } from "@/components/dashboard/prefs";
import { api } from "@/lib/api-client";
import type { CourierPlan } from "@/lib/courier";
import { DEFAULT_SMS_TEMPLATE } from "@/lib/sms-template";
import { darkField, panel } from "@/components/dashboard/theme";
import type { StoreSettings } from "@/lib/view-types";
import { MessageSquare, Send, Store, Truck, Wallet } from "lucide-react";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";

export function SettingsTab({ focus = null, jump = 0 }: { focus?: "cod" | "telegram" | null; jump?: number }) {
  const { t, message } = useI18n();
  const copy = t.settings;
  const [settings, setSettings] = useState<StoreSettings | null>(null);
  const [courierPlan, setCourierPlan] = useState<CourierPlan | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [pending, setPending] = useState(false);
  const [testing, setTesting] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    api<{ settings: StoreSettings; courierPlan: CourierPlan }>("/api/dashboard/settings", { signal: controller.signal })
      .then((data) => {
        setSettings(data.settings);
        setCourierPlan(data.courierPlan);
      })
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
      const data = await api<{ settings: StoreSettings; courierPlan: CourierPlan }>("/api/dashboard/settings", {
        method: "PATCH",
        body: JSON.stringify(settings),
      });
      setSettings(data.settings);
      setCourierPlan(data.courierPlan);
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

  if (!settings && !error) return <p className="text-sm text-[#94A3B8]">{copy.loading}</p>;
  if (!settings) return <p className="text-sm text-[#FCA5A5]">{message(error)}</p>;

  return (
    <form className="grid gap-4" onSubmit={onSubmit}>
      <Section id="settings-profile" icon={<Store className="h-5 w-5" aria-hidden="true" />} title={copy.profileTitle} subtitle={copy.profileSub}>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label={copy.storeName}>
            <input className={darkField} value={settings.name} onChange={(event) => update("name", event.target.value)} />
          </Field>
          <Field label={copy.ownerName}>
            <input className={darkField} value={settings.ownerName} onChange={(event) => update("ownerName", event.target.value)} />
          </Field>
        </div>
        <Field label={copy.phone}>
          <input className={darkField} value={settings.phone ?? ""} onChange={(event) => update("phone", event.target.value)} />
        </Field>
        <p className="text-sm text-[#94A3B8]">
          {copy.email}: <span className="font-medium text-white">{settings.email}</span>
        </p>
        <Field label={copy.platform}>
          <select className={darkField} value={settings.platform} onChange={(event) => update("platform", event.target.value)}>
            <option value="woocommerce">{t.platforms.woocommerce}</option>
            <option value="shopify">{t.platforms.shopify}</option>
            <option value="custom">{t.platforms.custom}</option>
            <option value="facebook">{t.platforms.facebook}</option>
          </select>
        </Field>
        <Field label={copy.returnCost}>
          <input className={darkField} inputMode="numeric" value={settings.avgReturnCost} onChange={(event) => update("avgReturnCost", Number(event.target.value) || 0)} />
        </Field>
      </Section>

      <Section id="settings-cod" icon={<Wallet className="h-5 w-5" aria-hidden="true" />} title={copy.codTitle} subtitle={copy.codSub}>
        <label className="flex min-h-12 items-center gap-3 rounded-2xl border border-white/10 bg-white/5 px-3 text-sm font-medium text-white">
          <input className="h-4 w-4 accent-emerald" type="checkbox" checked={settings.partialCodEnabled} onChange={(event) => update("partialCodEnabled", event.target.checked)} />
          {copy.codOn}
        </label>
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label={copy.threshold}>
            <input className={darkField} inputMode="numeric" value={settings.riskThreshold} onChange={(event) => update("riskThreshold", Number(event.target.value) || 0)} />
          </Field>
          <Field label={copy.dhakaAdvance}>
            <input className={darkField} inputMode="numeric" value={settings.dhakaAdvance} onChange={(event) => update("dhakaAdvance", Number(event.target.value) || 0)} />
          </Field>
          <Field label={copy.outsideAdvance}>
            <input className={darkField} inputMode="numeric" value={settings.outsideDhakaAdvance} onChange={(event) => update("outsideDhakaAdvance", Number(event.target.value) || 0)} />
          </Field>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label={copy.bkash}>
            <input className={darkField} value={settings.bkashNumber} onChange={(event) => update("bkashNumber", event.target.value)} />
          </Field>
          <Field label={copy.nagad}>
            <input className={darkField} value={settings.nagadNumber} onChange={(event) => update("nagadNumber", event.target.value)} />
          </Field>
        </div>
      </Section>

      <Section id="settings-courier" icon={<Truck className="h-5 w-5" aria-hidden="true" />} title={copy.courierTitle} subtitle={copy.courierSub}>
        <CourierPlanBadge plan={courierPlan} />
        <Field label={copy.provider}>
          <select
            className={darkField}
            value={settings.courierApiProvider === "bdcourier" ? "bdcourier" : "manual"}
            onChange={(event) => {
              const own = event.target.value === "bdcourier";
              setSettings((current) =>
                current
                  ? {
                      ...current,
                      courierApiProvider: own ? "bdcourier" : "manual",
                      courierApiKey: own ? current.courierApiKey : "",
                    }
                  : current,
              );
            }}
          >
            <option value="manual">{t.courierPlan.builtinOption}</option>
            <option value="bdcourier">{t.courierPlan.ownOption}</option>
          </select>
        </Field>
        <Field label={t.courierPlan.byok}>
          <input
            className={darkField}
            autoComplete="off"
            spellCheck={false}
            placeholder={t.courierPlan.keyPlaceholder}
            value={settings.courierApiKey}
            onChange={(event) => {
              const value = event.target.value;
              setSettings((current) =>
                current
                  ? {
                      ...current,
                      courierApiKey: value,
                      courierApiProvider: value.trim() ? "bdcourier" : "manual",
                    }
                  : current,
              );
            }}
          />
        </Field>
        <p className="text-sm leading-6 text-[#94A3B8]">{t.courierPlan.keyHint}</p>
        {settings.courierApiProvider === "bdcourier" && !settings.courierApiKey.trim() ? (
          <p className="text-sm leading-6 text-[#FBBF24]">{t.courierPlan.ownPending}</p>
        ) : null}
      </Section>

      <Section id="settings-sms" icon={<MessageSquare className="h-5 w-5" aria-hidden="true" />} title={copy.smsTitle} subtitle={copy.smsSub}>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label={copy.provider}>
            <select className={darkField} value={settings.smsProvider} onChange={(event) => update("smsProvider", event.target.value)}>
              <option value="none">{copy.smsNone}</option>
              <option value="greenweb">Greenweb</option>
              <option value="bulksmsbd">BulkSMSBD</option>
              <option value="custom_http">{copy.smsCustom}</option>
            </select>
          </Field>
          <Field label={copy.smsDelay}>
            <input className={darkField} inputMode="numeric" value={settings.smsDelayMinutes} onChange={(event) => update("smsDelayMinutes", Number(event.target.value) || 30)} />
          </Field>
        </div>
        <Field label={copy.smsKey}>
          <input className={darkField} value={settings.smsApiKey} onChange={(event) => update("smsApiKey", event.target.value)} />
        </Field>
        <Field label={copy.smsSender}>
          <input className={darkField} value={settings.smsSenderId} onChange={(event) => update("smsSenderId", event.target.value)} />
        </Field>
        <Field label={copy.smsTemplate}>
          <textarea className={`${darkField} min-h-28 py-3`} value={settings.smsTemplateBn} placeholder={DEFAULT_SMS_TEMPLATE} onChange={(event) => update("smsTemplateBn", event.target.value)} />
        </Field>
        <p className="text-sm text-[#94A3B8]">{copy.smsTokens}</p>
      </Section>

      <Section id="settings-telegram" icon={<Send className="h-5 w-5" aria-hidden="true" />} title={copy.tgTitle} subtitle={copy.tgSub}>
        <Field label={copy.tgToken}>
          <input className={darkField} value={settings.telegramBotToken} onChange={(event) => update("telegramBotToken", event.target.value)} />
        </Field>
        <Field label={copy.tgChat}>
          <input className={darkField} value={settings.telegramChatId} onChange={(event) => update("telegramChatId", event.target.value)} />
        </Field>
        <button type="button" className="glow-btn w-full sm:w-auto" onClick={() => void sendTest()} disabled={testing}>
          {testing ? copy.sending : copy.test}
        </button>
      </Section>

      <div className="sticky bottom-3 z-30 flex flex-col gap-3 rounded-[1.25rem] border border-white/[0.08] bg-[#101614] p-3 shadow-[0_-12px_40px_rgba(0,0,0,0.35)] sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0 text-sm leading-6" aria-live="polite">
          {notice ? (
            <p role="status" className="notice-pop text-[#34D399]">
              {message(notice)}
            </p>
          ) : null}
          {error ? (
            <p role="alert" className="text-[#FCA5A5]">
              {message(error)}
            </p>
          ) : null}
        </div>
        <button className="glow-btn w-full shrink-0 sm:w-auto" type="submit" disabled={pending}>
          {pending ? copy.saving : copy.save}
        </button>
      </div>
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
