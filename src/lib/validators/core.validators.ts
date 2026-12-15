import { z } from "zod";
import {
  BATTING_STYLES,
  BOWLING_STYLES,
  EXPERIENCE_LEVELS,
  PLAYING_ROLES,
  ROLES,
  USER_STATUSES,
} from "@/types/enums";

export const objectIdSchema = z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid identifier format");

export const registerSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z
    .string()
    .email()
    .transform((v) => v.toLowerCase().trim()),
  phone: z.string().trim().min(7).max(20).optional(),
  password: z.string().min(8).max(128),
});

export const forgotPasswordSchema = z.object({
  email: z
    .string()
    .email()
    .transform((v) => v.toLowerCase().trim()),
});

export const resetPasswordSchema = z.object({
  token: z.string().min(16),
  newPassword: z.string().min(8).max(128),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8).max(128),
});

export const createUserSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z
    .string()
    .email()
    .transform((v) => v.toLowerCase().trim()),
  phone: z.string().trim().min(7).max(20).optional(),
  role: z.enum(ROLES),
  tempPassword: z.string().min(8).max(128),
  assignedTeamId: objectIdSchema.nullable().optional(),
  assignedTournamentIds: z.array(objectIdSchema).optional().default([]),
  assignedMatchIds: z.array(objectIdSchema).optional().default([]),
});

export const updateUserSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  role: z.enum(ROLES).optional(),
  status: z.enum(USER_STATUSES).optional(),
  assignedTeamId: objectIdSchema.nullable().optional(),
  assignedTournamentIds: z.array(objectIdSchema).optional(),
  assignedMatchIds: z.array(objectIdSchema).optional(),
});

export const updateLeagueSchema = z.object({
  name: z.string().trim().min(2).max(140).optional(),
  shortName: z.string().trim().min(2).max(16).optional(),
  logoUrl: z.string().url().nullable().optional(),
  logoPublicId: z.string().nullable().optional(),
  description: z.string().max(2000).optional(),
  city: z.string().max(100).optional(),
  country: z.string().max(100).optional(),
  contactEmail: z.string().email().or(z.literal("")).optional(),
  contactPhone: z.string().max(30).optional(),
  websiteUrl: z.string().url().or(z.literal("")).optional(),
  currentSeason: z.string().trim().min(2).max(20).optional(),
  announcements: z
    .array(
      z.object({
        title: z.string().trim().min(2).max(160),
        body: z.string().trim().min(2).max(2000),
        priority: z.enum(["NORMAL", "HIGH"]).default("NORMAL"),
        isActive: z.boolean().default(true),
      })
    )
    .optional(),
});

export const updateLeagueSettingsSchema = z.object({
  currencyCode: z.string().trim().min(3).max(5).optional(),
  currencySymbol: z.string().trim().min(1).max(5).optional(),
  timezone: z.string().trim().min(2).max(60).optional(),
  playerRegistrationOpen: z.boolean().optional(),
  defaultPurse: z.number().int().positive().optional(),
  defaultMinSquadSize: z.number().int().min(1).max(30).optional(),
  defaultMaxSquadSize: z.number().int().min(1).max(35).optional(),
  defaultMaxOverseas: z.number().int().min(0).max(15).optional(),
  defaultBidIncrement: z.number().int().positive().optional(),
  defaultAuctionTimerSec: z.number().int().min(5).max(300).optional(),
  defaultAntiSnipeSec: z.number().int().min(3).max(120).optional(),
  defaultOversPerInnings: z.number().int().min(1).max(50).optional(),
  freeHitOnNoBall: z.boolean().optional(),
});

export const createTeamSchema = z.object({
  name: z.string().trim().min(2).max(100),
  shortName: z
    .string()
    .trim()
    .min(2)
    .max(8)
    .transform((v) => v.toUpperCase()),
  logoUrl: z.string().url().nullable().optional(),
  logoPublicId: z.string().nullable().optional(),
  primaryColor: z
    .string()
    .regex(/^#[0-9A-Fa-f]{6}$/)
    .default("#10b981"),
  secondaryColor: z
    .string()
    .regex(/^#[0-9A-Fa-f]{6}$/)
    .default("#0f172a"),
  ownerName: z.string().trim().max(120).optional().default(""),
  coachName: z.string().trim().max(120).optional().default(""),
  managerUserId: objectIdSchema.nullable().optional(),
  homeVenueId: objectIdSchema.nullable().optional(),
  purseTotal: z.number().int().min(0),
});

export const updateTeamSchema = createTeamSchema.partial().extend({
  captainPlayerId: objectIdSchema.nullable().optional(),
  status: z.enum(["ACTIVE", "ARCHIVED"]).optional(),
});

export const assignTeamPlayerSchema = z.object({
  playerId: objectIdSchema,
  tournamentId: objectIdSchema.nullable().optional(),
  season: z.string().trim().min(2).max(20).default("2026"),
  acquisitionType: z.enum(["AUCTION", "DIRECT_ASSIGNMENT", "REPLACEMENT"]),
  purchasePrice: z.number().int().min(0).default(0),
  jerseyNumber: z.number().int().min(0).max(999).nullable().optional(),
  isCaptain: z.boolean().optional().default(false),
  isViceCaptain: z.boolean().optional().default(false),
});

export const createPlayerSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  displayName: z.string().trim().max(60).optional(),
  photoUrl: z.string().url().nullable().optional(),
  photoPublicId: z.string().nullable().optional(),
  dateOfBirth: z.coerce.date(),
  nationality: z.string().trim().min(2).max(80).default("India"),
  isOverseas: z.boolean().default(false),
  email: z
    .string()
    .email()
    .transform((v) => v.toLowerCase().trim())
    .nullable()
    .optional(),
  phone: z.string().trim().min(7).max(20).nullable().optional(),
  playingRole: z.enum(PLAYING_ROLES),
  battingStyle: z.enum(BATTING_STYLES),
  bowlingStyle: z.enum(BOWLING_STYLES).default("NONE"),
  experienceLevel: z.enum(EXPERIENCE_LEVELS).default("DOMESTIC"),
  playerCategory: z.string().trim().min(1).max(40).default("Category B"),
  basePrice: z.number().int().positive(),
  auctionEligible: z.boolean().optional().default(false),
  allowDuplicateNameDob: z.boolean().optional().default(false),
});

export const updatePlayerSchema = createPlayerSchema.partial();

export const submitRegistrationSchema = z.object({
  season: z.string().trim().min(2).max(20).default("2026"),
  playerProfile: createPlayerSchema.omit({ auctionEligible: true }),
  requestedCategory: z.string().trim().max(40).optional(),
  requestedBasePrice: z.number().int().positive().optional(),
  notes: z.string().max(500).optional(),
});

export const verifyRegistrationSchema = z.object({
  decision: z.enum(["APPROVED", "REJECTED"]),
  category: z.string().trim().max(40).optional(),
  basePrice: z.number().int().positive().optional(),
  rejectionReason: z.string().max(300).optional(),
});

export const createVenueSchema = z.object({
  name: z.string().trim().min(2).max(140),
  city: z.string().trim().min(2).max(80),
  country: z.string().trim().min(2).max(80).default("India"),
  pitchType: z.enum(["BATTING", "PACE", "SPIN", "BALANCED"]).default("BALANCED"),
  capacity: z.number().int().positive().nullable().optional(),
  address: z.string().max(300).optional().default(""),
});

export const uploadSignatureSchema = z.object({
  folder: z.enum(["players", "teams", "league"]),
  mimeType: z.enum(["image/jpeg", "image/png", "image/webp"]),
  fileSize: z
    .number()
    .int()
    .positive()
    .max(3 * 1024 * 1024),
});
