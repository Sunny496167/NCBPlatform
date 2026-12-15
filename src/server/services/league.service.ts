import "server-only";
import type { z } from "zod";
import { connectDB } from "../db/mongoose";
import { getCachedJson, invalidateCachePrefix, setCachedJson } from "../cache/redisCache";
import { NotFoundError } from "../errors/AppError";
import {
  LeagueModel,
  LeagueSettingsModel,
  type ILeague,
  type ILeagueSettings,
} from "../models/league.models";
import type {
  updateLeagueSchema,
  updateLeagueSettingsSchema,
} from "@/lib/validators/core.validators";
import type { AppSessionUser } from "../auth/auth";
import { recordAuditLog } from "./audit.service";

export async function getActiveLeague(): Promise<ILeague> {
  await connectDB();
  const league = await LeagueModel.findOne({ isActive: true }).sort({ createdAt: 1 });
  if (!league) {
    throw new NotFoundError("League is not initialized. Run the seed script first.");
  }
  return league;
}

export async function getLeagueSettings(leagueId: string): Promise<ILeagueSettings> {
  await connectDB();
  const settings = await LeagueSettingsModel.findOne({ leagueId });
  if (!settings) {
    throw new NotFoundError("League settings not found");
  }
  return settings;
}

export async function getPublicLeagueSummary() {
  const cacheKey = "public:league:summary";
  const cached = await getCachedJson<{ league: unknown; settings: unknown }>(cacheKey);
  if (cached) return cached;

  await connectDB();
  const league = await LeagueModel.findOne({ isActive: true }).sort({ createdAt: 1 }).lean();
  if (!league) {
    throw new NotFoundError("League not found");
  }
  const settings = await LeagueSettingsModel.findOne({ leagueId: league._id }).lean();
  const activeAnnouncements = (league.announcements ?? []).filter(
    (a) => a.isActive && (!a.expiresAt || new Date(a.expiresAt) > new Date())
  );

  const payload = {
    league: {
      id: String(league._id),
      name: league.name,
      slug: league.slug,
      shortName: league.shortName,
      logoUrl: league.logoUrl ?? null,
      description: league.description ?? "",
      city: league.city ?? "",
      country: league.country ?? "",
      contactEmail: league.contactEmail ?? "",
      contactPhone: league.contactPhone ?? "",
      websiteUrl: league.websiteUrl ?? "",
      currentSeason: league.currentSeason,
      announcements: activeAnnouncements,
    },
    settings: settings
      ? {
          currencyCode: settings.currencyCode,
          currencySymbol: settings.currencySymbol,
          timezone: settings.timezone,
          playerRegistrationOpen: settings.playerRegistrationOpen,
          defaultOversPerInnings: settings.defaultOversPerInnings,
        }
      : null,
  };

  await setCachedJson(cacheKey, payload, 60);
  return payload;
}

export async function updateLeagueProfile(
  actor: AppSessionUser,
  input: z.infer<typeof updateLeagueSchema>
) {
  await connectDB();
  const league = await getActiveLeague();
  Object.assign(league, input);
  await league.save();

  await recordAuditLog({
    leagueId: league._id,
    actorUserId: actor.id,
    actorName: actor.name,
    actorRole: actor.role,
    action: "league.updated",
    entityType: "League",
    entityId: league._id,
    entityLabel: league.name,
  });

  await invalidateCachePrefix("public:league");
  return league.toObject();
}

export async function updateLeagueSettings(
  actor: AppSessionUser,
  input: z.infer<typeof updateLeagueSettingsSchema>
) {
  await connectDB();
  const league = await getActiveLeague();
  const settings = await getLeagueSettings(String(league._id));
  Object.assign(settings, input);
  await settings.save();

  await recordAuditLog({
    leagueId: league._id,
    actorUserId: actor.id,
    actorName: actor.name,
    actorRole: actor.role,
    action: "league.settings.updated",
    entityType: "LeagueSettings",
    entityId: settings._id,
    entityLabel: league.name,
  });

  await invalidateCachePrefix("public:league");
  return settings.toObject();
}
