import Link from "next/link";
import { Users } from "lucide-react";
import { PublicNavbar } from "@/components/shared/public-navbar";
import { BentoSpotlight } from "@/components/ui/bento-spotlight";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/shared/empty-state";
import { listPublicPlayers } from "@/server/services/player.service";
import { formatCurrency } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function PublicPlayersPage() {
  let players: Array<{
    id: string;
    fullName: string;
    nationality: string;
    isOverseas: boolean;
    playingRole: string;
    playerCategory: string;
    basePrice: number;
  }> = [];

  try {
    const res = await listPublicPlayers({ limit: 48 });
    players = res.players as unknown as typeof players;
  } catch {
    players = [];
  }

  return (
    <div className="min-h-screen bg-[#060911]">
      <PublicNavbar />
      <main className="mx-auto max-w-7xl space-y-6 px-4 py-10 sm:px-6">
        <div>
          <h1 className="font-display text-3xl font-bold text-white">Verified Players</h1>
          <p className="text-sm text-slate-400">
            Public directory of league-verified players and auction categories.
          </p>
        </div>

        {players.length === 0 ? (
          <EmptyState
            icon={Users}
            title="No verified players yet"
            description="Players verified by the league administration will appear here."
          />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {players.map((p) => (
              <Link key={p.id} href={`/players/${p.id}`}>
                <BentoSpotlight className="h-full transition-transform hover:-translate-y-0.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h2 className="font-display text-lg font-bold text-white">{p.fullName}</h2>
                      <p className="text-xs text-slate-400">
                        {p.playingRole.replaceAll("_", " ")} · {p.nationality}
                      </p>
                    </div>
                    <Badge variant="cyan">{p.playerCategory}</Badge>
                  </div>
                  <div className="mt-4 flex items-center justify-between border-t border-slate-800 pt-3 text-xs">
                    <span className="text-slate-400">Base Price</span>
                    <span className="font-bold text-amber-300 tabular-nums">
                      {formatCurrency(p.basePrice)}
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
