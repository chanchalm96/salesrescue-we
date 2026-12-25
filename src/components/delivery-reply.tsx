"use client";

import { useT } from "@/lib/site-prefs";
import { useState } from "react";

type Choice = "retry" | "later" | "address" | "cancelled";

/** On the tracking page after a failed delivery: the buyer tells the shop what to do, in one tap. */
export function DeliveryReply({ token }: { token: string }) {
  const t = useT();
  const [choice, setChoice] = useState<Choice | null>(null);
  const [note, setNote] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const options: { key: Choice; label: string; ask?: string }[] = [
    { key: "retry", label: t("আবার পাঠান, আমি নেব", "Send it again, I'll take it") },
    { key: "later", label: t("অন্য দিন নেব", "I'll take it another day"), ask: t("কবে নিতে পারবেন? (যেমন: শুক্রবার বিকালে)", "When can you take it? (e.g. Friday afternoon)") },
    { key: "address", label: t("ঠিকানা বদলাতে চাই", "I want to change the address"), ask: t("নতুন পুরো ঠিকানা লিখুন", "Write the full new address") },
    { key: "cancelled", label: t("আর লাগবে না", "I don't want it any more") },
  ];
  const picked = options.find((o) => o.key === choice);

  async function send() {
    if (!choice) return;
    setState("sending");
    try {
      const res = await fetch(`/api/public/track/${token}/reply`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ choice, note: note.trim() || undefined }),
      });
      setState(res.ok ? "sent" : "error");
    } catch {
      setState("error");
    }
  }

  if (state === "sent") {
    return <p className="rounded-xl bg-[#D1FAE5] p-4 text-sm font-semibold text-[#065F46]">{t("ধন্যবাদ, দোকানকে জানানো হয়েছে।", "Thanks, the shop has been told.")}</p>;
  }
  return (
    <div className="grid gap-2 rounded-xl border border-black/10 p-4">
      <p className="text-sm font-semibold text-ink">{t("দোকানকে জানান কী করবে:", "Tell the shop what to do:")}</p>
      <div className="grid gap-2 sm:grid-cols-2">
        {options.map((o) => (
          <button
            key={o.key}
            type="button"
            onClick={() => setChoice(o.key)}
            className={`min-h-11 rounded-xl border px-3 text-sm font-semibold ${choice === o.key ? "border-transparent bg-[#0B3B2E] text-white" : "border-black/10 text-ink"}`}
          >
            {o.label}
          </button>
        ))}
      </div>
      {picked?.ask ? (
        <textarea
          className="min-h-20 rounded-xl border border-black/15 px-3 py-2 text-sm text-ink"
          maxLength={300}
          placeholder={picked.ask}
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
      ) : null}
      {choice ? (
        <button
          type="button"
          disabled={state === "sending" || (Boolean(picked?.ask) && choice === "address" && note.trim().length < 8)}
          onClick={() => void send()}
          className="min-h-12 rounded-xl bg-[#0F9D8A] px-4 font-semibold text-white disabled:opacity-50"
        >
          {state === "sending" ? t("পাঠানো হচ্ছে…", "Sending…") : t("দোকানকে পাঠান", "Send to the shop")}
        </button>
      ) : null}
      {state === "error" ? <p className="text-sm text-[#B91C1C]">{t("পাঠানো যায়নি। দোকানে কল করুন।", "Couldn't send. Please call the shop.")}</p> : null}
    </div>
  );
}
