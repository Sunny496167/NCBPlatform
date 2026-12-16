import Link from "next/link";
import { Calendar, MapPin, Radio } from "lucide-react";
import { PublicNavbar } from "@/components/shared/public-navbar";
import { BentoSpotlight } from "@/components/ui/bento-spotlight";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/shared/empty-state";
import { LivePulseBadge, StatusBadge } from "@/components/shared/status-badge";
import { listPublicMatches } from "@/server/services/tournament.service";

export const dynamic = "force-dynamic";

interface MatchListItem {
  _id: string;
  matchNumber: number;
  stage?: string;
  status: string;
  scheduledAt: string | Date;
  resultSummary?: string;
  tournamentId?: { _id: string; name: string; season: string } | null;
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

function MatchCard({ match }: { match: MatchListItem }) {
  const innA = match.innings?.find((i) => String(i.battingTeamId) === String(match.teamAId?._id));
  const innB = match.innings?.find((i) => String(i.battingTeamId) === String(match.teamBId?._id));

  return (
    <Link href={`/matches/${String(match._id)}`}>
      <BentoSpotlight className="flex h-full flex-col justify-between transition-transform hover:-translate-y-0.5">
        <div>
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="truncate text-slate-400">
              {match.tournamentId?.name ?? "League Match"} · #{match.matchNumber}
            </span>
            {match.status === "LIVE" ? <LivePulseBadge /> : <StatusBadge status={match.status} />}
          </div>

          <div className="mt-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span
                  className="inline-flex h-7 w-7 items-center justify-center rounded-lg border text-[10px] font-bold text-white"
                  style={{
                    borderColor: match.teamAId?.primaryColor ?? "#10B981",
                    backgroundColor: `${match.teamAId?.primaryColor ?? "#10B981"}25`,
                  }}
                >
                  {match.teamAId?.shortName ?? "TMA"}
                </span>
                <span className="font-display font-bold text-white">
                  {match.teamAId?.name ?? "Team A"}
                </span>
              </div>
              <span className="text-sm font-bold text-white tabular-nums">
                {innA ? `${innA.runs}/${innA.wickets} (${innA.oversText})` : "—"}
              </span>
            </div>

            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span
                  className="inline-flex h-7 w-7 items-center justify-center rounded-lg border text-[10px] font-bold text-white"
                  style={{
                    borderColor: match.teamBId?.primaryColor ?? "#06B6D4",
                    backgroundColor: `${match.teamBId?.primaryColor ?? "#06B6D4"}25`,
                  }}
                >
                  {match.teamBId?.shortName ?? "TMB"}
                </span>
                <span className="font-display font-bold text-white">
                  {match.teamBId?.name ?? "Team B"}
                </span>
              </div>
              <span className="text-sm font-bold text-white tabular-nums">
                {innB ? `${innB.runs}/${innB.wickets} (${innB.oversText})` : "—"}
              </span>
            </div>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 pt-3 text-xs text-slate-400">
          <span className="inline-flex items-center gap-1">
            <MapPin className="h-3.5 w-3.5" />
            {match.venueId?.name ?? "Venue TBA"}
            {match.venueId?.city ? `, ${match.venueId.city}` : ""}
          </span>
          <span className="font-medium text-emerald-300">
            {match.resultSummary || new Date(match.scheduledAt).toLocaleString()}
          </span>
        </div>
      </BentoSpotlight>
    </Link>
  );
}

export default async function PublicMatchesPage() {
  let matches: MatchListItem[] = [];
  try {
    const rows = await listPublicMatches({ limit: 80 });
    matches = rows as unknown as MatchListItem[];
  } catch {
    matches = [];
  }

  const liveMatches = matches.filter((m) =>
    ["LIVE", "INNINGS_BREAK", "SUPER_OVER"].includes(m.status)
  );
  const upcomingMatches = matches.filter((m) =>
    ["SCHEDULED", "PLAYING_XI_LOCKED", "TOSS_COMPLETED"].includes(m.status)
  );
  const completedMatches = matches.filter((m) =>
    ["COMPLETED", "TIED", "NO_RESULT", "ABANDONED"].includes(m.status)
  );

  return (
    <div className="min-h-screen bg-[#060911]">
      <PublicNavbar />
      <main className="mx-auto max-w-7xl space-y-8 px-4 py-10 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-3xl font-bold text-white">Match Center</h1>
            <p className="text-sm text-slate-400">
              Live ball-by-ball scores, upcoming fixtures, and completed match scorecards.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant="live" className="gap-1.5">
              <Radio className="h-3 w-3" /> {liveMatches.length} Live
            </Badge>
            <Badge variant="cyan">{upcomingMatches.length} Upcoming</Badge>
          </div>
        </div>

        {matches.length === 0 ? (
          <EmptyState
            icon={Calendar}
            title="No matches published yet"
            description="Scheduled fixtures and live matches will appear here automatically."
          />
        ) : (
          <>
            {liveMatches.length > 0 ? (
              <section className="space-y-3">
                <h2 className="font-display flex items-center gap-2 text-xl font-bold text-white">
                  <LivePulseBadge /> Live Now
                </h2>
                <div className="grid gap-4 md:grid-cols-2">
                  {liveMatches.map((m) => (
                    <MatchCard key={String(m._id)} match={m} />
                  ))}
                </div>
              </section>
            ) : null}

            {upcomingMatches.length > 0 ? (
              <section className="space-y-3">
                <h2 className="font-display text-xl font-bold text-white">Upcoming Fixtures</h2>
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                  {upcomingMatches.map((m) => (
                    <MatchCard key={String(m._id)} match={m} />
                  ))}
                </div>
              </section>
            ) : null}

            {completedMatches.length > 0 ? (
              <section className="space-y-3">
                <h2 className="font-display text-xl font-bold text-white">Recent Results</h2>
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                  {completedMatches.map((m) => (
                    <MatchCard key={String(m._id)} match={m} />
                  ))}
                </div>
              </section>
            ) : null}
          </>
        )}
      </main>
    </div>
  );
}
