import mongoose, { Schema, type Document, type Model } from "mongoose";
import {
  TOURNAMENT_FORMATS,
  TOURNAMENT_STATUSES,
  type TournamentFormat,
  type TournamentStatus,
} from "@/types/enums";

export interface ITournament extends Document {
  leagueId: mongoose.Types.ObjectId;
  name: string;
  season: string;
  format: TournamentFormat;
  matchFormat: "T20" | "ODI" | "T10" | "CUSTOM";
  oversPerInnings: number;
  ballsPerOver: number;
  status: TournamentStatus;
  startDate: Date;
  endDate: Date;
  pointsConfig: {
    win: number;
    tie: number;
    noResult: number;
    loss: number;
    superOverOnTie: boolean;
  };
  maxOverseasInXI: number;
  isDeleted: boolean;
  createdBy?: mongoose.Types.ObjectId | null;
}

const tournamentSchema = new Schema<ITournament>(
  {
    leagueId: { type: Schema.Types.ObjectId, ref: "League", required: true },
    name: { type: String, required: true, trim: true, maxlength: 140 },
    season: { type: String, required: true, trim: true, default: "2026" },
    format: { type: String, enum: TOURNAMENT_FORMATS, required: true },
    matchFormat: { type: String, enum: ["T20", "ODI", "T10", "CUSTOM"], default: "T20" },
    oversPerInnings: { type: Number, required: true, min: 1, max: 50, default: 20 },
    ballsPerOver: { type: Number, required: true, min: 4, max: 8, default: 6 },
    status: { type: String, enum: TOURNAMENT_STATUSES, default: "DRAFT" },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    pointsConfig: {
      win: { type: Number, default: 2 },
      tie: { type: Number, default: 1 },
      noResult: { type: Number, default: 1 },
      loss: { type: Number, default: 0 },
      superOverOnTie: { type: Boolean, default: true },
    },
    maxOverseasInXI: { type: Number, default: 4, min: 0 },
    isDeleted: { type: Boolean, default: false },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
  },
  { timestamps: true }
);

tournamentSchema.index(
  { leagueId: 1, name: 1, season: 1 },
  { unique: true, partialFilterExpression: { isDeleted: false } }
);
tournamentSchema.index({ leagueId: 1, status: 1 });

export interface ITournamentGroup extends Document {
  leagueId: mongoose.Types.ObjectId;
  tournamentId: mongoose.Types.ObjectId;
  name: string;
  order: number;
  qualifiersCount: number;
}

const tournamentGroupSchema = new Schema<ITournamentGroup>(
  {
    leagueId: { type: Schema.Types.ObjectId, ref: "League", required: true },
    tournamentId: { type: Schema.Types.ObjectId, ref: "Tournament", required: true },
    name: { type: String, required: true, trim: true },
    order: { type: Number, required: true, default: 1 },
    qualifiersCount: { type: Number, default: 2, min: 1 },
  },
  { timestamps: true }
);

tournamentGroupSchema.index({ tournamentId: 1, name: 1 }, { unique: true });

export interface ITournamentTeam extends Document {
  leagueId: mongoose.Types.ObjectId;
  tournamentId: mongoose.Types.ObjectId;
  teamId: mongoose.Types.ObjectId;
  groupId?: mongoose.Types.ObjectId | null;
  seed?: number | null;
  played: number;
  won: number;
  lost: number;
  tied: number;
  noResult: number;
  points: number;
  runsFor: number;
  ballsFacedFor: number;
  runsAgainst: number;
  ballsBowledAgainst: number;
  nrr: number;
  isQualified: boolean;
}

const tournamentTeamSchema = new Schema<ITournamentTeam>(
  {
    leagueId: { type: Schema.Types.ObjectId, ref: "League", required: true },
    tournamentId: { type: Schema.Types.ObjectId, ref: "Tournament", required: true },
    teamId: { type: Schema.Types.ObjectId, ref: "Team", required: true },
    groupId: { type: Schema.Types.ObjectId, ref: "TournamentGroup", default: null },
    seed: { type: Number, default: null },
    played: { type: Number, default: 0 },
    won: { type: Number, default: 0 },
    lost: { type: Number, default: 0 },
    tied: { type: Number, default: 0 },
    noResult: { type: Number, default: 0 },
    points: { type: Number, default: 0 },
    runsFor: { type: Number, default: 0 },
    ballsFacedFor: { type: Number, default: 0 },
    runsAgainst: { type: Number, default: 0 },
    ballsBowledAgainst: { type: Number, default: 0 },
    nrr: { type: Number, default: 0 },
    isQualified: { type: Boolean, default: false },
  },
  { timestamps: true }
);

tournamentTeamSchema.index({ tournamentId: 1, teamId: 1 }, { unique: true });
tournamentTeamSchema.index({ tournamentId: 1, groupId: 1, points: -1, nrr: -1 });

export interface IVenue extends Document {
  leagueId: mongoose.Types.ObjectId;
  name: string;
  city: string;
  country: string;
  pitchType: "BATTING" | "PACE" | "SPIN" | "BALANCED";
  capacity?: number | null;
  address?: string;
  isActive: boolean;
  isDeleted: boolean;
}

const venueSchema = new Schema<IVenue>(
  {
    leagueId: { type: Schema.Types.ObjectId, ref: "League", required: true },
    name: { type: String, required: true, trim: true },
    city: { type: String, required: true, trim: true },
    country: { type: String, required: true, trim: true, default: "India" },
    pitchType: { type: String, enum: ["BATTING", "PACE", "SPIN", "BALANCED"], default: "BALANCED" },
    capacity: { type: Number, default: null },
    address: { type: String, default: "" },
    isActive: { type: Boolean, default: true },
    isDeleted: { type: Boolean, default: false },
  },
  { timestamps: true }
);

venueSchema.index(
  { leagueId: 1, name: 1, city: 1 },
  { unique: true, partialFilterExpression: { isDeleted: false } }
);

export interface IFixture extends Document {
  leagueId: mongoose.Types.ObjectId;
  tournamentId: mongoose.Types.ObjectId;
  groupId?: mongoose.Types.ObjectId | null;
  fixtureNumber: number;
  stage:
    | "GROUP"
    | "LEAGUE"
    | "QUARTER_FINAL"
    | "SEMI_FINAL"
    | "QUALIFIER_1"
    | "ELIMINATOR"
    | "QUALIFIER_2"
    | "FINAL"
    | "THIRD_PLACE";
  roundNumber: number;
  homeTeamId?: mongoose.Types.ObjectId | null;
  awayTeamId?: mongoose.Types.ObjectId | null;
  homePlaceholder?: string | null;
  awayPlaceholder?: string | null;
  venueId?: mongoose.Types.ObjectId | null;
  scheduledAt: Date;
  matchId?: mongoose.Types.ObjectId | null;
  status: "TBA" | "SCHEDULED" | "LINKED" | "COMPLETED" | "CANCELLED";
}

const fixtureSchema = new Schema<IFixture>(
  {
    leagueId: { type: Schema.Types.ObjectId, ref: "League", required: true },
    tournamentId: { type: Schema.Types.ObjectId, ref: "Tournament", required: true },
    groupId: { type: Schema.Types.ObjectId, ref: "TournamentGroup", default: null },
    fixtureNumber: { type: Number, required: true, min: 1 },
    stage: {
      type: String,
      enum: [
        "GROUP",
        "LEAGUE",
        "QUARTER_FINAL",
        "SEMI_FINAL",
        "QUALIFIER_1",
        "ELIMINATOR",
        "QUALIFIER_2",
        "FINAL",
        "THIRD_PLACE",
      ],
      default: "LEAGUE",
    },
    roundNumber: { type: Number, default: 1 },
    homeTeamId: { type: Schema.Types.ObjectId, ref: "Team", default: null },
    awayTeamId: { type: Schema.Types.ObjectId, ref: "Team", default: null },
    homePlaceholder: { type: String, default: null },
    awayPlaceholder: { type: String, default: null },
    venueId: { type: Schema.Types.ObjectId, ref: "Venue", default: null },
    scheduledAt: { type: Date, required: true },
    matchId: { type: Schema.Types.ObjectId, ref: "Match", default: null },
    status: {
      type: String,
      enum: ["TBA", "SCHEDULED", "LINKED", "COMPLETED", "CANCELLED"],
      default: "SCHEDULED",
    },
  },
  { timestamps: true }
);

fixtureSchema.index({ tournamentId: 1, fixtureNumber: 1 }, { unique: true });
fixtureSchema.index({ tournamentId: 1, scheduledAt: 1 });

export const TournamentModel: Model<ITournament> =
  mongoose.models.Tournament ||
  mongoose.model<ITournament>("Tournament", tournamentSchema, "tournaments");
export const TournamentGroupModel: Model<ITournamentGroup> =
  mongoose.models.TournamentGroup ||
  mongoose.model<ITournamentGroup>("TournamentGroup", tournamentGroupSchema, "tournament_groups");
export const TournamentTeamModel: Model<ITournamentTeam> =
  mongoose.models.TournamentTeam ||
  mongoose.model<ITournamentTeam>("TournamentTeam", tournamentTeamSchema, "tournament_teams");
export const VenueModel: Model<IVenue> =
  mongoose.models.Venue || mongoose.model<IVenue>("Venue", venueSchema, "venues");
export const FixtureModel: Model<IFixture> =
  mongoose.models.Fixture || mongoose.model<IFixture>("Fixture", fixtureSchema, "fixtures");
