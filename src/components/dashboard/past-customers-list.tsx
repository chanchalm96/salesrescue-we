"use client";

import { useI18n } from "@/components/dashboard/prefs";
import { darkField, quietBtn } from "@/components/dashboard/theme";
import { api } from "@/lib/api-client";
import { formatPhone } from "@/lib/format";
import { Search, Trash2, X } from "lucide-react";
import { useEffect, useState } from "react";

type Row = { phone: string; name: string | null };
type Page = { total: number; matched: number; items: Row[] };

/** Show the search box only once the list is long enough to need it. */
const SEARCH_FROM = 8;

/**
 * The full list of added past customers: each name and number, a search box, and a
 * "Remove" button per row that asks once on the row before deleting.
 */
export function PastCustomersList({ total, onRemoved, onClose }: { total: number; onRemoved: () => void; onClose: () => void }) {
  const { tr, count, digits, message } = useI18n();
  const [query, setQuery] = useState("");
  const [items, setItems] = useState<Row[]>([]);
  const [matched, setMatched] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");
  const [confirmPhone, setConfirmPhone] = useState<string | null>(null);
  const [removing, setRemoving] = useState<string | null>(null);
  const [removedName, setRemovedName] = useState("");

  // Load the first page, and again (after a short pause) whenever the search changes.
  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(
      () => {
        setLoading(true);
        setError("");
        api<Page>(`/api/dashboard/past-customers?list=1&q=${encodeURIComponent(query.trim())}`)
          .then((page) => {
            if (cancelled) return;
            setItems(page.items);
            setMatched(page.matched);
          })
          .catch((caught) => {
            if (!cancelled) setError(caught instanceof Error ? caught.message : "তালিকা আনা যায়নি।");
          })
          .finally(() => {
            if (!cancelled) setLoading(false);
          });
      },
      query ? 300 : 0,
    );
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query]);

  async function loadMore() {
    setLoadingMore(true);
    setError("");
    try {
      const page = await api<Page>(
        `/api/dashboard/past-customers?list=1&q=${encodeURIComponent(query.trim())}&offset=${items.length}`,
      );
      setItems((current) => {
        const seen = new Set(current.map((row) => row.phone));
        return [...current, ...page.items.filter((row) => !seen.has(row.phone))];
      });
      setMatched(page.matched);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "তালিকা আনা যায়নি।");
    } finally {
      setLoadingMore(false);
    }
  }

  async function remove(row: Row) {
    setRemoving(row.phone);
    setError("");
    setRemovedName("");
    try {
      await api(`/api/dashboard/past-customers?phone=${encodeURIComponent(row.phone)}`, { method: "DELETE" });
      setItems((current) => current.filter((item) => item.phone !== row.phone));
      setMatched((value) => Math.max(0, value - 1));
      setConfirmPhone(null);
      setRemovedName(row.name || digits(formatPhone(row.phone)));
      onRemoved();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "সরানো যায়নি।");
    } finally {
      setRemoving(null);
    }
  }

  const showSearch = total >= SEARCH_FROM || query !== "";

  return (
    <div className="mt-4 grid gap-3 border-t border-white/[0.06] pt-4">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-base font-semibold text-white">
          {tr("কাস্টমার তালিকা", "Customer list")}{" "}
          <span className="font-numeric text-sm font-normal tabular-nums text-[#94A3B8]">({count(total)})</span>
        </h3>
        <button
          type="button"
          className="inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 text-sm font-semibold text-[#94A3B8] hover:bg-white/5 hover:text-white"
          onClick={onClose}
        >
          <X className="h-4 w-4" aria-hidden="true" />
          {tr("বন্ধ করুন", "Close")}
        </button>
      </div>

      {showSearch ? (
        <label className="relative block">
          <span className="sr-only">{tr("নাম বা নম্বর দিয়ে খুঁজুন", "Search by name or number")}</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/35" aria-hidden="true" />
          <input
            type="search"
            className={`${darkField} pl-9`}
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setConfirmPhone(null);
            }}
            placeholder={tr("নাম বা নম্বর দিয়ে খুঁজুন", "Search by name or number")}
            inputMode="search"
            autoComplete="off"
          />
        </label>
      ) : null}

      {removedName ? (
        <p className="text-sm text-[#34D399]" role="status">
          {tr(`${removedName} তালিকা থেকে সরানো হয়েছে।`, `${removedName} was removed from the list.`)}
        </p>
      ) : null}
      {error ? <p className="text-sm text-[#FCA5A5]" role="alert">{message(error)}</p> : null}

      {loading ? (
        <p className="py-4 text-center text-sm text-[#94A3B8]">{tr("তালিকা আসছে…", "Loading the list…")}</p>
      ) : items.length === 0 ? (
        <p className="py-4 text-center text-sm text-[#94A3B8]">
          {query ? tr("এই নামে বা নম্বরে কেউ নেই।", "No one matches that name or number.") : tr("তালিকায় এখন কেউ নেই।", "No one is on the list now.")}
        </p>
      ) : (
        <ul className="grid gap-2">
          {items.map((row) => {
            const shownPhone = digits(formatPhone(row.phone));
            const label = row.name || shownPhone;
            const asking = confirmPhone === row.phone;
            return (
              <li
                key={row.phone}
                className={`rounded-2xl border p-3 ${asking ? "border-[#EF4444]/40 bg-[#EF4444]/10" : "border-white/10 bg-white/5"}`}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className={`truncate text-sm font-semibold ${row.name ? "text-white" : "text-white/70"}`}>
                      {row.name || tr("নাম নেই", "No name")}
                    </p>
                    <p className="font-numeric text-sm tabular-nums text-[#94A3B8]">{shownPhone}</p>
                  </div>
                  {!asking ? (
                    <button
                      type="button"
                      className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border border-[#EF4444]/40 bg-[#EF4444]/10 px-3.5 text-sm font-semibold text-[#FCA5A5]"
                      onClick={() => {
                        setConfirmPhone(row.phone);
                        setRemovedName("");
                      }}
                      aria-label={tr(`${label} সরান`, `Remove ${label}`)}
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                      {tr("সরান", "Remove")}
                    </button>
                  ) : null}
                </div>
                {asking ? (
                  <div
                    role="alertdialog"
                    aria-label={tr("তালিকা থেকে সরাবেন?", "Remove from the list?")}
                    ref={(node) => node?.scrollIntoView({ block: "nearest", behavior: "smooth" })}
                    className="mt-2 text-sm leading-6"
                  >
                    <p className="font-semibold text-white">{tr(`${label}-কে তালিকা থেকে সরাবেন?`, `Remove ${label} from the list?`)}</p>
                    <p className="mt-0.5 text-[#94A3B8]">
                      {tr(
                        "পুরনো কাস্টমার হিসেবে এই নম্বরে আর ক্যাম্পেইনের SMS যাবে না। ভুল হলে পরে আবার যোগ করা যাবে।",
                        "This number stops getting campaign SMS as a past customer. You can add it again later.",
                      )}
                    </p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <button
                        type="button"
                        className="sr-on-fill inline-flex min-h-11 items-center justify-center rounded-full bg-[#EF4444] px-4 text-sm font-semibold text-white disabled:opacity-60"
                        disabled={removing === row.phone}
                        onClick={() => void remove(row)}
                      >
                        {removing === row.phone ? tr("সরানো হচ্ছে…", "Removing…") : tr("হ্যাঁ, সরান", "Yes, remove")}
                      </button>
                      <button
                        type="button"
                        autoFocus
                        className="inline-flex min-h-11 items-center justify-center rounded-full border border-white/10 bg-white/5 px-4 text-sm font-semibold text-white"
                        disabled={removing === row.phone}
                        onClick={() => setConfirmPhone(null)}
                      >
                        {tr("না", "No")}
                      </button>
                    </div>
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}

      {!loading && items.length < matched ? (
        <button type="button" className={quietBtn} disabled={loadingMore} onClick={() => void loadMore()}>
          {loadingMore
            ? tr("আসছে…", "Loading…")
            : tr(`আরও দেখুন (বাকি ${count(matched - items.length)} জন)`, `Show more (${matched - items.length} left)`)}
        </button>
      ) : null}
    </div>
  );
}
