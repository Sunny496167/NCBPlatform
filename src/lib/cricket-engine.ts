import { formatOvers } from "./utils";
import type { DismissalType, ExtraType } from "@/types/enums";

export interface EngineDeliveryInput {
  id: string;
  sequenceNumber: number;
  strikerId: string;
  nonStrikerId: string;
  bowlerId: string;
  batterRuns: number;
  extraType: ExtraType;
  extraRuns: number;
  secondaryExtraType: "NONE" | "BYE" | "LEG_BYE";
  secondaryExtraRuns: number;
  wicket?: {
    occurred: boolean;
    dismissalType?: DismissalType | null;
    dismissedPlayerId?: string | null;
    fielderId?: string | null;
    nextBatterId?: string | null;
  };
}

export interface EngineMatchEventInput {
  eventType: string;
  payload: Record<string, unknown>;
}

export interface BattingRowProjection {
  playerId: string;
  battingOrder: number;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  strikeRate: number;
  status: "NOT_OUT" | "OUT" | "RETIRED_HURT" | "DNB";
  dismissalText: string;
  bowlerId: string | null;
  fielderId: string | null;
}

export interface BowlingRowProjection {
  playerId: string;
  legalBalls: number;
  oversText: string;
  maidens: number;
  runsConceded: number;
  wickets: number;
  wides: number;
  noBalls: number;
  economy: number;
}

export interface FallOfWicketProjection {
  wicketNumber: number;
  scoreAtFall: number;
  oversText: string;
  playerId: string;
  dismissalText: string;
}

export interface PartnershipProjection {
  wicketNumber: number;
  batter1Id: string;
  batter2Id: string;
  runs: number;
  balls: number;
  batter1Runs: number;
  batter2Runs: number;
  isActive: boolean;
}

export interface OverSummaryProjection {
  overNumber: number;
  bowlerId: string;
  runsInOver: number;
  wicketsInOver: number;
  isMaiden: boolean;
  ballChips: string[];
}

export interface InningsProjection {
  runs: number;
  wickets: number;
  legalBalls: number;
  oversText: string;
  runRate: number;
  extras: {
    wide: number;
    noBall: number;
    bye: number;
    legBye: number;
    penalty: number;
    total: number;
  };
  strikerId: string | null;
  nonStrikerId: string | null;
  currentBowlerId: string | null;
  previousOverBowlerId: string | null;
  isFreeHitActive: boolean;
  allOut: boolean;
  isCompleted: boolean;
  battingRows: BattingRowProjection[];
  bowlingRows: BowlingRowProjection[];
  fallOfWickets: FallOfWicketProjection[];
  partnerships: PartnershipProjection[];
  overSummaries: OverSummaryProjection[];
}

export function validateDeliveryRules(params: {
  batterRuns: number;
  extraType: ExtraType;
  extraRuns: number;
  secondaryExtraType: "NONE" | "BYE" | "LEG_BYE";
  secondaryExtraRuns: number;
  isFreeHitActive: boolean;
  wicket?: {
    occurred: boolean;
    dismissalType?: DismissalType | null;
    dismissedPlayerId?: string | null;
  };
  strikerId: string | null;
  nonStrikerId: string | null;
}): string | null {
  const {
    batterRuns,
    extraType,
    extraRuns,
    secondaryExtraType,
    secondaryExtraRuns,
    isFreeHitActive,
    wicket,
    strikerId,
    nonStrikerId,
  } = params;

  if ((extraType === "WIDE" || extraType === "NO_BALL") && extraRuns < 1) {
    return `${extraType} must include at least 1 penalty run`;
  }
  if (extraType === "WIDE" && batterRuns > 0) {
    return "No runs can be scored off the bat on a wide";
  }
  if ((extraType === "BYE" || extraType === "LEG_BYE") && batterRuns > 0) {
    return "Cannot record runs off the bat alongside bye or leg-bye";
  }
  if (extraType === "NONE" && extraRuns > 0) {
    return "extraRuns must be 0 when extraType is NONE";
  }
  if (extraType !== "NO_BALL" && secondaryExtraType !== "NONE") {
    return "secondaryExtraType is only valid on a NO_BALL";
  }
  if (extraType === "NO_BALL" && secondaryExtraType !== "NONE" && batterRuns > 0) {
    return "Cannot record both batter runs and bye/leg-bye on the same no-ball";
  }
  if (secondaryExtraType === "NONE" && secondaryExtraRuns > 0) {
    return "secondaryExtraRuns requires secondaryExtraType";
  }

  if (wicket?.occurred) {
    if (!wicket.dismissalType) return "dismissalType is required on wicket";
    const target = wicket.dismissedPlayerId ?? strikerId;
    if (!target || (target !== strikerId && target !== nonStrikerId)) {
      return "Dismissed player must be currently at the crease";
    }
    if (target === nonStrikerId && wicket.dismissalType !== "RUN_OUT") {
      return "Only a RUN_OUT can dismiss the non-striker";
    }
    if (
      extraType === "NO_BALL" &&
      !["RUN_OUT", "OBSTRUCTING_FIELD", "RETIRED_HURT", "RETIRED_OUT"].includes(
        wicket.dismissalType
      )
    ) {
      return `${wicket.dismissalType} cannot occur on a NO_BALL`;
    }
    if (
      isFreeHitActive &&
      !["RUN_OUT", "OBSTRUCTING_FIELD", "RETIRED_HURT", "RETIRED_OUT"].includes(
        wicket.dismissalType
      )
    ) {
      return `${wicket.dismissalType} cannot dismiss a batter on a Free Hit`;
    }
    if (extraType === "WIDE" && ["BOWLED", "LBW", "HIT_WICKET"].includes(wicket.dismissalType)) {
      return `${wicket.dismissalType} cannot occur on a WIDE`;
    }
    if (
      ["BOWLED", "CAUGHT", "LBW", "STUMPED", "HIT_WICKET"].includes(wicket.dismissalType) &&
      batterRuns > 0
    ) {
      return "Batter runs must be 0 on bowled/caught/lbw/stumped/hit-wicket";
    }
  }

  return null;
}

export function replayInnings(params: {
  openingStrikerId: string | null;
  openingNonStrikerId: string | null;
  openingBowlerId: string | null;
  ballsPerOver: number;
  oversPerInnings: number;
  maxWickets: number;
  target: number | null;
  freeHitOnNoBall: boolean;
  deliveries: EngineDeliveryInput[];
  events?: EngineMatchEventInput[];
}): InningsProjection {
  const {
    ballsPerOver,
    oversPerInnings,
    maxWickets,
    target,
    freeHitOnNoBall,
    deliveries,
    events = [],
  } = params;

  let strikerId = params.openingStrikerId;
  let nonStrikerId = params.openingNonStrikerId;
  let currentBowlerId = params.openingBowlerId;
  let previousOverBowlerId: string | null = null;
  let isFreeHitActive = false;

  let runs = 0;
  let wickets = 0;
  let legalBalls = 0;
  const extras = { wide: 0, noBall: 0, bye: 0, legBye: 0, penalty: 0, total: 0 };

  const battingMap = new Map<string, BattingRowProjection>();
  let nextBattingOrder = 1;
  const ensureBatter = (playerId: string | null): BattingRowProjection | null => {
    if (!playerId) return null;
    const existing = battingMap.get(playerId);
    if (existing) return existing;
    const row: BattingRowProjection = {
      playerId,
      battingOrder: nextBattingOrder++,
      runs: 0,
      balls: 0,
      fours: 0,
      sixes: 0,
      strikeRate: 0,
      status: "NOT_OUT",
      dismissalText: "not out",
      bowlerId: null,
      fielderId: null,
    };
    battingMap.set(playerId, row);
    return row;
  };

  const bowlingMap = new Map<string, BowlingRowProjection>();
  const ensureBowler = (playerId: string | null): BowlingRowProjection | null => {
    if (!playerId) return null;
    const existing = bowlingMap.get(playerId);
    if (existing) return existing;
    const row: BowlingRowProjection = {
      playerId,
      legalBalls: 0,
      oversText: "0.0",
      maidens: 0,
      runsConceded: 0,
      wickets: 0,
      wides: 0,
      noBalls: 0,
      economy: 0,
    };
    bowlingMap.set(playerId, row);
    return row;
  };

  ensureBatter(strikerId);
  ensureBatter(nonStrikerId);

  const fallOfWickets: FallOfWicketProjection[] = [];
  const partnerships: PartnershipProjection[] = [];
  let activePartnership: PartnershipProjection | null =
    strikerId && nonStrikerId
      ? {
          wicketNumber: 1,
          batter1Id: strikerId,
          batter2Id: nonStrikerId,
          runs: 0,
          balls: 0,
          batter1Runs: 0,
          batter2Runs: 0,
          isActive: true,
        }
      : null;

  const overSummaries: OverSummaryProjection[] = [];
  let currentOverBowlerRuns = 0;
  let currentOverLegalBalls = 0;

  for (const ev of events) {
    if (ev.eventType === "PENALTY_AWARDED" && typeof ev.payload.runs === "number") {
      const pRuns = Math.max(0, ev.payload.runs);
      runs += pRuns;
      extras.penalty += pRuns;
      extras.total += pRuns;
    }
  }

  for (const d of deliveries) {
    const activeStriker = d.strikerId || strikerId;
    const activeNonStriker = d.nonStrikerId || nonStrikerId;
    const activeBowler = d.bowlerId || currentBowlerId;
    strikerId = activeStriker;
    nonStrikerId = activeNonStriker;
    currentBowlerId = activeBowler;

    const batterRow = ensureBatter(activeStriker);
    ensureBatter(activeNonStriker);
    const bowlerRow = ensureBowler(activeBowler);

    const isLegal = !["WIDE", "NO_BALL", "PENALTY"].includes(d.extraType);
    const deliveryTotal = d.batterRuns + d.extraRuns + d.secondaryExtraRuns;
    const overIdx = Math.floor(legalBalls / ballsPerOver);

    runs += deliveryTotal;
    if (d.extraType === "WIDE") extras.wide += d.extraRuns;
    else if (d.extraType === "NO_BALL") extras.noBall += d.extraRuns;
    else if (d.extraType === "BYE") extras.bye += d.extraRuns;
    else if (d.extraType === "LEG_BYE") extras.legBye += d.extraRuns;
    else if (d.extraType === "PENALTY") extras.penalty += d.extraRuns;

    if (d.secondaryExtraType === "BYE") extras.bye += d.secondaryExtraRuns;
    if (d.secondaryExtraType === "LEG_BYE") extras.legBye += d.secondaryExtraRuns;
    extras.total = extras.wide + extras.noBall + extras.bye + extras.legBye + extras.penalty;

    if (isLegal) {
      legalBalls += 1;
      currentOverLegalBalls += 1;
    }

    // Credit batter
    const canCreditBatter =
      d.extraType === "NONE" || (d.extraType === "NO_BALL" && d.secondaryExtraType === "NONE");
    const creditedBatterRuns = canCreditBatter ? d.batterRuns : 0;

    if (batterRow) {
      if (d.extraType !== "WIDE" && d.extraType !== "PENALTY") {
        batterRow.balls += 1;
      }
      batterRow.runs += creditedBatterRuns;
      if (canCreditBatter && d.batterRuns === 4) batterRow.fours += 1;
      if (canCreditBatter && d.batterRuns === 6) batterRow.sixes += 1;
    }

    // Charge bowler
    let bowlerChargedRuns = 0;
    if (d.extraType === "NONE") bowlerChargedRuns = d.batterRuns;
    else if (d.extraType === "WIDE") bowlerChargedRuns = d.extraRuns;
    else if (d.extraType === "NO_BALL") bowlerChargedRuns = d.extraRuns + creditedBatterRuns;

    if (bowlerRow) {
      if (isLegal) bowlerRow.legalBalls += 1;
      bowlerRow.runsConceded += bowlerChargedRuns;
      if (d.extraType === "WIDE") bowlerRow.wides += d.extraRuns;
      if (d.extraType === "NO_BALL") bowlerRow.noBalls += 1;
    }
    currentOverBowlerRuns += bowlerChargedRuns;

    // Partnership update
    if (activePartnership) {
      activePartnership.runs += deliveryTotal;
      if (d.extraType !== "WIDE" && d.extraType !== "PENALTY") {
        activePartnership.balls += 1;
      }
      if (activeStriker === activePartnership.batter1Id) {
        activePartnership.batter1Runs += creditedBatterRuns;
      } else if (activeStriker === activePartnership.batter2Id) {
        activePartnership.batter2Runs += creditedBatterRuns;
      }
    }

    // Over summary chip
    let overEntry = overSummaries.find((o) => o.overNumber === overIdx);
    if (!overEntry && activeBowler) {
      overEntry = {
        overNumber: overIdx,
        bowlerId: activeBowler,
        runsInOver: 0,
        wicketsInOver: 0,
        isMaiden: false,
        ballChips: [],
      };
      overSummaries.push(overEntry);
    }
    if (overEntry) {
      overEntry.runsInOver += deliveryTotal;
      const chip = d.wicket?.occurred
        ? "W"
        : d.extraType === "WIDE"
          ? `${d.extraRuns}Wd`
          : d.extraType === "NO_BALL"
            ? `${deliveryTotal}Nb`
            : d.extraType === "BYE"
              ? `${d.extraRuns}B`
              : d.extraType === "LEG_BYE"
                ? `${d.extraRuns}Lb`
                : String(d.batterRuns);
      overEntry.ballChips.push(chip);
    }

    // Strike rotation from runs run between wickets
    let crossedRuns = 0;
    if (d.extraType === "NONE") crossedRuns = d.batterRuns;
    else if (d.extraType === "WIDE") crossedRuns = Math.max(0, d.extraRuns - 1);
    else if (d.extraType === "NO_BALL") {
      crossedRuns = d.secondaryExtraType === "NONE" ? d.batterRuns : d.secondaryExtraRuns;
    } else if (d.extraType === "BYE" || d.extraType === "LEG_BYE") {
      crossedRuns = d.extraRuns;
    }

    if (crossedRuns % 2 === 1 && strikerId && nonStrikerId) {
      [strikerId, nonStrikerId] = [nonStrikerId, strikerId];
    }

    // Wicket handling
    if (d.wicket?.occurred && d.wicket.dismissalType) {
      const dismissedId = d.wicket.dismissedPlayerId ?? activeStriker;
      const outRow = ensureBatter(dismissedId);
      const countsAsTeamWicket = d.wicket.dismissalType !== "RETIRED_HURT";
      const creditedToBowler = ["BOWLED", "CAUGHT", "LBW", "STUMPED", "HIT_WICKET"].includes(
        d.wicket.dismissalType
      );

      if (outRow) {
        if (d.wicket.dismissalType === "RETIRED_HURT") {
          outRow.status = "RETIRED_HURT";
          outRow.dismissalText = "retired hurt";
        } else {
          outRow.status = "OUT";
          outRow.dismissalText = d.wicket.dismissalType.toLowerCase().replaceAll("_", " ");
          outRow.bowlerId = creditedToBowler ? activeBowler : null;
          outRow.fielderId = d.wicket.fielderId ?? null;
        }
      }

      if (countsAsTeamWicket) {
        wickets += 1;
        if (overEntry) overEntry.wicketsInOver += 1;
        if (bowlerRow && creditedToBowler) bowlerRow.wickets += 1;
        if (dismissedId) {
          fallOfWickets.push({
            wicketNumber: wickets,
            scoreAtFall: runs,
            oversText: formatOvers(legalBalls, ballsPerOver),
            playerId: dismissedId,
            dismissalText: outRow?.dismissalText ?? "out",
          });
        }
      }

      if (activePartnership) {
        activePartnership.isActive = false;
        partnerships.push(activePartnership);
        activePartnership = null;
      }

      const incoming = d.wicket.nextBatterId ?? null;
      if (dismissedId === strikerId) {
        strikerId = incoming;
      } else if (dismissedId === nonStrikerId) {
        nonStrikerId = incoming;
      }
      if (incoming) ensureBatter(incoming);

      if (strikerId && nonStrikerId) {
        activePartnership = {
          wicketNumber: wickets + 1,
          batter1Id: strikerId,
          batter2Id: nonStrikerId,
          runs: 0,
          balls: 0,
          batter1Runs: 0,
          batter2Runs: 0,
          isActive: true,
        };
      }
    }

    // Free Hit state progression
    if (freeHitOnNoBall) {
      if (d.extraType === "NO_BALL") isFreeHitActive = true;
      else if (isLegal) isFreeHitActive = false;
    }

    // Over completion
    if (isLegal && currentOverLegalBalls === ballsPerOver) {
      if (overEntry && currentOverBowlerRuns === 0 && bowlerRow) {
        overEntry.isMaiden = true;
        bowlerRow.maidens += 1;
      }
      if (strikerId && nonStrikerId) {
        [strikerId, nonStrikerId] = [nonStrikerId, strikerId];
      }
      previousOverBowlerId = currentBowlerId;
      currentBowlerId = null;
      currentOverLegalBalls = 0;
      currentOverBowlerRuns = 0;
    }
  }

  if (activePartnership) {
    partnerships.push(activePartnership);
  }

  const battingRows = [...battingMap.values()].map((r) => ({
    ...r,
    strikeRate: r.balls > 0 ? Number(((r.runs * 100) / r.balls).toFixed(2)) : 0,
  }));

  const bowlingRows = [...bowlingMap.values()].map((r) => ({
    ...r,
    oversText: formatOvers(r.legalBalls, ballsPerOver),
    economy: r.legalBalls > 0 ? Number(((r.runsConceded * 6) / r.legalBalls).toFixed(2)) : 0,
  }));

  const allOut = wickets >= maxWickets;
  const oversCompleted = legalBalls >= oversPerInnings * ballsPerOver;
  const targetChased = target !== null && runs >= target;
  const isCompleted = allOut || oversCompleted || targetChased;

  return {
    runs,
    wickets,
    legalBalls,
    oversText: formatOvers(legalBalls, ballsPerOver),
    runRate: legalBalls > 0 ? Number(((runs * ballsPerOver) / legalBalls).toFixed(2)) : 0,
    extras,
    strikerId,
    nonStrikerId,
    currentBowlerId,
    previousOverBowlerId,
    isFreeHitActive,
    allOut,
    isCompleted,
    battingRows,
    bowlingRows,
    fallOfWickets,
    partnerships,
    overSummaries,
  };
}
