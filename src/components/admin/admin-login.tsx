"use client";

import { darkField, panel } from "@/components/dashboard/theme";
import { LogoMark } from "@/components/logo";
import { api } from "@/lib/api-client";
import { ShieldCheck } from "lucide-react";
import { useState, type FormEvent } from "react";

export function AdminLogin() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setPending(true);
    try {
      await api("/api/admin/login", { method: "POST", body: JSON.stringify({ email, password }) });
      window.location.reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "লগইন হয়নি।");
      setPending(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-12">
      <form className={`${panel} grid w-full max-w-sm gap-4 p-6`} onSubmit={(event) => void onSubmit(event)}>
        <div className="flex items-center gap-3">
          <LogoMark className="h-9 w-9" tone="light" />
          <div>
            <p className="font-semibold">SalesRescue Admin</p>
            <p className="flex items-center gap-1 text-xs text-[#94A3B8]">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              শুধু মূল অ্যাডমিনের জন্য
            </p>
          </div>
        </div>
        <label className="grid gap-1.5 text-sm font-medium text-white/80">
          ইমেইল
          <input className={darkField} type="email" autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} required />
        </label>
        <label className="grid gap-1.5 text-sm font-medium text-white/80">
          পাসওয়ার্ড
          <input
            className={darkField}
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
          />
        </label>
        {error ? (
          <p role="alert" className="text-sm text-[#FCA5A5]">
            {error}
          </p>
        ) : null}
        <button type="submit" className="glow-btn w-full" disabled={pending}>
          {pending ? "ঢুকছি…" : "লগইন"}
        </button>
      </form>
    </div>
  );
}
