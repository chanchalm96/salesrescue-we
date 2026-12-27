"use client";

import { useI18n } from "@/components/dashboard/prefs";
import { darkField, panel } from "@/components/dashboard/theme";
import { api } from "@/lib/api-client";
import { Bike, Check, ExternalLink, MapPin, PackageCheck, Pencil, Printer, Store, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

type Place = { address: string; phone: string; stationId: number; stationName: string; district: string; addressId: number | null };
type Parcel = { id: string; name: string | null; phone: string | null; consignmentId: string; cod: number | null; labelPrinted: boolean; bookedAt: string };
type Pickup = { id: string; ref: string | null; quantity: number; createdAt: string };
type View = { provider: string | null; supported: boolean; place: Place | null; today: Parcel[]; pickupsToday: Pickup[] };
type Station = { id: number; name: string; district: string };

const STEADFAST = "#0F9D8A";
const primaryBtn = "inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full px-4 text-sm font-semibold text-white disabled:opacity-60";
const ghostBtn = "inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full border border-white/15 px-4 text-sm font-semibold text-white hover:bg-white/5 disabled:opacity-60";

const HIDE_KEY = "sr-pickup-hidden";
const dhakaDate = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: "Asia/Dhaka" });

/** When the shop closed the bar today (it stays closed until new parcels are booked). */
function readHidden(): string | null {
  if (typeof window === "undefined") return null;
  try {
    const at = window.localStorage.getItem(HIDE_KEY);
    return at && dhakaDate(new Date(at)) === dhakaDate(new Date()) ? at : null;
  } catch {
    return null;
  }
}

/** Under the leads bulk bar: call a Steadfast rider for today's parcels, or drop them at a point. */
export function CourierPickupBar({ refreshKey }: { refreshKey: number }) {
  const { tr, count, message } = useI18n();
  const [view, setView] = useState<View | null>(null);
  const [mode, setMode] = useState<"" | "rider" | "place" | "drop" | "link">("");
  const [error, setError] = useState("");
  const [hiddenAt, setHiddenAt] = useState<string | null>(readHidden);

  useEffect(() => {
    const controller = new AbortController();
    api<View>("/api/dashboard/courier/pickup", { signal: controller.signal })
      .then(setView)
      .catch(() => undefined);
    return () => controller.abort();
  }, [refreshKey]);

  if (!view?.supported || (!view.today.length && !view.pickupsToday.length && !mode)) return null;
  const last = view.pickupsToday[0];
  // Once the rider is called (or the bar is closed), it steps aside until new parcels are booked.
  const since = [last?.createdAt, hiddenAt].filter(Boolean).sort().pop() ?? null;
  const fresh = since ? view.today.filter((p) => p.bookedAt > since) : view.today;
  if (!mode && since && !fresh.length) return null;

  function close() {
    const at = new Date().toISOString();
    try {
      window.localStorage.setItem(HIDE_KEY, at);
    } catch {
      // Private mode: it just stays closed until the page reloads.
    }
    setHiddenAt(at);
    setMode("");
    setError("");
  }

  async function calledOnSteadfast() {
    try {
      setView(await api<View>("/api/dashboard/courier/pickup", { method: "POST", body: JSON.stringify({ action: "outside", quantity: Math.max(fresh.length, 1) }) }));
      setMode("");
    } catch {
      close();
    }
  }
  const time = (iso: string) =>
    new Date(iso).toLocaleTimeString(tr("bn-BD", "en-GB"), { hour: "numeric", minute: "2-digit", hour12: true, timeZone: "Asia/Dhaka" });

  return (
    <section className={`${panel} p-4`}>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <p className="flex items-center gap-2 text-sm font-semibold text-white">
            <PackageCheck className="h-4 w-4 shrink-0 text-[#5EEAD4]" aria-hidden="true" />
            {since
              ? tr(`আরও ${count(fresh.length)}টা নতুন পার্সেল বুক হয়েছে`, `${fresh.length} more ${fresh.length === 1 ? "parcel" : "parcels"} booked`)
              : tr(`আজ Steadfast-এ ${count(view.today.length)}টা পার্সেল বুক হয়েছে`, `${view.today.length} ${view.today.length === 1 ? "parcel" : "parcels"} booked with Steadfast today`)}
          </p>
          {last ? (
            <p className="mt-1 flex items-center gap-1.5 text-xs text-[#34D399]">
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
              {tr(`আজ ${time(last.createdAt)}-এ রাইডার ডাকা হয়েছে (${count(last.quantity)}টা পার্সেল)`, `Rider called today at ${time(last.createdAt)} (${last.quantity} parcels)`)}
            </p>
          ) : (
            <p className="mt-1 text-xs text-[#94A3B8]">{tr("পার্সেল কীভাবে দেবেন: রাইডার এসে নিয়ে যাবে, নাকি নিজে Steadfast পয়েন্টে দিয়ে আসবেন?", "How will the parcels go: a rider collects them, or you drop them at a Steadfast point?")}</p>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={primaryBtn} style={{ background: STEADFAST }} onClick={() => setMode(mode === "rider" || mode === "place" || mode === "link" ? "" : view.place?.addressId ? "rider" : "link")}>
            <Bike className="h-4 w-4" aria-hidden="true" />
            {last ? tr("আবার রাইডার ডাকুন", "Call a rider again") : tr("রাইডার ডাকুন", "Call a rider")}
          </button>
          <button type="button" className={ghostBtn} onClick={() => setMode(mode === "drop" ? "" : "drop")}>
            <Store className="h-4 w-4" aria-hidden="true" />
            {tr("নিজে পয়েন্টে দেব", "I'll drop them off")}
          </button>
          <button
            type="button"
            className="inline-flex h-11 w-11 items-center justify-center rounded-full text-[#94A3B8] hover:bg-white/5 hover:text-white"
            onClick={close}
            aria-label={tr("আজকের জন্য বন্ধ করুন", "Close for today")}
            title={tr("বন্ধ করুন, নতুন পার্সেল বুক হলে আবার আসবে", "Close; it comes back when new parcels are booked")}
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {mode === "link" ? (
        <SteadfastLink
          parcels={fresh.length}
          onOpened={() => void calledOnSteadfast()}
          onUseApi={() => {
            setMode("place");
            setError("");
          }}
        />
      ) : null}
      {mode === "place" ? (
        <PlaceForm
          place={view.place}
          onCancel={() => setMode(view.place?.addressId ? "rider" : "link")}
          onSaved={(next) => {
            setView(next);
            setMode("rider");
            setError("");
          }}
        />
      ) : null}
      {mode === "rider" && view.place ? (
        <RiderForm
          view={view}
          onEditPlace={() => {
            setMode("place");
            setError("");
          }}
          onDone={(next) => {
            setView(next);
            setMode("");
            setError("");
          }}
          onError={setError}
        />
      ) : null}
      {mode === "drop" ? <DropList parcels={view.today} /> : null}
      {error ? (
        <p role="alert" className="mt-3 rounded-2xl border border-[#EF4444]/30 bg-[#EF4444]/10 px-4 py-3 text-sm leading-6 text-[#FCA5A5]">
          {message(error)}
        </p>
      ) : null}
    </section>
  );
}

function RiderForm({ view, onEditPlace, onDone, onError }: { view: View; onEditPlace: () => void; onDone: (view: View) => void; onError: (text: string) => void }) {
  const { tr, count, message } = useI18n();
  const place = view.place!;
  const [quantity, setQuantity] = useState(String(Math.max(1, view.today.length)));
  const [note, setNote] = useState("");
  const [pending, setPending] = useState(false);
  const [askAgain, setAskAgain] = useState("");

  async function send(again: boolean) {
    setPending(true);
    onError("");
    try {
      const next = await api<View>("/api/dashboard/courier/pickup", {
        method: "POST",
        body: JSON.stringify({ action: "request", quantity: Number(quantity || 0), note, again }),
      });
      setAskAgain("");
      onDone(next);
    } catch (caught) {
      const text = caught instanceof Error ? caught.message : tr("রাইডার ডাকা যায়নি।", "Couldn't call a rider.");
      if (!again && text.startsWith("আজ একবার রাইডার ডাকা হয়েছে")) setAskAgain(text);
      else onError(text);
    } finally {
      setPending(false);
    }
  }

  return (
    <form
      className="mt-4 grid gap-3 border-t border-white/10 pt-4"
      onSubmit={(event) => {
        event.preventDefault();
        void send(false);
      }}
    >
      <div className="flex items-start justify-between gap-3 rounded-2xl border border-white/10 p-3 text-sm">
        <p className="flex min-w-0 gap-2 text-[#CBD5E1]">
          <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#5EEAD4]" aria-hidden="true" />
          <span>
            {place.address}
            <span className="block text-xs text-[#94A3B8]">
              {place.stationName}, {place.district} · {place.phone}
              {place.addressId ? ` · ${tr("আইডি", "ID")} ${place.addressId}` : null}
            </span>
            {!place.addressId ? (
              <span className="mt-1 block text-xs font-semibold text-[#FBBF24]">{tr("Steadfast পিকআপ ঠিকানার আইডি বসানো নেই। \"বদলান\" চেপে বসিয়ে দিন।", "Steadfast pickup address ID is missing. Tap \"Change\" to add it.")}</span>
            ) : null}
          </span>
        </p>
        <button type="button" className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-[#5EEAD4]" onClick={onEditPlace}>
          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
          {tr("বদলান", "Change")}
        </button>
      </div>
      <div className="grid gap-3 sm:grid-cols-[10rem_1fr]">
        <label className="grid gap-1 text-sm font-semibold text-white">
          {tr("কয়টা পার্সেল", "How many parcels")}
          <input className={`${darkField} font-numeric`} inputMode="numeric" value={quantity} onChange={(event) => setQuantity(event.target.value.replace(/[^\d]/g, "").slice(0, 3))} />
        </label>
        <label className="grid gap-1 text-sm font-semibold text-white">
          {tr("রাইডারের জন্য নোট (ঐচ্ছিক)", "Note for the rider (optional)")}
          <input className={darkField} maxLength={200} value={note} onChange={(event) => setNote(event.target.value)} placeholder={tr("যেমন: বিকেল ৩টার পরে আসবেন", "e.g. come after 3 pm")} />
        </label>
      </div>
      {askAgain ? (
        <div className="grid gap-2 rounded-2xl bg-[#F59E0B]/10 p-3 text-sm text-[#FBBF24]">
          <p>{message(askAgain)}</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={primaryBtn} style={{ background: "#B45309" }} disabled={pending} onClick={() => void send(true)}>
              {tr("হ্যাঁ, আবার ডাকুন", "Yes, call again")}
            </button>
            <button type="button" className={ghostBtn} disabled={pending} onClick={() => setAskAgain("")}>
              {tr("না", "No")}
            </button>
          </div>
        </div>
      ) : (
        <button type="submit" className={`${primaryBtn} w-fit`} style={{ background: STEADFAST }} disabled={pending || Number(quantity || 0) < 1}>
          <Bike className="h-4 w-4" aria-hidden="true" />
          {pending ? tr("ডাকা হচ্ছে…", "Calling…") : tr(`${count(Number(quantity || 0))}টা পার্সেলের জন্য রাইডার ডাকুন`, `Call a rider for ${quantity || 0} parcels`)}
        </button>
      )}
      <p className="text-xs leading-5 text-[#94A3B8]">{tr("Steadfast-এর কাছে পিকআপ রিকোয়েস্ট যাবে, রাইডার এই ঠিকানায় এসে পার্সেল নিয়ে যাবে।", "A pickup request goes to Steadfast; a rider comes to this address for the parcels.")}</p>
    </form>
  );
}

/**
 * Thana search that forgives spelling (Netrakona / Netrokona, Mymensingh / Moymonsingh): letters
 * first, then consonants only.
 */
function findStations(stations: Station[], query: string): Station[] {
  const plain = (text: string) => text.toLowerCase().replace(/[^a-z0-9\u0980-\u09ff]/g, "");
  const bones = (text: string) => plain(text).replace(/[aeiouy]/g, "").replace(/(.)\1+/g, "$1");
  const pq = plain(query);
  if (!pq) return stations;
  const direct = stations.filter((item) => plain(`${item.name}${item.district}`).includes(pq));
  if (direct.length) return direct;
  const bq = bones(query);
  return bq.length >= 2 ? stations.filter((item) => bones(`${item.name} ${item.district}`).includes(bq)) : [];
}

/** Steadfast's own "request pickup" page; the merchant is logged in there and the address is already saved. */
const STEADFAST_PICKUP_PAGE = "https://steadfast.com.bd/user/pickup-request";

/**
 * Steadfast's API needs the ID of a pickup address saved in the Steadfast panel, and offers no way to
 * read it. So by default the rider is called on Steadfast's own page: one tap, nothing to fill in.
 */
function SteadfastLink({ parcels, onOpened, onUseApi }: { parcels: number; onOpened: () => void; onUseApi: () => void }) {
  const { tr, count } = useI18n();
  return (
    <div className="mt-4 grid gap-3 border-t border-white/10 pt-4 text-sm">
      <p className="leading-6 text-[#CBD5E1]">
        {tr(
          `Steadfast-এর পাতায় "Request pickup" চাপলেই রাইডার আসবে। আপনার ঠিকানা Steadfast-এ আগে থেকেই সেভ আছে, তাই এখানে কিছু বসাতে হবে না।${parcels ? ` আজকের পার্সেল: ${count(parcels)}টা।` : ""}`,
          `Tap "Request pickup" on Steadfast's page and a rider comes. Your address is already saved with Steadfast, so there is nothing to fill in here.${parcels ? ` Today's parcels: ${parcels}.` : ""}`,
        )}
      </p>
      <a href={STEADFAST_PICKUP_PAGE} target="_blank" rel="noopener noreferrer" className={`${primaryBtn} w-fit`} style={{ background: STEADFAST }} onClick={onOpened}>
        <Bike className="h-4 w-4" aria-hidden="true" />
        {tr("Steadfast-এ রাইডার ডাকুন", "Call a rider on Steadfast")}
        <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
      </a>
      <p className="text-xs leading-5 text-[#94A3B8]">
        {tr("Steadfast-এ লগইন করা না থাকলে আগে লগইন পাতা আসবে। ", "If you are not logged in to Steadfast, its login page comes first. ")}
        <button type="button" className="font-semibold text-[#5EEAD4] underline-offset-2 hover:underline" onClick={onUseApi}>
          {tr("Steadfast পিকআপ ঠিকানার আইডি জানা থাকলে এখান থেকেই ডাকুন", "Know your Steadfast pickup address ID? Call from here instead")}
        </button>
      </p>
    </div>
  );
}

function PlaceForm({ place, onCancel, onSaved }: { place: Place | null; onCancel: () => void; onSaved: (view: View) => void }) {
  const { tr, message } = useI18n();
  const [address, setAddress] = useState(place?.address ?? "");
  const [phone, setPhone] = useState(place?.phone ?? "");
  const [stationId, setStationId] = useState(place?.stationId ?? 0);
  const [addressId, setAddressId] = useState(place?.addressId ? String(place.addressId) : "");
  const [search, setSearch] = useState("");
  const [stations, setStations] = useState<Station[] | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    api<{ stations: Station[] }>("/api/dashboard/courier/pickup?stations=1", { signal: controller.signal })
      .then((data) => setStations(data.stations))
      .catch((caught) => setError(caught instanceof Error ? caught.message : "থানার তালিকা আনা যায়নি।"));
    return () => controller.abort();
  }, []);

  const { matches, noMatch } = useMemo(() => {
    if (!stations) return { matches: [] as Station[], noMatch: false };
    const found = findStations(stations, search);
    const empty = Boolean(search.trim()) && !found.length;
    const list = empty ? stations : found;
    const chosen = stations.find((item) => item.id === stationId);
    const top = list.slice(0, 80);
    return { matches: chosen && !top.some((item) => item.id === chosen.id) ? [chosen, ...top] : top, noMatch: empty };
  }, [stations, search, stationId]);

  function onSearch(value: string) {
    setSearch(value);
    // One clear match: pick it, so typing the thana is enough.
    const found = stations && value.trim() ? findStations(stations, value) : [];
    if (found.length === 1) setStationId(found[0].id);
  }

  async function save() {
    setPending(true);
    setError("");
    try {
      const next = await api<View>("/api/dashboard/courier/pickup", { method: "POST", body: JSON.stringify({ action: "place", address, phone, stationId, addressId: Number(addressId) || 0 }) });
      onSaved(next);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "সেভ করা যায়নি।");
    } finally {
      setPending(false);
    }
  }

  return (
    <form
      className="mt-4 grid gap-3 border-t border-white/10 pt-4"
      onSubmit={(event) => {
        event.preventDefault();
        void save();
      }}
    >
      <p className="text-sm font-semibold text-white">{tr("রাইডার কোথা থেকে পার্সেল নেবে (একবার সেভ করলেই হবে)", "Where the rider collects from (save once)")}</p>
      <label className="grid gap-1 text-sm font-semibold text-white">
        {tr("পিকআপের ঠিকানা", "Pickup address")}
        <input className={darkField} maxLength={250} value={address} onChange={(event) => setAddress(event.target.value)} placeholder={tr("যেমন: দোকান ১২, রোড ৩, মিরপুর ১০", "e.g. Shop 12, Road 3, Mirpur 10")} />
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="grid gap-1 text-sm font-semibold text-white">
          {tr("রাইডার যে নম্বরে কল দেবে", "Number the rider calls")}
          <input className={`${darkField} font-numeric`} inputMode="tel" maxLength={14} value={phone} onChange={(event) => setPhone(event.target.value.replace(/[^\d+]/g, ""))} placeholder="01XXXXXXXXX" />
        </label>
        <div className="grid gap-1 text-sm font-semibold text-white">
          <span>{tr("থানা", "Police station (thana)")}</span>
          <input className={darkField} value={search} onChange={(event) => onSearch(event.target.value)} placeholder={stations ? tr("খুঁজুন: যেমন Mirpur", "Search: e.g. Mirpur") : tr("তালিকা আসছে…", "Loading…")} aria-label={tr("থানা খুঁজুন", "Search police station")} />
          {stations && !stations.length ? (
            <span className="text-xs font-normal leading-5 text-[#FBBF24]">{tr("Steadfast থেকে থানার তালিকা আসেনি। একটু পরে আবার খুলুন।", "Steadfast sent no police station list. Try again in a moment.")}</span>
          ) : null}
          {noMatch ? (
            <span className="text-xs font-normal leading-5 text-[#FBBF24]">{tr("এই নামে থানা পাওয়া যায়নি। বানান একটু বদলে দেখুন, অথবা নিচের তালিকা থেকে বাছাই করুন।", "No police station by that name. Try another spelling or pick from the list below.")}</span>
          ) : null}
          <select className={darkField} value={stationId || ""} onChange={(event) => setStationId(Number(event.target.value))} aria-label={tr("থানা বাছাই করুন", "Choose police station")}>
            <option value="">{tr("থানা বাছাই করুন", "Choose a police station")}</option>
            {matches.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name} · {item.district}
              </option>
            ))}
          </select>
        </div>
      </div>
      <label className="grid gap-1 text-sm font-semibold text-white">
        {tr("Steadfast পিকআপ ঠিকানার আইডি", "Steadfast pickup address ID")}
        <input className={`${darkField} font-numeric sm:max-w-xs`} inputMode="numeric" maxLength={10} value={addressId} onChange={(event) => setAddressId(event.target.value.replace(/[^\d]/g, ""))} placeholder={tr("যেমন: 12345", "e.g. 12345")} />
        <span className="text-xs font-normal leading-5 text-[#94A3B8]">
          {tr(
            "Steadfast এখন রাইডার ডাকতে এই নম্বর চায়। Steadfast প্যানেলে লগইন করে Pickup Addresses পাতায় যে ঠিকানা থেকে পার্সেল দেবেন, তার আইডি নম্বরটা বসান।",
            "Steadfast now needs this number to send a rider. Log in to the Steadfast panel, open the Pickup Addresses page and enter the ID of the address the rider should collect from.",
          )}
        </span>
      </label>
      {error ? <p className="text-sm text-[#FCA5A5]">{message(error)}</p> : null}
      <div className="flex flex-wrap gap-2">
        <button type="submit" className={primaryBtn} style={{ background: STEADFAST }} disabled={pending || !stationId || !Number(addressId)}>
          {pending ? tr("সেভ হচ্ছে…", "Saving…") : tr("সেভ করুন", "Save")}
        </button>
        <button type="button" className={ghostBtn} onClick={onCancel}>
          {tr("বাতিল", "Cancel")}
        </button>
      </div>
    </form>
  );
}

function DropList({ parcels }: { parcels: Parcel[] }) {
  const { tr, count, taka } = useI18n();
  const unprinted = parcels.filter((parcel) => !parcel.labelPrinted).length;
  return (
    <div className="mt-4 grid gap-3 border-t border-white/10 pt-4">
      <p className="text-sm leading-6 text-[#CBD5E1]">
        {tr(
          "লেবেল লাগানো পার্সেলগুলো কাছের যেকোনো Steadfast পয়েন্ট বা হাবে দিয়ে আসুন। বুকিং আগেই হয়ে আছে, আলাদা কিছু করতে হবে না। জমা দেওয়ার সময় নিচের আইডিগুলো মিলিয়ে নিন।",
          "Take the labelled parcels to any nearby Steadfast point or hub. They're booked already, nothing else to do. Match the IDs below when you hand them over.",
        )}
      </p>
      {unprinted > 0 ? (
        <a href="/dashboard/labels" target="_blank" rel="noreferrer" className={`${ghostBtn} w-fit`}>
          <Printer className="h-4 w-4" aria-hidden="true" />
          {tr(`${count(unprinted)}টা লেবেল প্রিন্ট বাকি`, `${unprinted} labels to print`)}
        </a>
      ) : null}
      {parcels.length ? (
        <ul className="grid gap-1.5 text-sm">
          {parcels.map((parcel) => (
            <li key={parcel.id} className="flex items-center gap-3 rounded-xl border border-white/10 px-3 py-2">
              <span className="font-numeric w-28 shrink-0 text-white">{parcel.consignmentId}</span>
              <span className="min-w-0 flex-1 truncate text-[#CBD5E1]">
                {parcel.name || parcel.phone || "—"}
                {!parcel.labelPrinted ? <span className="ml-2 text-xs text-[#FBBF24]">{tr("লেবেল বাকি", "label not printed")}</span> : null}
              </span>
              {parcel.cod !== null ? <span className="font-numeric shrink-0 text-[#94A3B8]">{taka(parcel.cod)}</span> : null}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-[#94A3B8]">{tr("আজ এখনো কোনো পার্সেল বুক হয়নি।", "No parcels booked today yet.")}</p>
      )}
    </div>
  );
}
