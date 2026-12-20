"use client";

import { useSiteLocale } from "@/lib/site-prefs";
import { textField } from "@/lib/ui";
import { Eye, EyeOff } from "lucide-react";
import { useId, useState } from "react";

/** Password input with a show/hide eye button, for the login and signup forms. */
export function PasswordField({
  label,
  value,
  onChange,
  autoComplete,
  minLength = 8,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  autoComplete: "current-password" | "new-password";
  minLength?: number;
}) {
  const id = useId();
  const [shown, setShown] = useState(false);
  const en = useSiteLocale() === "en";
  const toggleLabel = shown ? (en ? "Hide password" : "পাসওয়ার্ড লুকান") : en ? "Show password" : "পাসওয়ার্ড দেখুন";
  return (
    <div className="grid gap-1.5 text-sm font-medium text-ink">
      <label htmlFor={id}>{label}</label>
      <div className="relative">
        <input
          id={id}
          className={`${textField} pr-12`}
          type={shown ? "text" : "password"}
          autoComplete={autoComplete}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          required
          minLength={minLength}
          value={value}
          onChange={(event) => onChange(event.target.value)}
        />
        <button
          type="button"
          className="absolute inset-y-0 right-1 my-auto flex h-10 w-10 items-center justify-center rounded-full text-muted hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-emerald"
          aria-label={toggleLabel}
          aria-pressed={shown}
          aria-controls={id}
          onClick={() => setShown((value) => !value)}
        >
          {shown ? <EyeOff className="h-5 w-5" aria-hidden="true" /> : <Eye className="h-5 w-5" aria-hidden="true" />}
        </button>
      </div>
    </div>
  );
}
