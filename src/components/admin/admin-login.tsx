"use client";

import { darkField, panel } from "@/components/dashboard/theme";
import { LogoMark } from "@/components/logo";
import { api } from "@/lib/api-client";
import { Copy, KeyRound, ShieldCheck, Smartphone } from "lucide-react";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";

type Step = "password" | "setup" | "verify" | "recovery";

export function AdminLogin({ initialStep = "password" }: { initialStep?: Step }) {
  const [step, setStep] = useState<Step>(initialStep);
  const [recoveryCodes, setRecoveryCodes] = useState<string[]>([]);

  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-12">
      <div className={`${panel} grid w-full max-w-sm gap-5 p-6`}>
        <div className="flex items-center gap-3">
          <LogoMark className="h-9 w-9" tone="light" />
          <div>
            <p className="font-semibold">SalesRescue Super Admin</p>
            <p className="flex items-center gap-1 text-xs text-[#94A3B8]">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              শুধু মূল অ্যাডমিনের জন্য
            </p>
          </div>
        </div>
        <StepDots step={step} />
        {step === "password" ? <PasswordStep onNext={setStep} /> : null}
        {step === "setup" ? (
          <SetupStep
            onDone={(codes) => {
              setRecoveryCodes(codes);
              setStep("recovery");
            }}
            onRestart={() => setStep("password")}
          />
        ) : null}
        {step === "verify" ? <VerifyStep onRestart={() => setStep("password")} /> : null}
        {step === "recovery" ? <RecoveryCodes codes={recoveryCodes} onContinue={() => window.location.reload()} /> : null}
      </div>
    </div>
  );
}

function StepDots({ step }: { step: Step }) {
  const second = step !== "password";
  return (
    <div className="flex items-center gap-2 text-xs text-[#94A3B8]" aria-hidden="true">
      <span className={`h-1.5 flex-1 rounded-full ${"bg-[#10B981]"}`} />
      <span className={`h-1.5 flex-1 rounded-full ${second ? "bg-[#10B981]" : "bg-white/10"}`} />
    </div>
  );
}

function useSubmit() {
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  async function run(task: () => Promise<void>) {
    setError("");
    setPending(true);
    try {
      await task();
    } catch (err) {
      setError(err instanceof Error ? err.message : "আবার চেষ্টা করুন।");
    } finally {
      setPending(false);
    }
  }
  return { error, pending, run };
}

function ErrorText({ children }: { children: ReactNode }) {
  if (!children) return null;
  return (
    <p role="alert" className="text-sm text-[#FCA5A5]">
      {children}
    </p>
  );
}

function PasswordStep({ onNext }: { onNext: (step: Step) => void }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const { error, pending, run } = useSubmit();

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void run(async () => {
      const result = await api<{ next: "verify" | "setup" | "done" }>("/api/super-admin/login", { method: "POST", body: JSON.stringify({ email, password }) });
      if (result.next === "done") {
        window.location.reload();
        return;
      }
      onNext(result.next);
    });
  }

  return (
    <form className="grid gap-4" onSubmit={onSubmit}>
      <label className="grid gap-1.5 text-sm font-medium text-white/80">
        ইমেইল
        <input className={darkField} type="email" autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} required />
      </label>
      <label className="grid gap-1.5 text-sm font-medium text-white/80">
        পাসওয়ার্ড
        <input className={darkField} type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} required />
      </label>
      <ErrorText>{error}</ErrorText>
      <button type="submit" className="glow-btn w-full" disabled={pending}>
        {pending ? "যাচাই হচ্ছে…" : "পরের ধাপ"}
      </button>
    </form>
  );
}

function CodeInput({ value, onChange, allowRecovery = false }: { value: string; onChange: (value: string) => void; allowRecovery?: boolean }) {
  return (
    <input
      className={`${darkField} text-center text-2xl tracking-[0.4em]`}
      inputMode={allowRecovery ? "text" : "numeric"}
      autoComplete="one-time-code"
      maxLength={allowRecovery ? 11 : 6}
      placeholder="••••••"
      value={value}
      onChange={(event) => onChange(allowRecovery ? event.target.value.toUpperCase() : event.target.value.replace(/\D/g, ""))}
      aria-label="Authenticator কোড"
      autoFocus
      required
    />
  );
}

function SetupStep({ onDone, onRestart }: { onDone: (codes: string[]) => void; onRestart: () => void }) {
  const [qr, setQr] = useState<{ secret: string; qrSvg: string } | null>(null);
  const [loadError, setLoadError] = useState("");
  const [code, setCode] = useState("");
  const [copied, setCopied] = useState(false);
  const [remember, setRemember] = useState(true);
  const { error, pending, run } = useSubmit();

  useEffect(() => {
    api<{ secret: string; qrSvg: string }>("/api/super-admin/mfa/setup", { method: "POST" })
      .then(setQr)
      .catch((err: unknown) => setLoadError(err instanceof Error ? err.message : "QR কোড আনা যায়নি।"));
  }, []);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void run(async () => {
      const result = await api<{ recoveryCodes: string[] }>("/api/super-admin/mfa/confirm", { method: "POST", body: JSON.stringify({ code, remember }) });
      onDone(result.recoveryCodes);
    });
  }

  if (loadError) {
    return (
      <div className="grid gap-3">
        <ErrorText>{loadError}</ErrorText>
        <button type="button" className="text-sm text-[#6EE7B7] underline" onClick={onRestart}>
          আবার লগইন করুন
        </button>
      </div>
    );
  }

  return (
    <form className="grid gap-4" onSubmit={onSubmit}>
      <div className="grid gap-1">
        <p className="flex items-center gap-2 font-semibold">
          <Smartphone className="h-4 w-4 text-[#10B981]" aria-hidden="true" />
          2-ধাপের যাচাই চালু করুন
        </p>
        <p className="text-sm leading-6 text-[#94A3B8]">
          ফোনে Google Authenticator বা Microsoft Authenticator খুলে এই QR কোড স্ক্যান করুন। এরপর প্রতিবার লগইনে পাসওয়ার্ডের সাথে অ্যাপের ৬ সংখ্যার কোড লাগবে।
        </p>
      </div>
      <div className="mx-auto grid h-48 w-48 place-items-center rounded-2xl bg-white p-2">
        {qr ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={`data:image/svg+xml;utf8,${encodeURIComponent(qr.qrSvg)}`} alt="Authenticator QR কোড" className="h-full w-full" />
        ) : (
          <span className="text-sm text-[#475569]">লোড হচ্ছে…</span>
        )}
      </div>
      {qr ? (
        <div className="grid gap-1 text-xs text-[#94A3B8]">
          স্ক্যান না হলে এই কোড অ্যাপে হাতে লিখুন:
          <button
            type="button"
            className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 font-mono text-[13px] text-white"
            onClick={() => {
              void navigator.clipboard?.writeText(qr.secret);
              setCopied(true);
            }}
          >
            <span className="break-all text-left">{qr.secret.replace(/(.{4})/g, "$1 ").trim()}</span>
            <Copy className="h-4 w-4 shrink-0" aria-hidden="true" />
          </button>
          {copied ? <span className="text-[#6EE7B7]">কপি হয়েছে</span> : null}
        </div>
      ) : null}
      <label className="grid gap-1.5 text-sm font-medium text-white/80">
        অ্যাপে দেখানো ৬ সংখ্যার কোড
        <CodeInput value={code} onChange={setCode} />
      </label>
      <RememberDevice checked={remember} onChange={setRemember} />
      <ErrorText>{error}</ErrorText>
      <button type="submit" className="glow-btn w-full" disabled={pending || !qr || code.length !== 6}>
        {pending ? "যাচাই হচ্ছে…" : "চালু করুন"}
      </button>
    </form>
  );
}

function VerifyStep({ onRestart }: { onRestart: () => void }) {
  const [code, setCode] = useState("");
  const [useRecovery, setUseRecovery] = useState(false);
  const [remember, setRemember] = useState(true);
  const { error, pending, run } = useSubmit();

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void run(async () => {
      await api("/api/super-admin/mfa/verify", { method: "POST", body: JSON.stringify({ code, remember }) });
      window.location.reload();
    });
  }

  return (
    <form className="grid gap-4" onSubmit={onSubmit}>
      <div className="grid gap-1">
        <p className="flex items-center gap-2 font-semibold">
          <KeyRound className="h-4 w-4 text-[#10B981]" aria-hidden="true" />
          {useRecovery ? "রিকভারি কোড দিন" : "Authenticator কোড দিন"}
        </p>
        <p className="text-sm leading-6 text-[#94A3B8]">
          {useRecovery
            ? "ফোন হাতে না থাকলে, সেটআপের সময় রাখা রিকভারি কোডগুলোর একটা দিন। প্রতিটা কোড একবারই চলে।"
            : "ফোনের Authenticator অ্যাপে SalesRescue-এর পাশে এখন যে ৬ সংখ্যার কোড দেখাচ্ছে, সেটা দিন।"}
        </p>
      </div>
      <CodeInput value={code} onChange={setCode} allowRecovery={useRecovery} />
      <RememberDevice checked={remember} onChange={setRemember} />
      <ErrorText>{error}</ErrorText>
      <button type="submit" className="glow-btn w-full" disabled={pending || (!useRecovery && code.length !== 6)}>
        {pending ? "যাচাই হচ্ছে…" : "ঢুকুন"}
      </button>
      <div className="flex items-center justify-between text-sm">
        <button
          type="button"
          className="text-[#6EE7B7] underline-offset-4 hover:underline"
          onClick={() => {
            setUseRecovery((value) => !value);
            setCode("");
          }}
        >
          {useRecovery ? "অ্যাপের কোড দেব" : "ফোন নেই? রিকভারি কোড"}
        </button>
        <button type="button" className="text-[#94A3B8] underline-offset-4 hover:underline" onClick={onRestart}>
          শুরু থেকে
        </button>
      </div>
    </form>
  );
}

function RememberDevice({ checked, onChange }: { checked: boolean; onChange: (value: boolean) => void }) {
  return (
    <label className="flex items-start gap-2 text-sm text-white/80">
      <input type="checkbox" className="mt-1 h-4 w-4 accent-[#10B981]" checked={checked} onChange={(event) => onChange(event.target.checked)} />
      <span>
        এই ডিভাইস ৩০ দিন মনে রাখুন
        <span className="block text-xs text-[#94A3B8]">নিজের ফোন বা ল্যাপটপ হলে টিক রাখুন। অন্যের বা অফিসের শেয়ার করা কম্পিউটারে টিক তুলে দিন।</span>
      </span>
    </label>
  );
}

export function RecoveryCodes({ codes, onContinue, continueLabel = "প্যানেলে যান" }: { codes: string[]; onContinue: () => void; continueLabel?: string }) {
  const [saved, setSaved] = useState(false);
  const text = codes.join("\n");
  return (
    <div className="grid gap-4">
      <div className="grid gap-1">
        <p className="font-semibold">রিকভারি কোডগুলো এখনই রেখে দিন</p>
        <p className="text-sm leading-6 text-[#94A3B8]">
          ফোন হারালে বা বদলালে এগুলো দিয়ে ঢুকতে পারবেন। প্রতিটা কোড একবারই চলে। এগুলো আর কখনো দেখানো হবে না।
        </p>
      </div>
      <ul className="grid grid-cols-2 gap-2 rounded-2xl border border-white/10 bg-white/[0.04] p-3 font-mono text-sm">
        {codes.map((code) => (
          <li key={code} className="text-center">
            {code}
          </li>
        ))}
      </ul>
      <div className="flex gap-2">
        <button type="button" className="flex-1 rounded-full border border-white/15 px-3 py-2 text-sm hover:bg-white/5" onClick={() => void navigator.clipboard?.writeText(text)}>
          কপি করুন
        </button>
        <a
          className="flex-1 rounded-full border border-white/15 px-3 py-2 text-center text-sm hover:bg-white/5"
          href={`data:text/plain;charset=utf-8,${encodeURIComponent(`SalesRescue Super Admin recovery codes\n\n${text}\n`)}`}
          download="salesrescue-recovery-codes.txt"
        >
          ফাইল নামান
        </a>
      </div>
      <label className="flex items-start gap-2 text-sm text-white/80">
        <input type="checkbox" className="mt-1" checked={saved} onChange={(event) => setSaved(event.target.checked)} />
        কোডগুলো নিরাপদ জায়গায় রেখেছি
      </label>
      <button type="button" className="glow-btn w-full" disabled={!saved} onClick={onContinue}>
        {continueLabel}
      </button>
    </div>
  );
}
