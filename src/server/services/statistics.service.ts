import "server-only";
import type { ClientSession } from "mongoose";
import { connectDB } from "../db/mongoose";
import { TournamentModel, TournamentTeamModel } from "../models/tournament.models";
import { MatchInningsModel, MatchModel, ScorecardModel } from "../models/match-scoring.models";
import { PlayerStatisticsModel, TeamStatisticsModel } from "../models/statistics.models";
import { getActiveLeague } from "./league.service";

export async function updateStandingsAndStatsForMatch(matchId: string, session?: ClientSession) {
  const match = await MatchModel.findById(matchId).session(session ?? null);
  if (!match) return;

  const tournament = await TournamentModel.findById(match.tournamentId).session(session ?? null);
  if (!tournament) return;

  const inningsList = await MatchInningsModel.find({
    matchId: match._id,
    isSuperOver: false,
  }).session(session ?? null);

  const points = tournament.pointsConfig ?? {
    win: 2,
    tie: 1,
    noResult: 1,
    loss: 0,
    superOverOnTie: true,
  };

  const ballsPerInningsLimit = match.oversPerInnings * match.ballsPerOver;
  const sideIds = [String(match.teamAId), String(match.teamBId)];

  for (const teamId of sideIds) {
    const tTeam = await TournamentTeamModel.findOne({
      tournamentId: tournament._id,
      teamId,
    }).session(session ?? null);

    if (tTeam) {
      tTeam.played += 1;
      if (match.status === "NO_RESULT" || match.status === "ABANDONED") {
        tTeam.noResult += 1;
        tTeam.points += points.noResult;
      } else if (match.status === "TIED") {
        tTeam.tied += 1;
        tTeam.points += points.tie;
      } else if (match.winnerTeamId && String(match.winnerTeamId) === teamId) {
        tTeam.won += 1;
        tTeam.points += points.win;
      } else {
        tTeam.lost += 1;
        tTeam.points += points.loss;
      }

      // Cricket Law NRR: if a team is bowled out early, overs faced counts as full allotted overs
      if (match.status === "COMPLETED" || match.status === "TIED") {
        const batInn = inningsList.find((i) => String(i.battingTeamId) === teamId);
        const bowlInn = inningsList.find((i) => String(i.bowlingTeamId) === teamId);
        if (batInn) {
          tTeam.runsFor += batInn.runs;
          tTeam.ballsFacedFor += batInn.allOut ? ballsPerInningsLimit : batInn.legalBalls;
        }
        if (bowlInn) {
          tTeam.runsAgainst += bowlInn.runs;
          tTeam.ballsBowledAgainst += bowlInn.allOut ? ballsPerInningsLimit : bowlInn.legalBalls;
        }
        const oversFor = tTeam.ballsFacedFor / match.ballsPerOver;
        const oversAgainst = tTeam.ballsBowledAgainst / match.ballsPerOver;
        const rrFor = oversFor > 0 ? tTeam.runsFor / oversFor : 0;
        const rrAgainst = oversAgainst > 0 ? tTeam.runsAgainst / oversAgainst : 0;
        tTeam.nrr = Number((rrFor - rrAgainst).toFixed(3));
      }

      await tTeam.save({ session: session ?? undefined });
    }

    // Update TeamStatistics (tournament + all-time)
    const batInn = inningsList.find((i) => String(i.battingTeamId) === teamId);
    for (const scopeTournamentId of [tournament._id, null]) {
      const tStat =
        (await TeamStatisticsModel.findOne({
          leagueId: match.leagueId,
          teamId,
          tournamentId: scopeTournamentId,
        }).session(session ?? null)) ??
        new TeamStatisticsModel({
          leagueId: match.leagueId,
          teamId,
          tournamentId: scopeTournamentId,
        });

      tStat.matchesPlayed += 1;
      if (match.status === "NO_RESULT" || match.status === "ABANDONED") tStat.noResults += 1;
      else if (match.status === "TIED") tStat.ties += 1;
      else if (match.winnerTeamId && String(match.winnerTeamId) === teamId) tStat.wins += 1;
      else tStat.losses += 1;

      tStat.winPercentage =
        tStat.matchesPlayed > 0 ? Number(((tStat.wins * 100) / tStat.matchesPlayed).toFixed(2)) : 0;
      if (batInn) {
        tStat.highestTotal = Math.max(tStat.highestTotal, batInn.runs);
        if (batInn.allOut || batInn.legalBalls === ballsPerInningsLimit) {
          tStat.lowestTotal =
            tStat.lowestTotal === null || tStat.lowestTotal === undefined
              ? batInn.runs
              : Math.min(tStat.lowestTotal, batInn.runs);
        }
      }
      await tStat.save({ session: session ?? undefined });
    }
  }

  // Update PlayerStatistics from Scorecards
  const scorecards = await ScorecardModel.find({ matchId: match._id }).session(session ?? null);
  const participants = new Set<string>();

  for (const sc of scorecards) {
    for (const b of sc.battingRows) {
      const pid = String(b.playerId);
      participants.add(pid);
      for (const scopeTid of [tournament._id, null]) {
        const pStat =
          (await PlayerStatisticsModel.findOne({
            leagueId: match.leagueId,
            playerId: pid,
            tournamentId: scopeTid,
          }).session(session ?? null)) ??
          new PlayerStatisticsModel({
            leagueId: match.leagueId,
            playerId: pid,
            tournamentId: scopeTid,
            season: scopeTid ? tournament.season : null,
          });

        pStat.inningsBatted += 1;
        pStat.runs += b.runs;
        pStat.ballsFaced += b.balls;
        pStat.fours += b.fours;
        pStat.sixes += b.sixes;
        if (b.status !== "OUT") pStat.notOuts += 1;
        if (b.runs >= 100) pStat.hundreds += 1;
        else if (b.runs >= 50) pStat.fifties += 1;
        if (b.runs > pStat.highestScore) {
          pStat.highestScore = b.runs;
          pStat.highestScoreNotOut = b.status !== "OUT";
        }
        const dismissals = Math.max(0, pStat.inningsBatted - pStat.notOuts);
        pStat.battingAverage =
          dismissals > 0 ? Number((pStat.runs / dismissals).toFixed(2)) : pStat.runs;
        pStat.strikeRate =
          pStat.ballsFaced > 0 ? Number(((pStat.runs * 100) / pStat.ballsFaced).toFixed(2)) : 0;
        await pStat.save({ session: session ?? undefined });
      }
    }

    for (const bw of sc.bowlingRows) {
      const pid = String(bw.playerId);
      participants.add(pid);
      for (const scopeTid of [tournament._id, null]) {
        const pStat =
          (await PlayerStatisticsModel.findOne({
            leagueId: match.leagueId,
            playerId: pid,
            tournamentId: scopeTid,
          }).session(session ?? null)) ??
          new PlayerStatisticsModel({
            leagueId: match.leagueId,
            playerId: pid,
            tournamentId: scopeTid,
            season: scopeTid ? tournament.season : null,
          });

        pStat.inningsBowled += 1;
        pStat.legalBallsBowled += bw.legalBalls;
        pStat.maidens += bw.maidens;
        pStat.runsConceded += bw.runsConceded;
        pStat.wickets += bw.wickets;
        if (
          bw.wickets > pStat.bestBowlingWickets ||
          (bw.wickets === pStat.bestBowlingWickets &&
            (pStat.bestBowlingRuns === 0 || bw.runsConceded < pStat.bestBowlingRuns))
        ) {
          pStat.bestBowlingWickets = bw.wickets;
          pStat.bestBowlingRuns = bw.runsConceded;
        }
        pStat.bowlingAverage =
          pStat.wickets > 0 ? Number((pStat.runsConceded / pStat.wickets).toFixed(2)) : 0;
        pStat.economy =
          pStat.legalBallsBowled > 0
            ? Number(((pStat.runsConceded * 6) / pStat.legalBallsBowled).toFixed(2))
            : 0;
        await pStat.save({ session: session ?? undefined });
      }
    }
  }

  for (const pid of participants) {
    for (const scopeTid of [tournament._id, null]) {
      await PlayerStatisticsModel.updateOne(
        { leagueId: match.leagueId, playerId: pid, tournamentId: scopeTid },
        { $inc: { matches: 1 } },
        { session: session ?? undefined }
      );
    }
  }
}

export async function recomputeAllStatistics(leagueId: string, tournamentId?: string) {
  await connectDB();
  if (tournamentId) {
    await Promise.all([
      PlayerStatisticsModel.deleteMany({ leagueId, tournamentId }),
      TeamStatisticsModel.deleteMany({ leagueId, tournamentId }),
      TournamentTeamModel.updateMany(
        { tournamentId },
        {
          $set: {
            played: 0,
            won: 0,
            lost: 0,
            tied: 0,
            noResult: 0,
            points: 0,
            runsFor: 0,
            ballsFacedFor: 0,
            runsAgainst: 0,
            ballsBowledAgainst: 0,
            nrr: 0,
          },
        }
      ),
    ]);
  } else {
    await Promise.all([
      PlayerStatisticsModel.deleteMany({ leagueId }),
      TeamStatisticsModel.deleteMany({ leagueId }),
      TournamentTeamModel.updateMany(
        { leagueId },
        {
          $set: {
            played: 0,
            won: 0,
            lost: 0,
            tied: 0,
            noResult: 0,
            points: 0,
            runsFor: 0,
            ballsFacedFor: 0,
            runsAgainst: 0,
            ballsBowledAgainst: 0,
            nrr: 0,
          },
        }
      ),
    ]);
  }

  const filter: Record<string, unknown> = {
    leagueId,
    status: { $in: ["COMPLETED", "TIED", "NO_RESULT", "ABANDONED"] },
    isDeleted: false,
  };
  if (tournamentId) filter.tournamentId = tournamentId;

  const matches = await MatchModel.find(filter).sort({ scheduledAt: 1 }).lean();
  for (const m of matches) {
    await updateStandingsAndStatsForMatch(String(m._id));
  }

  return { recomputedMatches: matches.length };
}

export async function getPublicPlayerLeaderboard(params: {
  tournamentId?: string;
  sortBy?: "runs" | "wickets" | "strikeRate" | "economy";
  limit?: number;
}) {
  await connectDB();
  const league = await getActiveLeague();
  const sortField = params.sortBy ?? "runs";
  const sortObj: Record<string, 1 | -1> =
    sortField === "economy" ? { economy: 1, wickets: -1 } : { [sortField]: -1 };

  const filter: Record<string, unknown> = {
    leagueId: league._id,
    tournamentId: params.tournamentId ?? null,
  };

  return PlayerStatisticsModel.find(filter)
    .populate("playerId", "fullName photoUrl playingRole nationality")
    .sort(sortObj)
    .limit(Math.min(100, Math.max(1, params.limit ?? 25)))
    .lean();
}

export async function getPublicTeamStatistics(tournamentId?: string) {
  await connectDB();
  const league = await getActiveLeague();
  return TeamStatisticsModel.find({
    leagueId: league._id,
    tournamentId: tournamentId ?? null,
  })
    .populate("teamId", "name shortName logoUrl primaryColor")
    .sort({ wins: -1, winPercentage: -1 })
    .lean();
}
