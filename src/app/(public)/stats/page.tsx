import Link from "next/link";
import { BarChart3, Flame, Medal, ShieldCheck, Zap } from "lucide-react";
import { PublicNavbar } from "@/components/shared/public-navbar";
import { BentoSpotlight } from "@/components/ui/bento-spotlight";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/shared/empty-state";
import {
  getPublicPlayerLeaderboard,
  getPublicTeamStatistics,
} from "@/server/services/statistics.service";
import { listPublicTournaments } from "@/server/services/tournament.service";

export const dynamic = "force-dynamic";

interface PlayerStatRow {
  _id: string;
  matches: number;
  inningsBatted: number;
  runs: number;
  ballsFaced: number;
  highestScore: number;
  highestScoreNotOut: boolean;
  fours: number;
  sixes: number;
  fifties: number;
  hundreds: number;
  strikeRate: number;
  inningsBowled: number;
  wickets: number;
  runsConceded: number;
  economy: number;
  playerId?: {
    _id: string;
    fullName: string;
    playingRole: string;
    nationality: string;
  } | null;
}

interface TeamStatRow {
  _id: string;
  matchesPlayed: number;
  wins: number;
  losses: number;
  ties: number;
  noResults: number;
  winPercentage: number;
  highestTotal: number;
  teamId?: {
    _id: string;
    name: string;
    shortName: string;
    primaryColor?: string;
  } | null;
}

interface TournamentOption {
  _id: string;
  name: string;
  season: string;
}

export default async function PublicStatsPage({
  searchParams,
}: {
  searchParams: Promise<{ tournamentId?: string }>;
}) {
  const { tournamentId } = await searchParams;
  const activeTournamentId = tournamentId || undefined;

  let tournaments: TournamentOption[] = [];
  let topRuns: PlayerStatRow[] = [];
  let topWickets: PlayerStatRow[] = [];
  let topStrikeRate: PlayerStatRow[] = [];
  let topEconomy: PlayerStatRow[] = [];
  let teamStats: TeamStatRow[] = [];

  try {
    const [tList, runs, wickets, sr, econ, teams] = await Promise.all([
      listPublicTournaments(),
      getPublicPlayerLeaderboard({ tournamentId: activeTournamentId, sortBy: "runs", limit: 15 }),
      getPublicPlayerLeaderboard({
        tournamentId: activeTournamentId,
        sortBy: "wickets",
        limit: 15,
      }),
      getPublicPlayerLeaderboard({
        tournamentId: activeTournamentId,
        sortBy: "strikeRate",
        limit: 10,
      }),
      getPublicPlayerLeaderboard({
        tournamentId: activeTournamentId,
        sortBy: "economy",
        limit: 10,
      }),
      getPublicTeamStatistics(activeTournamentId),
    ]);
    tournaments = tList as unknown as TournamentOption[];
    topRuns = runs as unknown as PlayerStatRow[];
    topWickets = wickets as unknown as PlayerStatRow[];
    topStrikeRate = (sr as unknown as PlayerStatRow[]).filter((p) => p.ballsFaced >= 10);
    topEconomy = (econ as unknown as PlayerStatRow[]).filter((p) => p.inningsBowled >= 1);
    teamStats = teams as unknown as TeamStatRow[];
  } catch {
    tournaments = [];
  }

  const hasAnyStats = topRuns.length > 0 || topWickets.length > 0 || teamStats.length > 0;

  return (
    <div className="min-h-screen bg-[#060911]">
      <PublicNavbar />
      <main className="mx-auto max-w-7xl space-y-8 px-4 py-10 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-3xl font-bold text-white">
              League Statistics & Leaderboards
            </h1>
            <p className="text-sm text-slate-400">
              Verified batting, bowling, and franchise team performance metrics updated
              automatically on match completion.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/stats"
              className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                !activeTournamentId
                  ? "border-emerald-500/60 bg-emerald-500/15 text-emerald-300"
                  : "border-slate-800 bg-slate-900/70 text-slate-400 hover:text-white"
              }`}
            >
              All-Time
            </Link>
            {tournaments.map((t) => {
              const tid = String(t._id);
              const selected = activeTournamentId === tid;
              return (
                <Link
                  key={tid}
                  href={`/stats?tournamentId=${tid}`}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                    selected
                      ? "border-emerald-500/60 bg-emerald-500/15 text-emerald-300"
                      : "border-slate-800 bg-slate-900/70 text-slate-400 hover:text-white"
                  }`}
                >
                  {t.name} ({t.season})
                </Link>
              );
            })}
          </div>
        </div>

        {!hasAnyStats ? (
          <EmptyState
            icon={BarChart3}
            title="No statistics recorded yet"
            description="Leaderboards populate once at least one match is completed."
          />
        ) : (
          <>
            <div className="grid gap-6 lg:grid-cols-2">
              {/* Orange Cap / Top Run Scorers */}
              <BentoSpotlight>
                <div className="mb-4 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Flame className="h-5 w-5 text-amber-400" />
                    <h2 className="font-display text-lg font-bold text-white">Most Runs</h2>
                  </div>
                  <Badge variant="gold">Batting Leaderboard</Badge>
                </div>

                {topRuns.length === 0 ? (
                  <p className="text-xs text-slate-400">No batting records yet.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs sm:text-sm">
                      <thead className="border-b border-slate-800 text-[11px] text-slate-400 uppercase">
                        <tr>
                          <th className="py-2 pr-2">#</th>
                          <th className="py-2 pr-3">Player</th>
                          <th className="px-2 py-2 text-right">Mat</th>
                          <th className="px-2 py-2 text-right">Runs</th>
                          <th className="px-2 py-2 text-right">HS</th>
                          <th className="px-2 py-2 text-right">4s/6s</th>
                          <th className="py-2 pl-2 text-right">SR</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/60">
                        {topRuns.map((row, idx) => (
                          <tr key={String(row._id)}>
                            <td className="py-2 pr-2 text-slate-400 tabular-nums">{idx + 1}</td>
                            <td className="py-2 pr-3">
                              {row.playerId ? (
                                <Link
                                  href={`/players/${String(row.playerId._id)}`}
                                  className="font-semibold text-white hover:text-emerald-300"
                                >
                                  {row.playerId.fullName}
                                </Link>
                              ) : (
                                "Unknown"
                              )}
                            </td>
                            <td className="px-2 py-2 text-right text-slate-300 tabular-nums">
                              {row.matches}
                            </td>
                            <td className="px-2 py-2 text-right font-bold text-amber-300 tabular-nums">
                              {row.runs}
                            </td>
                            <td className="px-2 py-2 text-right text-slate-300 tabular-nums">
                              {row.highestScore}
                              {row.highestScoreNotOut ? "*" : ""}
                            </td>
                            <td className="px-2 py-2 text-right text-slate-400 tabular-nums">
                              {row.fours}/{row.sixes}
                            </td>
                            <td className="py-2 pl-2 text-right text-slate-200 tabular-nums">
                              {row.strikeRate.toFixed(1)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </BentoSpotlight>

              {/* Purple Cap / Most Wickets */}
              <BentoSpotlight>
                <div className="mb-4 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Medal className="h-5 w-5 text-cyan-400" />
                    <h2 className="font-display text-lg font-bold text-white">Most Wickets</h2>
                  </div>
                  <Badge variant="cyan">Bowling Leaderboard</Badge>
                </div>

                {topWickets.length === 0 ? (
                  <p className="text-xs text-slate-400">No bowling records yet.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs sm:text-sm">
                      <thead className="border-b border-slate-800 text-[11px] text-slate-400 uppercase">
                        <tr>
                          <th className="py-2 pr-2">#</th>
                          <th className="py-2 pr-3">Player</th>
                          <th className="px-2 py-2 text-right">Inn</th>
                          <th className="px-2 py-2 text-right">Wkts</th>
                          <th className="px-2 py-2 text-right">Runs</th>
                          <th className="py-2 pl-2 text-right">Econ</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/60">
                        {topWickets.map((row, idx) => (
                          <tr key={String(row._id)}>
                            <td className="py-2 pr-2 text-slate-400 tabular-nums">{idx + 1}</td>
                            <td className="py-2 pr-3">
                              {row.playerId ? (
                                <Link
                                  href={`/players/${String(row.playerId._id)}`}
                                  className="font-semibold text-white hover:text-emerald-300"
                                >
                                  {row.playerId.fullName}
                                </Link>
                              ) : (
                                "Unknown"
                              )}
                            </td>
                            <td className="px-2 py-2 text-right text-slate-300 tabular-nums">
                              {row.inningsBowled}
                            </td>
                            <td className="px-2 py-2 text-right font-bold text-cyan-300 tabular-nums">
                              {row.wickets}
                            </td>
                            <td className="px-2 py-2 text-right text-slate-300 tabular-nums">
                              {row.runsConceded}
                            </td>
                            <td className="py-2 pl-2 text-right text-slate-200 tabular-nums">
                              {row.economy.toFixed(2)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </BentoSpotlight>
            </div>

            {/* Best Strike Rate & Best Economy */}
            <div className="grid gap-6 lg:grid-cols-2">
              <BentoSpotlight>
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="font-display flex items-center gap-2 text-base font-bold text-white">
                    <Zap className="h-4 w-4 text-emerald-400" /> Best Strike Rate (min 10 balls)
                  </h2>
                </div>
                {topStrikeRate.length === 0 ? (
                  <p className="text-xs text-slate-400">Not enough batting deliveries yet.</p>
                ) : (
                  <div className="space-y-2 text-xs">
                    {topStrikeRate.map((row, idx) => (
                      <div
                        key={String(row._id)}
                        className="flex items-center justify-between border-b border-slate-800/60 pb-2"
                      >
                        <span className="font-medium text-white">
                          {idx + 1}. {row.playerId?.fullName ?? "Unknown"}
                        </span>
                        <span className="font-bold text-emerald-300 tabular-nums">
                          {row.strikeRate.toFixed(1)} ({row.runs} off {row.ballsFaced})
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </BentoSpotlight>

              <BentoSpotlight>
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="font-display flex items-center gap-2 text-base font-bold text-white">
                    <ShieldCheck className="h-4 w-4 text-emerald-400" /> Best Economy
                  </h2>
                </div>
                {topEconomy.length === 0 ? (
                  <p className="text-xs text-slate-400">Not enough bowling spells yet.</p>
                ) : (
                  <div className="space-y-2 text-xs">
                    {topEconomy.map((row, idx) => (
                      <div
                        key={String(row._id)}
                        className="flex items-center justify-between border-b border-slate-800/60 pb-2"
                      >
                        <span className="font-medium text-white">
                          {idx + 1}. {row.playerId?.fullName ?? "Unknown"}
                        </span>
                        <span className="font-bold text-cyan-300 tabular-nums">
                          {row.economy.toFixed(2)} ({row.wickets} wkts)
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </BentoSpotlight>
            </div>

            {/* Franchise Team Statistics */}
            <BentoSpotlight>
              <div className="mb-4 flex items-center justify-between">
                <h2 className="font-display text-lg font-bold text-white">
                  Franchise Team Records
                </h2>
              </div>
              {teamStats.length === 0 ? (
                <p className="text-xs text-slate-400">No completed team records yet.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs sm:text-sm">
                    <thead className="border-b border-slate-800 text-[11px] text-slate-400 uppercase">
                      <tr>
                        <th className="py-2 pr-4">Team</th>
                        <th className="px-2 py-2 text-right">Matches</th>
                        <th className="px-2 py-2 text-right">Wins</th>
                        <th className="px-2 py-2 text-right">Losses</th>
                        <th className="px-2 py-2 text-right">Ties/NR</th>
                        <th className="px-2 py-2 text-right">Win %</th>
                        <th className="py-2 pl-2 text-right">Highest Score</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60">
                      {teamStats.map((t) => (
                        <tr key={String(t._id)}>
                          <td className="py-2.5 pr-4">
                            {t.teamId ? (
                              <Link
                                href={`/teams/${String(t.teamId._id)}`}
                                className="flex items-center gap-2 font-semibold text-white hover:text-emerald-300"
                              >
                                <span
                                  className="inline-flex h-6 w-6 items-center justify-center rounded-md border text-[10px] font-bold"
                                  style={{
                                    borderColor: t.teamId.primaryColor ?? "#10B981",
                                    backgroundColor: `${t.teamId.primaryColor ?? "#10B981"}20`,
                                  }}
                                >
                                  {t.teamId.shortName}
                                </span>
                                <span>{t.teamId.name}</span>
                              </Link>
                            ) : (
                              "Team"
                            )}
                          </td>
                          <td className="px-2 py-2.5 text-right text-slate-200 tabular-nums">
                            {t.matchesPlayed}
                          </td>
                          <td className="px-2 py-2.5 text-right font-bold text-emerald-400 tabular-nums">
                            {t.wins}
                          </td>
                          <td className="px-2 py-2.5 text-right text-rose-400 tabular-nums">
                            {t.losses}
                          </td>
                          <td className="px-2 py-2.5 text-right text-slate-300 tabular-nums">
                            {t.ties + t.noResults}
                          </td>
                          <td className="px-2 py-2.5 text-right text-amber-300 tabular-nums">
                            {t.winPercentage.toFixed(1)}%
                          </td>
                          <td className="py-2.5 pl-2 text-right text-slate-200 tabular-nums">
                            {t.highestTotal}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </BentoSpotlight>
          </>
        )}
      </main>
    </div>
  );
}
