"use client";

import { AuthShell } from "@/components/auth-shell";
import { translateMessage } from "@/components/dashboard/copy";
import { DocTitle } from "@/components/page-prefs";
import { PasswordField } from "@/components/password-field";
import { api } from "@/lib/api-client";
import { useSiteLocale } from "@/lib/site-prefs";
import { textField } from "@/lib/ui";
import { useEffect, useState, type FormEvent } from "react";

const RESEND_SECONDS = 60;

/** Forgot password: email or mobile number → 6-digit code by email/SMS → new password. */
export function ForgotPasswordForm() {
  const locale = useSiteLocale();
  const t = (bn: string, en: string) => (locale === "en" ? en : bn);
  const [identifier, setIdentifier] = useState("");
  const [step, setStep] = useState<"ask" | "code">("ask");
  const [channel, setChannel] = useState<"email" | "sms">("sms");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [wait, setWait] = useState(0);

  useEffect(() => {
    const preset = new URLSearchParams(window.location.search).get("id");
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read once from the URL after mount
    if (preset) setIdentifier(preset);
  }, []);

  useEffect(() => {
    if (wait <= 0) return;
    const timer = window.setTimeout(() => setWait((value) => value - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [wait]);

  const show = (caught: unknown, fallback: string) =>
    setError(translateMessage(caught instanceof Error ? caught.message : fallback, locale));

  async function sendCode(event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault();
    setError("");
    setPending(true);
    try {
      const result = await api<{ channel: "email" | "sms" }>("/api/auth/forgot", {
        method: "POST",
        body: JSON.stringify({ identifier }),
      });
      setChannel(result.channel);
      setStep("code");
      setWait(RESEND_SECONDS);
    } catch (caught) {
      show(caught, "কোড পাঠানো যায়নি।");
    } finally {
      setPending(false);
    }
  }

  async function reset(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setPending(true);
    try {
      await api("/api/auth/reset", { method: "POST", body: JSON.stringify({ identifier, code, password }) });
      window.location.replace("/dashboard");
    } catch (caught) {
      show(caught, "পাসওয়ার্ড বদলানো যায়নি।");
      setPending(false);
    }
  }

  return (
    <AuthShell
      title={t("পাসওয়ার্ড ভুলে গেছেন?", "Forgot your password?")}
      subtitle={
        step === "ask"
          ? t("অ্যাকাউন্টের ইমেইল বা মোবাইল নম্বর দিন। সেখানে ৬ সংখ্যার একটা কোড যাবে।", "Enter your account's email or mobile number. We'll send a 6-digit code there.")
          : channel === "email"
            ? t(`${identifier}-এ ইমেইলে কোড পাঠানো হয়েছে। ইনবক্সে না পেলে Spam ফোল্ডার দেখুন।`, `We emailed a code to ${identifier}. Check Spam if it isn't in your inbox.`)
            : t(`${identifier} নম্বরে SMS-এ কোড পাঠানো হয়েছে।`, `We sent a code by SMS to ${identifier}.`)
      }
    >
      <DocTitle bn="পাসওয়ার্ড রিসেট — SalesRescue" en="Reset password — SalesRescue" />
      {step === "ask" ? (
        <form className="grid gap-4" onSubmit={(event) => void sendCode(event)}>
          <label className="grid gap-1.5 text-sm font-medium text-ink">
            {t("ইমেইল বা মোবাইল নম্বর", "Email or mobile number")}
            <input
              className={textField}
              type="text"
              inputMode="email"
              autoComplete="username"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              placeholder={t("you@gmail.com বা 017…", "you@gmail.com or 017…")}
              required
              value={identifier}
              onChange={(event) => setIdentifier(event.target.value)}
            />
          </label>
          {error ? <p className="text-sm leading-6 text-danger">{error}</p> : null}
          <button className="glow-btn w-full disabled:opacity-60" type="submit" disabled={pending}>
            {pending ? t("পাঠানো হচ্ছে…", "Sending…") : t("কোড পাঠান", "Send code")}
          </button>
          <p className="text-sm text-muted">
            <a className="font-semibold text-emerald" href="/login">
              {t("লগইনে ফিরে যান", "Back to log in")}
            </a>
          </p>
        </form>
      ) : (
        <form className="grid gap-4" onSubmit={(event) => void reset(event)}>
          <label className="grid gap-1.5 text-sm font-medium text-ink">
            {t("৬ সংখ্যার কোড", "6-digit code")}
            <input
              className={`${textField} font-numeric text-lg tracking-[0.4em]`}
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              pattern="[0-9০-৯]{6}"
              required
              value={code}
              onChange={(event) => setCode(event.target.value.replace(/[^0-9০-৯]/g, "").slice(0, 6))}
            />
          </label>
          <PasswordField
            label={t("নতুন পাসওয়ার্ড (কমপক্ষে ৮ অক্ষর)", "New password (at least 8 characters)")}
            value={password}
            onChange={setPassword}
            autoComplete="new-password"
            minLength={8}
          />
          {error ? <p className="text-sm leading-6 text-danger">{error}</p> : null}
          <button className="glow-btn w-full disabled:opacity-60" type="submit" disabled={pending}>
            {pending ? t("বদলানো হচ্ছে…", "Saving…") : t("পাসওয়ার্ড বদলে লগইন করুন", "Save and log in")}
          </button>
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted">
            <button
              type="button"
              className="font-semibold text-emerald disabled:text-muted"
              disabled={wait > 0 || pending}
              onClick={() => void sendCode()}
            >
              {wait > 0 ? t(`আবার পাঠান (${wait.toLocaleString("bn-BD")})`, `Resend (${wait})`) : t("আবার কোড পাঠান", "Resend code")}
            </button>
            <button
              type="button"
              className="font-semibold text-emerald"
              onClick={() => {
                setStep("ask");
                setCode("");
                setError("");
              }}
            >
              {t("অন্য ইমেইল/নম্বর দিন", "Use another email/number")}
            </button>
          </div>
        </form>
      )}
    </AuthShell>
  );
}
