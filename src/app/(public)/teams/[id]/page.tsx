import Link from "next/link";
import { notFound } from "next/navigation";
import { PublicNavbar } from "@/components/shared/public-navbar";
import { BentoSpotlight } from "@/components/ui/bento-spotlight";
import { Badge } from "@/components/ui/badge";
import { getPublicTeamById } from "@/server/services/team.service";
import { formatCurrency } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function PublicTeamDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  let data: Awaited<ReturnType<typeof getPublicTeamById>>;
  try {
    data = await getPublicTeamById(id);
  } catch {
    notFound();
  }

  const { team, squad, statistics } = data;

  return (
    <div className="min-h-screen bg-[#060911]">
      <PublicNavbar />
      <main className="mx-auto max-w-6xl space-y-6 px-4 py-10 sm:px-6">
        <BentoSpotlight spotlightColor={`${team.primaryColor}30`}>
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <Badge variant="gold" className="mb-2">
                {team.shortName}
              </Badge>
              <h1 className="font-display text-3xl font-bold text-white">{team.name}</h1>
              <p className="mt-1 text-sm text-slate-400">
                Owner: {team.ownerName || "TBA"} · Coach: {team.coachName || "TBA"}
              </p>
            </div>
            <div className="text-right">
              <div className="text-xs text-slate-400">Purse Remaining</div>
              <div className="font-display text-2xl font-bold text-amber-300 tabular-nums">
                {formatCurrency(team.purseRemaining)}
              </div>
              <div className="text-xs text-slate-400">
                {team.squadCount} players ({team.overseasCount} overseas)
              </div>
            </div>
          </div>

          {statistics ? (
            <div className="mt-5 grid grid-cols-4 gap-3 border-t border-slate-800 pt-4 text-center text-xs">
              <div>
                <div className="text-slate-400">Matches</div>
                <div className="text-lg font-bold text-white tabular-nums">
                  {statistics.matchesPlayed}
                </div>
              </div>
              <div>
                <div className="text-slate-400">Wins</div>
                <div className="text-lg font-bold text-emerald-400 tabular-nums">
                  {statistics.wins}
                </div>
              </div>
              <div>
                <div className="text-slate-400">Losses</div>
                <div className="text-lg font-bold text-rose-400 tabular-nums">
                  {statistics.losses}
                </div>
              </div>
              <div>
                <div className="text-slate-400">Win %</div>
                <div className="text-lg font-bold text-amber-300 tabular-nums">
                  {statistics.winPercentage}%
                </div>
              </div>
            </div>
          ) : null}
        </BentoSpotlight>

        <div>
          <h2 className="font-display mb-4 text-xl font-bold text-white">Squad Roster</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {squad.map((item) => {
              const player = item.player as unknown as {
                _id: string;
                fullName: string;
                playingRole: string;
                nationality: string;
              } | null;
              if (!player) return null;
              return (
                <Link key={item.id} href={`/players/${String(player._id)}`}>
                  <BentoSpotlight className="h-full">
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="font-display font-bold text-white">{player.fullName}</div>
                        <div className="text-xs text-slate-400">
                          {player.playingRole.replaceAll("_", " ")} · {player.nationality}
                        </div>
                      </div>
                      <span className="text-xs font-bold text-amber-300 tabular-nums">
                        {formatCurrency(item.purchasePrice)}
                      </span>
                    </div>
                  </BentoSpotlight>
                </Link>
              );
            })}
          </div>
        </div>
      </main>
    </div>
  );
}
