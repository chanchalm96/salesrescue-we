import "server-only";

import places from "@/lib/geo/bd-places.json";
import { CITY_AREAS } from "@/lib/geo/city-areas";
import { getSql } from "@/lib/db";
import { districtFromText, districtSpellings } from "@/lib/message-parse";

/**
 * Address suggestions for short addresses ("Parla, Netrakona", "সাতপাই", "Mirpur").
 * Sources: the official thana/union/post office list (src/lib/geo), parts of big Dhaka areas,
 * and place names learned from delivered parcels (only names seen on 2+ deliveries, never people).
 */

type Data = {
  districts: [string, string][];
  upazilas: [string, string, number][];
  unions: [string, string, number][];
  posts: [string, string, number][];
  /** Villages and small places (GeoNames): [name, banglaName, nearest union index]. */
  villages: [string, string, number][];
};
const DATA = places as unknown as Data;

const BN_SOUNDS: Record<string, string> = {
  "ক": "k", "খ": "k", "গ": "g", "ঘ": "g", "ঙ": "ng", "চ": "c", "ছ": "c", "জ": "j", "ঝ": "j", "ঞ": "n", "ট": "t", "ঠ": "t", "ড": "d", "ঢ": "d",
  "ণ": "n", "ত": "t", "থ": "t", "দ": "d", "ধ": "d", "ন": "n", "প": "p", "ফ": "p", "ব": "b", "ভ": "b", "ম": "m", "য": "j", "র": "r", "ল": "l",
  "শ": "s", "ষ": "s", "স": "s", "হ": "h", "ড়": "r", "ঢ়": "r", "য়": "", "ৎ": "t", "ং": "ng",
};

/**
 * The consonants of a name, so spellings and scripts compare: "Parla", "Parala" and "পারলা" → "prl";
 * "Satpai" and "সাতপাই" → "stp". Vowels, h and y are dropped; similar sounds are merged.
 */
function skeleton(text: string): string {
  let latin = "";
  for (const ch of text.normalize("NFC").toLowerCase()) latin += BN_SOUNDS[ch] ?? ch;
  return latin
    .replace(/ph|f/g, "p")
    .replace(/sh|ch|x/g, (m) => (m === "ch" ? "c" : "s"))
    .replace(/z/g, "j")
    .replace(/v|w/g, "b")
    .replace(/q/g, "k")
    .replace(/[^a-z]/g, "")
    .replace(/[aeiouyh]/g, "")
    .replace(/(.)\1+/g, "$1");
}

/** Villages by consonant skeleton, built once. */
let villageIndex: Map<string, number[]> | null = null;
function villagesLike(word: string): number[] {
  if (!villageIndex) {
    villageIndex = new Map();
    DATA.villages.forEach(([name], i) => {
      const key = skeleton(name);
      if (key.length < 2) return;
      const list = villageIndex!.get(key);
      if (list) list.push(i);
      else villageIndex!.set(key, [i]);
    });
  }
  const key = skeleton(word);
  return key.length >= 2 ? villageIndex.get(key) ?? [] : [];
}

export type PlaceSuggestion = {
  /** What to show: "উত্তর গুনাইঘর, দেবিদ্বার, কুমিল্লা" (Bangla when the buyer writes Bangla). */
  label: string;
  /** The whole address with this place filled in, ready to put in the address box. */
  address: string;
  kind: "union" | "thana" | "post" | "area" | "learned" | "village";
};

export type AddressCheck = {
  district: string | null;
  /** A thana, union, post office or known area is written, so the courier can find it. */
  complete: boolean;
  /** "Mirpur" alone: which part? */
  askPart: string | null;
  /** District written but no thana: suggestions are that district's thanas. */
  askThana: boolean;
  /** When complete: what was recognised, e.g. "কামরাঙ্গীরচর, ঢাকা" or "Purbadhala, Netrakona". */
  found?: string | null;
  suggestions: PlaceSuggestion[];
};

/** Big Dhaka areas people write alone, and their parts. */
const DHAKA_PARTS: Record<string, { bn: string; parts: [string, string][] }> = {
  mirpur: { bn: "মিরপুর", parts: ["1", "2", "6", "7", "10", "11", "12", "13", "14"].map((n) => [`Mirpur ${n}`, `মিরপুর ${bnDigits(n)}`]) },
  uttara: {
    bn: "উত্তরা",
    parts: Array.from({ length: 18 }, (_, i) => String(i + 1)).map((n) => [`Uttara Sector ${n}`, `উত্তরা সেক্টর ${bnDigits(n)}`]),
  },
  gulshan: { bn: "গুলশান", parts: [["Gulshan 1", "গুলশান ১"], ["Gulshan 2", "গুলশান ২"]] },
  mohammadpur: { bn: "মোহাম্মদপুর", parts: [["Mohammadpur Town Hall", "মোহাম্মদপুর টাউন হল"], ["Mohammadpur Shyamoli", "মোহাম্মদপুর শ্যামলী"], ["Mohammadpur Bosila", "মোহাম্মদপুর বসিলা"]] },
};

/** "Mirpur, Dhaka" + "Mirpur 10" → "Mirpur 10, Dhaka". */
function withPart(address: string, names: string[], part: string, district: string): string {
  let out = address;
  for (const name of names) {
    const pattern = new RegExp(name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    if (pattern.test(out)) {
      out = out.replace(pattern, part);
      break;
    }
  }
  return /dhaka|ঢাকা/i.test(out) ? out : `${out.trim().replace(/[,\s]+$/, "")}, ${district}`;
}

/** "Parla, Netrakona" + "নেত্রকোনা সদর" → "Parla, Netrakona, নেত্রকোনা সদর" (only parts not written yet). */
function appendParts(address: string, add: string): string {
  const text = norm(address);
  const missing = add.split(",").map((part) => part.trim()).filter((part) => part && !written(text, part));
  const parts = address.trim().replace(/[,\s]+$/, "").split(/\s*,\s*/);
  // "Parla, Netrakona" + thana → "Parla, Netrakona Sadar, Netrakona": the thana goes before a district written last.
  const last = parts[parts.length - 1] ?? "";
  if (parts.length > 1 && districtFromText(last) && norm(last).split(" ").length <= 2) {
    return [...parts.slice(0, -1), ...missing, last].join(", ");
  }
  return [...parts, ...missing].join(", ");
}

/** "সাতপাই, নেত্রকোনা" with "উত্তর সাতপাই" picked → "উত্তর সাতপাই, নেত্রকোনা". */
function fullName(address: string, name: string, typed: string[]): string {
  const n = norm(name);
  const word = typed.find((w) => n !== w && n.split(" ").some((part) => part.startsWith(w)));
  if (!word) return address;
  const pattern = new RegExp(`(^|[^a-z\u0980-\u09FF])${word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}([a-z\u0980-\u09FF]*)`, "i");
  return pattern.test(address) ? address.replace(pattern, (_m, before: string) => `${before}${name}`) : address;
}

/** The word as the buyer wrote it ("পারলা"), for showing. */
function typedOriginal(address: string, word: string): string {
  return address.split(/[\s,]+/).find((part) => norm(part) === word) ?? word;
}

function bnDigits(value: string): string {
  return value.replace(/\d/g, (d) => "০১২৩৪৫৬৭৮৯"[Number(d)]);
}

function hasBangla(text: string): boolean {
  return /[\u0980-\u09FF]/.test(text);
}

/** Lowercase, Bangla digits to latin, "গন্জ" to "গঞ্জ", punctuation to spaces. */
function norm(text: string): string {
  return text
    .toLowerCase()
    .replace(/[০-৯]/g, (d) => String("০১২৩৪৫৬৭৮৯".indexOf(d)))
    .replace(/ন্জ/g, "ঞ্জ")
    .replace(/[^a-z0-9\u0980-\u09FF]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function words(text: string): string[] {
  return norm(text)
    .split(" ")
    .filter((word) => (hasBangla(word) ? word.length >= 3 : word.length >= 4));
}

/** The name is written as whole words in the text, also with spaces dropped or added ("Kamrangir char" = "Kamrangirchar"). */
function written(text: string, name: string): boolean {
  const n = norm(name);
  if (n.length < 3) return false;
  if (` ${text} `.includes(` ${n} `)) return true;
  const squashed = n.replace(/ /g, "");
  if (squashed.length < 6) return false;
  // Join neighbouring words and compare: "kamrangir char" → "kamrangirchar".
  const parts = text.split(" ");
  for (let i = 0; i < parts.length; i++) {
    let joined = "";
    for (let j = i; j < Math.min(parts.length, i + 4); j++) {
      joined += parts[j];
      if (joined === squashed) return true;
      if (joined.length > squashed.length) break;
    }
  }
  return false;
}

/** The Dhaka or Chattogram city area written in the text, if any. */
function cityArea(text: string): { city: "Dhaka" | "Chattogram"; name: [string, string] } | null {
  for (const city of ["Dhaka", "Chattogram"] as const) {
    // A small area beats a big one ("Shah Ali, Mirpur" → Shah Ali).
    const names = CITY_AREAS[city].filter(([en, bn]) => written(text, en) || written(text, bn));
    const name = names.find(([en]) => !DHAKA_PARTS[norm(en)]) ?? names[0];
    if (name) return { city, name };
  }
  return null;
}

function districtIndex(name: string): number {
  const spellings = new Set(districtSpellings(name).map(norm));
  return DATA.districts.findIndex(([en, bn]) => spellings.has(norm(en)) || spellings.has(norm(bn)));
}

/** Thana or union names that start with the typed word, or have a word that does ("সাতপাই" → "উত্তর সাতপাই"). */
function startsLike(name: string, word: string): boolean {
  if (hasBangla(name)) {
    name = looseBn(name);
    word = looseBn(word);
  }
  const n = norm(name);
  return n === word || n.startsWith(word) || n.split(" ").some((part) => part === word || (word.length >= 4 && part.startsWith(word)));
}

/**
 * True when an address is too short for a courier: no thana/union/city area, or only "Mirpur".
 * No database calls, so it is cheap enough for every row of the leads list.
 */
export function addressNeedsDetail(address: string | null): boolean {
  if (!address || norm(address).length < 3) return false;
  const r = classify(address);
  return !r.complete;
}

export async function checkAddress(address: string): Promise<AddressCheck> {
  const first = classify(address);
  if (first.complete || first.askPart || first.stop) return first.result;
  return suggest(address, first);
}

type Classified = {
  complete: boolean;
  askPart: boolean;
  stop: boolean;
  result: AddressCheck;
  text: string;
  bangla: boolean;
  district: string | null;
  dIdx: number;
  empty: AddressCheck;
};

/** Bangla spelled loosely, so long/short vowel and ণ/ন differences don't matter. */
function looseBn(value: string): string {
  return value.replace(/ী/g, "ি").replace(/ূ/g, "ু").replace(/ণ/g, "ন").replace(/[ড়ঢ়]/g, "র").replace(/য়/g, "য়").replace(/শ|ষ/g, "স");
}

function classify(address: string): Classified {
  const text = norm(address);
  const bangla = hasBangla(address);
  const area = cityArea(norm(address));
  const found = districtFromText(address);
  // "Kamrangirchar" alone is Dhaka; an area name doesn't override a district that is written.
  let district = found && found !== "Dhaka" && found !== "Chattogram" ? found : area?.city ?? found;
  // No district written, but a thana that exists in only one district ("থানা: ধামরাই") → that district.
  if (!district) {
    const t0 = norm(address);
    // Compare Bangla loosely: "কালিগঞ্জ" and "কালীগঞ্জ" are the same name in different districts.
    const l0 = looseBn(t0);
    const ds = new Set(DATA.upazilas.filter(([en, bn]) => written(t0, en) || written(l0, looseBn(bn))).map(([, , d]) => d));
    if (ds.size === 1) district = DATA.districts[[...ds][0]][0];
  }
  const empty: AddressCheck = { district, complete: false, askPart: null, askThana: false, suggestions: [] };
  const base = { text, bangla, district, dIdx: -1, empty };
  if (text.length < 3) return { ...base, complete: false, askPart: false, stop: true, result: empty };

  // Big Dhaka area alone: ask which part.
  // Another Dhaka thana written too ("Shah Ali, Mirpur") is enough: no need to ask.
  const otherArea = CITY_AREAS.Dhaka.find(([en, bn]) => !DHAKA_PARTS[norm(en)] && (written(text, en) || written(text, bn)));
  for (const [key, area] of Object.entries(DHAKA_PARTS)) {
    if (otherArea) break;
    if (!written(text, key) && !written(text, area.bn)) continue;
    const partWritten = area.parts.some(([en, bn]) => written(text, en) || written(text, bn) || written(text, en.replace(" Sector", "")));
    if (partWritten) {
      const part = area.parts.find(([en, bn]) => written(text, en) || written(text, bn) || written(text, en.replace(" Sector", "")));
      return { ...base, complete: true, askPart: false, stop: true, result: { ...empty, district: "Dhaka", complete: true, found: part ? `${bangla ? part[1] : part[0]}, ${bangla ? "ঢাকা" : "Dhaka"}` : null } };
    }
    return { ...base, complete: false, askPart: true, stop: true, result: {
      district: "Dhaka",
      complete: false,
      askThana: false,
      askPart: bangla ? area.bn : key[0].toUpperCase() + key.slice(1),
      suggestions: area.parts.map(([en, bn]) => ({
        label: bangla ? `${bn}, ঢাকা` : `${en}, Dhaka`,
        address: withPart(address, [key, area.bn], bangla ? bn : en, bangla ? "ঢাকা" : "Dhaka"),
        kind: "area" as const,
      })),
    } };
  }

  const dIdx = district && district !== "Dhaka" ? districtIndex(district) : district === "Dhaka" ? districtIndex("Dhaka") : -1;
  const thanaWritten = DATA.upazilas.some(([en, bn, d]) => (dIdx < 0 || d === dIdx) && (written(text, en) || written(text, bn) || (/ sadar$/i.test(en) && dIdx < 0 && written(text, en.replace(/ sadar$/i, "")))));
  const unionWritten = DATA.unions.some(([en, bn, u]) => (dIdx < 0 || DATA.upazilas[u][2] === dIdx) && (written(text, en) || written(text, bn)));
  const sadarWritten = /\b(sadar)\b|সদর/.test(text) && dIdx >= 0;
  const cityAreaWritten = area !== null && area.city === district;
  const complete = district !== null && (cityAreaWritten || thanaWritten || unionWritten || sadarWritten || district === "Dhaka" && /\b(mirpur|uttara|dhanmondi|gulshan|banani|badda|rampura|motijheel|jatrabari|tejgaon|khilgaon|savar|keraniganj)\b/.test(text));
  if (complete) {
    const districtLabel = dIdx >= 0 ? DATA.districts[dIdx][bangla ? 1 : 0] : district;
    const union = DATA.unions.find(([en, bn, u]) => (dIdx < 0 || DATA.upazilas[u][2] === dIdx) && (written(text, en) || written(text, bn)));
    const thana = DATA.upazilas.find(([en, bn, d]) => (dIdx < 0 || d === dIdx) && (written(text, en) || written(text, bn)));
    const place = cityAreaWritten && area
      ? area.name[bangla ? 1 : 0]
      : [...new Set([union ? union[bangla ? 1 : 0] : "", thana ? thana[bangla ? 1 : 0] : union ? DATA.upazilas[union[2]][bangla ? 1 : 0] : ""])].filter(Boolean).join(", ");
    return { ...base, dIdx, complete: true, askPart: false, stop: true, result: { ...empty, complete: true, found: [place, districtLabel].filter(Boolean).join(", ") } };
  }
  return { ...base, dIdx, complete: false, askPart: false, stop: false, result: empty };
}

async function suggest(address: string, c: Classified): Promise<AddressCheck> {
  const { text, bangla, district, dIdx, empty } = c;
  void text;

  const typed = words(address).filter((word) => {
    // Skip the district itself and filler words.
    if (district && districtSpellings(district).some((s) => norm(s) === word)) return false;
    return !/^(road|house|vill|village|gram|para|bazar|bazaar|sadar|thana|jela|district|upazila|গ্রাম|পাড়া|বাজার|থানা|জেলা|সদর|বাড়ি|বাসা|রোড|উপজেলা|ইউনিয়ন)$/.test(word);
  });
  // District only ("Parla, Netrakona"): offer its thanas.
  const thanasOfDistrict = (): AddressCheck => ({
    ...empty,
    askThana: true,
    suggestions: DATA.upazilas
      .filter(([, , d]) => d === dIdx)
      .map(([en, bn]) => ({ label: bangla ? bn : en, address: appendParts(address, bangla ? bn : en), kind: "thana" as const })),
  });
  if (!typed.length) return dIdx >= 0 && district !== "Dhaka" ? thanasOfDistrict() : empty;

  const out: (PlaceSuggestion & { score: number })[] = [];
  const seen = new Set<string>();
  const push = (s: PlaceSuggestion, score: number) => {
    if (seen.has(s.label) || out.length > 60) return;
    seen.add(s.label);
    out.push({ ...s, score });
  };
  const districtName = (i: number) => (bangla ? DATA.districts[i][1] : DATA.districts[i][0]);
  const thanaName = (i: number) => (bangla ? DATA.upazilas[i][1] : DATA.upazilas[i][0]);

  for (const word of typed) {
    DATA.unions.forEach(([en, bn, u]) => {
      const d = DATA.upazilas[u][2];
      if (dIdx >= 0 && d !== dIdx) return;
      if (!startsLike(bangla ? bn : en, word)) return;
      const name = bangla ? bn : en;
      push({ label: `${name}, ${thanaName(u)}, ${districtName(d)}`, address: [thanaName(u), dIdx >= 0 ? "" : districtName(d)].filter(Boolean).join(", "), kind: "union" }, (norm(name) === word ? 3 : 1) + (dIdx >= 0 ? 2 : 0));
    });
    DATA.upazilas.forEach(([en, bn, d], u) => {
      if (dIdx >= 0 && d !== dIdx) return;
      if (!startsLike(bangla ? bn : en, word)) return;
      push({ label: `${thanaName(u)}, ${districtName(d)}`, address: dIdx >= 0 ? "" : districtName(d), kind: "thana" }, (norm(bangla ? bn : en) === word ? 4 : 2) + (dIdx >= 0 ? 2 : 0));
    });
    if (!bangla) {
      DATA.posts.forEach(([name, code, u]) => {
        const d = DATA.upazilas[u][2];
        if (dIdx >= 0 && d !== dIdx) return;
        if (!startsLike(name, word)) return;
        push({ label: `${name} (${code}), ${thanaName(u)}, ${districtName(d)}`, address: [thanaName(u), dIdx >= 0 ? "" : districtName(d)].filter(Boolean).join(", "), kind: "post" }, (norm(name) === word ? 3 : 1) + (dIdx >= 0 ? 2 : 0));
      });
    }
  }

  // Villages and small places: "Parla, Netrakona" → Parla, Netrakona Sadar. Needs the district written,
  // or an exact latin spelling, so a common name doesn't bring up the whole country.
  for (const word of typed) {
    const hits = villagesLike(word).filter((i) => {
      const [name, , u] = DATA.villages[i];
      const d = DATA.upazilas[DATA.unions[u][2]][2];
      return dIdx >= 0 ? d === dIdx : !bangla && norm(name) === word;
    });
    for (const i of hits.slice(0, 8)) {
      const [name, bn, u] = DATA.villages[i];
      const t = DATA.unions[u][2];
      const d = DATA.upazilas[t][2];
      const shown = bangla ? bn || typedOriginal(address, word) : name;
      push(
        { label: `${shown}, ${thanaName(t)}, ${districtName(d)}`, address: [thanaName(t), dIdx >= 0 ? "" : districtName(d)].filter(Boolean).join(", "), kind: "village" },
        dIdx >= 0 ? 4 : 2,
      );
    }
  }
  for (const learned of await learnedPlaces(typed, district, bangla)) push(learned, 5);

  if (!out.length && dIdx >= 0 && district !== "Dhaka") return thanasOfDistrict();
  out.sort((a, b) => b.score - a.score || a.label.length - b.label.length);
  return {
    ...empty,
    suggestions: out.slice(0, 6).map((item) => ({
      label: item.label,
      kind: item.kind,
      address: appendParts(fullName(address, item.label.split(",")[0].replace(/\s*\(\d+\)$/, ""), typed), item.address),
    })),
  };
}

/** Place names learned from delivered parcels: "উত্তর সাতপাই → নেত্রকোনা সদর, নেত্রকোনা". */
async function learnedPlaces(typed: string[], district: string | null, bangla: boolean): Promise<PlaceSuggestion[]> {
  try {
    const rows = (await getSql().query(
      `SELECT (array_agg(label ORDER BY hits DESC))[1] AS label,
              (array_agg(thana ORDER BY thana IS NULL, hits DESC))[1] AS thana,
              district
       FROM place_names
       WHERE ($2::text IS NULL OR district = $2)
         AND EXISTS (SELECT 1 FROM unnest($1::text[]) w WHERE name_key LIKE w || '%' OR name_key LIKE '% ' || w || '%')
       GROUP BY name_key, district
       HAVING sum(hits) >= 2
       ORDER BY sum(hits) DESC LIMIT 6`,
      [typed, district],
    )) as { label: string; thana: string | null; district: string }[];
    return rows.map((row) => {
      const i = districtIndex(row.district);
      const districtLabel = i >= 0 ? DATA.districts[i][bangla ? 1 : 0] : row.district;
      return {
        label: [row.label, row.thana, districtLabel].filter(Boolean).join(", "),
        address: [row.thana, district ? "" : districtLabel].filter(Boolean).join(", "),
        kind: "learned" as const,
      };
    });
  } catch {
    return [];
  }
}

const LABEL_PREFIX = /^(vill(age)?|gram|grm|গ্রাম|গ্রামঃ|পাড়া|para|post|po|p\.o|পোস্ট|ডাকঘর|thana|থানা|upazila|উপজেলা|jela|zila|district|জেলা)\s*[:：.\-]*\s*/i;

/**
 * After a parcel is delivered: remember the small place names in its address (the parts that are not
 * the district or thana), under that thana and district. Only names, never house numbers or people's names
 * (parts with digits are skipped, and a name is suggested only once seen on 2 deliveries).
 */
export async function learnFromDelivered(address: string | null): Promise<void> {
  if (!address) return;
  const district = districtFromText(address);
  if (!district) return;
  const dIdx = districtIndex(district);
  const text = norm(address);
  const thana = dIdx >= 0 ? DATA.upazilas.find(([en, bn, d]) => d === dIdx && (written(text, en) || written(text, bn))) : undefined;
  const bangla = hasBangla(address);
  const thanaLabel = thana ? (bangla ? thana[1] : thana[0]) : null;
  const known = new Set([...districtSpellings(district).map(norm), ...(thana ? [norm(thana[0]), norm(thana[1])] : [])]);
  const parts = address
    .split(/[,،।\n;|/\-–]+/)
    .map((part) => part.replace(LABEL_PREFIX, "").replace(/\s+/g, " ").trim())
    .filter((part) => part.length >= 3 && part.length <= 32 && !/[0-9০-৯@]/.test(part) && part.split(" ").length <= 4)
    .filter((part) => !known.has(norm(part)) && !/sadar|সদর|road|রোড|house|বাসা|বাড়ি|flat|ফ্ল্যাট|floor|তলা|near|পাশে|মসজিদ|mosque|school|স্কুল/i.test(part));
  for (const part of parts.slice(0, 2)) {
    await getSql()
      .query(
        `INSERT INTO place_names (name_key, label, thana, district, hits) VALUES ($1, $2, $3, $4, 1)
         ON CONFLICT (name_key, district, thana_key) DO UPDATE SET hits = place_names.hits + 1, updated_at = now()`,
        [norm(part), part, thanaLabel, district],
      )
      .catch(() => undefined);
  }
}
