import mongoose, { Schema, type Document, type Model } from "mongoose";
import {
  AUCTION_STATUSES,
  AUCTION_TYPES,
  LOT_STATUSES,
  type AuctionStatus,
  type AuctionType,
  type LotStatus,
} from "@/types/enums";

export interface IAuctionCategory {
  name: string;
  defaultBasePrice: number;
  order: number;
}

export interface IIncrementRule {
  upToAmount: number | null;
  increment: number;
}

export interface IAuction extends Document {
  leagueId: mongoose.Types.ObjectId;
  name: string;
  season: string;
  auctionDate: Date;
  auctionType: AuctionType;
  status: AuctionStatus;
  teamIds: mongoose.Types.ObjectId[];
  categories: IAuctionCategory[];
  incrementRules: IIncrementRule[];
  pursePerTeam: number;
  minSquadSize: number;
  maxSquadSize: number;
  maxOverseas: number;
  timerSeconds: number;
  antiSnipeSeconds: number;
  currentLotId?: mongoose.Types.ObjectId | null;
  version: number;
  startedAt?: Date | null;
  completedAt?: Date | null;
  createdBy?: mongoose.Types.ObjectId | null;
}

const auctionSchema = new Schema<IAuction>(
  {
    leagueId: { type: Schema.Types.ObjectId, ref: "League", required: true },
    name: { type: String, required: true, trim: true, maxlength: 140 },
    season: { type: String, required: true, default: "2026" },
    auctionDate: { type: Date, required: true },
    auctionType: { type: String, enum: AUCTION_TYPES, default: "OPEN_LIVE" },
    status: { type: String, enum: AUCTION_STATUSES, default: "DRAFT" },
    teamIds: [{ type: Schema.Types.ObjectId, ref: "Team" }],
    categories: [
      {
        name: { type: String, required: true },
        defaultBasePrice: { type: Number, required: true, min: 1 },
        order: { type: Number, required: true, default: 0 },
      },
    ],
    incrementRules: [
      {
        upToAmount: { type: Number, default: null },
        increment: { type: Number, required: true, min: 1 },
      },
    ],
    pursePerTeam: { type: Number, required: true, min: 1 },
    minSquadSize: { type: Number, required: true, min: 1, default: 11 },
    maxSquadSize: { type: Number, required: true, min: 1, default: 18 },
    maxOverseas: { type: Number, required: true, min: 0, default: 4 },
    timerSeconds: { type: Number, required: true, min: 5, default: 30 },
    antiSnipeSeconds: { type: Number, required: true, min: 3, default: 15 },
    currentLotId: { type: Schema.Types.ObjectId, ref: "AuctionPlayer", default: null },
    version: { type: Number, default: 0 },
    startedAt: { type: Date, default: null },
    completedAt: { type: Date, default: null },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
  },
  { timestamps: true }
);

auctionSchema.index({ leagueId: 1, season: 1, status: 1 });

export interface IAuctionPlayer extends Document {
  leagueId: mongoose.Types.ObjectId;
  auctionId: mongoose.Types.ObjectId;
  playerId: mongoose.Types.ObjectId;
  lotOrder: number;
  roundNumber: number;
  category: string;
  basePrice: number;
  status: LotStatus;
  currentBid?: number | null;
  currentBidderTeamId?: mongoose.Types.ObjectId | null;
  bidCount: number;
  startedAt?: Date | null;
  endsAt?: Date | null;
  pausedRemainingSec?: number | null;
  closedAt?: Date | null;
  version: number;
}

const auctionPlayerSchema = new Schema<IAuctionPlayer>(
  {
    leagueId: { type: Schema.Types.ObjectId, ref: "League", required: true },
    auctionId: { type: Schema.Types.ObjectId, ref: "Auction", required: true },
    playerId: { type: Schema.Types.ObjectId, ref: "Player", required: true },
    lotOrder: { type: Number, required: true, min: 1 },
    roundNumber: { type: Number, required: true, default: 1, min: 1 },
    category: { type: String, required: true, default: "General" },
    basePrice: { type: Number, required: true, min: 1 },
    status: { type: String, enum: LOT_STATUSES, default: "QUEUED" },
    currentBid: { type: Number, default: null },
    currentBidderTeamId: { type: Schema.Types.ObjectId, ref: "Team", default: null },
    bidCount: { type: Number, default: 0, min: 0 },
    startedAt: { type: Date, default: null },
    endsAt: { type: Date, default: null },
    pausedRemainingSec: { type: Number, default: null },
    closedAt: { type: Date, default: null },
    version: { type: Number, default: 0 },
  },
  { timestamps: true }
);

auctionPlayerSchema.index({ auctionId: 1, playerId: 1 }, { unique: true });
auctionPlayerSchema.index({ auctionId: 1, lotOrder: 1 }, { unique: true });
auctionPlayerSchema.index(
  { auctionId: 1, status: 1 },
  {
    unique: true,
    partialFilterExpression: { status: { $in: ["LIVE", "PAUSED"] } },
  }
);
auctionPlayerSchema.index({ auctionId: 1, status: 1, lotOrder: 1 });

export interface IAuctionBid extends Document {
  leagueId: mongoose.Types.ObjectId;
  auctionId: mongoose.Types.ObjectId;
  auctionPlayerId: mongoose.Types.ObjectId;
  playerId: mongoose.Types.ObjectId;
  teamId: mongoose.Types.ObjectId;
  placedByUserId: mongoose.Types.ObjectId;
  roundNumber: number;
  sequenceNumber: number;
  amount: number;
  source: "TEAM_PORTAL" | "OPERATOR_PROXY";
  isWinning: boolean;
  ipAddress?: string | null;
  placedAt: Date;
}

const auctionBidSchema = new Schema<IAuctionBid>(
  {
    leagueId: { type: Schema.Types.ObjectId, ref: "League", required: true },
    auctionId: { type: Schema.Types.ObjectId, ref: "Auction", required: true },
    auctionPlayerId: { type: Schema.Types.ObjectId, ref: "AuctionPlayer", required: true },
    playerId: { type: Schema.Types.ObjectId, ref: "Player", required: true },
    teamId: { type: Schema.Types.ObjectId, ref: "Team", required: true },
    placedByUserId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    roundNumber: { type: Number, required: true, min: 1 },
    sequenceNumber: { type: Number, required: true, min: 1 },
    amount: { type: Number, required: true, min: 1 },
    source: { type: String, enum: ["TEAM_PORTAL", "OPERATOR_PROXY"], required: true },
    isWinning: { type: Boolean, default: false },
    ipAddress: { type: String, default: null },
    placedAt: { type: Date, required: true, default: Date.now },
  },
  { timestamps: false }
);

auctionBidSchema.index({ auctionPlayerId: 1, roundNumber: 1, amount: 1 }, { unique: true });
auctionBidSchema.index({ auctionPlayerId: 1, roundNumber: 1, sequenceNumber: 1 }, { unique: true });
auctionBidSchema.index({ auctionId: 1, placedAt: -1 });

export interface IAuctionResult extends Document {
  leagueId: mongoose.Types.ObjectId;
  auctionId: mongoose.Types.ObjectId;
  auctionPlayerId: mongoose.Types.ObjectId;
  playerId: mongoose.Types.ObjectId;
  roundNumber: number;
  outcome: "SOLD" | "UNSOLD" | "WITHDRAWN" | "REVERSED";
  soldToTeamId?: mongoose.Types.ObjectId | null;
  finalPrice?: number | null;
  processedByUserId: mongoose.Types.ObjectId;
  notes?: string;
  reversedByUserId?: mongoose.Types.ObjectId | null;
  reversedAt?: Date | null;
  reversalReason?: string | null;
  finalizedAt: Date;
}

const auctionResultSchema = new Schema<IAuctionResult>(
  {
    leagueId: { type: Schema.Types.ObjectId, ref: "League", required: true },
    auctionId: { type: Schema.Types.ObjectId, ref: "Auction", required: true },
    auctionPlayerId: { type: Schema.Types.ObjectId, ref: "AuctionPlayer", required: true },
    playerId: { type: Schema.Types.ObjectId, ref: "Player", required: true },
    roundNumber: { type: Number, required: true, min: 1 },
    outcome: { type: String, enum: ["SOLD", "UNSOLD", "WITHDRAWN", "REVERSED"], required: true },
    soldToTeamId: { type: Schema.Types.ObjectId, ref: "Team", default: null },
    finalPrice: { type: Number, default: null },
    processedByUserId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    notes: { type: String, default: "" },
    reversedByUserId: { type: Schema.Types.ObjectId, ref: "User", default: null },
    reversedAt: { type: Date, default: null },
    reversalReason: { type: String, default: null },
    finalizedAt: { type: Date, required: true, default: Date.now },
  },
  { timestamps: true }
);

auctionResultSchema.index({ auctionId: 1, finalizedAt: -1 });
auctionResultSchema.index({ soldToTeamId: 1, outcome: 1 });
auctionResultSchema.index({ playerId: 1 });

export const AuctionModel: Model<IAuction> =
  mongoose.models.Auction || mongoose.model<IAuction>("Auction", auctionSchema, "auctions");
export const AuctionPlayerModel: Model<IAuctionPlayer> =
  mongoose.models.AuctionPlayer ||
  mongoose.model<IAuctionPlayer>("AuctionPlayer", auctionPlayerSchema, "auction_players");
export const AuctionBidModel: Model<IAuctionBid> =
  mongoose.models.AuctionBid ||
  mongoose.model<IAuctionBid>("AuctionBid", auctionBidSchema, "auction_bids");
export const AuctionResultModel: Model<IAuctionResult> =
  mongoose.models.AuctionResult ||
  mongoose.model<IAuctionResult>("AuctionResult", auctionResultSchema, "auction_results");
