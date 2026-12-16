import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { PublicNavbar } from "@/components/shared/public-navbar";
import { BentoSpotlight } from "@/components/ui/bento-spotlight";
import { EmptyState } from "@/components/shared/empty-state";
import { listPublicTeams } from "@/server/services/team.service";
import { formatCurrency } from "@/lib/utils";

export const dynamic = "force-dynamic";

interface PublicTeamSummary {
  id: string;
  name: string;
  shortName: string;
  primaryColor: string;
  squadCount: number;
  overseasCount: number;
  purseRemaining: number;
}

export default async function PublicTeamsPage() {
  let teams: PublicTeamSummary[] = [];
  try {
    teams = (await listPublicTeams()) as unknown as PublicTeamSummary[];
  } catch {
    teams = [];
  }

  return (
    <div className="min-h-screen bg-[#060911]">
      <PublicNavbar />
      <main className="mx-auto max-w-7xl space-y-6 px-4 py-10 sm:px-6">
        <div>
          <h1 className="font-display text-3xl font-bold text-white">Franchise Teams</h1>
          <p className="text-sm text-slate-400">
            Browse league teams, squad sizes, and remaining auction purses.
          </p>
        </div>

        {teams.length === 0 ? (
          <EmptyState
            icon={ShieldCheck}
            title="No teams published yet"
            description="Teams registered in the league will appear here."
          />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {teams.map((t) => (
              <Link key={t.id} href={`/teams/${t.id}`}>
                <BentoSpotlight
                  spotlightColor={`${t.primaryColor}30`}
                  className="h-full transition-transform hover:-translate-y-0.5"
                >
                  <div className="flex items-center gap-3">
                    <div
                      className="font-display flex h-12 w-12 items-center justify-center rounded-xl border text-sm font-bold text-white"
                      style={{
                        borderColor: t.primaryColor,
                        backgroundColor: `${t.primaryColor}22`,
                      }}
                    >
                      {t.shortName}
                    </div>
                    <div>
                      <h2 className="font-display text-lg font-bold text-white">{t.name}</h2>
                      <p className="text-xs text-slate-400">
                        {t.squadCount} players · {t.overseasCount} overseas
                      </p>
                    </div>
                  </div>
                  <div className="mt-4 flex items-center justify-between border-t border-slate-800 pt-3 text-xs">
                    <span className="text-slate-400">Purse Remaining</span>
                    <span className="font-bold text-amber-300 tabular-nums">
                      {formatCurrency(t.purseRemaining)}
                    </span>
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
