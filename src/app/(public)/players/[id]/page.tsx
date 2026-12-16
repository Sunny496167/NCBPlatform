import { notFound } from "next/navigation";
import { PublicNavbar } from "@/components/shared/public-navbar";
import { BentoSpotlight } from "@/components/ui/bento-spotlight";
import { Badge } from "@/components/ui/badge";
import { getPublicPlayerById } from "@/server/services/player.service";
import { formatCurrency } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function PublicPlayerDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  let data: Awaited<ReturnType<typeof getPublicPlayerById>>;
  try {
    data = await getPublicPlayerById(id);
  } catch {
    notFound();
  }

  const { player, statistics } = data;
  const career = statistics.find((s) => !s.tournamentId) ?? statistics[0] ?? null;

  return (
    <div className="min-h-screen bg-[#060911]">
      <PublicNavbar />
      <main className="mx-auto max-w-5xl space-y-6 px-4 py-10 sm:px-6">
        <BentoSpotlight className="p-7">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              {player.photoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={player.photoUrl}
                  alt={player.fullName}
                  className="h-20 w-20 rounded-2xl border border-slate-700 object-cover"
                />
              ) : (
                <div className="font-display flex h-20 w-20 items-center justify-center rounded-2xl bg-emerald-500/15 text-2xl font-bold text-emerald-300">
                  {player.fullName.slice(0, 2).toUpperCase()}
                </div>
              )}
              <div>
                <div className="flex flex-wrap gap-2">
                  <Badge>{player.playingRole.replaceAll("_", " ")}</Badge>
                  <Badge variant="gold">{player.playerCategory}</Badge>
                  {player.isOverseas ? <Badge variant="cyan">Overseas</Badge> : null}
                </div>
                <h1 className="font-display mt-2 text-3xl font-bold text-white">
                  {player.fullName}
                </h1>
                <p className="text-sm text-slate-400">
                  {player.nationality} · {player.battingStyle.replaceAll("_", " ")} ·{" "}
                  {player.bowlingStyle.replaceAll("_", " ")}
                </p>
              </div>
            </div>

            <div className="text-right">
              <div className="text-xs text-slate-400">Auction Base Price</div>
              <div className="font-display text-2xl font-bold text-amber-300 tabular-nums">
                {formatCurrency(player.basePrice)}
              </div>
            </div>
          </div>

          {career ? (
            <div className="mt-6 grid grid-cols-2 gap-4 border-t border-slate-800 pt-5 text-center sm:grid-cols-6">
              <div>
                <div className="text-xs text-slate-400">Matches</div>
                <div className="text-xl font-bold text-white tabular-nums">{career.matches}</div>
              </div>
              <div>
                <div className="text-xs text-slate-400">Runs</div>
                <div className="text-xl font-bold text-emerald-300 tabular-nums">{career.runs}</div>
              </div>
              <div>
                <div className="text-xs text-slate-400">Bat SR</div>
                <div className="text-xl font-bold text-white tabular-nums">{career.strikeRate}</div>
              </div>
              <div>
                <div className="text-xs text-slate-400">Wickets</div>
                <div className="text-xl font-bold text-amber-300 tabular-nums">
                  {career.wickets}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-400">Econ</div>
                <div className="text-xl font-bold text-cyan-300 tabular-nums">{career.economy}</div>
              </div>
              <div>
                <div className="text-xs text-slate-400">High Score</div>
                <div className="text-xl font-bold text-white tabular-nums">
                  {career.highestScore}
                  {career.highestScoreNotOut ? "*" : ""}
                </div>
              </div>
            </div>
          ) : null}
        </BentoSpotlight>
      </main>
    </div>
  );
}
