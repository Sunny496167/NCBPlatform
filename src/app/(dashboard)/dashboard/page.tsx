import Link from "next/link";
import { CalendarDays, Gavel, ShieldCheck, Trophy, UserCheck, Users } from "lucide-react";
import { BentoSpotlight } from "@/components/ui/bento-spotlight";
import { Badge } from "@/components/ui/badge";
import { auth } from "@/server/auth/auth";
import { connectDB } from "@/server/db/mongoose";
import {
  PlayerModel,
  PlayerRegistrationModel,
  TeamModel,
} from "@/server/models/team-player.models";
import { AuctionModel } from "@/server/models/auction.models";
import { TournamentModel } from "@/server/models/tournament.models";
import { MatchModel } from "@/server/models/match-scoring.models";

export default async function DashboardOverviewPage() {
  const session = await auth();
  const user = session?.user;

  let stats = { teams: 0, players: 0, pendingRegs: 0, auctions: 0, tournaments: 0, liveMatches: 0 };
  if (user?.leagueId) {
    try {
      await connectDB();
      const [teams, players, pendingRegs, auctions, tournaments, liveMatches] = await Promise.all([
        TeamModel.countDocuments({ leagueId: user.leagueId, isDeleted: false }),
        PlayerModel.countDocuments({ leagueId: user.leagueId, isDeleted: false }),
        PlayerRegistrationModel.countDocuments({ leagueId: user.leagueId, status: "SUBMITTED" }),
        AuctionModel.countDocuments({ leagueId: user.leagueId }),
        TournamentModel.countDocuments({ leagueId: user.leagueId, isDeleted: false }),
        MatchModel.countDocuments({ leagueId: user.leagueId, status: "LIVE", isDeleted: false }),
      ]);
      stats = { teams, players, pendingRegs, auctions, tournaments, liveMatches };
    } catch {
      // Render graceful empty counts if DB is not yet connected
    }
  }

  const cards = [
    { label: "Active Teams", value: stats.teams, icon: ShieldCheck, href: "/dashboard/teams" },
    { label: "Player Pool", value: stats.players, icon: Users, href: "/dashboard/players" },
    {
      label: "Pending Verifications",
      value: stats.pendingRegs,
      icon: UserCheck,
      href: "/dashboard/registrations",
    },
    { label: "Auctions", value: stats.auctions, icon: Gavel, href: "/dashboard/auction/control" },
    {
      label: "Tournaments",
      value: stats.tournaments,
      icon: Trophy,
      href: "/dashboard/tournaments",
    },
    {
      label: "Live Matches",
      value: stats.liveMatches,
      icon: CalendarDays,
      href: "/dashboard/matches",
    },
  ];

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Badge variant="default" className="mb-2">
            Operations Console
          </Badge>
          <h1 className="font-display text-2xl font-bold text-white sm:text-3xl">
            Welcome back, {user?.name ?? "Operator"}
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Single-league command center for teams, player verification, live auctions, and scoring.
          </p>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {cards.map((card) => (
          <Link key={card.label} href={card.href}>
            <BentoSpotlight className="h-full transition-transform hover:-translate-y-0.5">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs font-semibold tracking-wider text-slate-400 uppercase">
                    {card.label}
                  </p>
                  <p className="font-display mt-2 text-3xl font-bold text-white tabular-nums">
                    {card.value}
                  </p>
                </div>
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
                  <card.icon className="h-5 w-5" />
                </div>
              </div>
            </BentoSpotlight>
          </Link>
        ))}
      </div>
    </div>
  );
}
