import mongoose, { Schema, type Document, type Model } from "mongoose";

export interface IPlayerStatistics extends Document {
  leagueId: mongoose.Types.ObjectId;
  playerId: mongoose.Types.ObjectId;
  tournamentId?: mongoose.Types.ObjectId | null;
  season?: string | null;
  matches: number;
  inningsBatted: number;
  runs: number;
  ballsFaced: number;
  notOuts: number;
  highestScore: number;
  highestScoreNotOut: boolean;
  fours: number;
  sixes: number;
  fifties: number;
  hundreds: number;
  battingAverage: number;
  strikeRate: number;
  inningsBowled: number;
  legalBallsBowled: number;
  maidens: number;
  runsConceded: number;
  wickets: number;
  bestBowlingWickets: number;
  bestBowlingRuns: number;
  bowlingAverage: number;
  economy: number;
  catches: number;
  runOuts: number;
  stumpings: number;
}

const playerStatisticsSchema = new Schema<IPlayerStatistics>(
  {
    leagueId: { type: Schema.Types.ObjectId, ref: "League", required: true },
    playerId: { type: Schema.Types.ObjectId, ref: "Player", required: true },
    tournamentId: { type: Schema.Types.ObjectId, ref: "Tournament", default: null },
    season: { type: String, default: null },
    matches: { type: Number, default: 0 },
    inningsBatted: { type: Number, default: 0 },
    runs: { type: Number, default: 0 },
    ballsFaced: { type: Number, default: 0 },
    notOuts: { type: Number, default: 0 },
    highestScore: { type: Number, default: 0 },
    highestScoreNotOut: { type: Boolean, default: false },
    fours: { type: Number, default: 0 },
    sixes: { type: Number, default: 0 },
    fifties: { type: Number, default: 0 },
    hundreds: { type: Number, default: 0 },
    battingAverage: { type: Number, default: 0 },
    strikeRate: { type: Number, default: 0 },
    inningsBowled: { type: Number, default: 0 },
    legalBallsBowled: { type: Number, default: 0 },
    maidens: { type: Number, default: 0 },
    runsConceded: { type: Number, default: 0 },
    wickets: { type: Number, default: 0 },
    bestBowlingWickets: { type: Number, default: 0 },
    bestBowlingRuns: { type: Number, default: 0 },
    bowlingAverage: { type: Number, default: 0 },
    economy: { type: Number, default: 0 },
    catches: { type: Number, default: 0 },
    runOuts: { type: Number, default: 0 },
    stumpings: { type: Number, default: 0 },
  },
  { timestamps: true }
);

playerStatisticsSchema.index({ leagueId: 1, playerId: 1, tournamentId: 1 }, { unique: true });
playerStatisticsSchema.index({ tournamentId: 1, runs: -1 });
playerStatisticsSchema.index({ tournamentId: 1, wickets: -1 });

export interface ITeamStatistics extends Document {
  leagueId: mongoose.Types.ObjectId;
  teamId: mongoose.Types.ObjectId;
  tournamentId?: mongoose.Types.ObjectId | null;
  matchesPlayed: number;
  wins: number;
  losses: number;
  ties: number;
  noResults: number;
  winPercentage: number;
  highestTotal: number;
  lowestTotal?: number | null;
  titlesWon: number;
}

const teamStatisticsSchema = new Schema<ITeamStatistics>(
  {
    leagueId: { type: Schema.Types.ObjectId, ref: "League", required: true },
    teamId: { type: Schema.Types.ObjectId, ref: "Team", required: true },
    tournamentId: { type: Schema.Types.ObjectId, ref: "Tournament", default: null },
    matchesPlayed: { type: Number, default: 0 },
    wins: { type: Number, default: 0 },
    losses: { type: Number, default: 0 },
    ties: { type: Number, default: 0 },
    noResults: { type: Number, default: 0 },
    winPercentage: { type: Number, default: 0 },
    highestTotal: { type: Number, default: 0 },
    lowestTotal: { type: Number, default: null },
    titlesWon: { type: Number, default: 0 },
  },
  { timestamps: true }
);

teamStatisticsSchema.index({ leagueId: 1, teamId: 1, tournamentId: 1 }, { unique: true });

export const PlayerStatisticsModel: Model<IPlayerStatistics> =
  mongoose.models.PlayerStatistics ||
  mongoose.model<IPlayerStatistics>(
    "PlayerStatistics",
    playerStatisticsSchema,
    "player_statistics"
  );
export const TeamStatisticsModel: Model<ITeamStatistics> =
  mongoose.models.TeamStatistics ||
  mongoose.model<ITeamStatistics>("TeamStatistics", teamStatisticsSchema, "team_statistics");
