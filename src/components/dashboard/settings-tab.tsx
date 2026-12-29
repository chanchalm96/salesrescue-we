"use client";

import { ShopsSection } from "@/components/dashboard/shops";

import { CourierPlanBadge } from "@/components/dashboard/courier-plan";
import { useI18n } from "@/components/dashboard/prefs";
import { api } from "@/lib/api-client";
import type { CourierPlan } from "@/lib/courier";
import { DEFAULT_FOLLOWUP_TEMPLATE, DEFAULT_SMS_TEMPLATE } from "@/lib/sms-template";
import { darkField, panel } from "@/components/dashboard/theme";
import { formatLeadWhen } from "@/lib/locale-format";
import type { StoreSettings } from "@/lib/view-types";
import { DEFAULT_WA_TEMPLATES, WA_BODY_MAX, WA_PLACEHOLDERS, WA_TEMPLATE_LIMIT, WA_TITLE_MAX, type WaTemplate } from "@/lib/wa-templates";
import { Activity, CircleHelp, Eye, EyeOff, Globe, KeyRound, MessageCircle, MessageSquare, Plus, Send, Star, Store, Trash2, Truck, UserX, Wallet } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";

export function SettingsTab({ focus = null, jump = 0 }: { focus?: "cod" | "telegram" | "sms" | null; jump?: number }) {
  const { t, message, locale, tr } = useI18n();
  const date = (iso: string) => formatLeadWhen(iso, locale);
  const bn = locale === "bn";
  const copy = t.settings;
  const [settings, setSettings] = useState<StoreSettings | null>(null);
  const [courierPlan, setCourierPlan] = useState<CourierPlan | null>(null);
  const [features, setFeatures] = useState<string[] | null>(null);
  const locked = (feature: string) => features !== null && !features.includes(feature);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [pending, setPending] = useState(false);
  const [testing, setTesting] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    api<{ settings: StoreSettings; courierPlan: CourierPlan; features?: string[] }>("/api/dashboard/settings", { signal: controller.signal })
      .then((data) => {
        setSettings(data.settings);
        setCourierPlan(data.courierPlan);
        setFeatures(data.features ?? null);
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
        {Math.max(settings.dhakaAdvance, settings.outsideDhakaAdvance) > 150 ? (
          <p className="rounded-xl border border-[#F59E0B]/30 bg-[#F59E0B]/10 px-3 py-2 text-xs leading-5 text-[#FBBF24]">
            {tr(
              "অগ্রিম ডেলিভারি চার্জের চেয়ে বেশি রাখছেন। ডিজিটাল কমার্স নির্দেশিকা ২০২১ অনুযায়ী ৪৮ ঘণ্টার মধ্যে কুরিয়ারে না দিলে পণ্যের দামের ১০%-এর বেশি অগ্রিম নেওয়া ঝুঁকিপূর্ণ। ডেলিভারি চার্জের সমান রাখাই নিরাপদ।",
              "This advance is more than a delivery charge. Under the 2021 Digital Commerce Guidelines, taking more than 10% of the price in advance is risky unless the parcel goes to the courier within 48 hours. Keeping it at the delivery charge is safest.",
            )}
          </p>
        ) : null}
        <div className="grid gap-3 rounded-2xl border border-white/10 p-4">
          <p className="text-sm font-semibold text-white">{tr("খুব ঝুঁকির নম্বর", "Very risky numbers")}</p>
          <p className="text-xs leading-5 text-[#94A3B8]">
            {tr(
              "যাদের ডেলিভারি রেশিও খুবই কম, তাদের জন্য আলাদা নিয়ম। আংশিক COD চালু থাকলে কাজ করবে।",
              "A separate rule for numbers with a very low delivery ratio. Works when partial COD is on.",
            )}
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label={tr("রেশিও এর নিচে হলে (%)", "When the ratio is below (%)")}>
              <input className={darkField} inputMode="numeric" value={settings.redThreshold} onChange={(event) => update("redThreshold", Math.min(100, Number(event.target.value) || 0))} />
            </Field>
            <Field label={tr("যা হবে", "What happens")}>
              <select className={darkField} value={settings.redAction} onChange={(event) => update("redAction", event.target.value as typeof settings.redAction)}>
                <option value="advance">{tr("শুধু ডেলিভারি চার্জ অগ্রিম (অন্য ঝুঁকির মতো)", "Delivery charge in advance (like other risky ones)")}</option>
                <option value="full">{tr("পুরো টাকা অগ্রিম (bKash/Nagad)", "Whole amount in advance (bKash/Nagad)")}</option>
                <option value="block">{tr("অর্ডার নেওয়া হবে না", "Don't take the order")}</option>
              </select>
            </Field>
          </div>
          {settings.redAction === "full" ? (
            <p className="text-xs leading-5 text-[#94A3B8]">
              {tr(
                "পুরো টাকা নিলে ৪৮ ঘণ্টার মধ্যে কুরিয়ারে দিন। অর্ডারের মোট দাম জানা না গেলে (পুরোনো প্লাগইন) শুধু ডেলিভারি চার্জ চাওয়া হবে।",
                "When you take the full amount, hand the parcel to the courier within 48 hours. If the order total isn't known (older plugin), only the delivery charge is asked.",
              )}
            </p>
          ) : settings.redAction === "block" ? (
            <p className="text-xs leading-5 text-[#94A3B8]">
              {tr("কিছু আসল কাস্টমারও ফিরে যেতে পারেন। প্রথমে \"পুরো টাকা অগ্রিম\" চেষ্টা করে দেখুন।", "Some genuine buyers may leave too. Try \"Whole amount in advance\" first.")}
            </p>
          ) : null}
        </div>
        <label className="flex cursor-pointer items-start justify-between gap-4 rounded-2xl border border-white/10 p-4">
          <span className="min-w-0">
            <span className="block text-sm font-semibold text-white">{tr("নতুন বা ঝুঁকির নম্বরে SMS কোড দিয়ে যাচাই", "Verify new or risky numbers with an SMS code")}</span>
            <span className="mt-0.5 block text-xs leading-5 text-[#94A3B8]">
              {tr(
                "ফেসবুক অর্ডার পেজে নতুন (অচেনা) বা ঝুঁকির নম্বর থেকে অর্ডার এলে কাস্টমারের ফোনে ৬ সংখ্যার কোড যাবে। কোড দিলে তবেই অর্ডার সেভ হবে, তাই অন্যের নম্বর দিয়ে ভুয়া অর্ডার আটকে যায়। যে কাস্টমার অগ্রিম দেন বা যাঁর রেকর্ড ভালো, তাঁকে কোড দিতে হয় না। SMS খরচ আপনার SMS অ্যাকাউন্ট থেকে কাটবে।",
                "On your Facebook order page, a new (unknown) or risky number gets a 6-digit code by SMS, and the order is saved only after they enter it. This stops fake orders placed with someone else's number. Buyers who pay an advance or have a good record aren't asked. SMS cost comes from your SMS account.",
              )}
            </span>
            {settings.otpRisky && settings.smsProvider === "none" ? (
              <span className="mt-2 block rounded-xl bg-[#F59E0B]/10 px-3 py-2 text-xs leading-5 text-[#FBBF24]">
                {tr("কাজ করতে হলে নিচে SMS গেটওয়ে যুক্ত করুন।", "Add an SMS gateway below for this to work.")}
              </span>
            ) : null}
          </span>
          <input className="mt-1 h-5 w-5 shrink-0 accent-[#10B981]" type="checkbox" checked={Boolean(settings.otpRisky)} onChange={(event) => update("otpRisky", event.target.checked)} />
        </label>
        <label className="flex cursor-pointer items-start justify-between gap-4 rounded-2xl border border-white/10 p-4">
          <span className="min-w-0">
            <span className="block text-sm font-semibold text-white">{tr("নতুন অর্ডারে কাস্টমারকে নিশ্চিত করার SMS লিংক", "SMS new buyers a link to confirm the order")}</span>
            <span className="mt-0.5 block text-xs leading-5 text-[#94A3B8]">
              {tr(
                "অর্ডার এলেই কাস্টমার একটা SMS পাবেন, লিংকে চেপে \"নিশ্চিত\" বা \"বাতিল\" করবেন। নিশ্চিত করলে লিডে কল \"কনফার্ম\" হয়ে যাবে, বাতিল করলে আপনার ফোনে খবর যাবে। সবাইকে কল করার ঝামেলা কমে। প্রতিটা অর্ডারে একটা SMS খরচ হবে।",
                "When an order comes in, the buyer gets one SMS with a link to \"confirm\" or \"cancel\". Confirming marks the lead's call as confirmed; cancelling notifies your phone. Fewer calls to make. Costs one SMS per order.",
              )}
            </span>
            {settings.confirmSms && settings.smsProvider === "none" ? (
              <span className="mt-2 block rounded-xl bg-[#F59E0B]/10 px-3 py-2 text-xs leading-5 text-[#FBBF24]">
                {tr("কাজ করতে হলে নিচে SMS গেটওয়ে যুক্ত করুন।", "Add an SMS gateway below for this to work.")}
              </span>
            ) : null}
          </span>
          <input className="mt-1 h-5 w-5 shrink-0 accent-[#10B981]" type="checkbox" checked={Boolean(settings.confirmSms)} onChange={(event) => update("confirmSms", event.target.checked)} />
        </label>
        <label className="flex cursor-pointer items-start justify-between gap-4 rounded-2xl border border-white/10 p-4">
          <span className="min-w-0">
            <span className="block text-sm font-semibold text-white">{tr("VPN বা প্রক্সি দিয়ে অর্ডার এলে যাচাই", "Check orders placed through a VPN or proxy")}</span>
            <span className="mt-0.5 block text-xs leading-5 text-[#94A3B8]">
              {tr(
                "অর্ডার পেজ বা ল্যান্ডিং পেজে কেউ VPN/প্রক্সি চালিয়ে অর্ডার দিলে (ভুয়া অর্ডারকারীরা প্রায়ই এভাবে নিজেকে লুকায়) তাঁকে SMS কোড দিয়ে নম্বর নিশ্চিত করতে হবে, আর লিডে \"VPN\" লেখা থাকবে। অর্ডার কখনো আটকানো হয় না।",
                "When someone orders on your order page or landing page through a VPN/proxy (fake buyers often hide this way), they confirm the number with an SMS code and the lead is marked \"VPN\". Orders are never turned away.",
              )}
            </span>
            {settings.vpnCheck && settings.smsProvider === "none" ? (
              <span className="mt-2 block rounded-xl bg-[#F59E0B]/10 px-3 py-2 text-xs leading-5 text-[#FBBF24]">
                {tr("SMS গেটওয়ে না থাকলে শুধু লিডে \"VPN\" লেখা থাকবে, কোড যাবে না।", "Without an SMS gateway, leads are only marked \"VPN\"; no code is sent.")}
              </span>
            ) : null}
          </span>
          <input className="mt-1 h-5 w-5 shrink-0 accent-[#10B981]" type="checkbox" checked={Boolean(settings.vpnCheck)} onChange={(event) => update("vpnCheck", event.target.checked)} />
        </label>
        <div className="rounded-2xl border border-white/10 p-4">
          <span className="block text-sm font-semibold text-white">{tr("একই নম্বরে আবার অর্ডার এলে সতর্ক করুন", "Warn when the same number orders again")}</span>
          <span className="mt-0.5 block text-xs leading-5 text-[#94A3B8]">
            {tr(
              "এই সময়ের মধ্যে একই নম্বর থেকে আরেকটা অর্ডার এলে লিডে \"বারবার অর্ডার\" সতর্কতা দেখাবে, যাতে ডাবল পার্সেল না যায়। অর্ডার আটকায় না।",
              "If the same number orders again within this time, the lead shows a repeat-order warning so you don't ship twice. Orders are never stopped.",
            )}
          </span>
          <div className="mt-3 flex flex-wrap gap-2" role="radiogroup" aria-label={tr("সময়", "Time")}>
            {[
              [30, tr("৩০ মিনিট", "30 minutes")],
              [360, tr("৬ ঘণ্টা", "6 hours")],
              [1440, tr("২৪ ঘণ্টা", "24 hours")],
            ].map(([value, label]) => {
              const active = (settings.duplicateWindowMinutes ?? 30) === value;
              return (
                <button
                  key={value}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => update("duplicateWindowMinutes", value as number)}
                  className={`min-h-10 rounded-full border px-4 text-sm font-semibold ${active ? "border-[#10B981] bg-[#10B981]/15 text-[#6EE7B7]" : "border-white/10 bg-white/5 text-[#CBD5E1]"}`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label={copy.bkash}>
            <input className={darkField} value={settings.bkashNumber} onChange={(event) => update("bkashNumber", event.target.value)} />
          </Field>
          <Field label={copy.nagad}>
            <input className={darkField} value={settings.nagadNumber} onChange={(event) => update("nagadNumber", event.target.value)} />
          </Field>
        </div>
        <Field label={tr("ক্রেতা অগ্রিম পাঠাবেন কীভাবে", "How buyers send the advance")}>
          <select className={darkField} value={settings.payMode ?? "send_money"} onChange={(event) => update("payMode", event.target.value as "send_money" | "payment")}>
            <option value="send_money">{tr("Send Money (পার্সোনাল নম্বর)", "Send Money (personal number)")}</option>
            <option value="payment">{tr("Payment (মার্চেন্ট নম্বর)", "Payment (merchant number)")}</option>
          </select>
        </Field>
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

        <div className="mt-2 grid gap-3 rounded-2xl border border-white/[0.08] bg-white/[0.02] p-4">
          {locked("followup") ? <PlanLockNote bn={bn} /> : null}
          <label className="flex items-start gap-3 text-sm text-white">
            <input
              type="checkbox"
              className="mt-1 h-4 w-4 shrink-0 accent-[#10B981]"
              checked={settings.followupEnabled}
              onChange={(event) => update("followupEnabled", event.target.checked)}
            />
            <span>
              <span className="font-semibold">{bn ? "২য় ফলো-আপ SMS (বড় কার্টে অফার)" : "2nd follow-up SMS (offer for big carts)"}</span>
              <span className="mt-1 block text-[#94A3B8]">
                {bn
                  ? "প্রথম SMS-এর পরেও অর্ডার না হলে, শুধু বড় কার্টে একবার অফারসহ মনে করিয়ে দেবে। ছোট অর্ডারে ডিসকাউন্ট যাবে না, তাই লাভ কমবে না।"
                  : "If the first SMS doesn't bring the order back, big carts get one reminder with an offer. Small carts never get a discount, so margins stay safe."}
              </span>
            </span>
          </label>
          {settings.followupEnabled ? (
            <>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label={bn ? "সর্বনিম্ন কার্ট (৳)" : "Minimum cart (৳)"}>
                  <input className={darkField} inputMode="numeric" value={settings.followupMinCart} onChange={(event) => update("followupMinCart", Number(event.target.value) || 0)} />
                </Field>
                <Field label={bn ? "প্রথম SMS-এর কত ঘণ্টা পর" : "Hours after the first SMS"}>
                  <input className={darkField} inputMode="numeric" value={settings.followupDelayHours} onChange={(event) => update("followupDelayHours", Number(event.target.value) || 8)} />
                </Field>
              </div>
              <Field label={bn ? "২য় SMS-এর লেখা (অফার বদলে নিন)" : "2nd SMS text (edit the offer)"}>
                <textarea className={`${darkField} min-h-28 py-3`} value={settings.followupTemplateBn} placeholder={DEFAULT_FOLLOWUP_TEMPLATE} onChange={(event) => update("followupTemplateBn", event.target.value)} />
              </Field>
              <p className="text-sm text-[#94A3B8]">
                {bn
                  ? "খালি রাখলে উপরের ধূসর লেখাটা যাবে, যেখানে ফ্রি ডেলিভারির কথা আছে। কার্টের দাম জানা না থাকলে ২য় SMS যাবে না।"
                  : "Leave empty to send the grey text above, which offers free delivery. Leads without a known cart value never get the 2nd SMS."}
              </p>
              <div className="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs leading-5 text-[#CBD5E1]">
                <p>
                  {bn
                    ? "টিপ: ছোট একটা ছাড়ে অনেকে ফিরে আসেন। WooCommerce বা Shopify-তে একটা কুপন বানিয়ে কোডটা মেসেজে লিখে দিন। যেমন:"
                    : "Tip: a small discount brings many buyers back. Make a coupon in WooCommerce or Shopify and put the code in the message. For example:"}
                </p>
                <button
                  type="button"
                  className="mt-1 text-left font-semibold text-[#5EEAD4] underline-offset-2 hover:underline"
                  onClick={() => update("followupTemplateBn", "{name}, {store}-এ আপনার ৳{amount} এর অর্ডারটি রাখা আছে। আজ অর্ডার করলে কোড SAVE50 দিন, ৫০ টাকা ছাড়। অর্ডার করতে কল বা মেসেজ দিন।")}
                >
                  “…আজ অর্ডার করলে কোড SAVE50 দিন, ৫০ টাকা ছাড়।” {bn ? "(এটা বসান)" : "(use this)"}
                </button>
              </div>
            </>
          ) : null}
        </div>
      </Section>

      <Section
        id="settings-monitor"
        icon={<Activity className="h-5 w-5" aria-hidden="true" />}
        title={bn ? "চেকআউট ডাউন অ্যালার্ট" : "Checkout down alert"}
        subtitle={
          bn
            ? "প্রতি ৫ মিনিটে আপনার চেকআউট পেজ খুলে দেখা হবে। পরপর দুবার না খুললে Telegram-এ সাথে সাথে জানাবে।"
            : "Your checkout page is opened every 5 minutes. If it fails twice in a row, you get a Telegram alert right away."
        }
      >
        {locked("checkout_monitor") ? <PlanLockNote bn={bn} /> : null}
        <Field label={bn ? "চেকআউট পেজের লিংক" : "Checkout page link"}>
          <input
            className={darkField}
            type="url"
            inputMode="url"
            placeholder="https://yourshop.com/checkout"
            value={settings.checkoutUrl}
            onChange={(event) => update("checkoutUrl", event.target.value)}
          />
        </Field>
        {settings.checkoutUrl.trim() ? (
          <p className={`text-sm leading-6 ${settings.checkoutLastError ? "text-[#FCA5A5]" : "text-[#94A3B8]"}`}>
            {settings.checkoutCheckedAt
              ? settings.checkoutLastError
                ? `${bn ? "শেষ চেকে সমস্যা" : "Last check failed"} (${date(settings.checkoutCheckedAt)}): ${settings.checkoutLastError}`
                : `${bn ? "শেষ চেকে পেজ ঠিক ছিল" : "Page was up at the last check"} (${date(settings.checkoutCheckedAt)})`
              : bn
                ? "সেভ করার পর ৫ মিনিটের মধ্যে প্রথম চেক হবে।"
                : "The first check runs within 5 minutes of saving."}
          </p>
        ) : null}
        <p className="text-sm leading-6 text-[#94A3B8]">
          {bn
            ? "অ্যালার্ট যায় নিচের Telegram সেটিংসে দেওয়া চ্যাটে। পেজ আবার চালু হলে সেটাও জানাবে।"
            : "Alerts go to the Telegram chat set below. You'll also hear when the page is back."}
        </p>
      </Section>

      <Section
        id="settings-whatsapp"
        icon={<MessageCircle className="h-5 w-5" aria-hidden="true" />}
        title={bn ? "WhatsApp মেসেজ টেমপ্লেট" : "WhatsApp message templates"}
        subtitle={
          bn
            ? "লিড তালিকায় WhatsApp বোতাম চাপলে এই মেসেজগুলো থেকে বাছতে পারবেন। কাস্টমারের নাম, পণ্য আর দাম নিজে থেকে বসে যাবে।"
            : "Pick one of these when you press WhatsApp on a lead. Name, product and price are filled in for you."
        }
      >
        <WaTemplateEditor bn={bn} templates={settings.waTemplates} onChange={(next) => update("waTemplates", next)} />
      </Section>

      <Section
        id="settings-review"
        icon={<Star className="h-5 w-5" aria-hidden="true" />}
        title={bn ? "রিভিউ লিংক" : "Review link"}
        subtitle={
          bn
            ? "ক্যাম্পেইন পেজ থেকে ডেলিভারি পাওয়া কাস্টমারদের রিভিউ চাওয়ার SMS-এ এই লিংক যাবে।"
            : "Used in the review-request SMS you send from Campaigns to customers who got their order."
        }
      >
        <Field label={bn ? "Facebook পেজ বা Google রিভিউ লিংক" : "Facebook page or Google review link"}>
          <input
            className={darkField}
            type="url"
            inputMode="url"
            placeholder="https://facebook.com/yourpage/reviews"
            value={settings.reviewLink}
            onChange={(event) => update("reviewLink", event.target.value)}
          />
        </Field>
      </Section>

      <Section
        id="settings-domains"
        icon={<Globe className="h-5 w-5" aria-hidden="true" />}
        title={bn ? "কোন ওয়েবসাইট থেকে লিড আসবে" : "Websites allowed to send leads"}
        subtitle={
          bn
            ? "আপনার API কী অন্য কেউ ব্যবহার করে ভুয়া লিড পাঠাতে পারবে না। খালি রাখলে যেকোনো সাইট থেকে আসবে।"
            : "Stops anyone else from using your API key to send fake leads. Leave empty to accept any site."
        }
      >
        <Field label={bn ? "ওয়েবসাইট (কমা দিয়ে আলাদা করুন)" : "Websites (separate with commas)"}>
          <input
            className={darkField}
            placeholder="yourshop.com, shop.yourshop.com"
            value={settings.allowedDomains}
            onChange={(event) => update("allowedDomains", event.target.value)}
          />
        </Field>
        <p className="text-sm leading-6 text-[#94A3B8]">
          {bn
            ? "সাবডোমেইন নিজে থেকে চলবে (yourshop.com দিলে www.yourshop.com-ও চলবে)। WooCommerce/Shopify ওয়েবহুকে এর প্রভাব নেই।"
            : "Subdomains are included (yourshop.com also allows www.yourshop.com). WooCommerce/Shopify webhooks are not affected."}
        </p>
      </Section>

      <Section
        id="settings-telegram"
        icon={<Send className="h-5 w-5" aria-hidden="true" />}
        title={copy.tgTitle}
        subtitle={copy.tgSub}
        help={<TelegramGuide />}
        helpLabel={tr("কীভাবে?", "How?")}
      >
        <Field label={copy.tgToken}>
          <input className={darkField} autoComplete="off" placeholder="123456789:AAH..." value={settings.telegramBotToken} onChange={(event) => update("telegramBotToken", event.target.value.trim())} />
        </Field>
        <Field label={copy.tgChat}>
          <input className={darkField} inputMode="numeric" value={settings.telegramChatId} onChange={(event) => update("telegramChatId", event.target.value.trim())} />
        </Field>
        <FindChatButton token={settings.telegramBotToken} onPick={(id) => update("telegramChatId", id)} />
        <button type="button" className="glow-btn w-full sm:w-auto" onClick={() => void sendTest()} disabled={testing}>
          {testing ? copy.sending : copy.test}
        </button>
      </Section>

      <ShopsSection />
      <PasswordSection />
      <DeleteAccountSection />

      <div className="sticky bottom-[calc(5.25rem+env(safe-area-inset-bottom))] z-30 lg:bottom-3 flex flex-col gap-3 rounded-[1.25rem] border border-white/[0.08] bg-[#101614] p-3 shadow-[0_-12px_40px_rgba(0,0,0,0.35)] sm:flex-row sm:items-center sm:justify-between">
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
  help,
  helpLabel,
  children,
}: {
  id: string;
  icon: ReactNode;
  title: string;
  subtitle: string;
  /** Step-by-step setup guide, opened by the (?) button beside the title. */
  help?: ReactNode;
  helpLabel?: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <section id={id} className={`${panel} scroll-mt-40 p-5 sm:p-6`}>
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#10B981]/15 text-[#34D399]">{icon}</span>
        <div className="min-w-0 flex-1">
          <h2 className="text-lg font-semibold text-white">{title}</h2>
          <p className="mt-1 text-sm leading-6 text-[#94A3B8]">{subtitle}</p>
        </div>
        {help ? (
          <button
            type="button"
            className={`inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full border px-3 text-sm font-semibold ${
              open ? "border-[#10B981] bg-[#10B981]/15 text-[#34D399]" : "border-white/10 bg-white/5 text-white/80"
            }`}
            aria-expanded={open}
            aria-controls={`${id}-help`}
            onClick={() => setOpen((value) => !value)}
          >
            <CircleHelp className="h-4.5 w-4.5" aria-hidden="true" />
            {helpLabel}
          </button>
        ) : null}
      </div>
      {help && open ? (
        <div id={`${id}-help`} className="mt-4 rounded-2xl border border-[#10B981]/25 bg-[#10B981]/[0.06] p-4">
          {help}
        </div>
      ) : null}
      <div className="mt-5 grid gap-3">{children}</div>
    </section>
  );
}

function TelegramGuide() {
  const { tr } = useI18n();
  const steps = [
    tr("Telegram অ্যাপে @BotFather খুঁজে খুলুন (নামের পাশে নীল টিক থাকবে), তারপর Start চাপুন।", "In Telegram, open @BotFather (it has a blue tick) and press Start."),
    tr("/newbot লিখে পাঠান। বটের একটা নাম দিন, যেমন \"আমার দোকান রিপোর্ট\"।", "Send /newbot. Give the bot a name, e.g. \"My shop report\"."),
    tr("এরপর একটা username দিন যেটা bot দিয়ে শেষ হবে, যেমন mydokan_report_bot।", "Then give it a username ending in bot, e.g. myshop_report_bot."),
    tr("BotFather একটা টোকেন দেবে (দেখতে এরকম: 123456789:AAH...)। পুরোটা কপি করে নিচের \"বট টোকেন\" ঘরে বসান।", "BotFather sends a token (looks like 123456789:AAH...). Copy all of it into \"Bot token\" below."),
    tr("BotFather-এর মেসেজে আপনার নতুন বটের লিংক আছে। সেটা খুলে Start চাপুন বা hi লিখে পাঠান।", "BotFather's message has a link to your new bot. Open it and press Start or send hi."),
    tr("এখানে ফিরে \"চ্যাট আইডি খুঁজে দিন\" চাপুন। চ্যাট আইডি নিজে থেকে বসে যাবে।", "Come back and press \"Find my chat ID\". It fills in by itself."),
    tr("নিচে \"সেটিংস সেভ করুন\" চাপুন, তারপর \"টেস্ট রিপোর্ট পাঠান\" দিয়ে দেখে নিন।", "Press \"Save settings\" below, then check with \"Send test report\"."),
  ];
  return (
    <div className="grid gap-3">
      <p className="text-sm font-semibold text-white">{tr("Telegram কীভাবে যুক্ত করবেন (৩ মিনিট)", "How to connect Telegram (3 minutes)")}</p>
      <ol className="grid list-decimal gap-1.5 pl-5 text-sm leading-6 text-[#CBD5E1]">
        {steps.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
      <a
        className="inline-flex min-h-10 w-fit items-center gap-1.5 rounded-full bg-[#229ED9] px-4 text-sm font-semibold text-white"
        href="https://t.me/BotFather"
        target="_blank"
        rel="noreferrer"
      >
        <Send className="h-4 w-4" aria-hidden="true" />
        {tr("BotFather খুলুন", "Open BotFather")}
      </a>
      <p className="text-xs leading-5 text-[#94A3B8]">
        {tr(
          "টিমের সবাই রিপোর্ট পেতে চাইলে: বটটা আপনার Telegram গ্রুপে অ্যাড করুন, গ্রুপে একটা মেসেজ দিন, তারপর \"চ্যাট আইডি খুঁজে দিন\" চেপে গ্রুপটা বেছে নিন।",
          "To send reports to your team: add the bot to your Telegram group, post a message there, then press \"Find my chat ID\" and pick the group.",
        )}
      </p>
    </div>
  );
}

type FoundChat = { id: string; title: string; type: string };

/** Asks Telegram which chats messaged the bot, and fills in the chat id. */
function FindChatButton({ token, onPick }: { token: string; onPick: (id: string) => void }) {
  const { tr, message } = useI18n();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [chats, setChats] = useState<FoundChat[] | null>(null);
  const [waiting, setWaiting] = useState(false);
  const stopRef = useRef(false);
  useEffect(() => () => {
    stopRef.current = true;
  }, []);
  async function find() {
    setBusy(true);
    setError("");
    setChats(null);
    stopRef.current = false;
    try {
      // A message can take a few seconds to reach Telegram, so keep looking for
      // about 30 seconds instead of making the owner send it again.
      for (let attempt = 0; attempt < 10; attempt += 1) {
        const data = await api<{ chats: FoundChat[] }>("/api/dashboard/telegram-chats", { method: "POST", body: JSON.stringify({ token }) });
        if (stopRef.current) return;
        if (data.chats.length === 1) {
          onPick(data.chats[0].id);
          return;
        }
        if (data.chats.length > 1 || attempt === 9) {
          setChats(data.chats);
          return;
        }
        setWaiting(true);
        await new Promise((resolve) => setTimeout(resolve, 3000));
        if (stopRef.current) return;
      }
    } catch (caught) {
      setError(caught instanceof Error ? message(caught.message) : tr("চ্যাট আনা যায়নি।", "Couldn't fetch chats."));
    } finally {
      setBusy(false);
      setWaiting(false);
    }
  }
  return (
    <div className="grid gap-2">
      <button
        type="button"
        className="inline-flex min-h-10 w-fit items-center gap-1.5 rounded-full border border-[#229ED9]/50 bg-[#229ED9]/10 px-4 text-sm font-semibold text-[#7DD3FC] disabled:opacity-50"
        disabled={busy || !token.trim()}
        onClick={() => void find()}
      >
        <Send className="h-4 w-4" aria-hidden="true" />
        {busy ? tr("খোঁজা হচ্ছে…", "Searching…") : tr("চ্যাট আইডি খুঁজে দিন", "Find my chat ID")}
      </button>
      {!token.trim() ? <p className="text-xs text-[#94A3B8]">{tr("আগে উপরে বট টোকেন বসান।", "Paste the bot token above first.")}</p> : null}
      {waiting ? (
        <p className="text-sm leading-6 text-[#7DD3FC]">
          {tr("আপনার বটের চ্যাটে যেকোনো কিছু লিখে পাঠান (hi, Hi, হাই, /start — যা খুশি)। পাঠালেই এখানে নিজে থেকে চলে আসবে…", "Send anything to your bot (hi, Hi, /start, whatever). It will show up here on its own…")}
          <button
            type="button"
            className="ml-2 underline"
            onClick={() => {
              stopRef.current = true;
              setBusy(false);
              setWaiting(false);
            }}
          >
            {tr("থামান", "Stop")}
          </button>
        </p>
      ) : null}
      {error ? <p className="text-sm text-[#FCA5A5]">{error}</p> : null}
      {chats && chats.length === 0 ? (
        <p className="text-sm leading-6 text-[#FBBF24]">
          {tr("এখনো কোনো মেসেজ পাওয়া যায়নি। ঠিক এই বটটাই খুলেছেন কিনা দেখুন (টোকেন যে বটের), তারপর যেকোনো কিছু লিখে আবার চাপুন।", "No message yet. Check it is the same bot as the token, send anything, then try again.")}
        </p>
      ) : null}
      {chats && chats.length > 1 ? (
        <div className="grid gap-1.5">
          <p className="text-xs text-[#94A3B8]">{tr("কোন চ্যাটে রিপোর্ট যাবে?", "Which chat should get reports?")}</p>
          {chats.map((chat) => (
            <button
              key={chat.id}
              type="button"
              className="flex min-h-10 items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/5 px-3 text-left text-sm text-white hover:bg-white/10"
              onClick={() => {
                onPick(chat.id);
                setChats(null);
              }}
            >
              <span className="truncate">{chat.title}</span>
              <span className="shrink-0 text-xs text-[#94A3B8]">{chat.type === "private" ? tr("ব্যক্তিগত", "Personal") : tr("গ্রুপ", "Group")}</span>
            </button>
          ))}
        </div>
      ) : null}
    </div>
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

function WaTemplateEditor({
  bn,
  templates,
  onChange,
}: {
  bn: boolean;
  templates: WaTemplate[];
  onChange: (next: WaTemplate[]) => void;
}) {
  function patch(index: number, change: Partial<WaTemplate>) {
    onChange(templates.map((item, i) => (i === index ? { ...item, ...change } : item)));
  }
  return (
    <div className="grid gap-3">
      <p className="text-sm leading-6 text-[#94A3B8]">
        {bn ? "যেকোনো জায়গায় বসাতে পারেন: " : "You can use: "}
        {WA_PLACEHOLDERS.map((item, index) => (
          <span key={item.key}>
            {index > 0 ? ", " : ""}
            <code className="rounded bg-white/10 px-1 font-numeric text-white">{item.key}</code> ({bn ? item.bn : item.en})
          </span>
        ))}
      </p>
      {templates.map((template, index) => (
        <div key={template.id} className="grid gap-2 rounded-2xl border border-white/10 bg-white/[0.03] p-3">
          <div className="flex items-center gap-2">
            <label className="sr-only" htmlFor={`wa-title-${template.id}`}>
              {bn ? "টেমপ্লেটের নাম" : "Template name"}
            </label>
            <input
              id={`wa-title-${template.id}`}
              className={`${darkField} min-h-10 flex-1 font-semibold`}
              maxLength={WA_TITLE_MAX}
              value={template.title}
              onChange={(event) => patch(index, { title: event.target.value })}
            />
            <button
              type="button"
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/10 text-[#94A3B8] hover:text-[#FCA5A5] disabled:opacity-40"
              aria-label={bn ? "টেমপ্লেট মুছুন" : "Delete template"}
              disabled={templates.length <= 1}
              onClick={() => onChange(templates.filter((_, i) => i !== index))}
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
          <label className="sr-only" htmlFor={`wa-body-${template.id}`}>
            {bn ? "মেসেজ" : "Message"}
          </label>
          <textarea
            id={`wa-body-${template.id}`}
            className={`${darkField} min-h-28 py-2.5 text-sm leading-6`}
            maxLength={WA_BODY_MAX}
            value={template.body}
            onChange={(event) => patch(index, { body: event.target.value })}
          />
        </div>
      ))}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-4 text-sm font-semibold text-white disabled:opacity-40"
          disabled={templates.length >= WA_TEMPLATE_LIMIT}
          onClick={() =>
            onChange([...templates, { id: `t${Date.now().toString(36)}`, title: bn ? "নতুন মেসেজ" : "New message", body: "আসসালামু আলাইকুম {name},\n" }])
          }
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          {bn ? "নতুন টেমপ্লেট" : "Add template"}
        </button>
        <button
          type="button"
          className="inline-flex min-h-10 items-center rounded-full px-4 text-sm font-semibold text-[#94A3B8] hover:text-white"
          onClick={() => onChange(DEFAULT_WA_TEMPLATES)}
        >
          {bn ? "আগের মেসেজগুলো ফিরিয়ে আনুন" : "Restore the default messages"}
        </button>
      </div>
      <p className="text-xs leading-5 text-[#94A3B8]">{bn ? "পরিবর্তন রাখতে নিচের সেভ বোতাম চাপুন।" : "Press Save below to keep your changes."}</p>
    </div>
  );
}

function PlanLockNote({ bn }: { bn: boolean }) {
  return (
    <p className="rounded-xl border border-[#F59E0B]/30 bg-[#F59E0B]/10 px-3 py-2 text-sm leading-6 text-[#FCD34D]">
      {bn
        ? "এই ফিচারটি আপনার বর্তমান প্যাকেজে নেই। সেট করে রাখতে পারেন, বিল ও প্যাকেজ পেজ থেকে আপগ্রেড করলেই চালু হবে।"
        : "This feature isn't in your current plan. You can set it up now; it turns on as soon as you upgrade from Billing."}
    </p>
  );
}

/** Change the login password; other devices are signed out and an email confirms it. */
function PasswordSection() {
  const { tr } = useI18n();
  const [open, setOpen] = useState(false);
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [show, setShow] = useState(false);
  const [pending, setPending] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");

  async function save(event: FormEvent) {
    event.preventDefault();
    setPending(true);
    setError("");
    try {
      await api("/api/dashboard/password", { method: "POST", body: JSON.stringify({ current, next }) });
      setDone(true);
      setOpen(false);
      setCurrent("");
      setNext("");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : tr("বদলানো যায়নি। আবার চেষ্টা করুন।", "Could not change it. Please try again."));
    } finally {
      setPending(false);
    }
  }

  const type = show ? "text" : "password";
  return (
    <section id="settings-password" className={`${panel} scroll-mt-40 p-5 sm:p-6`}>
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#10B981]/15 text-[#34D399]">
          <KeyRound className="h-5 w-5" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <h2 className="text-lg font-semibold text-white">{tr("পাসওয়ার্ড বদলান", "Change password")}</h2>
          <p className="mt-1 text-sm leading-6 text-[#94A3B8]">
            {tr(
              "বদলালে অন্য সব ডিভাইস থেকে লগআউট হয়ে যাবে, আর আপনার ইমেইলে নিশ্চিতকরণ যাবে।",
              "Other devices are signed out and a confirmation goes to your email.",
            )}
          </p>
        </div>
      </div>
      <div className="mt-4">
        {done && !open ? (
          <p role="status" className="notice-pop mb-3 rounded-xl border border-[#10B981]/30 bg-[#10B981]/10 px-4 py-3 text-sm text-[#34D399]">
            {tr("পাসওয়ার্ড বদলানো হয়েছে।", "Password changed.")}
          </p>
        ) : null}
        {open ? (
          <form className="grid max-w-md gap-3" onSubmit={(event) => void save(event)}>
            <label className="grid gap-1.5 text-sm text-white">
              {tr("বর্তমান পাসওয়ার্ড", "Current password")}
              <input className={darkField} type={type} autoComplete="current-password" value={current} onChange={(event) => setCurrent(event.target.value)} required />
            </label>
            <label className="grid gap-1.5 text-sm text-white">
              {tr("নতুন পাসওয়ার্ড (অন্তত ৮ অক্ষর)", "New password (at least 8 characters)")}
              <input className={darkField} type={type} autoComplete="new-password" minLength={8} value={next} onChange={(event) => setNext(event.target.value)} required />
            </label>
            <button type="button" className="inline-flex w-fit items-center gap-1.5 text-sm font-semibold text-[#34D399] hover:underline" onClick={() => setShow((value) => !value)}>
              {show ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
              {show ? tr("পাসওয়ার্ড লুকান", "Hide passwords") : tr("পাসওয়ার্ড দেখুন", "Show passwords")}
            </button>
            {error ? <p role="alert" className="text-sm text-[#FCA5A5]">{error}</p> : null}
            <div className="flex flex-col gap-2 sm:flex-row">
              <button type="submit" disabled={pending} className="sr-on-fill rounded-full bg-[#10B981] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#059669] disabled:opacity-60">
                {pending ? tr("বদলানো হচ্ছে…", "Saving…") : tr("পাসওয়ার্ড বদলান", "Change password")}
              </button>
              <button type="button" className="rounded-full border border-white/10 px-5 py-2.5 text-sm font-semibold text-white hover:bg-white/5" onClick={() => { setOpen(false); setError(""); }}>
                {tr("থাক", "Cancel")}
              </button>
            </div>
            <a href="/forgot-password" className="text-sm text-[#94A3B8] hover:text-white hover:underline">
              {tr("বর্তমান পাসওয়ার্ড মনে নেই?", "Forgot your current password?")}
            </a>
          </form>
        ) : (
          <button type="button" className="rounded-full border border-white/10 px-5 py-2.5 text-sm font-semibold text-white hover:bg-white/5" onClick={() => { setOpen(true); setDone(false); }}>
            {tr("পাসওয়ার্ড বদলান", "Change password")}
          </button>
        )}
      </div>
    </section>
  );
}

/** Google Play requires apps with accounts to offer deletion from inside the app. */
function DeleteAccountSection() {
  const { tr } = useI18n();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [pending, setPending] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");

  async function send() {
    setPending(true);
    setError("");
    try {
      await api("/api/dashboard/reports", {
        method: "POST",
        body: JSON.stringify({
          kind: "deletion",
          subject: "অ্যাকাউন্ট মুছে ফেলার অনুরোধ",
          message: `দোকানের মালিক অ্যাপ থেকে পুরো অ্যাকাউন্ট মুছে ফেলতে চেয়েছেন।${reason.trim() ? `\nকারণ: ${reason.trim()}` : ""}`,
          page: "settings",
        }),
      });
      setDone(true);
      setOpen(false);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : tr("পাঠানো যায়নি। আবার চেষ্টা করুন।", "Could not send. Please try again."));
    } finally {
      setPending(false);
    }
  }

  return (
    <section id="settings-delete" className={`${panel} scroll-mt-40 p-5 sm:p-6`}>
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EF4444]/15 text-[#FCA5A5]">
          <UserX className="h-5 w-5" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <h2 className="text-lg font-semibold text-white">{tr("অ্যাকাউন্ট মুছে ফেলা", "Delete account")}</h2>
          <p className="mt-1 text-sm leading-6 text-[#94A3B8]">
            {tr(
              "দোকানের অ্যাকাউন্ট, সব লিড, কাস্টমারের তথ্য আর সেটিংস স্থায়ীভাবে মুছে যাবে। অনুরোধ পাঠালে আমরা ফোন বা ইমেইলে নিশ্চিত হয়ে ৩০ দিনের মধ্যে মুছে দেব।",
              "Your shop account, all leads, customer details and settings are erased for good. After your request we confirm by phone or email and erase everything within 30 days.",
            )}{" "}
            <a href="/data-deletion" target="_blank" rel="noreferrer" className="font-semibold text-[#34D399] hover:underline">
              {tr("বিস্তারিত", "Details")}
            </a>
          </p>
        </div>
      </div>
      <div className="mt-4">
        {done ? (
          <p role="status" className="notice-pop rounded-xl border border-[#10B981]/30 bg-[#10B981]/10 px-4 py-3 text-sm text-[#34D399]">
            {tr("অনুরোধ পেয়েছি। শিগগিরই আপনার সাথে যোগাযোগ করব।", "Request received. We will contact you soon.")}
          </p>
        ) : open ? (
          <div className="grid gap-3 rounded-xl border border-[#EF4444]/30 bg-[#EF4444]/5 p-4">
            <label className="grid gap-1.5 text-sm text-white">
              {tr("কেন মুছতে চান? (না লিখলেও চলবে)", "Why are you leaving? (optional)")}
              <textarea className={`${darkField} min-h-20`} value={reason} maxLength={500} onChange={(event) => setReason(event.target.value)} />
            </label>
            {error ? <p role="alert" className="text-sm text-[#FCA5A5]">{error}</p> : null}
            <div className="flex flex-col gap-2 sm:flex-row">
              <button
                type="button"
                className="sr-on-fill rounded-full bg-[#EF4444] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#DC2626] disabled:opacity-60"
                onClick={() => void send()}
                disabled={pending}
              >
                {pending ? tr("পাঠানো হচ্ছে…", "Sending…") : tr("হ্যাঁ, মুছে ফেলার অনুরোধ পাঠান", "Yes, send the deletion request")}
              </button>
              <button type="button" className="rounded-full border border-white/10 px-5 py-2.5 text-sm font-semibold text-white hover:bg-white/5" onClick={() => setOpen(false)}>
                {tr("থাক", "Cancel")}
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            className="rounded-full border border-[#EF4444]/40 px-5 py-2.5 text-sm font-semibold text-[#FCA5A5] hover:bg-[#EF4444]/10"
            onClick={() => setOpen(true)}
          >
            {tr("অ্যাকাউন্ট মুছে ফেলার অনুরোধ", "Request account deletion")}
          </button>
        )}
      </div>
    </section>
  );
}
