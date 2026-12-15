import "server-only";
import type { z } from "zod";
import { connectDB, withTransaction } from "../db/mongoose";
import { getCachedJson, invalidateCachePrefix, setCachedJson } from "../cache/redisCache";
import { BadRequestError, ConflictError, NotFoundError } from "../errors/AppError";
import { NotificationModel } from "../models/league.models";
import { PlayerModel, PlayerRegistrationModel } from "../models/team-player.models";
import { PlayerStatisticsModel } from "../models/statistics.models";
import type {
  createPlayerSchema,
  submitRegistrationSchema,
  updatePlayerSchema,
  verifyRegistrationSchema,
} from "@/lib/validators/core.validators";
import type { AppSessionUser } from "../auth/auth";
import { getActiveLeague, getLeagueSettings } from "./league.service";
import { recordAuditLog } from "./audit.service";
import { escapeRegex } from "@/lib/utils";

function normalizeName(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, " ");
}

function toPublicPlayerDto(p: {
  _id: unknown;
  fullName: string;
  displayName?: string;
  photoUrl?: string | null;
  nationality: string;
  isOverseas: boolean;
  playingRole: string;
  battingStyle: string;
  bowlingStyle: string;
  experienceLevel: string;
  playerCategory: string;
  basePrice: number;
  verificationStatus: string;
  auctionEligible: boolean;
}) {
  return {
    id: String(p._id),
    fullName: p.fullName,
    displayName: p.displayName ?? p.fullName,
    photoUrl: p.photoUrl ?? null,
    nationality: p.nationality,
    isOverseas: p.isOverseas,
    playingRole: p.playingRole,
    battingStyle: p.battingStyle,
    bowlingStyle: p.bowlingStyle,
    experienceLevel: p.experienceLevel,
    playerCategory: p.playerCategory,
    basePrice: p.basePrice,
    verificationStatus: p.verificationStatus,
    auctionEligible: p.auctionEligible,
  };
}

export async function listPublicPlayers(params: {
  role?: string;
  category?: string;
  search?: string;
  page?: number;
  limit?: number;
}) {
  const page = Math.max(1, Number.isFinite(params.page) ? Number(params.page) : 1);
  const limit = Math.min(
    100,
    Math.max(1, Number.isFinite(params.limit) ? Number(params.limit) : 24)
  );
  const cacheKey = `public:players:${params.role ?? ""}:${params.category ?? ""}:${params.search ?? ""}:${page}:${limit}`;

  const cached = await getCachedJson<{
    players: unknown[];
    total: number;
    page: number;
    limit: number;
  }>(cacheKey);
  if (cached) return cached;

  await connectDB();
  const league = await getActiveLeague();
  const filter: Record<string, unknown> = {
    leagueId: league._id,
    isDeleted: false,
    verificationStatus: "VERIFIED",
  };
  if (params.role) filter.playingRole = params.role;
  if (params.category) filter.playerCategory = params.category;
  if (params.search) {
    filter.fullName = { $regex: escapeRegex(params.search.trim()), $options: "i" };
  }

  const [players, total] = await Promise.all([
    PlayerModel.find(filter)
      .sort({ fullName: 1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    PlayerModel.countDocuments(filter),
  ]);

  const result = {
    players: players.map(toPublicPlayerDto),
    total,
    page,
    limit,
  };
  await setCachedJson(cacheKey, result, 30);
  return result;
}

export async function listAdminPlayers(leagueId: string) {
  await connectDB();
  const players = await PlayerModel.find({ leagueId, isDeleted: false })
    .sort({ createdAt: -1 })
    .lean();
  return players.map((p) => ({
    ...toPublicPlayerDto(p),
    email: p.email ?? null,
    phone: p.phone ?? null,
    dateOfBirth: p.dateOfBirth,
  }));
}

export async function getPublicPlayerById(playerId: string) {
  await connectDB();
  const player = await PlayerModel.findOne({ _id: playerId, isDeleted: false }).lean();
  if (!player) throw new NotFoundError("Player not found");

  const statistics = await PlayerStatisticsModel.find({
    leagueId: player.leagueId,
    playerId: player._id,
  }).lean();

  return {
    player: toPublicPlayerDto(player),
    statistics,
  };
}

export async function createPlayer(
  actor: AppSessionUser,
  input: z.infer<typeof createPlayerSchema>
) {
  await connectDB();
  const normalized = normalizeName(input.fullName);

  if (input.email) {
    const emailDup = await PlayerModel.findOne({
      leagueId: actor.leagueId,
      email: input.email,
      isDeleted: false,
    });
    if (emailDup) throw new ConflictError("A player with this email already exists");
  }
  if (input.phone) {
    const phoneDup = await PlayerModel.findOne({
      leagueId: actor.leagueId,
      phone: input.phone,
      isDeleted: false,
    });
    if (phoneDup) throw new ConflictError("A player with this phone number already exists");
  }

  if (!input.allowDuplicateNameDob) {
    const dayStart = new Date(input.dateOfBirth);
    dayStart.setUTCHours(0, 0, 0, 0);
    const dayEnd = new Date(dayStart);
    dayEnd.setUTCDate(dayEnd.getUTCDate() + 1);
    const nameDobDup = await PlayerModel.findOne({
      leagueId: actor.leagueId,
      normalizedName: normalized,
      dateOfBirth: { $gte: dayStart, $lt: dayEnd },
      isDeleted: false,
    });
    if (nameDobDup) {
      throw new ConflictError(
        "Potential duplicate player with matching full name and date of birth",
        { duplicatePlayerId: String(nameDobDup._id) }
      );
    }
  }

  const player = await PlayerModel.create({
    leagueId: actor.leagueId,
    fullName: input.fullName,
    normalizedName: normalized,
    displayName: input.displayName ?? input.fullName,
    photoUrl: input.photoUrl ?? null,
    photoPublicId: input.photoPublicId ?? null,
    dateOfBirth: input.dateOfBirth,
    nationality: input.nationality,
    isOverseas: input.isOverseas,
    email: input.email ?? null,
    phone: input.phone ?? null,
    playingRole: input.playingRole,
    battingStyle: input.battingStyle,
    bowlingStyle: input.bowlingStyle,
    experienceLevel: input.experienceLevel,
    playerCategory: input.playerCategory,
    basePrice: input.basePrice,
    verificationStatus: "VERIFIED",
    verifiedBy: actor.id,
    verifiedAt: new Date(),
    auctionEligible: input.auctionEligible ?? true,
  });

  await recordAuditLog({
    leagueId: actor.leagueId,
    actorUserId: actor.id,
    actorName: actor.name,
    actorRole: actor.role,
    action: "player.created",
    entityType: "Player",
    entityId: player._id,
    entityLabel: player.fullName,
  });

  await invalidateCachePrefix("public:players");
  return toPublicPlayerDto(player);
}

export async function updatePlayer(
  actor: AppSessionUser,
  playerId: string,
  input: z.infer<typeof updatePlayerSchema>
) {
  await connectDB();
  const player = await PlayerModel.findOne({
    _id: playerId,
    leagueId: actor.leagueId,
    isDeleted: false,
  });
  if (!player) throw new NotFoundError("Player not found");

  if (input.fullName) {
    player.normalizedName = normalizeName(input.fullName);
  }
  Object.assign(player, input);
  await player.save();

  await invalidateCachePrefix("public:players");
  return toPublicPlayerDto(player);
}

export async function submitPlayerRegistration(
  actor: AppSessionUser,
  input: z.infer<typeof submitRegistrationSchema>
) {
  await connectDB();
  const league = await getActiveLeague();
  const settings = await getLeagueSettings(String(league._id));
  if (!settings.playerRegistrationOpen) {
    throw new BadRequestError("Player registration is currently closed for this league");
  }

  const profile = input.playerProfile;
  const normalized = normalizeName(profile.fullName);

  return withTransaction(async (session) => {
    let player = await PlayerModel.findOne({
      leagueId: league._id,
      userId: actor.id,
      isDeleted: false,
    }).session(session);

    if (!player) {
      if (profile.email) {
        const dup = await PlayerModel.findOne({
          leagueId: league._id,
          email: profile.email,
          isDeleted: false,
        }).session(session);
        if (dup) throw new ConflictError("A player with this email is already registered");
      }
      if (profile.phone) {
        const dup = await PlayerModel.findOne({
          leagueId: league._id,
          phone: profile.phone,
          isDeleted: false,
        }).session(session);
        if (dup) throw new ConflictError("A player with this phone number is already registered");
      }

      const [created] = await PlayerModel.create(
        [
          {
            leagueId: league._id,
            userId: actor.id,
            fullName: profile.fullName,
            normalizedName: normalized,
            displayName: profile.displayName ?? profile.fullName,
            photoUrl: profile.photoUrl ?? null,
            photoPublicId: profile.photoPublicId ?? null,
            dateOfBirth: profile.dateOfBirth,
            nationality: profile.nationality,
            isOverseas: profile.isOverseas,
            email: profile.email ?? actor.email,
            phone: profile.phone ?? null,
            playingRole: profile.playingRole,
            battingStyle: profile.battingStyle,
            bowlingStyle: profile.bowlingStyle,
            experienceLevel: profile.experienceLevel,
            playerCategory: input.requestedCategory ?? profile.playerCategory,
            basePrice: input.requestedBasePrice ?? profile.basePrice,
            verificationStatus: "PENDING",
            auctionEligible: false,
          },
        ],
        { session }
      );
      if (!created) throw new Error("Failed to create player record");
      player = created;
    }

    const existingReg = await PlayerRegistrationModel.findOne({
      leagueId: league._id,
      season: input.season,
      playerId: player._id,
    }).session(session);

    if (existingReg && existingReg.status === "APPROVED") {
      throw new ConflictError("You are already approved for this season");
    }

    const reg = await PlayerRegistrationModel.findOneAndUpdate(
      { leagueId: league._id, season: input.season, playerId: player._id },
      {
        $set: {
          submittedByUserId: actor.id,
          requestedCategory: input.requestedCategory ?? player.playerCategory,
          requestedBasePrice: input.requestedBasePrice ?? player.basePrice,
          notes: input.notes ?? "",
          status: "SUBMITTED",
          rejectionReason: null,
        },
      },
      { upsert: true, new: true, session }
    );

    return { registration: reg, player: toPublicPlayerDto(player) };
  });
}

export async function listRegistrations(leagueId: string, status?: string) {
  await connectDB();
  const filter: Record<string, unknown> = { leagueId };
  if (status) filter.status = status;

  return PlayerRegistrationModel.find(filter)
    .populate(
      "playerId",
      "fullName playingRole nationality isOverseas basePrice playerCategory photoUrl verificationStatus"
    )
    .sort({ createdAt: -1 })
    .lean();
}

export async function verifyPlayerRegistration(
  actor: AppSessionUser,
  registrationId: string,
  input: z.infer<typeof verifyRegistrationSchema>
) {
  return withTransaction(async (session) => {
    const reg = await PlayerRegistrationModel.findOne({
      _id: registrationId,
      leagueId: actor.leagueId,
    }).session(session);
    if (!reg) throw new NotFoundError("Registration not found");

    const player = await PlayerModel.findById(reg.playerId).session(session);
    if (!player) throw new NotFoundError("Player record not found");

    reg.status = input.decision;
    reg.reviewedBy = actor.id as unknown as typeof reg.reviewedBy;
    reg.reviewedAt = new Date();
    reg.rejectionReason =
      input.decision === "REJECTED" ? (input.rejectionReason ?? "Not eligible") : null;
    await reg.save({ session });

    if (input.decision === "APPROVED") {
      player.verificationStatus = "VERIFIED";
      player.verifiedBy = actor.id as unknown as typeof player.verifiedBy;
      player.verifiedAt = new Date();
      player.auctionEligible = true;
      if (input.category) player.playerCategory = input.category;
      if (input.basePrice) player.basePrice = input.basePrice;
    } else {
      player.verificationStatus = "REJECTED";
      player.auctionEligible = false;
    }
    await player.save({ session });

    if (player.userId) {
      await NotificationModel.create(
        [
          {
            leagueId: actor.leagueId,
            recipientUserId: player.userId,
            type: "REGISTRATION_STATUS",
            title:
              input.decision === "APPROVED"
                ? "Player Registration Approved"
                : "Player Registration Rejected",
            message:
              input.decision === "APPROVED"
                ? `You are verified for season ${reg.season} and eligible for the auction.`
                : `Registration was rejected: ${reg.rejectionReason}`,
            linkUrl: "/players",
          },
        ],
        { session }
      );
    }

    await recordAuditLog({
      leagueId: actor.leagueId,
      actorUserId: actor.id,
      actorName: actor.name,
      actorRole: actor.role,
      action: `registration.${input.decision.toLowerCase()}`,
      entityType: "PlayerRegistration",
      entityId: reg._id,
      entityLabel: player.fullName,
      reason: reg.rejectionReason ?? null,
      session,
    });

    await invalidateCachePrefix("public:players");
    return { registration: reg.toObject(), player: toPublicPlayerDto(player) };
  });
}
