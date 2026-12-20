"use client";

import { PastCustomersCard } from "@/components/dashboard/past-customers-card";
import { useI18n } from "@/components/dashboard/prefs";
import { darkField, panel, quietBtn } from "@/components/dashboard/theme";
import { api } from "@/lib/api-client";
import { formatLeadWhen } from "@/lib/locale-format";
import {
  CAMPAIGN_MAX_RECIPIENTS,
  CAMPAIGN_MESSAGE_MAX,
  CAMPAIGN_RULES,
  DEFAULT_CAMPAIGN_MESSAGES,
  renderCampaignMessage,
  type CampaignChannel,
  type CampaignKind,
} from "@/lib/campaign-copy";
import { toWaDigits } from "@/lib/format";
import { Check, Copy, HeartHandshake, Lock, MessageCircle, MessageSquare, MessagesSquare, Star } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";

type CampaignRow = {
  id: string;
  kind: string;
  channel?: string;
  message: string;
  audienceDays: number;
  recipients: number;
  sent: number;
  failed: number;
  createdAt: string;
};

type Payload = {
  allowed: boolean;
  smsReady: boolean;
  reviewLink: string;
  audience: Record<CampaignKind, number>;
  days: Record<CampaignKind, number>;
  history: CampaignRow[];
};

const DAY_OPTIONS: Record<CampaignKind, number[]> = {
  winback: [30, 60, 90, 180, 365],
  review: [5, 7, 10, 14, 30],
};

/** Unicode (Bangla) SMS: 70 characters in one part, 67 per part when longer. */
function smsParts(text: string): number {
  const length = [...text].length;
  if (length <= 70) return 1;
  return Math.ceil(length / 67);
}

export function CampaignsTab({ storeName, onBilling, onSettings }: { storeName: string; onBilling: () => void; onSettings: () => void }) {
  const { tr, count, message, locale } = useI18n();
  const date = (iso: string) => formatLeadWhen(iso, locale);
  const [days, setDays] = useState<Record<CampaignKind, number>>({
    winback: CAMPAIGN_RULES.winback.defaultDays,
    review: CAMPAIGN_RULES.review.defaultDays,
  });
  const [data, setData] = useState<Payload | null>(null);
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    api<Payload>(`/api/dashboard/campaigns?winback=${days.winback}&review=${days.review}`, { signal: controller.signal })
      .then((payload) => {
        setData(payload);
        setError("");
      })
      .catch((caught: unknown) => {
        if (!controller.signal.aborted) setError(caught instanceof Error ? caught.message : "ক্যাম্পেইন লোড করা যায়নি।");
      });
    return () => controller.abort();
  }, [days.winback, days.review, reload]);

  if (!data && !error) return <p className="text-sm text-[#94A3B8]">{tr("লোড হচ্ছে…", "Loading…")}</p>;
  if (!data) return <p className="text-sm text-[#FCA5A5]">{message(error)}</p>;

  return (
    <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-4">
      {!data.allowed ? (
        <div className="flex flex-col gap-3 rounded-2xl border border-[#F59E0B]/30 bg-[#F59E0B]/10 p-4 text-sm leading-6 text-[#FCD34D] sm:flex-row sm:items-center sm:justify-between">
          <p className="flex items-start gap-2">
            <Lock className="mt-1 h-4 w-4 shrink-0" aria-hidden="true" />
            {tr(
              "ক্যাম্পেইন গ্রোথ ও প্রো প্যাকেজে আছে। নিচে দেখে নিতে পারেন কতজন কাস্টমার পাবেন, আপগ্রেড করলেই পাঠাতে পারবেন।",
              "Campaigns are in the Growth and Pro plans. You can see how many customers you'd reach below; upgrade to send.",
            )}
          </p>
          <button type="button" className="glow-btn shrink-0" onClick={onBilling}>
            {tr("প্যাকেজ দেখুন", "See plans")}
          </button>
        </div>
      ) : null}
      {data.allowed && !data.smsReady ? (
        <div className="flex flex-col gap-3 rounded-2xl border border-white/10 bg-white/5 p-4 text-sm leading-6 text-white/80 sm:flex-row sm:items-center sm:justify-between">
          <p>
            {tr(
              "SMS পাঠাতে আগে সেটিংসে আপনার SMS কোম্পানি (যেমন Greenweb বা BulkSMSBD) আর API কী দিন। খরচ আপনার SMS অ্যাকাউন্ট থেকে কাটবে। WhatsApp বা Messenger দিয়ে পাঠাতে এসব লাগবে না।",
              "To send SMS, first add your SMS company (such as Greenweb or BulkSMSBD) and API key in Settings. The cost comes from your SMS account. WhatsApp and Messenger need none of this.",
            )}
          </p>
          <button type="button" className={`${quietBtn} shrink-0`} onClick={onSettings}>
            {tr("সেটিংসে যান", "Open Settings")}
          </button>
        </div>
      ) : null}

      <PastCustomersCard onChanged={() => setReload((value) => value + 1)} highlight={data.audience.winback === 0} />

      <div className="grid gap-4 lg:grid-cols-2">
        <CampaignCard
          kind="winback"
          icon={<HeartHandshake className="h-5 w-5" aria-hidden="true" />}
          title={tr("পুরনো কাস্টমার ফেরান", "Win back past customers")}
          body={tr(
            "যারা আগে অর্ডার করেছেন কিন্তু গত ৭ দিনে কেনেননি, তাদের একবারে SMS। একজন ৩০ দিনে একবারের বেশি পাবেন না।",
            "One SMS to people who ordered before but not in the last 7 days. Nobody gets this more than once in 30 days.",
          )}
          windowLabel={tr("কত দিনের মধ্যে কিনেছেন", "Bought within")}
          days={days.winback}
          onDays={(value) => setDays((current) => ({ ...current, winback: value }))}
          audience={data.audience.winback}
          storeName={storeName}
          reviewLink={data.reviewLink}
          allowed={data.allowed}
          smsReady={data.smsReady}
          onSent={() => setReload((value) => value + 1)}
        />
        <CampaignCard
          kind="review"
          icon={<Star className="h-5 w-5" aria-hidden="true" />}
          title={tr("রিভিউ চান", "Ask for reviews")}
          body={tr(
            "অর্ডারের ৩ দিন পর থেকে কাস্টমারকে আপনার পেজে রিভিউ দেওয়ার লিংক পাঠান। একজন একবারই পাবেন।",
            "From 3 days after an order, send customers a link to review your page. Each person gets it only once.",
          )}
          windowLabel={tr("কত দিনের মধ্যে অর্ডার", "Ordered within")}
          days={days.review}
          onDays={(value) => setDays((current) => ({ ...current, review: value }))}
          audience={data.audience.review}
          storeName={storeName}
          reviewLink={data.reviewLink}
          allowed={data.allowed}
          smsReady={data.smsReady}
          onSent={() => setReload((value) => value + 1)}
          missingLink={!data.reviewLink}
          onSettings={onSettings}
        />
      </div>

      <section className={`${panel} p-5 sm:p-6`}>
        <h2 className="text-lg font-semibold text-white">{tr("আগের ক্যাম্পেইন", "Past campaigns")}</h2>
        {data.history.length === 0 ? (
          <p className="mt-2 text-sm text-[#94A3B8]">{tr("এখনো কোনো ক্যাম্পেইন পাঠানো হয়নি।", "No campaigns sent yet.")}</p>
        ) : (
          <ul className="mt-3 divide-y divide-white/[0.06]">
            {data.history.map((row) => (
              <li key={row.id} className="flex flex-col gap-1 py-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-white">
                    {row.kind === "review" ? tr("রিভিউ চাওয়া", "Review request") : tr("পুরনো কাস্টমার", "Win-back")}
                    <span className="font-normal text-[#94A3B8]"> · {CHANNEL_NAMES[row.channel ?? "sms"] ?? "SMS"}</span>
                    <span className="font-normal text-[#94A3B8]"> · {date(row.createdAt)}</span>
                  </p>
                  <p className="mt-0.5 truncate text-xs text-[#94A3B8]">{row.message}</p>
                </div>
                <p className="shrink-0 text-sm text-[#94A3B8]">
                  <span className="font-numeric font-semibold tabular-nums text-[#34D399]">{count(row.sent)}</span> {tr("পাঠানো", "sent")}
                  {row.failed > 0 ? (
                    <>
                      {" · "}
                      <span className="font-numeric font-semibold tabular-nums text-[#FCA5A5]">{count(row.failed)}</span> {tr("ব্যর্থ", "failed")}
                    </>
                  ) : null}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function CampaignCard({
  kind,
  icon,
  title,
  body,
  windowLabel,
  days,
  onDays,
  audience,
  storeName,
  reviewLink,
  allowed,
  smsReady,
  onSent,
  missingLink = false,
  onSettings,
}: {
  kind: CampaignKind;
  icon: ReactNode;
  title: string;
  body: string;
  windowLabel: string;
  days: number;
  onDays: (value: number) => void;
  audience: number;
  storeName: string;
  reviewLink: string;
  allowed: boolean;
  smsReady: boolean;
  onSent: () => void;
  missingLink?: boolean;
  onSettings?: () => void;
}) {
  const { tr, count, digits, message } = useI18n();
  const [text, setText] = useState(DEFAULT_CAMPAIGN_MESSAGES[kind]);
  const [confirming, setConfirming] = useState(false);
  const [pending, setPending] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const willSend = Math.min(audience, CAMPAIGN_MAX_RECIPIENTS);
  const preview = renderCampaignMessage(text, { name: tr("রহিম", "Rahim"), store: storeName, link: reviewLink || "https://…" });
  const parts = smsParts(preview);
  const [channel, setChannel] = useState<CampaignChannel>("sms");
  const [manual, setManual] = useState<{ id: string; channel: ManualChannel; recipients: ManualRecipient[] } | null>(null);
  const canSend = channel === "sms" ? allowed && smsReady : allowed;
  const blocked = !canSend || willSend === 0 || (kind === "review" && missingLink);

  async function startManual() {
    if (channel === "sms") return;
    setPending(true);
    setError("");
    setNotice("");
    try {
      const result = await api<{ campaign: { id: string }; recipients: ManualRecipient[] }>("/api/dashboard/campaigns", {
        method: "POST",
        body: JSON.stringify({ kind, days, message: text, channel }),
      });
      setManual({ id: result.campaign.id, channel, recipients: result.recipients });
      onSent();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "তালিকা তৈরি করা যায়নি।");
    } finally {
      setPending(false);
    }
  }

  async function send() {
    setPending(true);
    setError("");
    setNotice("");
    try {
      const result = await api<{ campaign: { sent: number; failed: number } }>("/api/dashboard/campaigns", {
        method: "POST",
        body: JSON.stringify({ kind, days, message: text }),
      });
      setNotice(
        tr(
          `${count(result.campaign.sent)} জনকে SMS গেছে${result.campaign.failed ? `, ${count(result.campaign.failed)}টি ব্যর্থ` : ""}।`,
          `Sent to ${count(result.campaign.sent)} people${result.campaign.failed ? `, ${count(result.campaign.failed)} failed` : ""}.`,
        ),
      );
      onSent();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "পাঠানো যায়নি।");
    } finally {
      setPending(false);
      setConfirming(false);
    }
  }

  return (
    <section className={`${panel} flex flex-col p-5 sm:p-6`}>
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#10B981]/15 text-[#34D399]">{icon}</span>
        <div>
          <h2 className="text-lg font-semibold text-white">{title}</h2>
          <p className="mt-1 text-sm leading-6 text-[#94A3B8]">{body}</p>
        </div>
      </div>

      <div className="mt-5 grid gap-3">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <label className="grid gap-1.5 text-sm font-medium text-white/80">
            {windowLabel}
            <select className={`${darkField} min-h-10 w-auto`} value={days} onChange={(event) => onDays(Number(event.target.value))}>
              {DAY_OPTIONS[kind].map((value) => (
                <option key={value} value={value}>
                  {tr(`গত ${digits(String(value))} দিন`, `Last ${value} days`)}
                </option>
              ))}
            </select>
          </label>
          <p className="text-right">
            <span className="block font-numeric text-3xl font-semibold tabular-nums text-white">{count(audience)}</span>
            <span className="text-xs text-[#94A3B8]">{tr("জন কাস্টমার পাবেন", "customers will get it")}</span>
          </p>
        </div>
        {audience > CAMPAIGN_MAX_RECIPIENTS ? (
          <p className="text-xs leading-5 text-[#94A3B8]">
            {tr(
              `একবারে ${digits(String(CAMPAIGN_MAX_RECIPIENTS))} জনকে যাবে। বাকিরা পরের বার পাঠালে পাবেন।`,
              `Up to ${CAMPAIGN_MAX_RECIPIENTS} people per send. The rest get it next time.`,
            )}
          </p>
        ) : null}

        <div className="grid gap-1.5 text-sm font-medium text-white/80">
          {tr("কীভাবে পাঠাবেন", "Send by")}
          <div className="grid grid-cols-3 gap-1 rounded-full border border-white/10 bg-white/5 p-1" role="radiogroup">
            {CHANNELS.map((item) => {
              const active = item.value === channel;
              const Icon = item.icon;
              return (
                <button
                  key={item.value}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  className={`inline-flex min-h-9 items-center justify-center gap-1.5 rounded-full px-2 text-sm font-semibold transition ${
                    active ? "sr-on-fill text-white" : "text-[#94A3B8] hover:text-white"
                  }`}
                  style={active ? { backgroundColor: item.color } : undefined}
                  onClick={() => {
                    setChannel(item.value);
                    setConfirming(false);
                    setManual(null);
                  }}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  {item.label}
                </button>
              );
            })}
          </div>
          {channel !== "sms" ? (
            <p className="text-xs leading-5 font-normal text-[#94A3B8]">
              {channel === "whatsapp"
                ? tr("খরচ নেই। প্রত্যেক কাস্টমারের পাশে বোতাম আসবে, চাপলে WhatsApp-এ তার চ্যাট মেসেজসহ খুলবে, আপনি শুধু Send চাপবেন।", "Free. Each customer gets a button that opens their WhatsApp chat with the message ready; you just tap Send.")
                : tr("খরচ নেই। বোতাম চাপলে মেসেজ কপি হবে আর আপনার পেজের ইনবক্স খুলবে। কাস্টমারের নাম দিয়ে খুঁজে পেস্ট করে Send চাপবেন। শুধু যারা আগে আপনার পেজে মেসেজ করেছেন তাদের পাঠানো যায়, আর অনেক দিন আগের চ্যাটে Facebook উত্তর দিতে নাও দিতে পারে।", "Free. The button copies the message and opens your Page inbox. Search the customer by name, paste and tap Send. It only works for people who have messaged your Page before, and Facebook may not let you reply to very old chats.")}
            </p>
          ) : null}
        </div>

        <label className="grid gap-1.5 text-sm font-medium text-white/80">
          {tr("মেসেজ", "Message")}
          <textarea
            className={`${darkField} min-h-24 py-2.5 text-sm leading-6`}
            maxLength={CAMPAIGN_MESSAGE_MAX}
            value={text}
            onChange={(event) => {
              setText(event.target.value);
              setConfirming(false);
              setManual(null);
            }}
          />
        </label>
        <p className="text-xs leading-5 text-[#94A3B8]">
          <code className="rounded bg-white/10 px-1 text-white">{"{name}"}</code> {tr("নাম", "name")},{" "}
          <code className="rounded bg-white/10 px-1 text-white">{"{store}"}</code> {tr("দোকান", "shop")}
          {kind === "review" ? (
            <>
              , <code className="rounded bg-white/10 px-1 text-white">{"{link}"}</code> {tr("রিভিউ লিংক", "review link")}
            </>
          ) : null}
        </p>
        <div className="rounded-xl border border-white/10 bg-white/5 p-3">
          <p className="text-xs font-semibold text-[#94A3B8]">
            {tr("কাস্টমার যা পাবেন", "What customers get")}
            {channel === "sms" ? <> · {tr(`${digits(String(parts))}টি SMS`, `${parts} SMS ${parts > 1 ? "parts" : "part"}`)}</> : null}
          </p>
          <p className="mt-1.5 text-sm leading-6 whitespace-pre-line text-white">{preview}</p>
        </div>
        {kind === "review" && missingLink ? (
          <p className="text-sm leading-6 text-[#FCD34D]">
            {tr("আগে সেটিংসে আপনার রিভিউ লিংক দিন।", "Add your review link in Settings first.")}{" "}
            {onSettings ? (
              <button type="button" className="font-semibold underline underline-offset-2" onClick={onSettings}>
                {tr("সেটিংসে যান", "Open Settings")}
              </button>
            ) : null}
          </p>
        ) : null}
      </div>

      <div className="mt-auto pt-5">
        {notice ? (
          <p role="status" className="notice-pop mb-3 text-sm text-[#34D399]">
            {notice}
          </p>
        ) : null}
        {error ? (
          <p role="alert" className="mb-3 text-sm text-[#FCA5A5]">
            {message(error)}
          </p>
        ) : null}
        {channel !== "sms" ? (
          manual ? (
            <ManualList key={manual.id} campaignId={manual.id} channel={manual.channel} recipients={manual.recipients} onSent={onSent} />
          ) : (
            <button type="button" className="glow-btn w-full" disabled={blocked || pending} onClick={() => void startManual()}>
              {pending
                ? tr("তালিকা তৈরি হচ্ছে…", "Building the list…")
                : tr(`${count(willSend)} জনের তালিকা তৈরি করুন`, `List ${count(willSend)} customers`)}
            </button>
          )
        ) : confirming ? (
          <div className="flex flex-col gap-2 sm:flex-row">
            <button type="button" className="glow-btn flex-1" disabled={pending} onClick={() => void send()}>
              {pending
                ? tr("পাঠানো হচ্ছে…", "Sending…")
                : tr(`হ্যাঁ, ${count(willSend)} জনকে পাঠান`, `Yes, send to ${count(willSend)}`)}
            </button>
            <button type="button" className={quietBtn} disabled={pending} onClick={() => setConfirming(false)}>
              {tr("বাতিল", "Cancel")}
            </button>
          </div>
        ) : (
          <button type="button" className="glow-btn w-full" disabled={blocked} onClick={() => setConfirming(true)}>
            {tr("SMS পাঠান", "Send SMS")}
          </button>
        )}
        {confirming && channel === "sms" ? (
          <p className="mt-2 text-xs leading-5 text-[#94A3B8]">
            {tr(
              `আনুমানিক ${count(willSend * parts)}টি SMS খরচ হবে আপনার SMS অ্যাকাউন্ট থেকে।`,
              `About ${count(willSend * parts)} SMS will be used from your SMS account.`,
            )}
          </p>
        ) : null}
      </div>
    </section>
  );
}

type ManualRecipient = { phone: string; name: string | null; text: string };

const CHANNELS: { value: CampaignChannel; label: string; color: string; icon: typeof MessageSquare }[] = [
  { value: "sms", label: "SMS", color: "#0F766E", icon: MessageSquare },
  { value: "whatsapp", label: "WhatsApp", color: "#16A34A", icon: MessageCircle },
  { value: "messenger", label: "Messenger", color: "#0866FF", icon: MessagesSquare },
];

type ManualChannel = Exclude<CampaignChannel, "sms">;

/** History labels, including channels no longer offered (old imo campaigns). */
const CHANNEL_NAMES: Record<string, string> = { sms: "SMS", whatsapp: "WhatsApp", messenger: "Messenger", imo: "imo" };

/** The Page inbox in Meta Business Suite (opens the app on phones that have it). */
const PAGE_INBOX_URL = "https://business.facebook.com/latest/inbox/all";

/** A WhatsApp/Messenger campaign: one row per customer, tap to open the chat; taps are counted. */
function ManualList({
  campaignId,
  channel,
  recipients,
  onSent,
}: {
  campaignId: string;
  channel: ManualChannel;
  recipients: ManualRecipient[];
  onSent: () => void;
}) {
  const { tr, count, digits } = useI18n();
  const [done, setDone] = useState<Set<string>>(() => new Set());
  const [copied, setCopied] = useState("");
  const [hint, setHint] = useState("");

  function mark(phone: string) {
    setDone((current) => new Set(current).add(phone));
    void api(`/api/dashboard/campaigns/${campaignId}/sent`, { method: "POST", body: JSON.stringify({ phone }) })
      .then(() => onSent())
      .catch(() => {});
  }

  function copy(value: string, key: string) {
    void navigator.clipboard.writeText(value).then(() => {
      setCopied(key);
      window.setTimeout(() => setCopied(""), 1600);
    });
  }

  return (
    <div className="grid gap-3">
      <div className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm">
        <span className="text-[#94A3B8]">{tr("পাঠানো হয়েছে", "Sent")}</span>
        <span className="font-numeric font-semibold tabular-nums text-white">
          {count(done.size)} / {count(recipients.length)}
        </span>
      </div>
      {hint ? <p className="text-xs leading-5 text-[#FCD34D]">{hint}</p> : null}
      <ul className="grid max-h-[28rem] gap-2 overflow-y-auto pr-1">
        {recipients.map((person) => {
          const sent = done.has(person.phone);
          const wa = toWaDigits(person.phone);
          const label = person.name || tr("নাম নেই", "No name");
          const btnClass = `inline-flex min-h-10 shrink-0 items-center justify-center gap-1.5 rounded-full px-3 text-sm font-semibold ${
            sent ? "border border-white/10 bg-white/5 text-[#34D399]" : "sr-on-fill text-white"
          }`;
          const style = sent ? undefined : { backgroundColor: channel === "whatsapp" ? "#16A34A" : "#0866FF" };
          return (
            <li key={person.phone} className="flex items-center gap-3 rounded-xl border border-white/[0.08] bg-white/[0.03] p-2.5">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-white">{label}</p>
                <button
                  type="button"
                  className="inline-flex items-center gap-1 font-numeric text-xs text-[#94A3B8] hover:text-white"
                  onClick={() => copy(person.phone, person.phone)}
                  aria-label={tr(`${person.phone} নম্বর কপি করুন`, `Copy ${person.phone}`)}
                >
                  {digits(person.phone)}
                  {copied === person.phone ? <Check className="h-3 w-3" aria-hidden="true" /> : <Copy className="h-3 w-3" aria-hidden="true" />}
                </button>
              </div>
              {channel === "whatsapp" && wa ? (
                <a
                  className={btnClass}
                  style={style}
                  href={`https://wa.me/${wa}?text=${encodeURIComponent(person.text)}`}
                  target="_blank"
                  rel="noreferrer"
                  onClick={() => mark(person.phone)}
                >
                  {sent ? <Check className="h-4 w-4" aria-hidden="true" /> : <MessageCircle className="h-4 w-4" aria-hidden="true" />}
                  {sent ? tr("আবার", "Again") : tr("পাঠান", "Send")}
                </a>
              ) : (
                <a
                  className={btnClass}
                  style={style}
                  href={PAGE_INBOX_URL}
                  target="_blank"
                  rel="noreferrer"
                  onClick={() => {
                    copy(person.text, `text-${person.phone}`);
                    mark(person.phone);
                    setHint(
                      tr(
                        `মেসেজ কপি হয়েছে। ইনবক্সে "${label}" খুঁজে চ্যাটে পেস্ট করে Send চাপুন।`,
                        `Message copied. In the inbox, find "${label}", paste it in the chat and tap Send.`,
                      ),
                    );
                  }}
                >
                  {sent ? <Check className="h-4 w-4" aria-hidden="true" /> : <MessagesSquare className="h-4 w-4" aria-hidden="true" />}
                  {sent ? tr("আবার", "Again") : tr("পাঠান", "Send")}
                </a>
              )}
            </li>
          );
        })}
      </ul>
      <p className="text-xs leading-5 text-[#94A3B8]">
        {tr(
          "একজনকে পাঠিয়ে এই পাতায় ফিরে এসে পরের জনকে চাপুন। যাদের পাঠানো হয়েছে তারা ৩০ দিন এই তালিকায় আসবেন না।",
          "Send to one, come back here and tap the next. People you've sent to won't be listed again for 30 days.",
        )}
      </p>
    </div>
  );
}
