"use client";

import { AuthShell } from "@/components/auth-shell";
import { translateMessage } from "@/components/dashboard/copy";
import { DocTitle } from "@/components/page-prefs";
import { PasswordField } from "@/components/password-field";
import { api } from "@/lib/api-client";
import { useSiteLocale } from "@/lib/site-prefs";
import { textField } from "@/lib/ui";
import { useState, type FormEvent } from "react";
import { adClickForOrder } from "@/lib/ad-click";
import { SITE_AD_KEY, trackSite } from "@/components/site-pixel";

const platforms: { value: string; label: string; en?: string }[] = [
  { value: "woocommerce", label: "WooCommerce" },
  { value: "shopify", label: "Shopify" },
  { value: "custom", label: "কাস্টম ওয়েবসাইট", en: "Custom website" },
  { value: "facebook", label: "Facebook পেজ", en: "Facebook page" },
];

export function SignupForm() {
  const [storeName, setStoreName] = useState("");
  const [ownerName, setOwnerName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [platform, setPlatform] = useState("facebook");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const locale = useSiteLocale();
  const t = (bn: string, en: string) => (locale === "en" ? en : bn);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setPending(true);
    try {
      const eventId = `reg${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
      await api("/api/auth/signup", {
        method: "POST",
        body: JSON.stringify({ storeName, ownerName, email, phone, password, platform, eventId, ad: adClickForOrder(SITE_AD_KEY) }),
      });
      // Tell our pixel too (same event id, so Facebook counts one sign-up); don't hold the page for long.
      await Promise.race([trackSite("CompleteRegistration", eventId), new Promise((r) => setTimeout(r, 800))]);
      // A full page load: the client router can still hold "/dashboard → /login" from before
      // the login (e.g. right after a logout), which would leave this form stuck on "Logging in…".
      window.location.replace("/dashboard");
    } catch (caught) {
      setError(translateMessage(caught instanceof Error ? caught.message : "অ্যাকাউন্ট তৈরি করা যায়নি।", locale));
      setPending(false);
    }
  }

  return (
    <AuthShell
      title={t("১৪ দিন ফ্রি শুরু করুন", "Start your 14-day free trial")}
      subtitle={t("কোনো কার্ড বা আগাম টাকা লাগবে না। সব ফিচার চালু থাকবে, ১৪ দিন পর পছন্দের প্যাকেজ বেছে নেবেন।", "No card or advance payment. Every feature is on; pick a plan after 14 days.")}
    >
      <DocTitle bn="অ্যাকাউন্ট খুলুন — SalesRescue" en="Create account — SalesRescue" />
      <form className="grid gap-4" onSubmit={onSubmit}>
        <label className="grid gap-1.5 text-sm font-medium text-ink">
          {t("স্টোর / পেজের নাম", "Store / page name")}
          <input className={textField} required minLength={2} value={storeName} onChange={(event) => setStoreName(event.target.value)} />
        </label>
        <label className="grid gap-1.5 text-sm font-medium text-ink">
          {t("আপনার নাম", "Your name")}
          <input className={textField} required minLength={2} value={ownerName} onChange={(event) => setOwnerName(event.target.value)} />
        </label>
        <label className="grid gap-1.5 text-sm font-medium text-ink">
          {t("ইমেইল", "Email")}
          <input className={textField} type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} />
        </label>
        <label className="grid gap-1.5 text-sm font-medium text-ink">
          {t("মোবাইল নম্বর", "Mobile number")}
          <input className={textField} inputMode="tel" autoComplete="tel" required placeholder={t("০১৭… বা 017…", "017…")} value={phone} onChange={(event) => setPhone(event.target.value)} />
        </label>
        <label className="grid gap-1.5 text-sm font-medium text-ink">
          {t("প্ল্যাটফর্ম", "Platform")}
          <select className={textField} value={platform} onChange={(event) => setPlatform(event.target.value)}>
            {platforms.map((item) => (
              <option key={item.value} value={item.value}>
                {item.en ? t(item.label, item.en) : item.label}
              </option>
            ))}
          </select>
        </label>
        <PasswordField label={t("পাসওয়ার্ড (কমপক্ষে ৮ অক্ষর)", "Password (at least 8 characters)")} value={password} onChange={setPassword} autoComplete="new-password" />
        {error ? <p className="text-sm leading-6 text-danger">{error}</p> : null}
        <button className="glow-btn w-full disabled:opacity-60" type="submit" disabled={pending}>
          {pending ? t("তৈরি হচ্ছে…", "Creating…") : t("ফ্রি ট্রায়াল শুরু করুন", "Start free trial")}
        </button>
        <p className="text-xs leading-6 text-muted">
          {t("অ্যাকাউন্ট খুলে আপনি আমাদের ", "By creating an account you agree to our ")}
          <a className="font-semibold text-ink underline underline-offset-2" href="/terms">
            {t("শর্তাবলি", "Terms")}
          </a>
          {t(" ও ", " and ")}
          <a className="font-semibold text-ink underline underline-offset-2" href="/privacy">
            {t("প্রাইভেসি পলিসি", "Privacy Policy")}
          </a>
          {t(" মেনে নিচ্ছেন।", ".")}
        </p>
        <p className="text-sm text-muted">
          {t("আগেই অ্যাকাউন্ট আছে?", "Already have an account?")}{" "}
          <a className="font-semibold text-emerald" href="/login">
            {t("লগইন", "Log in")}
          </a>
        </p>
      </form>
    </AuthShell>
  );
}
