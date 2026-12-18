"use client";

import { AuthShell } from "@/components/auth-shell";
import { api } from "@/lib/api-client";
import { textField } from "@/lib/ui";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

export function LoginForm() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const router = useRouter();

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setPending(true);
    try {
      await api("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });
      router.push("/dashboard");
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "লগইন করা যায়নি।");
      setPending(false);
    }
  }

  return (
    <AuthShell title="লগইন" subtitle="আপনার স্টোর ড্যাশবোর্ডে ঢুকতে ইমেইল ও পাসওয়ার্ড দিন।">
      <form className="grid gap-4" onSubmit={onSubmit}>
        <label className="grid gap-1.5 text-sm font-medium text-ink">
          ইমেইল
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
          পাসওয়ার্ড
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
          {pending ? "ঢুকছি…" : "লগইন করুন"}
        </button>
        <p className="text-sm text-muted">
          অ্যাকাউন্ট নেই?{" "}
          <a className="font-semibold text-emerald" href="/signup">
            অ্যাকাউন্ট খুলুন
          </a>
        </p>
      </form>
    </AuthShell>
  );
}
