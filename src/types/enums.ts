export const ROLES = [
  "SUPER_ADMIN",
  "LEAGUE_ADMIN",
  "TOURNAMENT_MANAGER",
  "AUCTIONEER",
  "AUCTION_OPERATOR",
  "TEAM_MANAGER",
  "SCORER",
  "STATISTICIAN",
  "VIEWER",
] as const;

export type Role = (typeof ROLES)[number];

export const USER_STATUSES = ["PENDING", "ACTIVE", "SUSPENDED", "REJECTED"] as const;
export type UserStatus = (typeof USER_STATUSES)[number];

export const PLAYING_ROLES = ["BATSMAN", "BOWLER", "ALL_ROUNDER", "WICKET_KEEPER"] as const;
export type PlayingRole = (typeof PLAYING_ROLES)[number];

export const BATTING_STYLES = ["RIGHT_HAND", "LEFT_HAND"] as const;
export type BattingStyle = (typeof BATTING_STYLES)[number];

export const BOWLING_STYLES = [
  "RIGHT_ARM_FAST",
  "RIGHT_ARM_MEDIUM",
  "RIGHT_ARM_OFFBREAK",
  "RIGHT_ARM_LEGBREAK",
  "LEFT_ARM_FAST",
  "LEFT_ARM_MEDIUM",
  "LEFT_ARM_ORTHODOX",
  "LEFT_ARM_CHINAMAN",
  "NONE",
] as const;
export type BowlingStyle = (typeof BOWLING_STYLES)[number];

export const EXPERIENCE_LEVELS = ["UNCAPPED", "DOMESTIC", "INTERNATIONAL", "CLUB"] as const;
export type ExperienceLevel = (typeof EXPERIENCE_LEVELS)[number];

export const AUCTION_TYPES = ["OPEN_LIVE", "OPERATOR_FLOOR"] as const;
export type AuctionType = (typeof AUCTION_TYPES)[number];

export const AUCTION_STATUSES = [
  "DRAFT",
  "SCHEDULED",
  "LIVE",
  "PAUSED",
  "COMPLETED",
  "CANCELLED",
] as const;
export type AuctionStatus = (typeof AUCTION_STATUSES)[number];

export const LOT_STATUSES = ["QUEUED", "LIVE", "PAUSED", "SOLD", "UNSOLD", "WITHDRAWN"] as const;
export type LotStatus = (typeof LOT_STATUSES)[number];

export const TOURNAMENT_FORMATS = [
  "LEAGUE",
  "ROUND_ROBIN",
  "SINGLE_ELIMINATION",
  "GROUP_KNOCKOUT",
  "CUSTOM",
] as const;
export type TournamentFormat = (typeof TOURNAMENT_FORMATS)[number];

export const TOURNAMENT_STATUSES = [
  "DRAFT",
  "REGISTRATION",
  "UPCOMING",
  "LIVE",
  "COMPLETED",
  "CANCELLED",
] as const;
export type TournamentStatus = (typeof TOURNAMENT_STATUSES)[number];

export const MATCH_STATUSES = [
  "DRAFT",
  "SCHEDULED",
  "TOSS_COMPLETED",
  "PLAYING_XI_LOCKED",
  "LIVE",
  "INNINGS_BREAK",
  "COMPLETED",
  "TIED",
  "NO_RESULT",
  "ABANDONED",
  "POSTPONED",
] as const;
export type MatchStatus = (typeof MATCH_STATUSES)[number];

export const EXTRA_TYPES = ["NONE", "WIDE", "NO_BALL", "BYE", "LEG_BYE", "PENALTY"] as const;
export type ExtraType = (typeof EXTRA_TYPES)[number];

export const DISMISSAL_TYPES = [
  "BOWLED",
  "CAUGHT",
  "LBW",
  "RUN_OUT",
  "STUMPED",
  "HIT_WICKET",
  "RETIRED_HURT",
  "RETIRED_OUT",
  "OBSTRUCTING_FIELD",
] as const;
export type DismissalType = (typeof DISMISSAL_TYPES)[number];
