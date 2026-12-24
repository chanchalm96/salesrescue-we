// Copied from the website: src/lib/message-parse.ts. Keep the two copies the same.
import { digitsOnly, normalizeBdPhone } from "./phone";

/**
 * Pull order details out of a free-text customer message (Messenger, WhatsApp, a comment).
 * Works on Bangla, English and Banglish, with Bangla or English digits. Runs in the browser
 * (paste box) and on the server (Messenger webhook), so it must stay dependency-free.
 */

export type ParsedMessage = {
  phone: string | null;
  phones: string[];
  name: string | null;
  address: string | null;
  district: string | null;
  isDhaka: boolean;
  product: string | null;
  price: number | null;
};

/** [English name, Bangla name, extra spellings…] for all 64 districts. */
const DISTRICTS: string[][] = [
  ["Dhaka", "ঢাকা"], ["Gazipur", "গাজীপুর"], ["Narayanganj", "নারায়ণগঞ্জ", "নারায়নগঞ্জ", "narayangonj"],
  ["Narsingdi", "নরসিংদী"], ["Munshiganj", "মুন্সীগঞ্জ", "মুন্সিগঞ্জ", "munshigonj"], ["Manikganj", "মানিকগঞ্জ", "manikgonj"],
  ["Tangail", "টাঙ্গাইল"], ["Kishoreganj", "কিশোরগঞ্জ", "kishoregonj"], ["Faridpur", "ফরিদপুর"],
  ["Gopalganj", "গোপালগঞ্জ", "gopalgonj"], ["Madaripur", "মাদারীপুর"], ["Rajbari", "রাজবাড়ী", "রাজবাড়ি"],
  ["Shariatpur", "শরীয়তপুর"], ["Chattogram", "চট্টগ্রাম", "chittagong", "ctg"], ["Cox's Bazar", "কক্সবাজার", "coxs bazar", "cox bazar", "coxsbazar"],
  ["Cumilla", "কুমিল্লা", "comilla"], ["Feni", "ফেনী"], ["Noakhali", "নোয়াখালী"], ["Lakshmipur", "লক্ষ্মীপুর", "laxmipur"],
  ["Chandpur", "চাঁদপুর"], ["Brahmanbaria", "ব্রাহ্মণবাড়িয়া", "bbaria"], ["Rangamati", "রাঙ্গামাটি", "রাঙামাটি"],
  ["Khagrachhari", "খাগড়াছড়ি", "khagrachari"], ["Bandarban", "বান্দরবান"], ["Rajshahi", "রাজশাহী"],
  ["Natore", "নাটোর"], ["Naogaon", "নওগাঁ"], ["Chapainawabganj", "চাঁপাইনবাবগঞ্জ", "চাপাইনবাবগঞ্জ", "চাঁপাই", "চাপাই", "chapai nawabganj", "chapainobabganj", "chapai"],
  ["Pabna", "পাবনা"], ["Sirajganj", "সিরাজগঞ্জ", "sirajgonj"], ["Bogura", "বগুড়া", "bogra"], ["Joypurhat", "জয়পুরহাট"],
  ["Khulna", "খুলনা"], ["Jashore", "যশোর", "jessore"], ["Satkhira", "সাতক্ষীরা"], ["Bagerhat", "বাগেরহাট"],
  ["Narail", "নড়াইল"], ["Magura", "মাগুরা"], ["Jhenaidah", "ঝিনাইদহ"], ["Kushtia", "কুষ্টিয়া"],
  ["Chuadanga", "চুয়াডাঙ্গা"], ["Meherpur", "মেহেরপুর"], ["Barishal", "বরিশাল", "barisal"], ["Bhola", "ভোলা"],
  ["Patuakhali", "পটুয়াখালী"], ["Pirojpur", "পিরোজপুর"], ["Jhalokathi", "ঝালকাঠি", "jhalokati"], ["Barguna", "বরগুনা"],
  ["Sylhet", "সিলেট"], ["Moulvibazar", "মৌলভীবাজার", "moulvi bazar"], ["Habiganj", "হবিগঞ্জ", "habigonj"],
  ["Sunamganj", "সুনামগঞ্জ", "sunamgonj"], ["Rangpur", "রংপুর"], ["Dinajpur", "দিনাজপুর"], ["Kurigram", "কুড়িগ্রাম"],
  ["Gaibandha", "গাইবান্ধা"], ["Nilphamari", "নীলফামারী"], ["Lalmonirhat", "লালমনিরহাট"], ["Thakurgaon", "ঠাকুরগাঁও"],
  ["Panchagarh", "পঞ্চগড়"], ["Mymensingh", "ময়মনসিংহ"], ["Jamalpur", "জামালপুর"], ["Netrokona", "নেত্রকোণা", "নেত্রকোনা", "netrakona", "netraokona", "netrokuna"],
  ["Sherpur", "শেরপুর"],
];

/** English district name → Bangla, for showing the detected district. */
export const DISTRICT_BN: Record<string, string> = Object.fromEntries(DISTRICTS.map((names) => [names[0], names[1]]));

/** Areas inside Dhaka city that people write instead of "Dhaka". */
const DHAKA_AREAS = [
  "mirpur", "uttara", "gulshan", "dhanmondi", "mohammadpur", "badda", "banani", "motijheel", "jatrabari", "tejgaon",
  "khilgaon", "rampura", "bashundhara", "malibagh", "mohakhali", "farmgate", "shyamoli", "lalbagh", "wari", "demra",
  "keraniganj", "savar", "ashulia", "baridhara", "pallabi", "cantonment", "kafrul", "shahbag", "paltan", "khilkhet",
  "মিরপুর", "উত্তরা", "গুলশান", "ধানমন্ডি", "মোহাম্মদপুর", "বাড্ডা", "বনানী", "মতিঝিল", "যাত্রাবাড়ী", "তেজগাঁও",
  "খিলগাঁও", "রামপুরা", "বসুন্ধরা", "মালিবাগ", "মহাখালী", "ফার্মগেট", "শ্যামলী", "লালবাগ", "ডেমরা", "কেরানীগঞ্জ",
  "সাভার", "আশুলিয়া", "পল্লবী", "ক্যান্টনমেন্ট", "খিলক্ষেত",
];

const LABELS = {
  name: ["name", "nam", "নাম", "customer", "কাস্টমার", "গ্রাহক"],
  address: ["address", "adress", "addr", "thikana", "ঠিকানা", "এড্রেস", "অ্যাড্রেস", "location", "লোকেশন"],
  product: ["product", "item", "পণ্য", "প্রোডাক্ট", "প্রডাক্ট", "অর্ডার", "order", "model", "মডেল"],
  price: ["price", "dam", "দাম", "মূল্য", "total", "টোটাল", "amount", "টাকা"],
  phone: ["phone", "mobile", "number", "ফোন", "মোবাইল", "নম্বর", "নাম্বার", "contact"],
};

function lower(value: string): string {
  return value.toLowerCase();
}

/** "নাম: রহিম" / "Name - Rahim" / "name rahim" → "রহিম" when the line starts with one of the labels. */
function labelled(line: string, labels: string[], loose = false): string | null {
  const trimmed = line.trim().replace(/^[\-*•\d.)\s]+/, "");
  const low = lower(trimmed);
  for (const label of labels) {
    if (!low.startsWith(label)) continue;
    const rest = trimmed.slice(label.length);
    // The label must end at a separator, so "named" or "নামাজ" do not count.
    const match = loose ? rest.match(/^\s*(?:[:：=\-–>]+|\s)\s*(.+)$/u) : rest.match(/^\s*[:：=\-–>]+\s*(.+)$/u);
    if (match && match[1].trim()) return match[1].trim();
  }
  return null;
}

function phoneCandidates(text: string): string[] {
  const found: string[] = [];
  const pattern = /(?:\+?\s*(?:88|৮৮))?[\s\-]*[0০][\s\-]*[1১](?:[\s\-.]*[0-9০-৯]){9}/gu;
  for (const match of text.matchAll(pattern)) {
    const normalized = normalizeBdPhone(match[0]);
    if (normalized.ok && !found.includes(normalized.phone)) found.push(normalized.phone);
  }
  return found;
}

function findDistrict(text: string): string | null {
  // "গন্জ" is a common way of typing "গঞ্জ" (মানিকগন্জ, নারায়নগন্জ).
  const low = lower(text).replace(/ন্জ/g, "ঞ্জ");
  let best: { name: string; index: number } | null = null;
  for (const names of DISTRICTS) {
    for (const spelling of names) {
      const needle = lower(spelling);
      const isLatin = /^[a-z' ]+$/.test(needle);
      const pattern = isLatin ? new RegExp(`(^|[^a-z])${needle.replace(/[.*+?^${}()|[\]\\']/g, "\\$&")}($|[^a-z])`) : null;
      const index = pattern ? low.search(pattern) : low.indexOf(needle);
      if (index < 0) continue;
      // Prefer the district written last: addresses usually end with it ("Mirpur 10, Dhaka").
      if (!best || index > best.index) best = { name: names[0], index };
    }
  }
  if (best) return best.name;
  if (DHAKA_AREAS.some((area) => low.includes(area))) return "Dhaka";
  return null;
}

/**
 * Inside Dhaka or not, read from what the buyer wrote (district, city, address).
 * Nothing recognisable → inside Dhaka, as before (the cheaper delivery charge is the safe guess for the buyer).
 */
/** The district (English name, as in DISTRICTS) the text names, or "Dhaka" for a Dhaka area; null if none. */
export function districtFromText(text: string): string | null {
  return findDistrict(text);
}

/** Every spelling we know for a district (English name first). */
export function districtSpellings(name: string): string[] {
  return DISTRICTS.find((names) => names[0] === name) ?? [name];
}

export function dhakaFromText(...parts: (string | null | undefined)[]): boolean {
  const district = findDistrict(parts.filter(Boolean).join(", "));
  return district === null || district === "Dhaka";
}

function parsePrice(value: string): number | null {
  const digits = digitsOnly(value.replace(/[,،]/g, ""));
  if (!digits || digits.length > 7) return null;
  const amount = Number(digits);
  return amount > 0 ? amount : null;
}

const CHAT_WORDS =
  /[?？!]|\b(vai|bhai|bro|apu|ache|koto|dam|price|order|lagbe|chai|hello|hi|ok|thanks|plz|please|kivabe|deliver|delivery|available|amar|my|number|phone|mobile|call|nambar|nombor)\b|আমার|নাম্বার|নম্বর|ফোন|মোবাইল|কল|ভাই|আপু|আছে|কত|দাম|অর্ডার|লাগবে|চাই|দিন|হবে|কিভাবে|ডেলিভারি|ধন্যবাদ/iu;

function looksLikeName(line: string): boolean {
  if (line.length > 40 || /[0-9০-৯@/]/.test(line) || CHAT_WORDS.test(line)) return false;
  if (findDistrict(line) !== null) return false;
  if (labelled(line, [...LABELS.address, ...LABELS.product, ...LABELS.price, ...LABELS.phone])) return false;
  return line.trim().split(/\s+/).length <= 4;
}

function cleanName(value: string): string | null {
  const name = value.replace(/[0-9০-৯+]/g, "").replace(/\s+/g, " ").trim().slice(0, 80);
  return name.length >= 2 ? name : null;
}

const ALL_LABELS = [...LABELS.name, ...LABELS.address, ...LABELS.product, ...LABELS.price, ...LABELS.phone].sort(
  (a, b) => b.length - a.length,
);

/** "Name - Karim, Phone: 017…, address: Mirpur" on one line → one piece per "label:" so each can be read alone. */
function splitAtLabels(line: string): string[] {
  const escaped = ALL_LABELS.map((label) => label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|");
  const pattern = new RegExp(`(?:^|[,;|.]\\s*|\\s)(?=(?:${escaped})\\s*[:：=\\-–])`, "giu");
  const cuts: number[] = [];
  for (const match of line.matchAll(pattern)) {
    const at = (match.index ?? 0) + match[0].length;
    if (at > 0) cuts.push(at);
  }
  if (!cuts.length) return [line];
  const pieces: string[] = [];
  let start = 0;
  for (const cut of cuts) {
    pieces.push(line.slice(start, cut).replace(/[,;|.]\s*$/, ""));
    start = cut;
  }
  pieces.push(line.slice(start));
  return pieces;
}

/** The comma part naming the district and what follows it: "017… call den, Mohakhali DOHS" → "Mohakhali DOHS". */
function addressPart(line: string): string {
  const parts = line.split(/[,،]/).map((part) => part.trim()).filter(Boolean);
  const index = parts.findIndex((part) => findDistrict(part) !== null && phoneCandidates(part).length === 0);
  if (index >= 0) return parts.slice(index).join(", ");
  // No commas: "Rahim 017… Mirpur 10 Dhaka" → what comes after the number.
  const match = [...line.matchAll(/(?:\+?\s*(?:88|৮৮))?[\s\-]*[0০][\s\-]*[1১](?:[\s\-.]*[0-9০-৯]){9}/gu)].pop();
  const after = match ? line.slice((match.index ?? 0) + match[0].length).replace(/^[\s,.\-:]+/, "").trim() : "";
  return after && findDistrict(after) !== null ? after : line;
}

const NUMBER_WORDS: Record<string, number> = {
  ek: 1, dui: 2, du: 2, tin: 3, char: 4, pach: 5, panch: 5, chhoy: 6, choy: 6,
  এক: 1, দুই: 2, দু: 2, তিন: 3, চার: 4, পাঁচ: 5, পাচ: 5, ছয়: 6,
};
const UNIT = "(?:ta|ti|tা|pcs?|piece?s?|pis|pice|khana|set|জোড়া|jora|টা|টি|খানা|পিস|সেট)";
/** Words that end the product name: "1 ta panjabi lagbe" → "panjabi". */
const PRODUCT_STOP =
  /^(lagbe|chai|chae|dibo|diben|nibo|nebo|din|den|dao|dau|koto|dam|price|order|please|plz|pls|vai|bhai|apu|ache|hobe|pathan|pathiye|send|ar|r|and|ebong|o|er|ki|na|ta|লাগবে|চাই|দিবেন|দিন|নিব|নেব|পাঠান|পাঠিয়ে|অর্ডার|ভাই|আপু|আছে|হবে|কত|দাম|আর|এবং|ও|এর|কি|না|প্লিজ)$/iu;

/** Address lines also have numbers ("বাসা ১২, রোড ৫"): never read a product from them. */
const ADDRESS_WORDS = /\b(road|rd|house|flat|sector|block|lane|holding|village|vill|para|bazar|union|thana|upazila|post)\b|রোড|বাসা|বাড়ি|ফ্ল্যাট|সেক্টর|ব্লক|লেন|গলি|নং|হোল্ডিং|গ্রাম|পাড়া|বাজার|ইউনিয়ন|থানা|উপজেলা|পোস্ট/iu;

function toNumber(value: string): number | null {
  const digits = digitsOnly(value);
  if (digits) return Number(digits) || null;
  return NUMBER_WORDS[value.toLowerCase()] ?? null;
}

/** The first few words after a quantity, stopping at chat words, numbers or punctuation. */
function productWords(rest: string): string {
  const words: string[] = [];
  for (const raw of rest.split(/\s+/)) {
    const word = raw.replace(/[,.;:!?।]+$/u, "");
    if (!word || /[0-9০-৯]/.test(word) || PRODUCT_STOP.test(word)) break;
    words.push(word);
    if (raw !== word || words.length >= 4) break;
  }
  return words.join(" ");
}

/** Joins two products on one line: "2ta saree + 1ta orna", "panjabi 2 pcs ar pajama 1 pcs". */
const ITEM_SPLIT = /\s*(?:\+|&|,|;|\/|\band\b|\bar\b|\bebong\b|\bsathe\b|(?<![\p{L}\p{M}])(?:আর|এবং|সাথে)(?![\p{L}\p{M}]))\s*/iu;

/**
 * Unlabelled products with a quantity: "1 ta panjabi", "২টা থ্রি-পিস", "panjabi 2 pcs", "ekta watch".
 * Every one in the message is kept ("2ta saree + 1ta orna" → "saree × 2, orna × 1").
 */
function unlabelledProduct(lines: string[]): string | null {
  const numberWord = Object.keys(NUMBER_WORDS).sort((a, b) => b.length - a.length).join("|");
  const qtyFirst = new RegExp(`(?:^|[\\s,(])((?:[0-9০-৯]{1,2})|${numberWord})\\s*${UNIT}(?![\\p{L}\\p{M}])\\s+(.+)`, "iu");
  const qtyLast = new RegExp(`([\\p{L}\\p{M}][\\p{L}\\p{M}\\s\\-]{1,40}?)\\s+([0-9০-৯]{1,2})\\s*${UNIT}(?![\\p{L}\\p{M}])`, "iu");
  const items: string[] = [];
  const seen = new Set<string>();
  const add = (name: string, qty: number) => {
    const key = name.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    items.push(`${name} × ${qty}`);
  };
  for (const line of lines) {
    if (phoneCandidates(line).length && digitsOnly(line).length >= 10 && line.replace(/[^\p{L}]/gu, "").length < 6) continue;
    if (labelled(line, [...LABELS.name, ...LABELS.address, ...LABELS.phone, ...LABELS.price])) continue;
    if (ADDRESS_WORDS.test(line)) continue;
    for (const part of line.split(ITEM_SPLIT)) {
      if (!part) continue;
      const first = part.match(qtyFirst);
      if (first) {
        const qty = toNumber(first[1]);
        const name = productWords(first[2]);
        if (qty && qty <= 50 && name.length >= 2 && findDistrict(name) === null) {
          add(name, qty);
          continue;
        }
      }
      const last = part.match(qtyLast);
      if (last) {
        const qty = toNumber(last[2]);
        const words = last[1].trim().split(/\s+/).filter((word) => !PRODUCT_STOP.test(word)).slice(-4);
        const name = words.join(" ");
        if (qty && qty <= 50 && name.length >= 2 && findDistrict(name) === null && !CHAT_WORDS.test(name)) add(name, qty);
      }
    }
    if (items.length >= 8) break;
  }
  return items.length ? items.join(", ") : null;
}

export function parseCustomerMessage(text: string): ParsedMessage {
  const source = (text || "").slice(0, 4000);
  const lines = source
    .split(/\r?\n|।(?=\s)/)
    .flatMap(splitAtLabels)
    .map((line) => line.trim())
    .filter(Boolean);
  const phones = phoneCandidates(source);

  let name: string | null = null;
  let address: string | null = null;
  let product: string | null = null;
  let price: number | null = null;
  for (const line of lines) {
    if (!name) {
      const value = labelled(line, LABELS.name, true);
      if (value) name = cleanName(value);
    }
    if (!address) {
      const value = labelled(line, LABELS.address, true);
      if (value) address = value.slice(0, 400);
    }
    if (!product) {
      const value = labelled(line, LABELS.product);
      if (value && !/^\s*$/.test(value)) product = value.slice(0, 200);
    }
    if (price === null) {
      const value = labelled(line, LABELS.price);
      if (value) price = parsePrice(value);
    }
  }
  if (!product) product = unlabelledProduct(lines)?.slice(0, 200) ?? null;
  if (price === null) {
    const money = source.match(/(?:৳|tk\.?|taka|টাকা)\s*([0-9০-৯][0-9০-৯,]*)|([0-9০-৯][0-9০-৯,]*)\s*(?:৳|tk\.?|taka|টাকা|\/-)/iu);
    if (money) price = parsePrice(money[1] || money[2] || "");
  }

  const district = findDistrict(address || source);
  if (!address) {
    // No "Address:" label: use the line that names a district or Dhaka area, if it is not just a phone or name.
    const line = lines.find((item) => {
      if (phoneCandidates(item).length && digitsOnly(item).length >= item.replace(/\s/g, "").length - 4) return false;
      if (labelled(item, [...LABELS.name, ...LABELS.product, ...LABELS.price])) return false;
      return findDistrict(item) !== null && item.length >= 4;
    });
    if (line) address = (phoneCandidates(line).length || line.length > 120 ? addressPart(line) : line).slice(0, 400);
  }
  if (!name && lines.length >= 2) {
    // An unlabelled name is a short line right before the number ("Rahim\n017…\nMirpur").
    const phoneLine = lines.findIndex((line) => phoneCandidates(line).length > 0);
    const candidate = phoneLine > 0 ? lines[phoneLine - 1] : null;
    if (candidate && looksLikeName(candidate)) name = cleanName(candidate);
  }
  if (!name) {
    // One line, no label: "রহিম, 017…, মিরপুর" or "Rahim 017…" → the short part just before the number.
    const phoneLine = lines.find((line) => phoneCandidates(line).length > 0);
    if (phoneLine) {
      const parts = phoneLine.split(/[,،;|]/).map((part) => part.trim()).filter(Boolean);
      const at = parts.findIndex((part) => phoneCandidates(part).length > 0);
      let candidate = at > 0 ? parts[at - 1] : null;
      if (at === 0) {
        const start = parts[0].search(/(?:\+?\s*(?:88|৮৮))?[\s\-]*[0০][\s\-]*[1১](?:[\s\-.]*[0-9০-৯]){9}/u);
        candidate = start > 0 ? parts[0].slice(0, start).trim() : null;
      }
      if (candidate && looksLikeName(candidate)) name = cleanName(candidate);
    }
  }

  return {
    phone: phones[0] ?? null,
    phones,
    name,
    address,
    district,
    isDhaka: district === null || district === "Dhaka",
    product,
    price,
  };
}
