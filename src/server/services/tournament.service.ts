import "server-only";
import type { z } from "zod";
import { connectDB, withTransaction } from "../db/mongoose";
import { getCachedJson, invalidateCachePrefix, setCachedJson } from "../cache/redisCache";
import { BadRequestError, DomainRuleError, NotFoundError } from "../errors/AppError";
import {
  FixtureModel,
  TournamentGroupModel,
  TournamentModel,
  TournamentTeamModel,
  VenueModel,
} from "../models/tournament.models";
import { TeamPlayerModel } from "../models/team-player.models";
import {
  DeliveryModel,
  MatchEventModel,
  MatchInningsModel,
  MatchModel,
  ScorecardModel,
} from "../models/match-scoring.models";
import type { AppSessionUser } from "../auth/auth";
import { isLeagueAdminRole, requireTeamScope, requireTournamentScope } from "../auth/rbac";
import { getActiveLeague } from "./league.service";
import { recordAuditLog } from "./audit.service";
import type {
  createMatchSchema,
  createTournamentSchema,
  enrollTournamentTeamsSchema,
  generateFixturesSchema,
  playingXiSchema,
  tossSchema,
} from "@/lib/validators/tournament-scoring.validators";

export async function listPublicTournaments(params?: { status?: string; season?: string }) {
  const cacheKey = `public:tournaments:${params?.status ?? ""}:${params?.season ?? ""}`;
  const cached = await getCachedJson<unknown[]>(cacheKey);
  if (cached) return cached;

  await connectDB();
  const league = await getActiveLeague();
  const filter: Record<string, unknown> = { leagueId: league._id, isDeleted: false };
  if (params?.status) filter.status = params.status;
  if (params?.season) filter.season = params.season;

  const list = await TournamentModel.find(filter).sort({ startDate: -1 }).lean();
  await setCachedJson(cacheKey, list, 30);
  return list;
}

export async function getTournamentStandings(tournamentId: string) {
  await connectDB();
  const tournament = await TournamentModel.findOne({ _id: tournamentId, isDeleted: false }).lean();
  if (!tournament) throw new NotFoundError("Tournament not found");

  const [groups, rows] = await Promise.all([
    TournamentGroupModel.find({ tournamentId }).sort({ order: 1 }).lean(),
    TournamentTeamModel.find({ tournamentId })
      .populate("teamId", "name shortName logoUrl primaryColor")
      .sort({ points: -1, won: -1, nrr: -1 })
      .lean(),
  ]);

  return { tournament, groups, standings: rows };
}

export async function createTournament(
  actor: AppSessionUser,
  input: z.infer<typeof createTournamentSchema>
) {
  await connectDB();
  if (input.endDate < input.startDate) {
    throw new BadRequestError("endDate must be on or after startDate");
  }
  const tournament = await TournamentModel.create({
    leagueId: actor.leagueId,
    ...input,
    status: "UPCOMING",
    createdBy: actor.id,
  });

  await recordAuditLog({
    leagueId: actor.leagueId,
    actorUserId: actor.id,
    actorName: actor.name,
    actorRole: actor.role,
    action: "tournament.created",
    entityType: "Tournament",
    entityId: tournament._id,
    entityLabel: tournament.name,
  });

  await invalidateCachePrefix("public:tournaments");
  return tournament.toObject();
}

export async function enrollTournamentTeams(
  actor: AppSessionUser,
  tournamentId: string,
  input: z.infer<typeof enrollTournamentTeamsSchema>
) {
  requireTournamentScope(actor, tournamentId);

  return withTransaction(async (session) => {
    const tournament = await TournamentModel.findOne({
      _id: tournamentId,
      leagueId: actor.leagueId,
      isDeleted: false,
    }).session(session);
    if (!tournament) throw new NotFoundError("Tournament not found");

    const groupCache = new Map<string, string>();
    let order = 1;
    for (const item of input.teams) {
      const gName = item.groupName?.trim();
      let groupId: string | null = null;
      if (gName) {
        if (!groupCache.has(gName)) {
          const g = await TournamentGroupModel.findOneAndUpdate(
            { tournamentId: tournament._id, name: gName },
            {
              $setOnInsert: {
                leagueId: actor.leagueId,
                tournamentId: tournament._id,
                name: gName,
                order: order++,
              },
            },
            { upsert: true, new: true, session }
          );
          groupCache.set(gName, String(g._id));
        }
        groupId = groupCache.get(gName) ?? null;
      }

      await TournamentTeamModel.findOneAndUpdate(
        { tournamentId: tournament._id, teamId: item.teamId },
        {
          $set: {
            leagueId: actor.leagueId,
            tournamentId: tournament._id,
            teamId: item.teamId,
            groupId,
            seed: item.seed ?? null,
          },
        },
        { upsert: true, new: true, session }
      );
    }

    return TournamentTeamModel.find({ tournamentId: tournament._id })
      .populate("teamId", "name shortName")
      .session(session)
      .lean();
  });
}

function buildRoundRobinPairs(
  teamIds: string[],
  doubleRoundRobin: boolean
): Array<[string, string]> {
  const list = [...teamIds];
  if (list.length % 2 === 1) list.push("BYE");
  const n = list.length;
  const rounds = n - 1;
  const pairs: Array<[string, string]> = [];

  for (let r = 0; r < rounds; r++) {
    for (let i = 0; i < n / 2; i++) {
      const home = list[i];
      const away = list[n - 1 - i];
      if (home && away && home !== "BYE" && away !== "BYE") {
        pairs.push(r % 2 === 0 ? [home, away] : [away, home]);
      }
    }
    const last = list.pop();
    if (last) list.splice(1, 0, last);
  }

  if (doubleRoundRobin) {
    const reverse = pairs.map(([a, b]) => [b, a] as [string, string]);
    pairs.push(...reverse);
  }
  return pairs;
}

export async function generateTournamentFixtures(
  actor: AppSessionUser,
  tournamentId: string,
  input: z.infer<typeof generateFixturesSchema>
) {
  requireTournamentScope(actor, tournamentId);

  return withTransaction(async (session) => {
    const tournament = await TournamentModel.findOne({
      _id: tournamentId,
      leagueId: actor.leagueId,
      isDeleted: false,
    }).session(session);
    if (!tournament) throw new NotFoundError("Tournament not found");

    const enrolled = await TournamentTeamModel.find({ tournamentId: tournament._id })
      .session(session)
      .lean();
    if (enrolled.length < 2) {
      throw new DomainRuleError("Enroll at least 2 teams before generating fixtures");
    }

    const existingCount = await FixtureModel.countDocuments({
      tournamentId: tournament._id,
    }).session(session);
    let nextNum = existingCount + 1;
    let currentTime = input.startDate.getTime();
    const intervalMs = input.matchIntervalHours * 3600 * 1000;

    const toCreate: Array<Record<string, unknown>> = [];

    if (tournament.format === "GROUP_KNOCKOUT") {
      const byGroup = new Map<string, string[]>();
      for (const row of enrolled) {
        const key = row.groupId ? String(row.groupId) : "unassigned";
        byGroup.set(key, [...(byGroup.get(key) ?? []), String(row.teamId)]);
      }
      for (const [gKey, teamList] of byGroup.entries()) {
        const pairs = buildRoundRobinPairs(teamList, input.doubleRoundRobin);
        for (const [home, away] of pairs) {
          toCreate.push({
            leagueId: actor.leagueId,
            tournamentId: tournament._id,
            groupId: gKey === "unassigned" ? null : gKey,
            fixtureNumber: nextNum++,
            stage: "GROUP",
            homeTeamId: home,
            awayTeamId: away,
            venueId: input.defaultVenueId,
            scheduledAt: new Date(currentTime),
            status: "SCHEDULED",
          });
          currentTime += intervalMs;
        }
      }
      if (input.includeKnockouts) {
        toCreate.push(
          {
            leagueId: actor.leagueId,
            tournamentId: tournament._id,
            fixtureNumber: nextNum++,
            stage: "SEMI_FINAL",
            homePlaceholder: "Group A #1",
            awayPlaceholder: "Group B #2",
            venueId: input.defaultVenueId,
            scheduledAt: new Date(currentTime),
            status: "TBA",
          },
          {
            leagueId: actor.leagueId,
            tournamentId: tournament._id,
            fixtureNumber: nextNum++,
            stage: "SEMI_FINAL",
            homePlaceholder: "Group B #1",
            awayPlaceholder: "Group A #2",
            venueId: input.defaultVenueId,
            scheduledAt: new Date(currentTime + intervalMs),
            status: "TBA",
          },
          {
            leagueId: actor.leagueId,
            tournamentId: tournament._id,
            fixtureNumber: nextNum++,
            stage: "FINAL",
            homePlaceholder: "SF1 Winner",
            awayPlaceholder: "SF2 Winner",
            venueId: input.defaultVenueId,
            scheduledAt: new Date(currentTime + intervalMs * 2),
            status: "TBA",
          }
        );
      }
    } else if (tournament.format === "SINGLE_ELIMINATION") {
      const teamIds = enrolled.map((e) => String(e.teamId));
      for (let i = 0; i + 1 < teamIds.length; i += 2) {
        toCreate.push({
          leagueId: actor.leagueId,
          tournamentId: tournament._id,
          fixtureNumber: nextNum++,
          stage: teamIds.length <= 4 ? "SEMI_FINAL" : "QUARTER_FINAL",
          homeTeamId: teamIds[i],
          awayTeamId: teamIds[i + 1],
          venueId: input.defaultVenueId,
          scheduledAt: new Date(currentTime),
          status: "SCHEDULED",
        });
        currentTime += intervalMs;
      }
    } else {
      const pairs = buildRoundRobinPairs(
        enrolled.map((e) => String(e.teamId)),
        input.doubleRoundRobin
      );
      for (const [home, away] of pairs) {
        toCreate.push({
          leagueId: actor.leagueId,
          tournamentId: tournament._id,
          fixtureNumber: nextNum++,
          stage: "LEAGUE",
          homeTeamId: home,
          awayTeamId: away,
          venueId: input.defaultVenueId,
          scheduledAt: new Date(currentTime),
          status: "SCHEDULED",
        });
        currentTime += intervalMs;
      }
    }

    const created = await FixtureModel.insertMany(toCreate, { session });

    // Auto-create Match documents for all concrete SCHEDULED fixtures
    let nextMatchNum =
      (await MatchModel.countDocuments({ tournamentId: tournament._id }).session(session)) + 1;
    for (const fx of created) {
      if (fx.homeTeamId && fx.awayTeamId) {
        const [match] = await MatchModel.create(
          [
            {
              leagueId: actor.leagueId,
              tournamentId: tournament._id,
              fixtureId: fx._id,
              matchNumber: nextMatchNum++,
              stage: fx.stage,
              teamAId: fx.homeTeamId,
              teamBId: fx.awayTeamId,
              venueId: fx.venueId ?? input.defaultVenueId,
              scheduledAt: fx.scheduledAt,
              oversPerInnings: tournament.oversPerInnings,
              ballsPerOver: tournament.ballsPerOver,
              status: "SCHEDULED",
            },
          ],
          { session }
        );
        if (match) {
          fx.matchId = match._id;
          fx.status = "LINKED";
          await fx.save({ session });
        }
      }
    }

    await invalidateCachePrefix("public:matches");
    return FixtureModel.find({ tournamentId: tournament._id })
      .populate("homeTeamId awayTeamId", "name shortName primaryColor")
      .populate("venueId", "name city")
      .sort({ fixtureNumber: 1 })
      .session(session)
      .lean();
  });
}

export async function createMatch(actor: AppSessionUser, input: z.infer<typeof createMatchSchema>) {
  requireTournamentScope(actor, input.tournamentId);
  await connectDB();

  const [tournament, venue] = await Promise.all([
    TournamentModel.findOne({
      _id: input.tournamentId,
      leagueId: actor.leagueId,
      isDeleted: false,
    }),
    VenueModel.findOne({ _id: input.venueId, leagueId: actor.leagueId, isDeleted: false }),
  ]);
  if (!tournament) throw new NotFoundError("Tournament not found");
  if (!venue) throw new NotFoundError("Venue not found");

  const matchNumber =
    input.matchNumber ??
    (await MatchModel.countDocuments({ tournamentId: tournament._id, isDeleted: false })) + 1;

  const match = await MatchModel.create({
    leagueId: actor.leagueId,
    ...input,
    matchNumber,
    status: "SCHEDULED",
  });

  await invalidateCachePrefix("public:matches");
  return match.toObject();
}

export async function listPublicMatches(params: {
  status?: string;
  tournamentId?: string;
  teamId?: string;
  limit?: number;
}) {
  const limit = Math.min(
    100,
    Math.max(1, Number.isFinite(params.limit) ? Number(params.limit) : 40)
  );
  const cacheKey = `public:matches:${params.status ?? ""}:${params.tournamentId ?? ""}:${params.teamId ?? ""}:${limit}`;
  const cached = await getCachedJson<unknown[]>(cacheKey);
  if (cached) return cached;

  await connectDB();
  const league = await getActiveLeague();
  const filter: Record<string, unknown> = {
    leagueId: league._id,
    isDeleted: false,
    status: { $ne: "DRAFT" },
  };
  if (params.status) filter.status = params.status;
  if (params.tournamentId) filter.tournamentId = params.tournamentId;
  if (params.teamId) {
    filter.$or = [{ teamAId: params.teamId }, { teamBId: params.teamId }];
  }

  const matches = await MatchModel.find(filter)
    .populate("tournamentId", "name season format")
    .populate("teamAId teamBId winnerTeamId", "name shortName logoUrl primaryColor")
    .populate("venueId", "name city")
    .sort({ scheduledAt: 1 })
    .limit(limit)
    .lean();

  const matchIds = matches.map((m) => m._id);
  const inningsList = await MatchInningsModel.find({ matchId: { $in: matchIds } })
    .select("matchId inningsNumber battingTeamId runs wickets oversText status target")
    .lean();

  const enriched = matches.map((m) => ({
    ...m,
    innings: inningsList.filter((i) => String(i.matchId) === String(m._id)),
  }));

  await setCachedJson(cacheKey, enriched, 10);
  return enriched;
}

export async function getPublicMatchCenter(matchId: string) {
  await connectDB();
  const match = await MatchModel.findOne({
    _id: matchId,
    isDeleted: false,
    status: { $ne: "DRAFT" },
  })
    .populate("tournamentId", "name season oversPerInnings ballsPerOver")
    .populate(
      "teamAId teamBId tossWinnerTeamId winnerTeamId",
      "name shortName logoUrl primaryColor"
    )
    .populate("venueId", "name city pitchType")
    .populate(
      "playingXI.teamA.playerId playingXI.teamB.playerId",
      "fullName displayName playingRole"
    )
    .populate("playerOfTheMatchId", "fullName playingRole photoUrl")
    .lean();

  if (!match) throw new NotFoundError("Match not found");

  const [innings, scorecards, deliveries, events] = await Promise.all([
    MatchInningsModel.find({ matchId: match._id }).sort({ inningsNumber: 1 }).lean(),
    ScorecardModel.find({ matchId: match._id }).sort({ inningsNumber: 1 }).lean(),
    DeliveryModel.find({ matchId: match._id, isVoided: false })
      .sort({ sequenceNumber: -1 })
      .limit(120)
      .lean(),
    MatchEventModel.find({ matchId: match._id }).sort({ eventSequence: -1 }).limit(40).lean(),
  ]);

  return { match, innings, scorecards, recentDeliveries: deliveries, recentEvents: events };
}

export async function updatePlayingXI(
  actor: AppSessionUser,
  matchId: string,
  input: z.infer<typeof playingXiSchema>
) {
  await connectDB();
  const match = await MatchModel.findOne({
    _id: matchId,
    leagueId: actor.leagueId,
    isDeleted: false,
  });
  if (!match) throw new NotFoundError("Match not found");

  const sideTeamId = input.teamSide === "teamA" ? String(match.teamAId) : String(match.teamBId);
  if (actor.role === "TEAM_MANAGER") {
    requireTeamScope(actor, sideTeamId);
    if (match.status === "PLAYING_XI_LOCKED" || match.status === "LIVE") {
      throw new DomainRuleError("Playing XI is already locked");
    }
  } else if (actor.role === "TOURNAMENT_MANAGER") {
    requireTournamentScope(actor, String(match.tournamentId));
  } else if (!isLeagueAdminRole(actor.role) && actor.role !== "SCORER") {
    throw new DomainRuleError("Unauthorized to edit Playing XI");
  }

  const playerIds = input.players.map((p) => p.playerId);
  if (new Set(playerIds).size !== playerIds.length) {
    throw new BadRequestError("Duplicate players in Playing XI");
  }

  const activeTeamRoster = await TeamPlayerModel.find({
    teamId: sideTeamId,
    status: "ACTIVE",
  }).lean();
  if (activeTeamRoster.length > 0) {
    const rosterSet = new Set(activeTeamRoster.map((r) => String(r.playerId)));
    const invalid = playerIds.filter((id) => !rosterSet.has(id));
    if (invalid.length > 0) {
      throw new DomainRuleError("All Playing XI members must belong to the team's active squad");
    }
  }

  match.playingXI[input.teamSide] = input.players.map((p) => ({
    playerId: p.playerId as unknown as (typeof match.playingXI.teamA)[number]["playerId"],
    battingOrder: p.battingOrder,
    isCaptain: p.isCaptain,
    isWicketKeeper: p.isWicketKeeper,
    isSubstitute: p.isSubstitute,
  }));

  if (input.lock && match.playingXI.teamA.length >= 2 && match.playingXI.teamB.length >= 2) {
    match.status = "PLAYING_XI_LOCKED";
  }
  match.revision += 1;
  await match.save();
  await invalidateCachePrefix("public:matches");

  return match.toObject();
}

export async function recordToss(
  actor: AppSessionUser,
  matchId: string,
  input: z.infer<typeof tossSchema>
) {
  await connectDB();
  const match = await MatchModel.findOne({
    _id: matchId,
    leagueId: actor.leagueId,
    isDeleted: false,
  });
  if (!match) throw new NotFoundError("Match not found");

  if (![String(match.teamAId), String(match.teamBId)].includes(input.tossWinnerTeamId)) {
    throw new BadRequestError("tossWinnerTeamId must be one of the competing teams");
  }

  match.tossWinnerTeamId = input.tossWinnerTeamId as unknown as typeof match.tossWinnerTeamId;
  match.tossDecision = input.tossDecision;
  if (match.status === "SCHEDULED") {
    match.status = "TOSS_COMPLETED";
  }
  match.revision += 1;
  await match.save();
  await invalidateCachePrefix("public:matches");

  return match.toObject();
}
