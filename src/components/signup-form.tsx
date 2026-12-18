"use client";

import { AuthShell } from "@/components/auth-shell";
import { api } from "@/lib/api-client";
import { textField } from "@/lib/ui";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

const platforms = [
  { value: "woocommerce", label: "WooCommerce" },
  { value: "shopify", label: "Shopify" },
  { value: "custom", label: "কাস্টম ওয়েবসাইট" },
  { value: "facebook", label: "Facebook পেজ" },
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
  const router = useRouter();

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setPending(true);
    try {
      await api("/api/auth/signup", {
        method: "POST",
        body: JSON.stringify({ storeName, ownerName, email, phone, password, platform }),
      });
      router.push("/dashboard");
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "অ্যাকাউন্ট তৈরি করা যায়নি।");
      setPending(false);
    }
  }

  return (
    <AuthShell
      title="অ্যাকাউন্ট খুলুন"
      subtitle="নতুন স্টোর শূন্য লিড নিয়ে শুরু হয়। কোনো নমুনা অর্ডার বা কুরিয়ার রেশিও যোগ করা হয় না।"
    >
      <form className="grid gap-4" onSubmit={onSubmit}>
        <label className="grid gap-1.5 text-sm font-medium text-ink">
          স্টোরের নাম
          <input className={textField} required minLength={2} value={storeName} onChange={(event) => setStoreName(event.target.value)} />
        </label>
        <label className="grid gap-1.5 text-sm font-medium text-ink">
          আপনার নাম
          <input className={textField} required minLength={2} value={ownerName} onChange={(event) => setOwnerName(event.target.value)} />
        </label>
        <label className="grid gap-1.5 text-sm font-medium text-ink">
          ইমেইল
          <input className={textField} type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} />
        </label>
        <label className="grid gap-1.5 text-sm font-medium text-ink">
          মোবাইল (ঐচ্ছিক)
          <input className={textField} inputMode="tel" placeholder="০১৭… বা 017…" value={phone} onChange={(event) => setPhone(event.target.value)} />
        </label>
        <label className="grid gap-1.5 text-sm font-medium text-ink">
          প্ল্যাটফর্ম
          <select className={textField} value={platform} onChange={(event) => setPlatform(event.target.value)}>
            {platforms.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-1.5 text-sm font-medium text-ink">
          পাসওয়ার্ড
          <input
            className={textField}
            type="password"
            autoComplete="new-password"
            required
            minLength={8}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        </label>
        {error ? <p className="text-sm leading-6 text-danger">{error}</p> : null}
        <button className="glow-btn w-full disabled:opacity-60" type="submit" disabled={pending}>
          {pending ? "তৈরি হচ্ছে…" : "অ্যাকাউন্ট তৈরি করুন"}
        </button>
        <p className="text-sm text-muted">
          আগেই অ্যাকাউন্ট আছে?{" "}
          <a className="font-semibold text-emerald" href="/login">
            লগইন
          </a>
        </p>
      </form>
    </AuthShell>
  );
}
