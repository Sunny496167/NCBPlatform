import { z } from "zod";
import { objectIdSchema } from "./core.validators";
import { AUCTION_TYPES } from "@/types/enums";

export const incrementRuleSchema = z.object({
  upToAmount: z.number().int().positive().nullable(),
  increment: z.number().int().positive(),
});

export const createAuctionSchema = z
  .object({
    name: z.string().trim().min(2).max(140),
    season: z.string().trim().min(2).max(20).default("2026"),
    auctionDate: z.coerce.date(),
    auctionType: z.enum(AUCTION_TYPES).default("OPEN_LIVE"),
    teamIds: z.array(objectIdSchema).min(2),
    pursePerTeam: z.number().int().positive(),
    minSquadSize: z.number().int().min(1).max(30).default(11),
    maxSquadSize: z.number().int().min(1).max(35).default(18),
    maxOverseas: z.number().int().min(0).max(15).default(4),
    timerSeconds: z.number().int().min(5).max(300).default(30),
    antiSnipeSeconds: z.number().int().min(3).max(120).default(15),
    incrementRules: z
      .array(incrementRuleSchema)
      .min(1)
      .default([{ upToAmount: null, increment: 100_000 }]),
  })
  .refine((d) => d.maxSquadSize >= d.minSquadSize, {
    message: "maxSquadSize must be >= minSquadSize",
    path: ["maxSquadSize"],
  });

export const populatePoolSchema = z.object({
  playerIds: z.array(objectIdSchema).optional(),
  categoryFilter: z.string().trim().optional(),
});

export const auctionLifecycleSchema = z.object({
  action: z.enum(["START", "PAUSE", "RESUME", "COMPLETE"]),
});

export const openLotSchema = z.object({
  auctionPlayerId: objectIdSchema.optional(),
});

export const placeBidSchema = z.object({
  amount: z.number().int().positive(),
  teamId: objectIdSchema.optional(),
  expectedVersion: z.number().int().min(0),
});

export const closeLotSchema = z.object({
  outcome: z.enum(["SOLD", "UNSOLD", "WITHDRAWN"]),
  notes: z.string().max(300).optional(),
});

export const correctLotSchema = z.object({
  action: z.enum(["MANUAL_SOLD", "REVERSE_SALE", "RELIST"]),
  teamId: objectIdSchema.optional(),
  price: z.number().int().positive().optional(),
  reason: z.string().trim().min(3).max(300),
});
