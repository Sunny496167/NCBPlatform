import "server-only";
import type { z } from "zod";
import { connectDB, withTransaction } from "../db/mongoose";
import { getCachedJson, invalidateCachePrefix, setCachedJson } from "../cache/redisCache";
import { BadRequestError, ConflictError, DomainRuleError, NotFoundError } from "../errors/AppError";
import { PlayerModel, TeamModel, TeamPlayerModel } from "../models/team-player.models";
import { TeamStatisticsModel } from "../models/statistics.models";
import type {
  assignTeamPlayerSchema,
  createTeamSchema,
  updateTeamSchema,
} from "@/lib/validators/core.validators";
import type { AppSessionUser } from "../auth/auth";
import { isLeagueAdminRole, requireTeamScope } from "../auth/rbac";
import { getActiveLeague } from "./league.service";
import { recordAuditLog } from "./audit.service";
import { escapeRegex } from "@/lib/utils";

export async function listPublicTeams(params?: { search?: string; season?: string }) {
  const cacheKey = `public:teams:${params?.search ?? ""}:${params?.season ?? "all"}`;
  const cached = await getCachedJson<unknown[]>(cacheKey);
  if (cached) return cached;

  await connectDB();
  const league = await getActiveLeague();
  const filter: Record<string, unknown> = {
    leagueId: league._id,
    isDeleted: false,
    status: "ACTIVE",
  };
  if (params?.search) {
    const safe = escapeRegex(params.search.trim());
    filter.$or = [
      { name: { $regex: safe, $options: "i" } },
      { shortName: { $regex: safe, $options: "i" } },
    ];
  }

  const teams = await TeamModel.find(filter).sort({ name: 1 }).lean();
  const formatted = teams.map((t) => ({
    id: String(t._id),
    name: t.name,
    shortName: t.shortName,
    logoUrl: t.logoUrl ?? null,
    primaryColor: t.primaryColor,
    secondaryColor: t.secondaryColor,
    ownerName: t.ownerName ?? "",
    coachName: t.coachName ?? "",
    purseTotal: t.purseTotal,
    purseSpent: t.purseSpent,
    purseRemaining: Math.max(0, t.purseTotal - t.purseSpent),
    squadCount: t.squadCount,
    overseasCount: t.overseasCount,
  }));

  await setCachedJson(cacheKey, formatted, 30);
  return formatted;
}

export async function getPublicTeamById(teamId: string) {
  await connectDB();
  const team = await TeamModel.findOne({ _id: teamId, isDeleted: false }).lean();
  if (!team) throw new NotFoundError("Team not found");

  const [roster, stats] = await Promise.all([
    TeamPlayerModel.find({ teamId: team._id, status: "ACTIVE" })
      .populate(
        "playerId",
        "fullName displayName photoUrl playingRole battingStyle bowlingStyle nationality isOverseas"
      )
      .sort({ purchasePrice: -1 })
      .lean(),
    TeamStatisticsModel.findOne({
      leagueId: team.leagueId,
      teamId: team._id,
      tournamentId: null,
    }).lean(),
  ]);

  return {
    team: {
      id: String(team._id),
      name: team.name,
      shortName: team.shortName,
      logoUrl: team.logoUrl ?? null,
      primaryColor: team.primaryColor,
      secondaryColor: team.secondaryColor,
      ownerName: team.ownerName ?? "",
      coachName: team.coachName ?? "",
      captainPlayerId: team.captainPlayerId ? String(team.captainPlayerId) : null,
      purseTotal: team.purseTotal,
      purseSpent: team.purseSpent,
      purseRemaining: Math.max(0, team.purseTotal - team.purseSpent),
      squadCount: team.squadCount,
      overseasCount: team.overseasCount,
    },
    squad: roster.map((r) => ({
      id: String(r._id),
      season: r.season,
      acquisitionType: r.acquisitionType,
      purchasePrice: r.purchasePrice,
      jerseyNumber: r.jerseyNumber ?? null,
      isCaptain: r.isCaptain,
      isViceCaptain: r.isViceCaptain,
      player: r.playerId,
    })),
    statistics: stats ?? null,
  };
}

export async function createTeam(actor: AppSessionUser, input: z.infer<typeof createTeamSchema>) {
  await connectDB();
  const team = await TeamModel.create({
    leagueId: actor.leagueId,
    ...input,
  });

  await recordAuditLog({
    leagueId: actor.leagueId,
    actorUserId: actor.id,
    actorName: actor.name,
    actorRole: actor.role,
    action: "team.created",
    entityType: "Team",
    entityId: team._id,
    entityLabel: team.name,
  });

  await invalidateCachePrefix("public:teams");
  return team.toObject();
}

export async function updateTeam(
  actor: AppSessionUser,
  teamId: string,
  input: z.infer<typeof updateTeamSchema>
) {
  await connectDB();
  requireTeamScope(actor, teamId);

  const team = await TeamModel.findOne({ _id: teamId, leagueId: actor.leagueId, isDeleted: false });
  if (!team) throw new NotFoundError("Team not found");

  if (!isLeagueAdminRole(actor.role)) {
    // TEAM_MANAGER may only edit branding/captaincy, never budget/status
    const allowed: Partial<z.infer<typeof updateTeamSchema>> = {};
    if (input.logoUrl !== undefined) allowed.logoUrl = input.logoUrl;
    if (input.logoPublicId !== undefined) allowed.logoPublicId = input.logoPublicId;
    if (input.primaryColor !== undefined) allowed.primaryColor = input.primaryColor;
    if (input.secondaryColor !== undefined) allowed.secondaryColor = input.secondaryColor;
    if (input.coachName !== undefined) allowed.coachName = input.coachName;
    if (input.captainPlayerId !== undefined) allowed.captainPlayerId = input.captainPlayerId;
    Object.assign(team, allowed);
  } else {
    if (input.purseTotal !== undefined && input.purseTotal < team.purseSpent) {
      throw new BadRequestError("Total purse cannot be less than already spent purse");
    }
    Object.assign(team, input);
  }

  await team.save();
  await invalidateCachePrefix("public:teams");
  return team.toObject();
}

export async function assignPlayerToTeam(
  actor: AppSessionUser,
  teamId: string,
  input: z.infer<typeof assignTeamPlayerSchema>
) {
  return withTransaction(async (session) => {
    const team = await TeamModel.findOne({
      _id: teamId,
      leagueId: actor.leagueId,
      isDeleted: false,
    }).session(session);
    if (!team) throw new NotFoundError("Team not found");

    const player = await PlayerModel.findOne({
      _id: input.playerId,
      leagueId: actor.leagueId,
      isDeleted: false,
    }).session(session);
    if (!player) throw new NotFoundError("Player not found");

    const existingActive = await TeamPlayerModel.findOne({
      leagueId: actor.leagueId,
      season: input.season,
      playerId: player._id,
      status: "ACTIVE",
    }).session(session);
    if (existingActive) {
      throw new ConflictError("Player is already active on a team roster for this season");
    }

    if (team.purseSpent + input.purchasePrice > team.purseTotal) {
      throw new DomainRuleError(
        "Insufficient team purse for this assignment",
        "INSUFFICIENT_PURSE"
      );
    }

    const [teamPlayer] = await TeamPlayerModel.create(
      [
        {
          leagueId: actor.leagueId,
          teamId: team._id,
          playerId: player._id,
          tournamentId: input.tournamentId ?? null,
          season: input.season,
          acquisitionType: input.acquisitionType,
          purchasePrice: input.purchasePrice,
          jerseyNumber: input.jerseyNumber ?? null,
          isCaptain: input.isCaptain,
          isViceCaptain: input.isViceCaptain,
          status: "ACTIVE",
          joinedAt: new Date(),
        },
      ],
      { session }
    );

    team.purseSpent += input.purchasePrice;
    team.squadCount += 1;
    if (player.isOverseas) team.overseasCount += 1;
    if (input.isCaptain) team.captainPlayerId = player._id;
    await team.save({ session });

    await recordAuditLog({
      leagueId: actor.leagueId,
      actorUserId: actor.id,
      actorName: actor.name,
      actorRole: actor.role,
      action: "team.player.assigned",
      entityType: "Team",
      entityId: team._id,
      entityLabel: `${player.fullName} -> ${team.shortName}`,
      changes: {
        purchasePrice: { from: 0, to: input.purchasePrice },
      },
      session,
    });

    await invalidateCachePrefix("public:teams");
    return { teamPlayer, team: team.toObject() };
  });
}
