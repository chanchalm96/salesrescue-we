"use client";

import { useI18n } from "@/components/dashboard/prefs";
import { darkField, panel, quietBtn } from "@/components/dashboard/theme";
import { api } from "@/lib/api-client";
import { formatLeadWhen } from "@/lib/locale-format";
import { CheckCircle2, Megaphone } from "lucide-react";
import { useEffect, useState } from "react";

type Settings = { pixelId: string; hasToken: boolean; testCode: string; lastSentAt: string | null; lastError: string | null; allowed: boolean };

/** Facebook Pixel + Conversions API with the shop's own token: Purchase goes to Facebook only for delivered parcels. */
export function CapiCard() {
  const { tr, locale } = useI18n();
  const [s, setS] = useState<Settings | null>(null);
  const [pixelId, setPixelId] = useState("");
  const [token, setToken] = useState("");
  const [testCode, setTestCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [open, setOpen] = useState(false);

  function take(next: Settings) {
    setS(next);
    setPixelId(next.pixelId);
    setTestCode(next.testCode);
    setToken("");
  }

  useEffect(() => {
    api<Settings>("/api/dashboard/fb-capi").then(take, () => undefined);
  }, []);

  async function run(fn: () => Promise<Settings>, ok: string) {
    setBusy(true);
    setMsg(null);
    try {
      take(await fn());
      setMsg({ ok: true, text: ok });
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : tr("সেভ করা যায়নি।", "Couldn't save.") });
    } finally {
      setBusy(false);
    }
  }

  const on = Boolean(s?.pixelId && s?.hasToken);
  const steps = [
    tr("Facebook Events Manager খুলে আপনার পিক্সেল বাছুন। পিক্সেল আইডি (সংখ্যা) কপি করে নিচে দিন।", "Open Facebook Events Manager and pick your pixel. Copy the pixel ID (digits) below."),
    tr("Settings → Conversions API → \"Generate access token\" চেপে টোকেন কপি করে নিচে দিন।", "Settings → Conversions API → \"Generate access token\", then paste the token below."),
    tr("চাইলে Test events ট্যাব থেকে টেস্ট কোড দিয়ে \"টেস্ট পাঠান\" চাপুন, Events Manager-এ Purchase দেখবেন। পরে টেস্ট কোড মুছে দিন।", "Optionally put the code from the Test events tab and press \"Send test\": a Purchase shows in Events Manager. Remove the test code afterwards."),
  ];

  return (
    <section className={`${panel} p-5 sm:p-6`}>
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#3B82F6]/15 text-[#60A5FA]">
          <Megaphone className="h-5 w-5" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <h2 className="text-lg font-semibold text-white">
            {tr("Facebook বিজ্ঞাপন: শুধু ডেলিভারি হওয়া অর্ডার Purchase", "Facebook ads: Purchase only for delivered orders")}
          </h2>
          <p className="mt-1 max-w-2xl text-sm leading-6 text-[#94A3B8]">
            {tr(
              "অর্ডার নেওয়ার সময় Facebook-কে Purchase জানালে ফেক আর ফেরত অর্ডারও গোনা হয়, তাই বিজ্ঞাপন ভুল লোকের কাছে যায়। এটা চালু করলে পার্সেল ডেলিভারি হলে তবেই Purchase যাবে (অর্ডারের সময় শুধু Lead)। ফলে Facebook আসল ক্রেতাদের মতো লোক খুঁজবে। Meta-র অনুমোদন লাগে না।",
              "Telling Facebook \"Purchase\" at order time also counts fake and returned orders, so ads reach the wrong people. With this on, Purchase is sent only when the parcel is delivered (orders are sent as Lead). Facebook then finds people like your real buyers. No Meta approval needed.",
            )}
          </p>
          {on ? (
            <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-[#10B981]/15 px-3 py-1 text-xs font-semibold text-[#34D399]">
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              {s?.lastSentAt
                ? tr(`চালু · শেষ পাঠানো ${formatLeadWhen(s.lastSentAt, locale)}`, `On · last sent ${formatLeadWhen(s.lastSentAt, locale)}`)
                : tr("চালু · পরের ডেলিভারিতে প্রথম Purchase যাবে", "On · the next delivery sends the first Purchase")}
            </p>
          ) : null}
          {s?.lastError ? (
            <p className="mt-2 rounded-xl bg-[#F59E0B]/10 px-3 py-2 text-xs leading-5 text-[#FBBF24]">
              {tr("শেষবার Facebook ইভেন্ট নেয়নি: ", "Facebook rejected the last event: ")}
              {s.lastError}
            </p>
          ) : null}
        </div>
      </div>

      {s && !s.allowed ? (
        <p className="mt-4 text-sm text-[#FBBF24]">
          {tr("এই সুবিধা গ্রোথ ও প্রো প্যাকেজে আছে।", "This is in the Growth and Pro plans.")}{" "}
          <a className="font-semibold underline" href="/dashboard?tab=billing">
            {tr("প্যাকেজ দেখুন", "See plans")}
          </a>
        </p>
      ) : (
        <>
          {!open && on ? (
            <button type="button" className={`${quietBtn} mt-4`} onClick={() => setOpen(true)}>
              {tr("সেটিং দেখুন / বদলান", "View / change settings")}
            </button>
          ) : (
            <div className="mt-4 grid gap-3">
              <ol className="grid gap-1.5 text-sm leading-6 text-[#CBD5E1]">
                {steps.map((line, i) => (
                  <li key={i}>
                    {i + 1}. {line}
                  </li>
                ))}
              </ol>
              <label className="grid gap-1 text-sm text-[#CBD5E1]">
                {tr("পিক্সেল আইডি", "Pixel ID")}
                <input className={darkField} inputMode="numeric" value={pixelId} onChange={(e) => setPixelId(e.target.value.replace(/\D/g, ""))} placeholder="123456789012345" />
              </label>
              <label className="grid gap-1 text-sm text-[#CBD5E1]">
                {tr("Conversions API টোকেন", "Conversions API token")}
                <input
                  className={darkField}
                  type="password"
                  autoComplete="off"
                  value={token}
                  onChange={(e) => setToken(e.target.value.trim())}
                  placeholder={s?.hasToken ? tr("সেভ করা আছে, বদলাতে চাইলে নতুনটা দিন", "Saved; paste a new one to change it") : "EAAG..."}
                />
              </label>
              <label className="grid gap-1 text-sm text-[#CBD5E1]">
                {tr("টেস্ট কোড (ঐচ্ছিক)", "Test code (optional)")}
                <input className={darkField} value={testCode} onChange={(e) => setTestCode(e.target.value.replace(/[^A-Za-z0-9]/g, ""))} placeholder="TEST12345" />
              </label>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  className="glow-btn"
                  disabled={busy}
                  onClick={() =>
                    run(
                      () => api<Settings>("/api/dashboard/fb-capi", { method: "POST", body: JSON.stringify({ pixelId, token, testCode }) }),
                      tr("সেভ হয়েছে। এখন থেকে ডেলিভারি হওয়া অর্ডার Facebook-এ Purchase হিসেবে যাবে।", "Saved. Delivered orders now go to Facebook as Purchase."),
                    )
                  }
                >
                  {tr("সেভ করুন", "Save")}
                </button>
                {s?.hasToken ? (
                  <>
                    <button
                      type="button"
                      className={quietBtn}
                      disabled={busy}
                      onClick={() =>
                        run(
                          () => api<Settings>("/api/dashboard/fb-capi", { method: "POST", body: JSON.stringify({ test: true }) }),
                          tr("টেস্ট Purchase গেছে। Events Manager-এর Test events-এ দেখুন।", "Test Purchase sent. Check Test events in Events Manager."),
                        )
                      }
                    >
                      {tr("টেস্ট পাঠান", "Send test")}
                    </button>
                    <button
                      type="button"
                      className={quietBtn}
                      disabled={busy}
                      onClick={() => run(() => api<Settings>("/api/dashboard/fb-capi", { method: "DELETE" }), tr("বন্ধ করা হয়েছে।", "Turned off."))}
                    >
                      {tr("বন্ধ করুন", "Turn off")}
                    </button>
                  </>
                ) : null}
              </div>
            </div>
          )}
        </>
      )}
      {msg ? <p className={`mt-3 text-sm ${msg.ok ? "text-[#34D399]" : "text-[#F87171]"}`}>{msg.text}</p> : null}
    </section>
  );
}
