import mongoose, { Schema, type Document, type Model } from "mongoose";
import {
  BATTING_STYLES,
  BOWLING_STYLES,
  EXPERIENCE_LEVELS,
  PLAYING_ROLES,
  type BattingStyle,
  type BowlingStyle,
  type ExperienceLevel,
  type PlayingRole,
} from "@/types/enums";

export interface ITeam extends Document {
  leagueId: mongoose.Types.ObjectId;
  name: string;
  shortName: string;
  logoUrl?: string | null;
  logoPublicId?: string | null;
  primaryColor: string;
  secondaryColor: string;
  ownerName?: string;
  managerUserId?: mongoose.Types.ObjectId | null;
  coachName?: string;
  captainPlayerId?: mongoose.Types.ObjectId | null;
  homeVenueId?: mongoose.Types.ObjectId | null;
  purseTotal: number;
  purseSpent: number;
  squadCount: number;
  overseasCount: number;
  status: "ACTIVE" | "ARCHIVED";
  isDeleted: boolean;
}

const teamSchema = new Schema<ITeam>(
  {
    leagueId: { type: Schema.Types.ObjectId, ref: "League", required: true },
    name: { type: String, required: true, trim: true, maxlength: 100 },
    shortName: { type: String, required: true, trim: true, uppercase: true, maxlength: 8 },
    logoUrl: { type: String, default: null },
    logoPublicId: { type: String, default: null },
    primaryColor: { type: String, default: "#10b981", match: /^#[0-9A-Fa-f]{6}$/ },
    secondaryColor: { type: String, default: "#0f172a", match: /^#[0-9A-Fa-f]{6}$/ },
    ownerName: { type: String, default: "" },
    managerUserId: { type: Schema.Types.ObjectId, ref: "User", default: null },
    coachName: { type: String, default: "" },
    captainPlayerId: { type: Schema.Types.ObjectId, ref: "Player", default: null },
    homeVenueId: { type: Schema.Types.ObjectId, ref: "Venue", default: null },
    purseTotal: { type: Number, required: true, min: 0, default: 10_000_000 },
    purseSpent: { type: Number, required: true, min: 0, default: 0 },
    squadCount: { type: Number, required: true, min: 0, default: 0 },
    overseasCount: { type: Number, required: true, min: 0, default: 0 },
    status: { type: String, enum: ["ACTIVE", "ARCHIVED"], default: "ACTIVE" },
    isDeleted: { type: Boolean, default: false },
  },
  { timestamps: true }
);

teamSchema.index(
  { leagueId: 1, name: 1 },
  { unique: true, partialFilterExpression: { isDeleted: false } }
);
teamSchema.index(
  { leagueId: 1, shortName: 1 },
  { unique: true, partialFilterExpression: { isDeleted: false } }
);

export interface IPlayer extends Document {
  leagueId: mongoose.Types.ObjectId;
  userId?: mongoose.Types.ObjectId | null;
  fullName: string;
  normalizedName: string;
  displayName?: string;
  photoUrl?: string | null;
  photoPublicId?: string | null;
  dateOfBirth: Date;
  nationality: string;
  isOverseas: boolean;
  email?: string | null;
  phone?: string | null;
  playingRole: PlayingRole;
  battingStyle: BattingStyle;
  bowlingStyle: BowlingStyle;
  experienceLevel: ExperienceLevel;
  playerCategory: string;
  basePrice: number;
  verificationStatus: "PENDING" | "VERIFIED" | "REJECTED";
  verifiedBy?: mongoose.Types.ObjectId | null;
  verifiedAt?: Date | null;
  auctionEligible: boolean;
  isDeleted: boolean;
}

const playerSchema = new Schema<IPlayer>(
  {
    leagueId: { type: Schema.Types.ObjectId, ref: "League", required: true },
    userId: { type: Schema.Types.ObjectId, ref: "User", default: null },
    fullName: { type: String, required: true, trim: true, maxlength: 120 },
    normalizedName: { type: String, required: true, lowercase: true, trim: true },
    displayName: { type: String, trim: true, maxlength: 60 },
    photoUrl: { type: String, default: null },
    photoPublicId: { type: String, default: null },
    dateOfBirth: { type: Date, required: true },
    nationality: { type: String, required: true, trim: true, default: "India" },
    isOverseas: { type: Boolean, default: false },
    email: { type: String, lowercase: true, trim: true, default: null },
    phone: { type: String, trim: true, default: null },
    playingRole: { type: String, enum: PLAYING_ROLES, required: true },
    battingStyle: { type: String, enum: BATTING_STYLES, required: true },
    bowlingStyle: { type: String, enum: BOWLING_STYLES, default: "NONE" },
    experienceLevel: { type: String, enum: EXPERIENCE_LEVELS, default: "DOMESTIC" },
    playerCategory: { type: String, default: "Category B", trim: true },
    basePrice: { type: Number, required: true, min: 1 },
    verificationStatus: {
      type: String,
      enum: ["PENDING", "VERIFIED", "REJECTED"],
      default: "PENDING",
    },
    verifiedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
    verifiedAt: { type: Date, default: null },
    auctionEligible: { type: Boolean, default: false },
    isDeleted: { type: Boolean, default: false },
  },
  { timestamps: true }
);

playerSchema.index(
  { leagueId: 1, email: 1 },
  {
    unique: true,
    partialFilterExpression: { isDeleted: false, email: { $type: "string" } },
  }
);
playerSchema.index(
  { leagueId: 1, phone: 1 },
  {
    unique: true,
    partialFilterExpression: { isDeleted: false, phone: { $type: "string" } },
  }
);
playerSchema.index({ leagueId: 1, normalizedName: 1, dateOfBirth: 1 });
playerSchema.index({ leagueId: 1, verificationStatus: 1, auctionEligible: 1 });

export interface ITeamPlayer extends Document {
  leagueId: mongoose.Types.ObjectId;
  teamId: mongoose.Types.ObjectId;
  playerId: mongoose.Types.ObjectId;
  tournamentId?: mongoose.Types.ObjectId | null;
  season: string;
  acquisitionType: "AUCTION" | "DIRECT_ASSIGNMENT" | "REPLACEMENT";
  purchasePrice: number;
  jerseyNumber?: number | null;
  isCaptain: boolean;
  isViceCaptain: boolean;
  status: "ACTIVE" | "RELEASED" | "INJURED_OUT";
  joinedAt: Date;
  releasedAt?: Date | null;
}

const teamPlayerSchema = new Schema<ITeamPlayer>(
  {
    leagueId: { type: Schema.Types.ObjectId, ref: "League", required: true },
    teamId: { type: Schema.Types.ObjectId, ref: "Team", required: true },
    playerId: { type: Schema.Types.ObjectId, ref: "Player", required: true },
    tournamentId: { type: Schema.Types.ObjectId, ref: "Tournament", default: null },
    season: { type: String, required: true, default: "2026" },
    acquisitionType: {
      type: String,
      enum: ["AUCTION", "DIRECT_ASSIGNMENT", "REPLACEMENT"],
      required: true,
    },
    purchasePrice: { type: Number, default: 0, min: 0 },
    jerseyNumber: { type: Number, default: null, min: 0, max: 999 },
    isCaptain: { type: Boolean, default: false },
    isViceCaptain: { type: Boolean, default: false },
    status: { type: String, enum: ["ACTIVE", "RELEASED", "INJURED_OUT"], default: "ACTIVE" },
    joinedAt: { type: Date, default: Date.now },
    releasedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

teamPlayerSchema.index(
  { leagueId: 1, season: 1, playerId: 1 },
  { unique: true, partialFilterExpression: { status: "ACTIVE" } }
);
teamPlayerSchema.index(
  { teamId: 1, season: 1, jerseyNumber: 1 },
  {
    unique: true,
    partialFilterExpression: { status: "ACTIVE", jerseyNumber: { $type: "number" } },
  }
);
teamPlayerSchema.index({ teamId: 1, status: 1 });

export interface IPlayerRegistration extends Document {
  leagueId: mongoose.Types.ObjectId;
  playerId: mongoose.Types.ObjectId;
  season: string;
  submittedByUserId?: mongoose.Types.ObjectId | null;
  requestedCategory?: string;
  requestedBasePrice?: number;
  notes?: string;
  status: "SUBMITTED" | "UNDER_REVIEW" | "APPROVED" | "REJECTED" | "WITHDRAWN";
  reviewedBy?: mongoose.Types.ObjectId | null;
  reviewedAt?: Date | null;
  rejectionReason?: string | null;
}

const playerRegistrationSchema = new Schema<IPlayerRegistration>(
  {
    leagueId: { type: Schema.Types.ObjectId, ref: "League", required: true },
    playerId: { type: Schema.Types.ObjectId, ref: "Player", required: true },
    season: { type: String, required: true, default: "2026" },
    submittedByUserId: { type: Schema.Types.ObjectId, ref: "User", default: null },
    requestedCategory: { type: String, default: "Category B" },
    requestedBasePrice: { type: Number, default: 200_000, min: 1 },
    notes: { type: String, default: "" },
    status: {
      type: String,
      enum: ["SUBMITTED", "UNDER_REVIEW", "APPROVED", "REJECTED", "WITHDRAWN"],
      default: "SUBMITTED",
    },
    reviewedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
    reviewedAt: { type: Date, default: null },
    rejectionReason: { type: String, default: null },
  },
  { timestamps: true }
);

playerRegistrationSchema.index({ leagueId: 1, season: 1, playerId: 1 }, { unique: true });
playerRegistrationSchema.index({ leagueId: 1, status: 1, season: 1 });

export const TeamModel: Model<ITeam> =
  mongoose.models.Team || mongoose.model<ITeam>("Team", teamSchema, "teams");
export const PlayerModel: Model<IPlayer> =
  mongoose.models.Player || mongoose.model<IPlayer>("Player", playerSchema, "players");
export const TeamPlayerModel: Model<ITeamPlayer> =
  mongoose.models.TeamPlayer ||
  mongoose.model<ITeamPlayer>("TeamPlayer", teamPlayerSchema, "team_players");
export const PlayerRegistrationModel: Model<IPlayerRegistration> =
  mongoose.models.PlayerRegistration ||
  mongoose.model<IPlayerRegistration>(
    "PlayerRegistration",
    playerRegistrationSchema,
    "player_registrations"
  );
