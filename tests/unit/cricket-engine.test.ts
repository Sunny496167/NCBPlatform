import { describe, expect, it } from "vitest";
import { replayInnings, validateDeliveryRules } from "@/lib/cricket-engine";

describe("cricket-engine: validateDeliveryRules", () => {
  it("rejects runs off the bat on a wide", () => {
    const err = validateDeliveryRules({
      batterRuns: 2,
      extraType: "WIDE",
      extraRuns: 1,
      secondaryExtraType: "NONE",
      secondaryExtraRuns: 0,
      isFreeHitActive: false,
      strikerId: "p1",
      nonStrikerId: "p2",
    });
    expect(err).toContain("wide");
  });

  it("forbids bowled dismissal on a free hit or no-ball, while allowing run-out", () => {
    const bowledFreeHit = validateDeliveryRules({
      batterRuns: 0,
      extraType: "NONE",
      extraRuns: 0,
      secondaryExtraType: "NONE",
      secondaryExtraRuns: 0,
      isFreeHitActive: true,
      wicket: { occurred: true, dismissalType: "BOWLED", dismissedPlayerId: "p1" },
      strikerId: "p1",
      nonStrikerId: "p2",
    });
    expect(bowledFreeHit).toContain("Free Hit");

    const runOutFreeHit = validateDeliveryRules({
      batterRuns: 1,
      extraType: "NONE",
      extraRuns: 0,
      secondaryExtraType: "NONE",
      secondaryExtraRuns: 0,
      isFreeHitActive: true,
      wicket: { occurred: true, dismissalType: "RUN_OUT", dismissedPlayerId: "p2" },
      strikerId: "p1",
      nonStrikerId: "p2",
    });
    expect(runOutFreeHit).toBeNull();
  });
});

describe("cricket-engine: replayInnings", () => {
  it("computes legal balls, extras, free hits, strike rotation, and maidens deterministically", () => {
    const projection = replayInnings({
      openingStrikerId: "bat1",
      openingNonStrikerId: "bat2",
      openingBowlerId: "bowl1",
      ballsPerOver: 6,
      oversPerInnings: 20,
      maxWickets: 10,
      target: null,
      freeHitOnNoBall: true,
      deliveries: [
        {
          id: "d1",
          sequenceNumber: 1,
          strikerId: "bat1",
          nonStrikerId: "bat2",
          bowlerId: "bowl1",
          batterRuns: 4,
          extraType: "NONE",
          extraRuns: 0,
          secondaryExtraType: "NONE",
          secondaryExtraRuns: 0,
        },
        {
          id: "d2",
          sequenceNumber: 2,
          strikerId: "bat1",
          nonStrikerId: "bat2",
          bowlerId: "bowl1",
          batterRuns: 1,
          extraType: "NO_BALL",
          extraRuns: 1,
          secondaryExtraType: "NONE",
          secondaryExtraRuns: 0,
        },
        {
          id: "d3",
          sequenceNumber: 3,
          strikerId: "bat2",
          nonStrikerId: "bat1",
          bowlerId: "bowl1",
          batterRuns: 6,
          extraType: "NONE",
          extraRuns: 0,
          secondaryExtraType: "NONE",
          secondaryExtraRuns: 0,
        },
      ],
    });

    expect(projection.runs).toBe(12);
    expect(projection.legalBalls).toBe(2);
    expect(projection.oversText).toBe("0.2");
    expect(projection.extras.noBall).toBe(1);
    expect(projection.isFreeHitActive).toBe(false);
    expect(projection.battingRows.find((b) => b.playerId === "bat1")?.runs).toBe(5);
    expect(projection.battingRows.find((b) => b.playerId === "bat2")?.sixes).toBe(1);
    expect(projection.bowlingRows[0]?.noBalls).toBe(1);
    expect(projection.bowlingRows[0]?.runsConceded).toBe(12);
  });

  it("stops innings automatically when target is reached during a chase", () => {
    const projection = replayInnings({
      openingStrikerId: "bat1",
      openingNonStrikerId: "bat2",
      openingBowlerId: "bowl1",
      ballsPerOver: 6,
      oversPerInnings: 20,
      maxWickets: 10,
      target: 7,
      freeHitOnNoBall: true,
      deliveries: [
        {
          id: "d1",
          sequenceNumber: 1,
          strikerId: "bat1",
          nonStrikerId: "bat2",
          bowlerId: "bowl1",
          batterRuns: 4,
          extraType: "NONE",
          extraRuns: 0,
          secondaryExtraType: "NONE",
          secondaryExtraRuns: 0,
        },
        {
          id: "d2",
          sequenceNumber: 2,
          strikerId: "bat1",
          nonStrikerId: "bat2",
          bowlerId: "bowl1",
          batterRuns: 4,
          extraType: "NONE",
          extraRuns: 0,
          secondaryExtraType: "NONE",
          secondaryExtraRuns: 0,
        },
      ],
    });

    expect(projection.runs).toBe(8);
    expect(projection.isCompleted).toBe(true);
  });
});
