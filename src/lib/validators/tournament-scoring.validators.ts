import { z } from "zod";
import { objectIdSchema } from "./core.validators";
import { DISMISSAL_TYPES, EXTRA_TYPES, TOURNAMENT_FORMATS } from "@/types/enums";

export const createTournamentSchema = z.object({
  name: z.string().trim().min(2).max(140),
  season: z.string().trim().min(2).max(20).default("2026"),
  format: z.enum(TOURNAMENT_FORMATS),
  matchFormat: z.enum(["T20", "ODI", "T10", "CUSTOM"]).default("T20"),
  oversPerInnings: z.number().int().min(1).max(50).default(20),
  ballsPerOver: z.number().int().min(4).max(8).default(6),
  startDate: z.coerce.date(),
  endDate: z.coerce.date(),
  maxOverseasInXI: z.number().int().min(0).max(11).default(4),
  pointsConfig: z
    .object({
      win: z.number().int().min(0).default(2),
      tie: z.number().int().min(0).default(1),
      noResult: z.number().int().min(0).default(1),
      loss: z.number().int().min(0).default(0),
      superOverOnTie: z.boolean().default(true),
    })
    .optional(),
});

export const enrollTournamentTeamsSchema = z.object({
  teams: z
    .array(
      z.object({
        teamId: objectIdSchema,
        groupName: z.string().trim().max(40).optional(),
        seed: z.number().int().positive().optional(),
      })
    )
    .min(2),
});

export const generateFixturesSchema = z.object({
  doubleRoundRobin: z.boolean().default(false),
  startDate: z.coerce.date(),
  defaultVenueId: objectIdSchema,
  matchIntervalHours: z.number().int().min(1).max(168).default(24),
  includeKnockouts: z.boolean().default(true),
});

export const createMatchSchema = z
  .object({
    tournamentId: objectIdSchema,
    fixtureId: objectIdSchema.nullable().optional(),
    matchNumber: z.number().int().positive().optional(),
    stage: z.string().trim().min(2).max(40).default("LEAGUE"),
    teamAId: objectIdSchema,
    teamBId: objectIdSchema,
    venueId: objectIdSchema,
    scheduledAt: z.coerce.date(),
    oversPerInnings: z.number().int().min(1).max(50).default(20),
    ballsPerOver: z.number().int().min(4).max(8).default(6),
    officials: z
      .object({
        umpire1Name: z.string().max(100).optional(),
        umpire2Name: z.string().max(100).optional(),
        thirdUmpireName: z.string().max(100).optional(),
        refereeName: z.string().max(100).optional(),
      })
      .optional(),
    assignedScorerIds: z.array(objectIdSchema).optional().default([]),
  })
  .refine((d) => d.teamAId !== d.teamBId, {
    message: "teamAId and teamBId must be different",
    path: ["teamBId"],
  });

export const playingXiSchema = z.object({
  teamSide: z.enum(["teamA", "teamB"]),
  players: z
    .array(
      z.object({
        playerId: objectIdSchema,
        battingOrder: z.number().int().min(1).max(15),
        isCaptain: z.boolean().default(false),
        isWicketKeeper: z.boolean().default(false),
        isSubstitute: z.boolean().default(false),
      })
    )
    .min(2)
    .max(15),
  lock: z.boolean().optional().default(false),
});

export const tossSchema = z.object({
  tossWinnerTeamId: objectIdSchema,
  tossDecision: z.enum(["BAT", "BOWL"]),
});

export const startInningsSchema = z.object({
  battingTeamId: objectIdSchema,
  strikerId: objectIdSchema,
  nonStrikerId: objectIdSchema,
  bowlerId: objectIdSchema,
  isSuperOver: z.boolean().optional().default(false),
});

export const wicketPayloadSchema = z.object({
  occurred: z.boolean().default(false),
  dismissalType: z.enum(DISMISSAL_TYPES).nullable().optional(),
  dismissedPlayerId: objectIdSchema.nullable().optional(),
  fielderId: objectIdSchema.nullable().optional(),
  nextBatterId: objectIdSchema.nullable().optional(),
});

export const recordDeliverySchema = z.object({
  expectedRevision: z.number().int().min(0),
  batterRuns: z.number().int().min(0).max(7).default(0),
  extraType: z.enum(EXTRA_TYPES).default("NONE"),
  extraRuns: z.number().int().min(0).max(15).default(0),
  secondaryExtraType: z.enum(["NONE", "BYE", "LEG_BYE"]).default("NONE"),
  secondaryExtraRuns: z.number().int().min(0).max(10).default(0),
  bowlerId: objectIdSchema.optional(),
  wicket: wicketPayloadSchema.optional(),
  commentaryText: z.string().max(400).optional(),
});

export const matchEventActionSchema = z.object({
  expectedRevision: z.number().int().min(0),
  eventType: z.enum([
    "BOWLER_CHANGED",
    "BATTER_RETIRED_HURT",
    "BATTER_RESUMED",
    "BATTER_REPLACED",
    "PENALTY_AWARDED",
    "MANUAL_COMMENTARY",
  ]),
  payload: z.record(z.string(), z.unknown()).default({}),
  commentaryText: z.string().max(400).optional(),
});

export const correctDeliverySchema = z.object({
  expectedRevision: z.number().int().min(0),
  action: z.enum(["UNDO_LAST", "REPLACE_DELIVERY"]),
  targetDeliveryId: objectIdSchema.optional(),
  replacement: recordDeliverySchema.omit({ expectedRevision: true }).optional(),
  reason: z.string().trim().min(3).max(300),
});

export const completeMatchSchema = z.object({
  outcome: z.enum(["COMPLETED", "TIED", "NO_RESULT", "ABANDONED"]),
  winnerTeamId: objectIdSchema.nullable().optional(),
  playerOfTheMatchId: objectIdSchema.nullable().optional(),
  resultSummary: z.string().max(240).optional(),
});
