"use client";

import { useI18n } from "@/components/dashboard/prefs";
import { darkField, panel, quietBtn } from "@/components/dashboard/theme";
import { api } from "@/lib/api-client";
import { KeyRound, Lock, Trash2, UserPlus, Users } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

type Member = { id: string; name: string; phone: string; active: boolean; lastLoginAt: string | null; createdAt: string };
type ReportRow = {
  memberId: string | null;
  name: string;
  assigned: number;
  called: number;
  confirmed: number;
  fake: number;
  booked: number;
  delivered: number;
  returned: number;
};
type TeamPayload = { allowed: boolean; members: Member[]; autoAssign: boolean; days: number; report: ReportRow[] };

const primaryBtn =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-[#10B981] px-5 text-sm font-semibold text-white transition hover:bg-[#059669] disabled:opacity-50 sr-on-fill";

export function TeamTab({ onBilling }: { onBilling: () => void }) {
  const { tr, count, message } = useI18n();
  const [data, setData] = useState<TeamPayload | null>(null);
  const [days, setDays] = useState(7);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({ name: "", phone: "", password: "" });
  const [resetFor, setResetFor] = useState<string | null>(null);
  const [newPassword, setNewPassword] = useState("");

  const load = useCallback(
    async (range: number) => {
      try {
        setData(await api<TeamPayload>(`/api/dashboard/team?days=${range}`));
        setError("");
      } catch (caught) {
        setError(message(caught instanceof Error ? caught.message : "ডেটা লোড করা যায়নি।"));
      }
    },
    [message],
  );

  useEffect(() => {
    const controller = new AbortController();
    api<TeamPayload>(`/api/dashboard/team?days=${days}`, { signal: controller.signal })
      .then((payload) => {
        setData(payload);
        setError("");
      })
      .catch((caught: unknown) => {
        if (!controller.signal.aborted) setError(message(caught instanceof Error ? caught.message : "ডেটা লোড করা যায়নি।"));
      });
    return () => controller.abort();
  }, [days, message]);

  async function run(action: () => Promise<unknown>, done: string) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await action();
      setNotice(done);
      await load(days);
      return true;
    } catch (caught) {
      setError(message(caught instanceof Error ? caught.message : "কাজটি করা যায়নি।"));
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function addMember(event: React.FormEvent) {
    event.preventDefault();
    const ok = await run(
      () => api("/api/dashboard/team", { method: "POST", body: JSON.stringify(form) }),
      tr("মডারেটর যোগ হয়েছে। তিনি নিজের মোবাইল নম্বর আর এই পাসওয়ার্ড দিয়ে লগইন করবেন।", "Moderator added. They log in with their mobile number and this password."),
    );
    if (ok) setForm({ name: "", phone: "", password: "" });
  }

  if (!data) {
    return <div className={`${panel} p-5 text-sm text-[#94A3B8]`}>{error || tr("লোড হচ্ছে…", "Loading…")}</div>;
  }

  if (!data.allowed) {
    return (
      <div className={`${panel} grid gap-3 p-5`}>
        <div className="flex items-center gap-2 text-base font-semibold text-white">
          <Lock className="h-5 w-5 text-[#F97316]" aria-hidden="true" />
          {tr("টিম ফিচারটি গ্রোথ আর প্রো প্যাকেজে আছে", "Team is part of the Growth and Pro plans")}
        </div>
        <p className="text-sm leading-6 text-[#94A3B8]">
          {tr(
            "মডারেটরদের আলাদা লগইন দিন, অর্ডার ভাগ করে দিন আর কে কতগুলো কল ও বুকিং করল দেখুন। আপনার টাকার হিসাব আর সেটিংস তারা দেখতে পারবেন না।",
            "Give moderators their own login, share orders and see who called and booked how many. They can't see your money or settings.",
          )}
        </p>
        <div>
          <button type="button" className={primaryBtn} onClick={onBilling}>
            {tr("প্যাকেজ দেখুন", "See plans")}
          </button>
        </div>
      </div>
    );
  }

  const active = data.members.filter((m) => m.active);
  const totals = data.report.reduce(
    (sum, row) => ({ called: sum.called + row.called, confirmed: sum.confirmed + row.confirmed, booked: sum.booked + row.booked }),
    { called: 0, confirmed: 0, booked: 0 },
  );

  return (
    <div className="grid gap-5">
      {error ? (
        <p role="alert" className="rounded-xl border border-[#EF4444]/40 bg-[#EF4444]/10 px-4 py-3 text-sm text-[#FCA5A5]">
          {error}
        </p>
      ) : null}
      {notice ? (
        <p role="status" className="rounded-xl border border-[#10B981]/40 bg-[#10B981]/10 px-4 py-3 text-sm text-[#6EE7B7]">
          {notice}
        </p>
      ) : null}

      <section className={`${panel} grid gap-4 p-5`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-white">{tr("কাজের হিসাব", "Work report")}</h2>
          <div className="flex gap-1 rounded-full border border-white/10 bg-white/5 p-1">
            {[1, 7, 30].map((range) => (
              <button
                key={range}
                type="button"
                aria-pressed={days === range}
                className={`rounded-full px-3 py-1.5 text-xs font-semibold ${days === range ? "bg-[#10B981] text-white sr-on-fill" : "text-white/70 hover:bg-white/10"}`}
                onClick={() => setDays(range)}
              >
                {range === 1 ? tr("আজ", "Today") : tr(`${count(range)} দিন`, `${range} days`)}
              </button>
            ))}
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-sm">
            <thead>
              <tr className="text-left text-xs text-[#94A3B8]">
                <th className="py-2 pr-3 font-semibold">{tr("কে", "Who")}</th>
                <th className="px-2 py-2 text-right font-semibold">{tr("দেওয়া অর্ডার", "Given")}</th>
                <th className="px-2 py-2 text-right font-semibold">{tr("কল", "Called")}</th>
                <th className="px-2 py-2 text-right font-semibold">{tr("কনফার্ম", "Confirmed")}</th>
                <th className="px-2 py-2 text-right font-semibold">{tr("ভুয়া", "Fake")}</th>
                <th className="px-2 py-2 text-right font-semibold">{tr("বুকিং", "Booked")}</th>
                <th className="px-2 py-2 text-right font-semibold">{tr("ডেলিভারি", "Delivered")}</th>
                <th className="py-2 pl-2 text-right font-semibold">{tr("বাতিল", "Cancelled")}</th>
              </tr>
            </thead>
            <tbody>
              {data.report.map((row) => (
                <tr key={row.memberId ?? "owner"} className="border-t border-white/[0.06] text-white">
                  <td className="py-2.5 pr-3 font-semibold">{row.memberId ? row.name : tr("আপনি (মালিক)", "You (owner)")}</td>
                  <td className="px-2 py-2.5 text-right font-numeric">{row.memberId ? count(row.assigned) : "—"}</td>
                  <td className="px-2 py-2.5 text-right font-numeric">{count(row.called)}</td>
                  <td className="px-2 py-2.5 text-right font-numeric text-[#34D399]">{count(row.confirmed)}</td>
                  <td className="px-2 py-2.5 text-right font-numeric text-[#FCA5A5]">{count(row.fake)}</td>
                  <td className="px-2 py-2.5 text-right font-numeric">{count(row.booked)}</td>
                  <td className="px-2 py-2.5 text-right font-numeric">{count(row.delivered)}</td>
                  <td className="py-2.5 pl-2 text-right font-numeric">{count(row.returned)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-xs leading-5 text-[#94A3B8]">
          {tr(
            `মোট ${count(totals.called)}টা কল, ${count(totals.confirmed)}টা কনফার্ম, ${count(totals.booked)}টা বুকিং। ডেলিভারি আর বাতিল গোনা হয় যিনি পার্সেল বুক করেছেন তার নামে।`,
            `${totals.called} calls, ${totals.confirmed} confirmed, ${totals.booked} booked in total. Delivered and cancelled count for whoever booked the parcel.`,
          )}
        </p>
      </section>

      <section className={`${panel} grid gap-3 p-5`}>
        <label className="flex items-start justify-between gap-4">
          <span>
            <span className="block text-sm font-semibold text-white">{tr("নতুন অর্ডার নিজে থেকে ভাগ করুন", "Share new orders automatically")}</span>
            <span className="mt-1 block text-xs leading-5 text-[#94A3B8]">
              {tr(
                "চালু থাকলে প্রতিটা নতুন অর্ডার সেই মডারেটর পাবেন যার হাতে গত ২৪ ঘণ্টায় সবচেয়ে কম অর্ডার। বন্ধ থাকলে আপনি নিজে লিডের পাতা থেকে ভাগ করবেন।",
                "When on, each new order goes to the moderator with the fewest orders in the last 24 hours. When off, you share them yourself from the order page.",
              )}
            </span>
          </span>
          <input
            type="checkbox"
            role="switch"
            className="mt-1 h-6 w-11 shrink-0 accent-[#10B981]"
            checked={data.autoAssign}
            disabled={busy || active.length === 0}
            onChange={(event) =>
              void run(
                () => api("/api/dashboard/team", { method: "PATCH", body: JSON.stringify({ autoAssign: event.target.checked }) }),
                event.target.checked ? tr("নতুন অর্ডার এখন নিজে থেকে ভাগ হবে।", "New orders will now be shared automatically.") : tr("নিজে থেকে ভাগ বন্ধ।", "Automatic sharing is off."),
              )
            }
          />
        </label>
        {active.length === 0 ? (
          <p className="text-xs text-[#94A3B8]">{tr("আগে অন্তত একজন মডারেটর যোগ করুন।", "Add at least one moderator first.")}</p>
        ) : null}
      </section>

      <section className={`${panel} grid gap-4 p-5`}>
        <h2 className="flex items-center gap-2 text-base font-semibold text-white">
          <Users className="h-5 w-5 text-[#34D399]" aria-hidden="true" />
          {tr("মডারেটর", "Moderators")} <span className="font-numeric text-sm text-[#94A3B8]">({count(data.members.length)})</span>
        </h2>
        {data.members.length === 0 ? (
          <p className="text-sm leading-6 text-[#94A3B8]">
            {tr(
              "এখনো কেউ নেই। নিচে নাম, মোবাইল নম্বর আর একটা পাসওয়ার্ড দিয়ে যোগ করুন। তারা শুধু অর্ডার আর ঝুঁকি চেক দেখবেন; টাকার হিসাব, সেটিংস, বিল দেখতে পারবেন না।",
              "No one yet. Add a name, mobile number and password below. They only see orders and the risk check, not your money, settings or billing.",
            )}
          </p>
        ) : (
          <ul className="grid gap-2">
            {data.members.map((member) => (
              <li key={member.id} className="grid gap-3 rounded-2xl border border-white/[0.08] bg-white/[0.02] p-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span className="min-w-0">
                    <span className="block font-semibold text-white">
                      {member.name}
                      {!member.active ? <span className="ml-2 rounded-full bg-white/10 px-2 py-0.5 text-[11px] text-white/70">{tr("বন্ধ", "Off")}</span> : null}
                    </span>
                    <span className="block font-numeric text-xs text-[#94A3B8]">
                      {member.phone}
                      {" · "}
                      {member.lastLoginAt
                        ? tr(`শেষ লগইন ${new Date(member.lastLoginAt).toLocaleDateString("bn-BD")}`, `Last login ${new Date(member.lastLoginAt).toLocaleDateString("en-GB")}`)
                        : tr("এখনো লগইন করেননি", "Not logged in yet")}
                    </span>
                  </span>
                  <span className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      className={quietBtn}
                      disabled={busy}
                      onClick={() =>
                        void run(
                          () => api("/api/dashboard/team", { method: "PATCH", body: JSON.stringify({ id: member.id, active: !member.active }) }),
                          member.active ? tr(`${member.name} এখন লগইন করতে পারবেন না।`, `${member.name} can no longer log in.`) : tr(`${member.name} আবার চালু হয়েছেন।`, `${member.name} is on again.`),
                        )
                      }
                    >
                      {member.active ? tr("বন্ধ করুন", "Turn off") : tr("চালু করুন", "Turn on")}
                    </button>
                    <button
                      type="button"
                      className={quietBtn}
                      disabled={busy}
                      onClick={() => {
                        setResetFor(resetFor === member.id ? null : member.id);
                        setNewPassword("");
                      }}
                      aria-label={tr("পাসওয়ার্ড বদলান", "Change password")}
                      title={tr("পাসওয়ার্ড বদলান", "Change password")}
                    >
                      <KeyRound className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className={`${quietBtn} text-[#FCA5A5]`}
                      disabled={busy}
                      aria-label={tr("টিম থেকে সরান", "Remove from team")}
                      title={tr("টিম থেকে সরান", "Remove from team")}
                      onClick={() => {
                        if (!window.confirm(tr(`${member.name}-কে টিম থেকে সরাবেন? তাঁর হাতে থাকা খোলা অর্ডারগুলো আবার কারো না হয়ে যাবে।`, `Remove ${member.name}? Their open orders go back to nobody.`))) return;
                        void run(
                          () => api(`/api/dashboard/team?id=${member.id}`, { method: "DELETE" }),
                          tr(`${member.name}-কে সরানো হয়েছে।`, `${member.name} was removed.`),
                        );
                      }}
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </span>
                </div>
                {resetFor === member.id ? (
                  <form
                    className="flex flex-wrap gap-2"
                    onSubmit={(event) => {
                      event.preventDefault();
                      void run(
                        () => api("/api/dashboard/team", { method: "PATCH", body: JSON.stringify({ id: member.id, password: newPassword }) }),
                        tr("নতুন পাসওয়ার্ড রাখা হয়েছে। আগের লগইন বন্ধ হয়ে গেছে।", "New password saved. Old logins were signed out."),
                      ).then((ok) => ok && setResetFor(null));
                    }}
                  >
                    <input
                      className={`${darkField} max-w-xs flex-1`}
                      type="text"
                      autoComplete="new-password"
                      minLength={6}
                      required
                      placeholder={tr("নতুন পাসওয়ার্ড (কমপক্ষে ৬ অক্ষর)", "New password (6+ characters)")}
                      value={newPassword}
                      onChange={(event) => setNewPassword(event.target.value)}
                    />
                    <button type="submit" className={primaryBtn} disabled={busy}>
                      {tr("রাখুন", "Save")}
                    </button>
                  </form>
                ) : null}
              </li>
            ))}
          </ul>
        )}

        <form className="grid gap-3 border-t border-white/[0.08] pt-4 sm:grid-cols-3" onSubmit={(event) => void addMember(event)}>
          <input
            className={darkField}
            required
            maxLength={60}
            placeholder={tr("নাম", "Name")}
            value={form.name}
            onChange={(event) => setForm({ ...form, name: event.target.value })}
          />
          <input
            className={darkField}
            required
            inputMode="tel"
            placeholder={tr("মোবাইল নম্বর (01…)", "Mobile number (01…)")}
            value={form.phone}
            onChange={(event) => setForm({ ...form, phone: event.target.value })}
          />
          <input
            className={darkField}
            required
            type="text"
            autoComplete="new-password"
            minLength={6}
            placeholder={tr("পাসওয়ার্ড (কমপক্ষে ৬ অক্ষর)", "Password (6+ characters)")}
            value={form.password}
            onChange={(event) => setForm({ ...form, password: event.target.value })}
          />
          <div className="sm:col-span-3">
            <button type="submit" className={primaryBtn} disabled={busy}>
              <UserPlus className="h-4 w-4" aria-hidden="true" />
              {tr("মডারেটর যোগ করুন", "Add moderator")}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
