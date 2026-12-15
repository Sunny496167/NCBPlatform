import mongoose, { Schema, type Document, type Model } from "mongoose";
import {
  DISMISSAL_TYPES,
  EXTRA_TYPES,
  MATCH_STATUSES,
  type DismissalType,
  type ExtraType,
  type MatchStatus,
} from "@/types/enums";

export interface IPlayingXIEntry {
  playerId: mongoose.Types.ObjectId;
  battingOrder: number;
  isCaptain: boolean;
  isWicketKeeper: boolean;
  isSubstitute: boolean;
}

export interface IMatch extends Document {
  leagueId: mongoose.Types.ObjectId;
  tournamentId: mongoose.Types.ObjectId;
  fixtureId?: mongoose.Types.ObjectId | null;
  matchNumber: number;
  stage: string;
  teamAId: mongoose.Types.ObjectId;
  teamBId: mongoose.Types.ObjectId;
  venueId: mongoose.Types.ObjectId;
  scheduledAt: Date;
  oversPerInnings: number;
  ballsPerOver: number;
  status: MatchStatus;
  tossWinnerTeamId?: mongoose.Types.ObjectId | null;
  tossDecision?: "BAT" | "BOWL" | null;
  playingXI: {
    teamA: IPlayingXIEntry[];
    teamB: IPlayingXIEntry[];
  };
  officials: {
    umpire1Name?: string;
    umpire2Name?: string;
    thirdUmpireName?: string;
    refereeName?: string;
  };
  assignedScorerIds: mongoose.Types.ObjectId[];
  currentInningsNumber: number;
  winnerTeamId?: mongoose.Types.ObjectId | null;
  resultSummary: string;
  winMargin?: number | null;
  winMarginType?: "RUNS" | "WICKETS" | "SUPER_OVER" | "TIE" | "NO_RESULT" | "ABANDONED" | null;
  playerOfTheMatchId?: mongoose.Types.ObjectId | null;
  revision: number;
  isDeleted: boolean;
}

const playingXiEntrySchema = new Schema<IPlayingXIEntry>(
  {
    playerId: { type: Schema.Types.ObjectId, ref: "Player", required: true },
    battingOrder: { type: Number, required: true, min: 1, max: 15 },
    isCaptain: { type: Boolean, default: false },
    isWicketKeeper: { type: Boolean, default: false },
    isSubstitute: { type: Boolean, default: false },
  },
  { _id: false }
);

const matchSchema = new Schema<IMatch>(
  {
    leagueId: { type: Schema.Types.ObjectId, ref: "League", required: true },
    tournamentId: { type: Schema.Types.ObjectId, ref: "Tournament", required: true },
    fixtureId: { type: Schema.Types.ObjectId, ref: "Fixture", default: null },
    matchNumber: { type: Number, required: true, min: 1 },
    stage: { type: String, required: true, default: "LEAGUE" },
    teamAId: { type: Schema.Types.ObjectId, ref: "Team", required: true },
    teamBId: { type: Schema.Types.ObjectId, ref: "Team", required: true },
    venueId: { type: Schema.Types.ObjectId, ref: "Venue", required: true },
    scheduledAt: { type: Date, required: true },
    oversPerInnings: { type: Number, required: true, min: 1, max: 50 },
    ballsPerOver: { type: Number, required: true, default: 6, min: 4, max: 8 },
    status: { type: String, enum: MATCH_STATUSES, default: "SCHEDULED" },
    tossWinnerTeamId: { type: Schema.Types.ObjectId, ref: "Team", default: null },
    tossDecision: { type: String, enum: ["BAT", "BOWL", null], default: null },
    playingXI: {
      teamA: { type: [playingXiEntrySchema], default: [] },
      teamB: { type: [playingXiEntrySchema], default: [] },
    },
    officials: {
      umpire1Name: { type: String, default: "" },
      umpire2Name: { type: String, default: "" },
      thirdUmpireName: { type: String, default: "" },
      refereeName: { type: String, default: "" },
    },
    assignedScorerIds: [{ type: Schema.Types.ObjectId, ref: "User" }],
    currentInningsNumber: { type: Number, default: 1, min: 1, max: 4 },
    winnerTeamId: { type: Schema.Types.ObjectId, ref: "Team", default: null },
    resultSummary: { type: String, default: "" },
    winMargin: { type: Number, default: null },
    winMarginType: {
      type: String,
      enum: ["RUNS", "WICKETS", "SUPER_OVER", "TIE", "NO_RESULT", "ABANDONED", null],
      default: null,
    },
    playerOfTheMatchId: { type: Schema.Types.ObjectId, ref: "Player", default: null },
    revision: { type: Number, default: 0 },
    isDeleted: { type: Boolean, default: false },
  },
  { timestamps: true }
);

matchSchema.index(
  { tournamentId: 1, matchNumber: 1 },
  { unique: true, partialFilterExpression: { isDeleted: false } }
);
matchSchema.index({ leagueId: 1, status: 1, scheduledAt: 1 });
matchSchema.index({ assignedScorerIds: 1, status: 1 });

export interface IMatchInnings extends Document {
  leagueId: mongoose.Types.ObjectId;
  matchId: mongoose.Types.ObjectId;
  inningsNumber: number;
  battingTeamId: mongoose.Types.ObjectId;
  bowlingTeamId: mongoose.Types.ObjectId;
  isSuperOver: boolean;
  status: "PENDING" | "LIVE" | "COMPLETED";
  runs: number;
  wickets: number;
  legalBalls: number;
  oversText: string;
  runRate: number;
  target?: number | null;
  extras: {
    wide: number;
    noBall: number;
    bye: number;
    legBye: number;
    penalty: number;
    total: number;
  };
  strikerId?: mongoose.Types.ObjectId | null;
  nonStrikerId?: mongoose.Types.ObjectId | null;
  currentBowlerId?: mongoose.Types.ObjectId | null;
  previousOverBowlerId?: mongoose.Types.ObjectId | null;
  isFreeHitActive: boolean;
  allOut: boolean;
  revision: number;
  startedAt?: Date | null;
  completedAt?: Date | null;
}

const matchInningsSchema = new Schema<IMatchInnings>(
  {
    leagueId: { type: Schema.Types.ObjectId, ref: "League", required: true },
    matchId: { type: Schema.Types.ObjectId, ref: "Match", required: true },
    inningsNumber: { type: Number, required: true, min: 1, max: 4 },
    battingTeamId: { type: Schema.Types.ObjectId, ref: "Team", required: true },
    bowlingTeamId: { type: Schema.Types.ObjectId, ref: "Team", required: true },
    isSuperOver: { type: Boolean, default: false },
    status: { type: String, enum: ["PENDING", "LIVE", "COMPLETED"], default: "PENDING" },
    runs: { type: Number, default: 0, min: 0 },
    wickets: { type: Number, default: 0, min: 0, max: 10 },
    legalBalls: { type: Number, default: 0, min: 0 },
    oversText: { type: String, default: "0.0" },
    runRate: { type: Number, default: 0, min: 0 },
    target: { type: Number, default: null },
    extras: {
      wide: { type: Number, default: 0 },
      noBall: { type: Number, default: 0 },
      bye: { type: Number, default: 0 },
      legBye: { type: Number, default: 0 },
      penalty: { type: Number, default: 0 },
      total: { type: Number, default: 0 },
    },
    strikerId: { type: Schema.Types.ObjectId, ref: "Player", default: null },
    nonStrikerId: { type: Schema.Types.ObjectId, ref: "Player", default: null },
    currentBowlerId: { type: Schema.Types.ObjectId, ref: "Player", default: null },
    previousOverBowlerId: { type: Schema.Types.ObjectId, ref: "Player", default: null },
    isFreeHitActive: { type: Boolean, default: false },
    allOut: { type: Boolean, default: false },
    revision: { type: Number, default: 0 },
    startedAt: { type: Date, default: null },
    completedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

matchInningsSchema.index({ matchId: 1, inningsNumber: 1 }, { unique: true });
matchInningsSchema.index({ matchId: 1, status: 1 });

export interface IDelivery extends Document {
  leagueId: mongoose.Types.ObjectId;
  matchId: mongoose.Types.ObjectId;
  inningsId: mongoose.Types.ObjectId;
  sequenceNumber: number;
  overNumber: number;
  ballInOver: number;
  strikerId: mongoose.Types.ObjectId;
  nonStrikerId: mongoose.Types.ObjectId;
  bowlerId: mongoose.Types.ObjectId;
  batterRuns: number;
  extraType: ExtraType;
  extraRuns: number;
  secondaryExtraType: "NONE" | "BYE" | "LEG_BYE";
  secondaryExtraRuns: number;
  totalRuns: number;
  isLegalDelivery: boolean;
  isFreeHit: boolean;
  isFour: boolean;
  isSix: boolean;
  wicket: {
    occurred: boolean;
    dismissalType?: DismissalType | null;
    dismissedPlayerId?: mongoose.Types.ObjectId | null;
    fielderId?: mongoose.Types.ObjectId | null;
    countsAsTeamWicket: boolean;
    creditedToBowler: boolean;
  };
  commentaryText: string;
  isVoided: boolean;
  voidedAt?: Date | null;
  voidedBy?: mongoose.Types.ObjectId | null;
  voidReason?: string | null;
  replacesDeliveryId?: mongoose.Types.ObjectId | null;
  recordedBy: mongoose.Types.ObjectId;
  recordedAt: Date;
}

const deliverySchema = new Schema<IDelivery>(
  {
    leagueId: { type: Schema.Types.ObjectId, ref: "League", required: true },
    matchId: { type: Schema.Types.ObjectId, ref: "Match", required: true },
    inningsId: { type: Schema.Types.ObjectId, ref: "MatchInnings", required: true },
    sequenceNumber: { type: Number, required: true, min: 1 },
    overNumber: { type: Number, required: true, min: 0 },
    ballInOver: { type: Number, required: true, min: 1 },
    strikerId: { type: Schema.Types.ObjectId, ref: "Player", required: true },
    nonStrikerId: { type: Schema.Types.ObjectId, ref: "Player", required: true },
    bowlerId: { type: Schema.Types.ObjectId, ref: "Player", required: true },
    batterRuns: { type: Number, default: 0, min: 0, max: 7 },
    extraType: { type: String, enum: EXTRA_TYPES, default: "NONE" },
    extraRuns: { type: Number, default: 0, min: 0, max: 15 },
    secondaryExtraType: { type: String, enum: ["NONE", "BYE", "LEG_BYE"], default: "NONE" },
    secondaryExtraRuns: { type: Number, default: 0, min: 0, max: 10 },
    totalRuns: { type: Number, required: true, min: 0 },
    isLegalDelivery: { type: Boolean, required: true },
    isFreeHit: { type: Boolean, default: false },
    isFour: { type: Boolean, default: false },
    isSix: { type: Boolean, default: false },
    wicket: {
      occurred: { type: Boolean, default: false },
      dismissalType: { type: String, enum: [...DISMISSAL_TYPES, null], default: null },
      dismissedPlayerId: { type: Schema.Types.ObjectId, ref: "Player", default: null },
      fielderId: { type: Schema.Types.ObjectId, ref: "Player", default: null },
      countsAsTeamWicket: { type: Boolean, default: false },
      creditedToBowler: { type: Boolean, default: false },
    },
    commentaryText: { type: String, default: "" },
    isVoided: { type: Boolean, default: false },
    voidedAt: { type: Date, default: null },
    voidedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
    voidReason: { type: String, default: null },
    replacesDeliveryId: { type: Schema.Types.ObjectId, ref: "Delivery", default: null },
    recordedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    recordedAt: { type: Date, required: true, default: Date.now },
  },
  { timestamps: false }
);

deliverySchema.index(
  { inningsId: 1, sequenceNumber: 1 },
  { unique: true, partialFilterExpression: { isVoided: false } }
);
deliverySchema.index({ inningsId: 1, sequenceNumber: 1 });
deliverySchema.index({ matchId: 1, overNumber: 1 });

export type MatchEventType =
  | "MATCH_STARTED"
  | "INNINGS_STARTED"
  | "OPENING_PLAYERS_SET"
  | "BATTER_REPLACED"
  | "BATTER_RETIRED_HURT"
  | "BATTER_RESUMED"
  | "BOWLER_CHANGED"
  | "PENALTY_AWARDED"
  | "MANUAL_COMMENTARY"
  | "DELIVERY_CORRECTED"
  | "DELIVERY_UNDONE"
  | "INNINGS_COMPLETED"
  | "MATCH_COMPLETED";

export interface IMatchEvent extends Document {
  leagueId: mongoose.Types.ObjectId;
  matchId: mongoose.Types.ObjectId;
  inningsId?: mongoose.Types.ObjectId | null;
  eventSequence: number;
  eventType: MatchEventType;
  payload: Record<string, unknown>;
  commentaryText?: string | null;
  actorUserId: mongoose.Types.ObjectId;
  occurredAt: Date;
}

const matchEventSchema = new Schema<IMatchEvent>(
  {
    leagueId: { type: Schema.Types.ObjectId, ref: "League", required: true },
    matchId: { type: Schema.Types.ObjectId, ref: "Match", required: true },
    inningsId: { type: Schema.Types.ObjectId, ref: "MatchInnings", default: null },
    eventSequence: { type: Number, required: true, min: 1 },
    eventType: {
      type: String,
      enum: [
        "MATCH_STARTED",
        "INNINGS_STARTED",
        "OPENING_PLAYERS_SET",
        "BATTER_REPLACED",
        "BATTER_RETIRED_HURT",
        "BATTER_RESUMED",
        "BOWLER_CHANGED",
        "PENALTY_AWARDED",
        "MANUAL_COMMENTARY",
        "DELIVERY_CORRECTED",
        "DELIVERY_UNDONE",
        "INNINGS_COMPLETED",
        "MATCH_COMPLETED",
      ],
      required: true,
    },
    payload: { type: Schema.Types.Mixed, default: {} },
    commentaryText: { type: String, default: null },
    actorUserId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    occurredAt: { type: Date, required: true, default: Date.now },
  },
  { timestamps: false }
);

matchEventSchema.index({ matchId: 1, eventSequence: 1 }, { unique: true });
matchEventSchema.index({ inningsId: 1, eventSequence: 1 });

export interface IScorecard extends Document {
  leagueId: mongoose.Types.ObjectId;
  matchId: mongoose.Types.ObjectId;
  inningsId: mongoose.Types.ObjectId;
  inningsNumber: number;
  battingRows: Array<{
    playerId: mongoose.Types.ObjectId;
    battingOrder: number;
    runs: number;
    balls: number;
    fours: number;
    sixes: number;
    strikeRate: number;
    status: "NOT_OUT" | "OUT" | "RETIRED_HURT" | "DNB";
    dismissalText: string;
    bowlerId?: mongoose.Types.ObjectId | null;
    fielderId?: mongoose.Types.ObjectId | null;
  }>;
  bowlingRows: Array<{
    playerId: mongoose.Types.ObjectId;
    legalBalls: number;
    oversText: string;
    maidens: number;
    runsConceded: number;
    wickets: number;
    wides: number;
    noBalls: number;
    economy: number;
  }>;
  fallOfWickets: Array<{
    wicketNumber: number;
    scoreAtFall: number;
    oversText: string;
    playerId: mongoose.Types.ObjectId;
    dismissalText: string;
  }>;
  partnerships: Array<{
    wicketNumber: number;
    batter1Id: mongoose.Types.ObjectId;
    batter2Id: mongoose.Types.ObjectId;
    runs: number;
    balls: number;
    batter1Runs: number;
    batter2Runs: number;
    isActive: boolean;
  }>;
  overSummaries: Array<{
    overNumber: number;
    bowlerId: mongoose.Types.ObjectId;
    runsInOver: number;
    wicketsInOver: number;
    isMaiden: boolean;
    ballChips: string[];
  }>;
  revision: number;
}

const scorecardSchema = new Schema<IScorecard>(
  {
    leagueId: { type: Schema.Types.ObjectId, ref: "League", required: true },
    matchId: { type: Schema.Types.ObjectId, ref: "Match", required: true },
    inningsId: { type: Schema.Types.ObjectId, ref: "MatchInnings", required: true, unique: true },
    inningsNumber: { type: Number, required: true },
    battingRows: {
      type: [Schema.Types.Mixed],
      default: [],
    } as unknown as IScorecard["battingRows"],
    bowlingRows: {
      type: [Schema.Types.Mixed],
      default: [],
    } as unknown as IScorecard["bowlingRows"],
    fallOfWickets: {
      type: [Schema.Types.Mixed],
      default: [],
    } as unknown as IScorecard["fallOfWickets"],
    partnerships: {
      type: [Schema.Types.Mixed],
      default: [],
    } as unknown as IScorecard["partnerships"],
    overSummaries: {
      type: [Schema.Types.Mixed],
      default: [],
    } as unknown as IScorecard["overSummaries"],
    revision: { type: Number, required: true, default: 0 },
  },
  { timestamps: true }
);

scorecardSchema.index({ matchId: 1, inningsNumber: 1 });

export const MatchModel: Model<IMatch> =
  mongoose.models.Match || mongoose.model<IMatch>("Match", matchSchema, "matches");
export const MatchInningsModel: Model<IMatchInnings> =
  mongoose.models.MatchInnings ||
  mongoose.model<IMatchInnings>("MatchInnings", matchInningsSchema, "match_innings");
export const DeliveryModel: Model<IDelivery> =
  mongoose.models.Delivery || mongoose.model<IDelivery>("Delivery", deliverySchema, "deliveries");
export const MatchEventModel: Model<IMatchEvent> =
  mongoose.models.MatchEvent ||
  mongoose.model<IMatchEvent>("MatchEvent", matchEventSchema, "match_events");
export const ScorecardModel: Model<IScorecard> =
  mongoose.models.Scorecard ||
  mongoose.model<IScorecard>("Scorecard", scorecardSchema, "scorecards");
