import { describe, expect, it } from "vitest";
import {
  computeDynamicMinimumReserve,
  computeMinimumNextBid,
  resolveBidIncrement,
} from "@/lib/auction-rules";

const SLAB_RULES = [
  { upToAmount: 1_000_000, increment: 100_000 },
  { upToAmount: 5_000_000, increment: 250_000 },
  { upToAmount: null, increment: 500_000 },
];

describe("auction-rules: slab increments", () => {
  it("picks the first matching slab and falls back to open-ended top slab", () => {
    expect(resolveBidIncrement(500_000, SLAB_RULES)).toBe(100_000);
    expect(resolveBidIncrement(1_000_000, SLAB_RULES)).toBe(250_000);
    expect(resolveBidIncrement(7_500_000, SLAB_RULES)).toBe(500_000);
  });

  it("uses basePrice on opening bid and applies slab increment thereafter", () => {
    expect(computeMinimumNextBid(2_000_000, null, SLAB_RULES)).toBe(2_000_000);
    expect(computeMinimumNextBid(2_000_000, 2_000_000, SLAB_RULES)).toBe(2_250_000);
    expect(computeMinimumNextBid(2_000_000, 5_000_000, SLAB_RULES)).toBe(5_500_000);
  });
});

describe("auction-rules: dynamic squad purse reserve", () => {
  it("reserves base prices of remaining minimum slots excluding the current target slot", () => {
    const result = computeDynamicMinimumReserve(5, 2, [200_000, 200_000, 500_000, 1_000_000]);
    expect(result.slotsStillNeeded).toBe(2);
    expect(result.minimumReserve).toBe(400_000);
  });

  it("requires zero reserve once team has reached or is filling its final minimum slot", () => {
    const result = computeDynamicMinimumReserve(5, 4, [200_000, 500_000]);
    expect(result.slotsStillNeeded).toBe(0);
    expect(result.minimumReserve).toBe(0);
  });
});
