import * as ImagePicker from "expo-image-picker";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import { api, SITE } from "@/lib/api";

/** Full address of a landing page picture (uploaded id or "s:" sample). */
export function landingImageUrl(id: string): string {
  if (!id) return "";
  return id.startsWith("s:") ? `${SITE}/landing-samples/${id.slice(2)}.jpg` : `${SITE}/api/public/landing-image/${id}`;
}

/** Pick a photo, shrink it (server limit ~450 KB) and upload it. Returns the new picture id, or null if cancelled. */
export async function pickLandingImage(square = false): Promise<string | null> {
  const picked = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], allowsEditing: square, aspect: square ? [1, 1] : undefined, quality: 1 });
  if (picked.canceled || !picked.assets[0]) return null;
  const asset = picked.assets[0];
  const width = Math.min(1200, asset.width || 1200);
  let compress = 0.8;
  for (let attempt = 0; attempt < 3; attempt++) {
    const ref = await ImageManipulator.manipulate(asset.uri).resize({ width: Math.round(width * (attempt === 2 ? 0.7 : 1)) }).renderAsync();
    const out = await ref.saveAsync({ format: SaveFormat.JPEG, compress, base64: true });
    if (!out.base64) throw new Error("no image data");
    if (out.base64.length * 0.75 < 440_000) {
      const res = await api<{ id: string }>("/api/dashboard/landing/images", { body: { image: `data:image/jpeg;base64,${out.base64}` } });
      return res.id;
    }
    compress -= 0.2;
  }
  throw new Error("ছবিটা অনেক বড়। একটু ছোট ছবি দিন।");
}

export const LANDING_DESIGNS: { id: string; name: [string, string]; category: [string, string]; primary: string; accent: string }[] = [
  { id: "khati", name: ["খাঁটি", "Khati"], category: ["মধু, ঘি, আচার, খাবার", "Honey, ghee, pickles, food"], primary: "#1F5135", accent: "#D9911A" },
  { id: "nakshi", name: ["নকশি", "Nakshi"], category: ["থ্রি-পিস, শাড়ি, পাঞ্জাবি, পোশাক", "Three-piece, saree, clothing"], primary: "#B0145F", accent: "#F4B400" },
  { id: "volt", name: ["ভোল্ট", "Volt"], category: ["গ্যাজেট, ইলেকট্রনিক্স", "Gadgets, electronics"], primary: "#1D4ED8", accent: "#F97316" },
  { id: "phol", name: ["ফলবাগান", "Fruit garden"], category: ["আম, লিচু, খেজুর, মৌসুমি ফল", "Mango, lychee, dates, seasonal fruit"], primary: "#C2410C", accent: "#4D7C0F" },
  { id: "rup", name: ["রূপ", "Rup"], category: ["ক্রিম, সিরাম, ফেসওয়াশ, বিউটি", "Cream, serum, face wash, beauty"], primary: "#A8516E", accent: "#D9A066" },
  { id: "shekor", name: ["শেকড়", "Shekor"], category: ["ভেষজ, কালোজিরা, তেল, স্বাস্থ্য", "Herbal, black seed, oils, health"], primary: "#4B5A2A", accent: "#B5562E" },
  { id: "bahar", name: ["বাহার", "Bahar"], category: ["ব্যাগ, জুতা, ঘড়ি, এক্সেসরিজ", "Bags, shoes, watches, accessories"], primary: "#111111", accent: "#B07D48" },
  { id: "subas", name: ["সুবাস", "Subas"], category: ["আতর, পারফিউম, বডি স্প্রে", "Attar, perfume, body spray"], primary: "#C9A24D", accent: "#E7D3A1" },
  { id: "ghorowa", name: ["ঘরোয়া", "Ghorowa"], category: ["রান্নাঘর, ঘরের জিনিস, ইলেকট্রিক", "Kitchen, home, appliances"], primary: "#0F766E", accent: "#F59E0B" },
  { id: "khushi", name: ["খুশি", "Khushi"], category: ["খেলনা, বাচ্চার জিনিস", "Toys, baby and kids"], primary: "#7C3AED", accent: "#FBBF24" },
  { id: "olonkar", name: ["অলংকার", "Olonkar"], category: ["গয়না, ঝুমকা, চুড়ি, ঘড়ি", "Jewellery, earrings, bangles"], primary: "#7A1F2B", accent: "#C8A15A" },
  { id: "nir", name: ["নীড়", "Nir"], category: ["বিছানার চাদর, পর্দা, ঘর সাজানো", "Bedsheets, curtains, home decor"], primary: "#3F4C8C", accent: "#E07A5F" },
];
