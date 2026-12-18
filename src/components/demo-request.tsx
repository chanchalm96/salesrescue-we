"use client";

import { formatPhone, isBdMobile, normalizePhone } from "@/lib/format";
import { translateMessage } from "@/components/dashboard/copy";
import { api } from "@/lib/api-client";
import { useSiteLocale, useT } from "@/lib/site-prefs";
import { supportContacts } from "@/lib/support";
import { primaryBtn, secondaryBtn, textField } from "@/lib/ui";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";

type DemoRequest = {
  name: string;
  storeLink: string;
  dailyOrders: number;
  whatsapp: string;
};

type DemoRequestContextValue = {
  open: () => void;
};

const DemoRequestContext = createContext<DemoRequestContextValue | null>(null);

export function useDemoRequest(): DemoRequestContextValue {
  const value = useContext(DemoRequestContext);
  if (!value) {
    throw new Error("useDemoRequest must be used inside DemoRequestProvider");
  }
  return value;
}

export function OpenDemoButton({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  const { open } = useDemoRequest();
  return (
    <button type="button" className={className} onClick={open}>
      {children}
    </button>
  );
}

const emptyForm = {
  name: "",
  storeLink: "",
  dailyOrders: "",
  whatsapp: "",
};

export function DemoRequestProvider({ children }: { children: ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitted, setSubmitted] = useState<DemoRequest | null>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const returnFocus = useRef<HTMLElement | null>(null);
  const t = useT();
  const locale = useSiteLocale();
  const [pending, setPending] = useState(false);
  const [sendError, setSendError] = useState("");
  const [saved, setSaved] = useState(false);

  const close = useCallback(() => setIsOpen(false), []);
  const open = useCallback(() => {
    returnFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setSubmitted((current) => {
      if (current) setForm(emptyForm);
      return null;
    });
    setIsOpen(true);
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const root = dialogRef.current;
    const firstField = root?.querySelector<HTMLElement>("input, textarea, select");
    (firstField ?? root?.querySelector<HTMLElement>("button"))?.focus();

    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        close();
        return;
      }
      if (event.key !== "Tab" || !root) return;
      const items = [...root.querySelectorAll<HTMLElement>("input, button, textarea, select, a[href]")].filter(
        (element) => !element.hasAttribute("disabled"),
      );
      if (items.length === 0) return;
      const firstItem = items[0];
      const lastItem = items[items.length - 1];
      if (!firstItem || !lastItem) return;
      if (event.shiftKey && document.activeElement === firstItem) {
        event.preventDefault();
        lastItem.focus();
      } else if (!event.shiftKey && document.activeElement === lastItem) {
        event.preventDefault();
        firstItem.focus();
      }
    }

    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKey);
      returnFocus.current?.focus();
    };
  }, [isOpen, close]);

  const value = useMemo(() => ({ open }), [open]);

  function update(field: keyof typeof emptyForm, next: string) {
    setForm((current) => ({ ...current, [field]: next }));
    setErrors((current) => {
      if (!current[field]) return current;
      const rest = { ...current };
      delete rest[field];
      return rest;
    });
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextErrors: Record<string, string> = {};
    const name = form.name.trim();
    const storeLink = form.storeLink.trim();
    const dailyRaw = form.dailyOrders.trim();
    const daily = Number(dailyRaw);
    const phone = normalizePhone(form.whatsapp);

    if (name.length < 2) nextErrors.name = t("নাম লিখুন।", "Enter your name.");
    if (storeLink.length < 3) nextErrors.storeLink = t("স্টোর বা পেজের লিংক দিন।", "Enter your store or page link.");
    if (!dailyRaw || !Number.isInteger(daily) || daily < 1 || daily > 100000) {
      nextErrors.dailyOrders = t("দৈনিক অর্ডার সংখ্যা দিন।", "Enter your daily order count.");
    }
    if (!isBdMobile(phone)) nextErrors.whatsapp = t("সঠিক বাংলাদেশি মোবাইল নম্বর দিন।", "Enter a valid Bangladeshi mobile number.");

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      const firstKey = ["name", "storeLink", "dailyOrders", "whatsapp"].find((key) => nextErrors[key]);
      if (firstKey) {
        dialogRef.current?.querySelector<HTMLElement>(`[name="${firstKey}"]`)?.focus();
      }
      return;
    }

    setPending(true);
    setSendError("");
    let ok = false;
    try {
      await api("/api/public/demo-request", {
        method: "POST",
        body: JSON.stringify({ name, storeLink, dailyOrders: daily, whatsapp: phone, locale }),
      });
      ok = true;
    } catch (caught) {
      setSendError(translateMessage(caught instanceof Error ? caught.message : "অনুরোধ পাঠানো যায়নি।", locale));
    } finally {
      setPending(false);
    }
    setSaved(ok);
    setSubmitted({
      name,
      storeLink,
      dailyOrders: daily,
      whatsapp: formatPhone(phone),
    });
  }

  const waText = submitted
    ? [
        "আসসালামু আলাইকুম, SalesRescue-এর ফ্রি ডেমো চাই।",
        `নাম: ${submitted.name}`,
        `স্টোর: ${submitted.storeLink}`,
        `দৈনিক অর্ডার: ${submitted.dailyOrders}`,
        `WhatsApp: ${submitted.whatsapp}`,
      ].join("\n")
    : "";
  const waHref = `${supportContacts.whatsappHref}?text=${encodeURIComponent(waText)}`;

  return (
    <DemoRequestContext.Provider value={value}>
      {children}
      {isOpen ? (
        <div className="fixed inset-0 z-50 flex items-end justify-center p-3 sm:items-center sm:p-6">
          <button
            type="button"
            aria-label={t("বন্ধ করুন", "Close")}
            className="absolute inset-0 bg-ink/45"
            onClick={close}
          />
          <div
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            className="relative z-10 max-h-[min(92dvh,760px)] w-full max-w-lg overflow-y-auto rounded-2xl border border-line bg-white p-5 shadow-[0_24px_60px_rgba(7,30,23,0.18)] sm:p-7"
          >
            <div className="flex items-start justify-between gap-4">
              <h2 id={titleId} className="text-xl font-semibold leading-snug">
                {t("ফ্রি ডেমো বুক করুন", "Book a free demo")}
              </h2>
              <button type="button" className={`${secondaryBtn} min-h-10 px-3`} onClick={close}>
                {t("বন্ধ", "Close")}
              </button>
            </div>

            {submitted ? (
              <div className="mt-5">
                {saved ? (
                  <p className="rounded-xl bg-[#E8F6F1] px-4 py-3 text-sm font-semibold leading-6 text-ink" role="status">
                    {t(
                      "অনুরোধ পেয়েছি। সাধারণত কয়েক ঘণ্টার মধ্যে আপনার WhatsApp-এ যোগাযোগ করা হয়। আরও দ্রুত চাইলে নিচের বোতামে চেপে সরাসরি লিখুন।",
                      "Request received. We usually reach you on WhatsApp within a few hours. For a faster reply, message us directly below.",
                    )}
                  </p>
                ) : (
                  <p className="rounded-xl bg-[#FBF3E4] px-4 py-3 text-sm font-semibold leading-6 text-ink" role="alert">
                    {sendError || t("অনুরোধ পাঠানো যায়নি।", "Couldn't send the request.")}{" "}
                    {t("নিচের বোতামে চেপে WhatsApp-এ পাঠান।", "Send it on WhatsApp with the button below.")}
                  </p>
                )}
                <dl className="mt-4 space-y-3 text-sm">
                  <div>
                    <dt className="text-muted">{t("নাম", "Name")}</dt>
                    <dd className="font-medium">{submitted.name}</dd>
                  </div>
                  <div>
                    <dt className="text-muted">{t("স্টোর / পেজ লিংক", "Store / page link")}</dt>
                    <dd className="break-all font-medium">{submitted.storeLink}</dd>
                  </div>
                  <div>
                    <dt className="text-muted">{t("দৈনিক অর্ডার", "Daily orders")}</dt>
                    <dd className="font-numeric font-semibold tabular-nums">{submitted.dailyOrders}</dd>
                  </div>
                  <div>
                    <dt className="text-muted">WhatsApp</dt>
                    <dd className="font-numeric font-semibold tabular-nums">{submitted.whatsapp}</dd>
                  </div>
                </dl>
                <a
                  href={waHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  autoFocus
                  className={`${primaryBtn} mt-6 w-full`}
                >
                  {t("WhatsApp-এ পাঠান", "Send on WhatsApp")}
                </a>
                <button type="button" className={`${secondaryBtn} mt-3 w-full`} onClick={close}>
                  {t("ঠিক আছে", "Done")}
                </button>
              </div>
            ) : (
              <form className="mt-5 space-y-4" onSubmit={onSubmit} noValidate>
                <p className="text-sm leading-6 text-muted">
                  {t(
                    "আপনার স্টোরে SalesRescue কীভাবে কাজ করবে, আমরা WhatsApp-এ যোগাযোগ করে দেখিয়ে দেব। ডেমোর জন্য কোনো চার্জ নেই।",
                    "We'll reach you on WhatsApp and show how SalesRescue works on your store. The demo is free.",
                  )}
                </p>
                <Field
                  label={t("নাম", "Name")}
                  name="name"
                  value={form.name}
                  error={errors.name}
                  autoComplete="name"
                  onChange={(next) => update("name", next)}
                />
                <Field
                  label={t("স্টোর / পেজ লিংক", "Store / page link")}
                  name="storeLink"
                  value={form.storeLink}
                  error={errors.storeLink}
                  placeholder={t("facebook.com/yourpage বা স্টোরের লিংক", "facebook.com/yourpage or your store link")}
                  onChange={(next) => update("storeLink", next)}
                />
                <Field
                  label={t("দৈনিক অর্ডার", "Daily orders")}
                  name="dailyOrders"
                  value={form.dailyOrders}
                  error={errors.dailyOrders}
                  inputMode="numeric"
                  placeholder="50"
                  onChange={(next) => update("dailyOrders", next)}
                />
                <Field
                  label={t("WhatsApp নম্বর", "WhatsApp number")}
                  name="whatsapp"
                  value={form.whatsapp}
                  error={errors.whatsapp}
                  inputMode="tel"
                  autoComplete="tel"
                  placeholder={t("01XXXXXXXXX বা ০১XXXXXXXXX", "01XXXXXXXXX or ০১XXXXXXXXX")}
                  onChange={(next) => update("whatsapp", next)}
                />
                <button type="submit" className={`${primaryBtn} w-full disabled:opacity-60`} disabled={pending}>
                  {pending ? t("পাঠানো হচ্ছে…", "Sending…") : t("অনুরোধ পাঠান", "Send request")}
                </button>
              </form>
            )}
          </div>
        </div>
      ) : null}
    </DemoRequestContext.Provider>
  );
}

function Field({
  label,
  name,
  value,
  error,
  onChange,
  placeholder,
  autoComplete,
  inputMode,
}: {
  label: string;
  name: string;
  value: string;
  error?: string;
  onChange: (value: string) => void;
  placeholder?: string;
  autoComplete?: string;
  inputMode?: "text" | "numeric" | "tel";
}) {
  const id = useId();
  const errorId = `${id}-error`;
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium">
        {label}
      </label>
      <input
        id={id}
        name={name}
        value={value}
        placeholder={placeholder}
        autoComplete={autoComplete}
        inputMode={inputMode}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        className={textField}
        onChange={(event) => onChange(event.target.value)}
      />
      {error ? (
        <p id={errorId} className="mt-1.5 text-sm text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
