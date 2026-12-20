export type CodDecisionKind = "blocked" | "full_cod" | "partial_cod";
export type GuardRiskLevel = "blocked" | "low" | "medium" | "high";

export type PartialCodInput = {
  blacklisted: boolean;
  partialCodEnabled: boolean;
  riskThreshold: number;
  isDhaka: boolean;
  dhakaAdvance: number;
  outsideDhakaAdvance: number;
  /** Null means the store has no verified ratio yet. */
  successRatio: number | null;
  /** Very risky tier: below this ratio the red action applies (0 turns it off). */
  redThreshold?: number;
  /** "advance" (same as risky), "full" (whole order paid first) or "block". */
  redAction?: RedAction;
  /** Order total when the caller knows it, for "full". */
  orderTotal?: number | null;
};

export type RedAction = "advance" | "full" | "block";
export const RED_ACTIONS: readonly RedAction[] = ["advance", "full", "block"];

export type PartialCodDecision = {
  codDecision: CodDecisionKind;
  riskLevel: GuardRiskLevel;
  riskScore: number;
  advanceRequired: number;
  duplicateWarning: boolean;
  /** True when the advance is the whole order (very risky number, shop chose "full"). */
  fullPrepay?: boolean;
  /** True when the number is in the very risky tier. */
  veryRisky?: boolean;
};

function clampAdvance(value: number, fallback: number): number {
  if (!Number.isFinite(value) || value < 0) return fallback;
  return Math.round(value);
}

/**
 * Smart Partial COD.
 * Advance is required only when partial COD is on and the customer is high risk
 * or their known success ratio is below the store threshold.
 * A missing ratio is not treated as a failed courier check.
 * A duplicate warning never changes the COD decision by itself.
 */
export function decidePartialCod(
  input: PartialCodInput & { duplicateWarning?: boolean },
): PartialCodDecision {
  if (input.blacklisted) {
    return {
      codDecision: "blocked",
      riskLevel: "blocked",
      riskScore: 0,
      advanceRequired: 0,
      duplicateWarning: false,
    };
  }

  const ratio = input.successRatio;
  const threshold = Number.isFinite(input.riskThreshold) ? input.riskThreshold : 60;
  let riskLevel: GuardRiskLevel = "medium";
  let riskScore = 50;

  if (ratio !== null && Number.isFinite(ratio)) {
    riskScore = Math.max(0, Math.min(100, Math.round(ratio)));
    if (ratio < threshold) riskLevel = "high";
    else if (ratio >= 80) riskLevel = "low";
    else riskLevel = "medium";
  }

  const ratioBelowThreshold = ratio !== null && Number.isFinite(ratio) && ratio < threshold;
  const needsAdvance = input.partialCodEnabled && (riskLevel === "high" || ratioBelowThreshold);
  const advance = input.isDhaka
    ? clampAdvance(input.dhakaAdvance, 70)
    : clampAdvance(input.outsideDhakaAdvance, 130);

  const red = Number.isFinite(input.redThreshold) ? Number(input.redThreshold) : 0;
  const veryRisky = ratio !== null && Number.isFinite(ratio) && red > 0 && ratio < red && ratio < threshold;
  if (veryRisky && input.partialCodEnabled && input.redAction === "block") {
    return { codDecision: "blocked", riskLevel: "high", riskScore, advanceRequired: 0, duplicateWarning: false, veryRisky: true };
  }
  const total = Math.round(Number(input.orderTotal ?? 0));
  if (veryRisky && input.partialCodEnabled && input.redAction === "full" && Number.isFinite(total) && total > advance) {
    return {
      codDecision: "partial_cod",
      riskLevel,
      riskScore,
      advanceRequired: total,
      duplicateWarning: Boolean(input.duplicateWarning),
      fullPrepay: true,
      veryRisky: true,
    };
  }

  if (needsAdvance) {
    return {
      codDecision: "partial_cod",
      riskLevel,
      riskScore,
      advanceRequired: advance,
      duplicateWarning: Boolean(input.duplicateWarning),
      veryRisky,
    };
  }

  return {
    codDecision: "full_cod",
    riskLevel,
    riskScore,
    advanceRequired: 0,
    duplicateWarning: Boolean(input.duplicateWarning),
  };
}
