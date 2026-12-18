export type LossInput = {
  dailyOrders: number;
  returnRatePercent: number;
  lossPerReturn: number;
};

export type LossEstimate = {
  monthlyOrders: number;
  monthlyLoss: number;
  savingsIfReturnsDrop40: number;
};

/**
 * Monthly loss = daily orders × 30 × return rate × loss per returned parcel.
 * Savings assume 40% fewer returns, at the same loss per parcel.
 * Integer math avoids binary float drift on the sliders.
 */
export function estimateReturnLoss(input: LossInput): LossEstimate {
  const monthlyOrders = input.dailyOrders * 30;
  const monthlyLoss = Math.round(
    (monthlyOrders * input.returnRatePercent * input.lossPerReturn) / 100,
  );
  const savingsIfReturnsDrop40 = Math.round(monthlyLoss * 0.4);
  return { monthlyOrders, monthlyLoss, savingsIfReturnsDrop40 };
}
