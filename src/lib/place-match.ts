import { districtFromText, districtSpellings } from "@/lib/message-parse";

export type Place = { id: number; name: string };
/** zone: the one written in the address. options: when only a big area is written ("Mirpur"), its parts to choose from. */
export type PlaceMatch = { city: Place; zone: Place | null; options?: Place[] };

/** Bangla names of common areas → how couriers spell them, so a Bangla address can still find its zone. */
const BN_AREAS: Record<string, string> = {
  মিরপুর: "mirpur", উত্তরা: "uttara", গুলশান: "gulshan", ধানমন্ডি: "dhanmondi", মোহাম্মদপুর: "mohammadpur",
  বাড্ডা: "badda", বনানী: "banani", মতিঝিল: "motijheel", যাত্রাবাড়ী: "jatrabari", তেজগাঁও: "tejgaon",
  খিলগাঁও: "khilgaon", রামপুরা: "rampura", বসুন্ধরা: "bashundhara", মালিবাগ: "malibagh", মহাখালী: "mohakhali",
  ফার্মগেট: "farmgate", শ্যামলী: "shyamoli", লালবাগ: "lalbagh", ডেমরা: "demra", কেরানীগঞ্জ: "keraniganj",
  সাভার: "savar", আশুলিয়া: "ashulia", পল্লবী: "pallabi", ক্যান্টনমেন্ট: "cantonment", খিলক্ষেত: "khilkhet",
  শাহবাগ: "shahbag", পল্টন: "paltan", ওয়ারী: "wari", বাসাবো: "basabo", মগবাজার: "moghbazar", সদর: "sadar",
  টঙ্গী: "tongi", সেক্টর: "sector", সেকশন: "section", ব্লক: "block", নারায়ণগঞ্জ: "narayanganj", ফতুল্লা: "fatullah", সিদ্ধিরগঞ্জ: "siddhirganj",
};

const BN_DIGITS = "০১২৩৪৫৬৭৮৯";

/** Lowercase latin words and digits only: "Mirpur-10, ঢাকা" → "mirpur 10". */
function plain(text: string): string {
  let out = text.toLowerCase().replace(/[০-৯]/g, (d) => String(BN_DIGITS.indexOf(d)));
  for (const [bn, en] of Object.entries(BN_AREAS)) out = out.split(bn).join(` ${en} `);
  return out
    .replace(/[^a-z0-9]+/g, " ")
    // "Uttara Sector 7", "Uttara sec-7" and "Uttara 7" are the same place; so are "Mirpur-10" and "Mirpur Section 10".
    .replace(/\b(sector|sec|section|no)\b/g, " ")
    .replace(/([a-z])(\d)/g, "$1 $2")
    .replace(/\s+/g, " ")
    .trim();
}

function squash(text: string): string {
  return plain(text).replace(/ /g, "");
}

/** The courier's city for the district the address names. */
export function matchCity(address: string, cities: Place[]): Place | null {
  const district = districtFromText(address);
  if (!district) return null;
  const names = new Set(districtSpellings(district).map(squash).filter(Boolean));
  if (district === "Chattogram") names.add("chittagong");
  return cities.find((city) => names.has(squash(city.name))) ?? null;
}

/**
 * The zone whose name is written in the address ("Mirpur 10" in "House 5, Mirpur 10, Dhaka").
 * Longest name wins, so "Mirpur 10" beats "Mirpur". "Sadar" in the address picks the city's sadar zone.
 * Nothing written → null: better to leave it to the courier than to guess.
 */
export function matchZone(address: string, city: Place, zones: Place[]): Place | null {
  const text = ` ${plain(address)} `;
  let best: Place | null = null;
  let bestLength = 0;
  for (const zone of zones) {
    const name = plain(zone.name.replace(/\(.*?\)/g, ""));
    if (name.length < 3) continue;
    if (text.includes(` ${name} `) && name.length > bestLength) {
      best = zone;
      bestLength = name.length;
    }
  }
  if (best) {
    // "Mirpur" written but the courier has Mirpur 1, Mirpur 10…: don't guess the part.
    if (zoneParts(best, zones).length) return null;
    return best;
  }
  if (/ sadar /.test(text)) {
    const cityName = plain(city.name);
    return zones.find((zone) => /sadar/.test(plain(zone.name)) && plain(zone.name).includes(cityName.split(" ")[0])) ??
      zones.find((zone) => /sadar/.test(plain(zone.name))) ?? null;
  }
  return null;
}

/** Zones that are parts of a big area: "Mirpur 1", "Mirpur 10" for "Mirpur"; "Uttara Sector 7" for "Uttara". */
export function zoneParts(area: Place, zones: Place[]): Place[] {
  const name = plain(area.name);
  return zones.filter((zone) => zone.id !== area.id && plain(zone.name).startsWith(`${name} `));
}

/** The big area written in the address that has parts, with those parts, e.g. Mirpur → Mirpur 1, 2, 10, 11… */
export function zoneOptions(address: string, zones: Place[]): Place[] {
  const text = ` ${plain(address)} `;
  let parts: Place[] = [];
  for (const zone of zones) {
    const name = plain(zone.name.replace(/\(.*?\)/g, ""));
    if (name.length < 3 || !text.includes(` ${name} `)) continue;
    const found = zoneParts(zone, zones);
    if (found.length > parts.length) parts = found;
  }
  // A big area alone with no zone of its own name ("Uttara" when the courier only lists sectors).
  if (!parts.length) {
    const words = plain(address).split(" ").filter((word) => word.length >= 4);
    for (const word of words) {
      const found = zones.filter((zone) => plain(zone.name).startsWith(`${word} `));
      if (found.length > 1 && found.length > parts.length) parts = found;
    }
  }
  return parts
    .sort((a, b) => a.name.localeCompare(b.name, "en", { numeric: true }))
    .slice(0, 24);
}
