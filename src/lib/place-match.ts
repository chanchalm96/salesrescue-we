import { districtFromText, districtSpellings } from "@/lib/message-parse";

export type Place = { id: number; name: string };
export type PlaceMatch = { city: Place; zone: Place | null };

/** Bangla names of common areas → how couriers spell them, so a Bangla address can still find its zone. */
const BN_AREAS: Record<string, string> = {
  মিরপুর: "mirpur", উত্তরা: "uttara", গুলশান: "gulshan", ধানমন্ডি: "dhanmondi", মোহাম্মদপুর: "mohammadpur",
  বাড্ডা: "badda", বনানী: "banani", মতিঝিল: "motijheel", যাত্রাবাড়ী: "jatrabari", তেজগাঁও: "tejgaon",
  খিলগাঁও: "khilgaon", রামপুরা: "rampura", বসুন্ধরা: "bashundhara", মালিবাগ: "malibagh", মহাখালী: "mohakhali",
  ফার্মগেট: "farmgate", শ্যামলী: "shyamoli", লালবাগ: "lalbagh", ডেমরা: "demra", কেরানীগঞ্জ: "keraniganj",
  সাভার: "savar", আশুলিয়া: "ashulia", পল্লবী: "pallabi", ক্যান্টনমেন্ট: "cantonment", খিলক্ষেত: "khilkhet",
  শাহবাগ: "shahbag", পল্টন: "paltan", ওয়ারী: "wari", বাসাবো: "basabo", মগবাজার: "moghbazar", সদর: "sadar",
  টঙ্গী: "tongi", নারায়ণগঞ্জ: "narayanganj", ফতুল্লা: "fatullah", সিদ্ধিরগঞ্জ: "siddhirganj",
};

const BN_DIGITS = "০১২৩৪৫৬৭৮৯";

/** Lowercase latin words and digits only: "Mirpur-10, ঢাকা" → "mirpur 10". */
function plain(text: string): string {
  let out = text.toLowerCase().replace(/[০-৯]/g, (d) => String(BN_DIGITS.indexOf(d)));
  for (const [bn, en] of Object.entries(BN_AREAS)) out = out.split(bn).join(` ${en} `);
  return out.replace(/[^a-z0-9]+/g, " ").replace(/\s+/g, " ").trim();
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
  if (best) return best;
  if (/ sadar /.test(text)) {
    const cityName = plain(city.name);
    return zones.find((zone) => /sadar/.test(plain(zone.name)) && plain(zone.name).includes(cityName.split(" ")[0])) ??
      zones.find((zone) => /sadar/.test(plain(zone.name))) ?? null;
  }
  return null;
}
