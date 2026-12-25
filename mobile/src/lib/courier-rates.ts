/**
 * Steadfast's published home-delivery rates (regular service), read from steadfast.com.bd/pricing
 * on 25 Dec 2026. Couriers change these; the calculator says so and lets the shop use its own rates.
 */
export const RATES_CHECKED = { bn: "২৫ ডিসেম্বর ২০২৬", en: "25 Dec 2026" };

export type Area = "dhaka" | "sub" | "outside" | "same";

/** First half kilo, up to 1 kg, and each kilo after that. */
const STEADFAST: Record<Area, { half: number; one: number; perKg: number }> = {
  dhaka: { half: 65, one: 75, perKg: 20 },
  sub: { half: 105, one: 105, perKg: 20 },
  outside: { half: 115, one: 135, perKg: 20 },
  same: { half: 60, one: 70, perKg: 20 },
};

export function steadfastCharge(area: Area, weightKg: number, point = false): number {
  const r = STEADFAST[area];
  const w = Math.max(0.01, weightKg);
  const base = w <= 0.5 ? r.half : w <= 1 ? r.one : r.one + Math.ceil(w - 1 - 1e-9) * r.perKg;
  // Picking up from a Steadfast point is ৳15 less.
  return point ? base - 15 : base;
}

/** Steadfast's 1% cash-on-delivery charge, on the cash minus the delivery charge. */
export function steadfastCodCharge(cod: number, charge: number): number {
  return cod > 0 ? Math.max(0, Math.round((cod - charge) * 0.01)) : 0;
}

export type Quote = { charge: number; codCharge: number; receive: number };

export function quote(input: { courier: "steadfast" | "own"; area: Area; weightKg: number; cod: number; own?: { dhaka: number; outside: number }; codPct?: number }): Quote {
  if (input.courier === "own") {
    const charge = input.area === "dhaka" || input.area === "same" ? input.own?.dhaka ?? 60 : input.own?.outside ?? 120;
    const codCharge = input.cod > 0 ? Math.round(input.cod * ((input.codPct ?? 1) / 100)) : 0;
    return { charge, codCharge, receive: input.cod - charge - codCharge };
  }
  const charge = steadfastCharge(input.area, input.weightKg);
  const codCharge = steadfastCodCharge(input.cod, charge);
  return { charge, codCharge, receive: input.cod - charge - codCharge };
}
