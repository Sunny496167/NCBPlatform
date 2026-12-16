import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Calendar, MapPin, Trophy } from "lucide-react";
import { PublicNavbar } from "@/components/shared/public-navbar";
import { BentoSpotlight } from "@/components/ui/bento-spotlight";
import { Badge } from "@/components/ui/badge";
import { LivePulseBadge, StatusBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/empty-state";
import { getTournamentStandings, listPublicMatches } from "@/server/services/tournament.service";

export const dynamic = "force-dynamic";

interface StandingTeamRow {
  _id: string;
  groupId?: string | null;
  played: number;
  won: number;
  lost: number;
  tied: number;
  noResult: number;
  points: number;
  nrr: number;
  teamId?: {
    _id: string;
    name: string;
    shortName: string;
    logoUrl?: string | null;
    primaryColor?: string;
  } | null;
}

interface PublicMatchSummary {
  _id: string;
  matchNumber: number;
  stage?: string;
  status: string;
  scheduledAt: string | Date;
  resultSummary?: string | null;
  teamAId?: { _id: string; name: string; shortName: string; primaryColor?: string } | null;
  teamBId?: { _id: string; name: string; shortName: string; primaryColor?: string } | null;
  venueId?: { _id: string; name: string; city?: string } | null;
  innings?: Array<{
    inningsNumber: number;
    battingTeamId: string;
    runs: number;
    wickets: number;
    oversText: string;
  }>;
}

export default async function PublicTournamentDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  let data: Awaited<ReturnType<typeof getTournamentStandings>>;
  let matches: PublicMatchSummary[] = [];
  try {
    const [standingsData, matchRows] = await Promise.all([
      getTournamentStandings(id),
      listPublicMatches({ tournamentId: id, limit: 100 }),
    ]);
    data = standingsData;
    matches = matchRows as unknown as PublicMatchSummary[];
  } catch {
    notFound();
  }

  const tournament = data.tournament;
  const groups = data.groups;
  const standings = data.standings as unknown as StandingTeamRow[];

  const qualifiersPerTable = groups.length > 1 ? 2 : 4;
  const groupedTables: Array<{ title: string; rows: StandingTeamRow[] }> =
    groups.length > 0
      ? groups.map((g) => ({
          title: g.name,
          rows: standings.filter((s) => String(s.groupId ?? "") === String(g._id)),
        }))
      : [{ title: "League Standings", rows: standings }];

  return (
    <div className="min-h-screen bg-[#060911]">
      <PublicNavbar />
      <main className="mx-auto max-w-7xl space-y-6 px-4 py-10 sm:px-6">
        <Link
          href="/tournaments"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 transition-colors hover:text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          All Tournaments
        </Link>

        <BentoSpotlight>
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="cyan">{tournament.season}</Badge>
                <StatusBadge status={tournament.status} />
                <Badge variant="default">
                  {tournament.format.replaceAll("_", " ")} · {tournament.oversPerInnings} Overs
                </Badge>
              </div>
              <h1 className="font-display text-3xl font-bold text-white">{tournament.name}</h1>
              <p className="text-xs text-slate-400">
                {new Date(tournament.startDate).toLocaleDateString()} –{" "}
                {new Date(tournament.endDate).toLocaleDateString()} · Top {qualifiersPerTable}{" "}
                qualify
              </p>
            </div>
            <Link
              href={`/stats?tournamentId=${String(tournament._id)}`}
              className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-2 text-xs font-semibold text-amber-300 transition-colors hover:bg-amber-500/20"
            >
              Tournament Stats →
            </Link>
          </div>
        </BentoSpotlight>

        {/* Points Table */}
        <section className="space-y-4">
          <h2 className="font-display text-xl font-bold text-white">Points Table</h2>
          {standings.length === 0 ? (
            <EmptyState
              icon={Trophy}
              title="No teams enrolled yet"
              description="Standings will appear once teams are assigned to this tournament."
            />
          ) : (
            <div className="space-y-5">
              {groupedTables.map((group) => (
                <BentoSpotlight key={group.title} className="overflow-hidden">
                  <div className="mb-3 flex items-center justify-between">
                    <h3 className="font-display text-base font-bold text-white">{group.title}</h3>
                    <span className="text-xs text-slate-400">Sorted by Pts · Wins · NRR</span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs sm:text-sm">
                      <thead className="border-b border-slate-800 text-[11px] text-slate-400 uppercase">
                        <tr>
                          <th className="py-2 pr-3">#</th>
                          <th className="py-2 pr-4">Team</th>
                          <th className="px-2 py-2 text-right">P</th>
                          <th className="px-2 py-2 text-right">W</th>
                          <th className="px-2 py-2 text-right">L</th>
                          <th className="px-2 py-2 text-right">T</th>
                          <th className="px-2 py-2 text-right">NR</th>
                          <th className="px-2 py-2 text-right">Pts</th>
                          <th className="py-2 pl-2 text-right">NRR</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/70">
                        {group.rows.map((row, idx) => {
                          const team = row.teamId;
                          const isQualifier = idx < qualifiersPerTable;
                          return (
                            <tr key={String(row._id)} className="hover:bg-slate-900/50">
                              <td className="py-2.5 pr-3 text-slate-400 tabular-nums">
                                <span
                                  className={
                                    isQualifier
                                      ? "inline-flex h-5 w-5 items-center justify-center rounded-full bg-emerald-500/20 text-[11px] font-bold text-emerald-300"
                                      : "text-xs"
                                  }
                                >
                                  {idx + 1}
                                </span>
                              </td>
                              <td className="py-2.5 pr-4">
                                {team ? (
                                  <Link
                                    href={`/teams/${String(team._id)}`}
                                    className="flex items-center gap-2 font-semibold text-white hover:text-emerald-300"
                                  >
                                    <span
                                      className="inline-flex h-6 w-6 items-center justify-center rounded-md border text-[10px] font-bold"
                                      style={{
                                        borderColor: team.primaryColor ?? "#10B981",
                                        backgroundColor: `${team.primaryColor ?? "#10B981"}20`,
                                      }}
                                    >
                                      {team.shortName}
                                    </span>
                                    <span>{team.name}</span>
                                  </Link>
                                ) : (
                                  <span className="text-slate-400">TBA</span>
                                )}
                              </td>
                              <td className="px-2 py-2.5 text-right text-slate-200 tabular-nums">
                                {row.played}
                              </td>
                              <td className="px-2 py-2.5 text-right text-emerald-400 tabular-nums">
                                {row.won}
                              </td>
                              <td className="px-2 py-2.5 text-right text-rose-400 tabular-nums">
                                {row.lost}
                              </td>
                              <td className="px-2 py-2.5 text-right text-slate-300 tabular-nums">
                                {row.tied}
                              </td>
                              <td className="px-2 py-2.5 text-right text-slate-300 tabular-nums">
                                {row.noResult}
                              </td>
                              <td className="px-2 py-2.5 text-right font-bold text-amber-300 tabular-nums">
                                {row.points}
                              </td>
                              <td className="py-2.5 pl-2 text-right text-slate-300 tabular-nums">
                                {row.nrr >= 0 ? `+${row.nrr.toFixed(3)}` : row.nrr.toFixed(3)}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </BentoSpotlight>
              ))}
            </div>
          )}
        </section>

        {/* Tournament Fixtures & Results */}
        <section className="space-y-4">
          <h2 className="font-display text-xl font-bold text-white">Fixtures & Results</h2>
          {matches.length === 0 ? (
            <EmptyState
              icon={Calendar}
              title="No fixtures generated yet"
              description="Matches scheduled for this tournament will appear here."
            />
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {matches.map((m) => {
                const innA = m.innings?.find(
                  (i) => String(i.battingTeamId) === String(m.teamAId?._id)
                );
                const innB = m.innings?.find(
                  (i) => String(i.battingTeamId) === String(m.teamBId?._id)
                );
                return (
                  <Link key={String(m._id)} href={`/matches/${String(m._id)}`}>
                    <BentoSpotlight className="h-full transition-transform hover:-translate-y-0.5">
                      <div className="flex items-center justify-between text-xs text-slate-400">
                        <span>
                          Match #{m.matchNumber}
                          {m.stage ? ` · ${m.stage.replaceAll("_", " ")}` : ""}
                        </span>
                        {m.status === "LIVE" ? (
                          <LivePulseBadge />
                        ) : (
                          <StatusBadge status={m.status} />
                        )}
                      </div>

                      <div className="mt-3 space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="font-display font-bold text-white">
                            {m.teamAId?.name ?? "Team A"}
                          </span>
                          <span className="text-sm font-bold text-slate-100 tabular-nums">
                            {innA ? `${innA.runs}/${innA.wickets} (${innA.oversText})` : "—"}
                          </span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="font-display font-bold text-white">
                            {m.teamBId?.name ?? "Team B"}
                          </span>
                          <span className="text-sm font-bold text-slate-100 tabular-nums">
                            {innB ? `${innB.runs}/${innB.wickets} (${innB.oversText})` : "—"}
                          </span>
                        </div>
                      </div>

                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 pt-2.5 text-xs text-slate-400">
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3 w-3" />
                          {m.venueId?.name ?? "Venue TBA"}
                        </span>
                        <span className="text-emerald-300">
                          {m.resultSummary || new Date(m.scheduledAt).toLocaleString()}
                        </span>
                      </div>
                    </BentoSpotlight>
                  </Link>
                );
              })}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
