"use client";

import { AuthShell } from "@/components/auth-shell";
import { translateMessage } from "@/components/dashboard/copy";
import { DocTitle } from "@/components/page-prefs";
import { api } from "@/lib/api-client";
import { useSiteLocale } from "@/lib/site-prefs";
import { textField } from "@/lib/ui";
import { useState, type FormEvent } from "react";

export function LoginForm() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const locale = useSiteLocale();
  const t = (bn: string, en: string) => (locale === "en" ? en : bn);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setPending(true);
    try {
      await api("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });
      // A full page load: the client router can still hold "/dashboard → /login" from before
      // the login (e.g. right after a logout), which would leave this form stuck on "Logging in…".
      window.location.replace("/dashboard");
    } catch (caught) {
      setError(translateMessage(caught instanceof Error ? caught.message : "লগইন করা যায়নি।", locale));
      setPending(false);
    }
  }

  return (
    <AuthShell
      title={t("লগইন", "Log in")}
      subtitle={t("আপনার স্টোর ড্যাশবোর্ডে ঢুকতে ইমেইল ও পাসওয়ার্ড দিন।", "Enter your email and password to open your store dashboard.")}
    >
      <DocTitle bn="লগইন — SalesRescue" en="Log in — SalesRescue" />
      <form className="grid gap-4" onSubmit={onSubmit}>
        <label className="grid gap-1.5 text-sm font-medium text-ink">
          {t("ইমেইল", "Email")}
          <input
            className={textField}
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </label>
        <label className="grid gap-1.5 text-sm font-medium text-ink">
          {t("পাসওয়ার্ড", "Password")}
          <input
            className={textField}
            type="password"
            autoComplete="current-password"
            required
            minLength={8}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        </label>
        {error ? <p className="text-sm leading-6 text-danger">{error}</p> : null}
        <button className="glow-btn w-full disabled:opacity-60" type="submit" disabled={pending}>
          {pending ? t("ঢুকছি…", "Logging in…") : t("লগইন করুন", "Log in")}
        </button>
        <p className="text-sm text-muted">
          {t("অ্যাকাউন্ট নেই?", "No account yet?")}{" "}
          <a className="font-semibold text-emerald" href="/signup">
            {t("অ্যাকাউন্ট খুলুন", "Create one")}
          </a>
        </p>
      </form>
    </AuthShell>
  );
}
