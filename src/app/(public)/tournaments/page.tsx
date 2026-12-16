import Link from "next/link";
import { Calendar, Trophy } from "lucide-react";
import { PublicNavbar } from "@/components/shared/public-navbar";
import { BentoSpotlight } from "@/components/ui/bento-spotlight";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/shared/empty-state";
import { StatusBadge } from "@/components/shared/status-badge";
import { listPublicTournaments } from "@/server/services/tournament.service";

export const dynamic = "force-dynamic";

interface PublicTournamentItem {
  _id: string;
  name: string;
  season: string;
  format: string;
  matchFormat: string;
  oversPerInnings: number;
  status: string;
  startDate: string | Date;
  endDate: string | Date;
}

export default async function PublicTournamentsPage() {
  let tournaments: PublicTournamentItem[] = [];
  try {
    const rows = await listPublicTournaments();
    tournaments = rows as unknown as PublicTournamentItem[];
  } catch {
    tournaments = [];
  }

  return (
    <div className="min-h-screen bg-[#060911]">
      <PublicNavbar />
      <main className="mx-auto max-w-7xl space-y-6 px-4 py-10 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-3xl font-bold text-white">Tournaments & Seasons</h1>
            <p className="text-sm text-slate-400">
              Follow league standings, fixtures, knockout brackets, and tournament statistics.
            </p>
          </div>
          <Link
            href="/matches"
            className="rounded-lg border border-slate-700 bg-slate-900/70 px-3 py-1.5 text-xs font-semibold text-slate-200 transition-colors hover:border-emerald-500/50 hover:text-white"
          >
            View All Matches
          </Link>
        </div>

        {tournaments.length === 0 ? (
          <EmptyState
            icon={Trophy}
            title="No tournaments published yet"
            description="Once the league launches its inaugural tournament, points tables and schedules will appear here."
          />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {tournaments.map((t) => (
              <Link key={String(t._id)} href={`/tournaments/${String(t._id)}`}>
                <BentoSpotlight className="flex h-full flex-col justify-between transition-transform hover:-translate-y-0.5">
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <Badge variant="cyan">{t.season}</Badge>
                      <StatusBadge status={t.status} />
                    </div>
                    <div>
                      <h2 className="font-display text-lg font-bold text-white">{t.name}</h2>
                      <p className="mt-1 text-xs text-slate-400">
                        {t.format.replaceAll("_", " ")} · {t.matchFormat} ({t.oversPerInnings}{" "}
                        overs)
                      </p>
                    </div>
                  </div>
                  <div className="mt-5 flex items-center justify-between border-t border-slate-800 pt-3 text-xs text-slate-400">
                    <span className="inline-flex items-center gap-1.5">
                      <Calendar className="h-3.5 w-3.5 text-emerald-400" />
                      {new Date(t.startDate).toLocaleDateString()} –{" "}
                      {new Date(t.endDate).toLocaleDateString()}
                    </span>
                    <span className="font-semibold text-emerald-300">Standings →</span>
                  </div>
                </BentoSpotlight>
              </Link>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
