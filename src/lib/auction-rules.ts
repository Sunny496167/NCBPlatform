export interface IncrementRuleInput {
  upToAmount: number | null;
  increment: number;
}

export function resolveBidIncrement(referenceAmount: number, rules: IncrementRuleInput[]): number {
  const sorted = [...rules].sort((a, b) => {
    if (a.upToAmount === null) return 1;
    if (b.upToAmount === null) return -1;
    return a.upToAmount - b.upToAmount;
  });

  for (const rule of sorted) {
    if (rule.upToAmount === null || referenceAmount < rule.upToAmount) {
      return rule.increment;
    }
  }
  return sorted[sorted.length - 1]?.increment ?? 100_000;
}

export function computeMinimumNextBid(
  basePrice: number,
  currentBid: number | null,
  rules: IncrementRuleInput[]
): number {
  if (currentBid === null) return basePrice;
  const inc = resolveBidIncrement(currentBid, rules);
  return currentBid + inc;
}

export function computeDynamicMinimumReserve(
  minSquadSize: number,
  currentSquadCount: number,
  remainingPoolBasePricesAsc: number[]
): { slotsStillNeeded: number; minimumReserve: number } {
  const slotsAfterThisPurchase = currentSquadCount + 1;
  const slotsStillNeeded = Math.max(0, minSquadSize - slotsAfterThisPurchase);
  if (slotsStillNeeded === 0) {
    return { slotsStillNeeded: 0, minimumReserve: 0 };
  }

  let minimumReserve = 0;
  for (let i = 0; i < slotsStillNeeded; i += 1) {
    const price = remainingPoolBasePricesAsc[i];
    if (price === undefined) {
      // Pool has fewer players left than needed; use last known minimum as floor
      const fallback = remainingPoolBasePricesAsc[remainingPoolBasePricesAsc.length - 1] ?? 0;
      minimumReserve += fallback;
    } else {
      minimumReserve += price;
    }
  }

  return { slotsStillNeeded, minimumReserve };
}
