import { formatPhone, isBdMobile, normalizePhone } from "@/lib/format";

export const COURIER_NAMES = [
  "Steadfast",
  "Pathao",
  "RedX",
  "Paperfly",
  "Carrybee",
] as const;

export type CourierName = (typeof COURIER_NAMES)[number];
export type RiskLevel = "low" | "medium" | "high";
export type Zone = "dhaka" | "outside";
export type PresetId = "good" | "mid" | "high";

export type CourierStat = {
  name: CourierName;
  total: number;
  delivered: number;
  returned: number;
};

export type CourierProfile = {
  phone: string;
  ratio: number;
  level: RiskLevel;
  couriers: CourierStat[];
  presetId: PresetId | null;
};

export type CodDecision = {
  advance: boolean;
  amount: 0 | 70 | 130;
  tone: "safe" | "warn" | "risk";
  title: string;
  detail: string;
};

export type ProfileResult =
  | { ok: true; profile: CourierProfile }
  | { ok: false; message: string };

const INVALID_PHONE =
  "১১ সংখ্যার বাংলাদেশি মোবাইল নম্বর দিন। বাংলা (০-৯) বা ইংরেজি অঙ্ক দুটোই চলবে।";

function stat(
  name: CourierName,
  total: number,
  delivered: number,
): CourierStat {
  return { name, total, delivered, returned: total - delivered };
}

/**
 * Sample courier histories. Ratios are fixed so the demo presets hit 92 / 68 / 31.
 * Replace `profileForPhone` with a server lookup when courier APIs are connected.
 */
const PRESET_LIST: CourierProfile[] = [
  {
    phone: "01711-000111",
    presetId: "good",
    ratio: 92,
    level: "low",
    couriers: [
      stat("Steadfast", 50, 47),
      stat("Pathao", 25, 23),
      stat("RedX", 15, 13),
      stat("Paperfly", 10, 9),
      stat("Carrybee", 10, 9),
    ],
  },
  {
    phone: "01819-000222",
    presetId: "mid",
    ratio: 68,
    level: "medium",
    couriers: [
      stat("Steadfast", 40, 29),
      stat("Pathao", 25, 17),
      stat("RedX", 20, 12),
      stat("Paperfly", 10, 7),
      stat("Carrybee", 5, 3),
    ],
  },
  {
    phone: "01912-000333",
    presetId: "high",
    ratio: 31,
    level: "high",
    couriers: [
      stat("Steadfast", 30, 12),
      stat("Pathao", 25, 8),
      stat("RedX", 20, 5),
      stat("Paperfly", 15, 4),
      stat("Carrybee", 10, 2),
    ],
  },
];

export const RISK_PRESETS: {
  id: PresetId;
  phone: string;
  label: string;
}[] = [
  { id: "good", phone: "01711-000111", label: "01711-000111 (ভালো কাস্টমার — ৯২%)" },
  { id: "mid", phone: "01819-000222", label: "01819-000222 (মাঝারি ঝুঁকি — ৬৮%)" },
  { id: "high", phone: "01912-000333", label: "01912-000333 (উচ্চ ঝুঁকি — ৩১%)" },
];

export function levelFromRatio(ratio: number): RiskLevel {
  if (ratio >= 80) return "low";
  if (ratio >= 50) return "medium";
  return "high";
}

export function courierPercent(courier: CourierStat): number {
  if (courier.total === 0) return 0;
  return Math.round((courier.delivered / courier.total) * 100);
}

export function summarizeCouriers(couriers: readonly CourierStat[]): {
  total: number;
  delivered: number;
  returned: number;
  ratio: number;
  level: RiskLevel;
} {
  const total = couriers.reduce((sum, courier) => sum + courier.total, 0);
  const delivered = couriers.reduce((sum, courier) => sum + courier.delivered, 0);
  const returned = total - delivered;
  const ratio = total === 0 ? 0 : Math.round((delivered / total) * 100);
  return { total, delivered, returned, ratio, level: levelFromRatio(ratio) };
}

function hashPhone(digits: string): number {
  let hash = 2166136261;
  for (let index = 0; index < digits.length; index += 1) {
    hash ^= digits.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function fitRatio(couriers: CourierStat[], target: number): void {
  const total = couriers.reduce((sum, courier) => sum + courier.total, 0);
  let want = 0;
  for (let delivered = 0; delivered <= total; delivered += 1) {
    if (Math.round((delivered / total) * 100) === target) {
      want = delivered;
      break;
    }
  }
  const ideal = couriers.map((courier) => (courier.total / total) * want);
  const delivered = ideal.map((value) => Math.floor(value));
  let left = want - delivered.reduce((sum, value) => sum + value, 0);
  const order = ideal
    .map((value, index) => ({ index, frac: value - Math.floor(value) }))
    .sort((a, b) => b.frac - a.frac);
  for (const item of order) {
    if (left <= 0) break;
    if (delivered[item.index] < couriers[item.index].total) {
      delivered[item.index] += 1;
      left -= 1;
    }
  }
  couriers.forEach((courier, index) => {
    courier.delivered = delivered[index] ?? 0;
    courier.returned = courier.total - courier.delivered;
  });
}

function synthesizeProfile(digits: string): CourierProfile {
  const hash = hashPhone(digits);
  const target = 28 + (hash % 66);
  const couriers: CourierStat[] = COURIER_NAMES.map((name, index) => {
    const total = 8 + ((hash >>> (index * 3)) % 24);
    return stat(name, total, 0);
  });
  fitRatio(couriers, target);
  const summary = summarizeCouriers(couriers);
  return {
    phone: formatPhone(digits),
    ratio: summary.ratio,
    level: summary.level,
    couriers,
    presetId: null,
  };
}

export function profileForPhone(raw: string): ProfileResult {
  const digits = normalizePhone(raw);
  if (!isBdMobile(digits)) return { ok: false, message: INVALID_PHONE };
  const formatted = formatPhone(digits);
  const preset = PRESET_LIST.find((item) => item.phone === formatted);
  if (preset) return { ok: true, profile: preset };
  return { ok: true, profile: synthesizeProfile(digits) };
}

export function codDecision(level: RiskLevel, zone: Zone): CodDecision {
  if (level === "low" && zone === "dhaka") {
    return {
      advance: false,
      amount: 0,
      tone: "safe",
      title: "সম্পূর্ণ COD অনুমোদিত (অতিরিক্ত ঝামেলা নেই)",
      detail:
        "ডেলিভারি রেশিও ভালো এবং ঠিকানা ঢাকার ভেতর। এই নম্বরে অগ্রিম ডেলিভারি চার্জ চাওয়া হচ্ছে না।",
    };
  }

  const amount: 70 | 130 = zone === "outside" ? 130 : 70;
  const where = zone === "outside" ? "ঢাকার বাইরে" : "ঢাকার ভেতর";
  return {
    advance: true,
    amount,
    tone: level === "high" ? "risk" : "warn",
    title:
      "ঝুঁকিপূর্ণ অর্ডার: কনফার্ম করতে ৳৭০ (ঢাকা) বা ৳১৩০ (ঢাকার বাইরে) bKash/Nagad ডেলিভারি চার্জ অগ্রিম প্রয়োজন",
    detail: `${where} — এই অর্ডারে প্রযোজ্য অগ্রিম ${amount === 130 ? "৳130" : "৳70"}। ভালো রেশিওর ঢাকার অর্ডারে এই নিয়ম লাগে না।`,
  };
}

/** English copy for the public site's language toggle. Same rules as codDecision. */
export function codDecisionEn(level: RiskLevel, zone: Zone): Pick<CodDecision, "title" | "detail"> {
  if (level === "low" && zone === "dhaka") {
    return {
      title: "Full COD approved (no extra hassle)",
      detail: "Good delivery ratio and a Dhaka address. No advance delivery charge is asked for this number.",
    };
  }
  const where = zone === "outside" ? "Outside Dhaka" : "Inside Dhaka";
  return {
    title: "Risky order: a ৳70 (Dhaka) or ৳130 (outside Dhaka) bKash/Nagad delivery charge is needed in advance to confirm",
    detail: `${where}: the advance for this order is ${zone === "outside" ? "৳130" : "৳70"}. Dhaka orders with a good ratio skip this rule.`,
  };
}

export function levelLabelEn(level: RiskLevel): string {
  if (level === "low") return "Good customer";
  if (level === "medium") return "Medium risk";
  return "High risk";
}

export const INVALID_PHONE_EN = "Enter an 11-digit Bangladeshi mobile number. Bangla (০-৯) or English digits both work.";

export const RISK_PRESET_LABEL_EN: Record<PresetId, string> = {
  good: "01711-000111 (good customer — 92%)",
  mid: "01819-000222 (medium risk — 68%)",
  high: "01912-000333 (high risk — 31%)",
};

export function levelLabel(level: RiskLevel): string {
  if (level === "low") return "ভালো কাস্টমার";
  if (level === "medium") return "মাঝারি ঝুঁকি";
  return "উচ্চ ঝুঁকি";
}
