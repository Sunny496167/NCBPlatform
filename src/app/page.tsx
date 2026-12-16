import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  CalendarDays,
  Gavel,
  ShieldCheck,
  Trophy,
  Users,
} from "lucide-react";
import { PublicNavbar } from "@/components/shared/public-navbar";
import { InstallAppButton } from "@/components/pwa/install-app-button";
import { BentoSpotlight } from "@/components/ui/bento-spotlight";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { LivePulseBadge, StatusBadge } from "@/components/shared/status-badge";
import { getPublicLeagueSummary } from "@/server/services/league.service";
import { listPublicMatches } from "@/server/services/tournament.service";

export const dynamic = "force-dynamic";

export default async function PublicHomePage() {
  let leagueName = "NCB Premier League";
  let season = "2026";
  let description =
    "Official single-league cricket operations hub for live auctions, tournament fixtures, real-time ball-by-ball scorecards, and player statistics.";
  let announcements: Array<{ title: string; body: string; priority: string }> = [];
  let matches: Array<{
    _id: unknown;
    matchNumber: number;
    stage: string;
    status: string;
    scheduledAt: Date;
    teamAId?: { name: string; shortName: string };
    teamBId?: { name: string; shortName: string };
    venueId?: { name: string; city: string };
    innings?: Array<{ inningsNumber: number; runs: number; wickets: number; oversText: string }>;
  }> = [];

  try {
    const [leagueData, matchList] = await Promise.all([
      getPublicLeagueSummary(),
      listPublicMatches({ limit: 6 }),
    ]);
    const league = leagueData.league as {
      name: string;
      currentSeason: string;
      description?: string;
      announcements?: Array<{ title: string; body: string; priority: string }>;
    };
    leagueName = league.name;
    season = league.currentSeason;
    if (league.description) description = league.description;
    announcements = league.announcements ?? [];
    matches = matchList as unknown as typeof matches;
  } catch {
    // Graceful fallback when DB is not yet seeded/connected
  }

  const liveMatches = matches.filter((m) => m.status === "LIVE" || m.status === "INNINGS_BREAK");
  const upcomingMatches = matches.filter((m) =>
    ["SCHEDULED", "TOSS_COMPLETED", "PLAYING_XI_LOCKED"].includes(m.status)
  );

  return (
    <div className="min-h-screen bg-[#060911]">
      <PublicNavbar />

      <main className="stadium-grid">
        {/* Hero Broadcast Section */}
        <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16">
          <div className="grid gap-8 lg:grid-cols-12 lg:items-center">
            <div className="lg:col-span-7">
              <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-1 text-xs font-semibold tracking-widest text-emerald-300 uppercase">
                <Trophy className="h-3.5 w-3.5" />
                Season {season} · Official League Hub
              </div>
              <h1 className="font-display text-4xl font-bold tracking-tight text-white sm:text-6xl">
                {leagueName}
              </h1>
              <p className="mt-4 max-w-2xl text-base leading-relaxed text-slate-300">
                {description}
              </p>

              <div className="mt-7 flex flex-wrap gap-3">
                <Button asChild size="lg">
                  <Link href="/matches">
                    Explore Matches <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
                <Button asChild size="lg" variant="gold">
                  <Link href="/auction">
                    <Gavel className="h-4 w-4" /> Live Auction Room
                  </Link>
                </Button>
                <Button asChild size="lg" variant="outline">
                  <Link href="/register">Player Registration</Link>
                </Button>
                <InstallAppButton label="Install App" size="lg" variant="secondary" />
              </div>
            </div>

            <div className="lg:col-span-5">
              <BentoSpotlight spotlightColor="rgba(245, 158, 11, 0.2)" className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="font-display text-sm font-bold tracking-wider text-slate-300 uppercase">
                    Match Center Feed
                  </span>
                  {liveMatches.length > 0 ? (
                    <LivePulseBadge label={`${liveMatches.length} LIVE`} />
                  ) : (
                    <Badge variant="secondary">Schedule</Badge>
                  )}
                </div>

                {matches.length === 0 ? (
                  <p className="py-6 text-sm text-slate-400">
                    Matches and live scores will stream here once fixtures are published.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {(liveMatches.length > 0
                      ? liveMatches
                      : upcomingMatches.length > 0
                        ? upcomingMatches
                        : matches
                    )
                      .slice(0, 3)
                      .map((m) => (
                        <Link
                          key={String(m._id)}
                          href={`/matches/${String(m._id)}`}
                          className="block rounded-xl border border-slate-800 bg-slate-950/70 p-3.5 transition-colors hover:border-emerald-500/40"
                        >
                          <div className="flex items-center justify-between text-xs">
                            <span className="text-slate-400">
                              #{m.matchNumber} · {m.stage}
                            </span>
                            <StatusBadge status={m.status} />
                          </div>
                          <div className="font-display mt-1.5 text-base font-bold text-white">
                            {m.teamAId?.shortName ?? "TBA"} vs {m.teamBId?.shortName ?? "TBA"}
                          </div>
                          <div className="mt-1 text-xs text-emerald-300 tabular-nums">
                            {m.innings?.length
                              ? m.innings
                                  .map(
                                    (i) =>
                                      `Inn ${i.inningsNumber}: ${i.runs}/${i.wickets} (${i.oversText})`
                                  )
                                  .join(" · ")
                              : `${m.venueId?.name ?? "Venue TBA"} · ${new Date(m.scheduledAt).toLocaleDateString()}`}
                          </div>
                        </Link>
                      ))}
                  </div>
                )}
              </BentoSpotlight>
            </div>
          </div>
        </section>

        {/* Bento Feature Navigation */}
        <section className="mx-auto max-w-7xl px-4 pb-16 sm:px-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                title: "Franchise Teams",
                desc: "Squads, captains, remaining purse balances, and team records.",
                href: "/teams",
                icon: ShieldCheck,
              },
              {
                title: "Verified Players",
                desc: "Player profiles, roles, batting/bowling styles, and career numbers.",
                href: "/players",
                icon: Users,
              },
              {
                title: "Tournaments & Points",
                desc: "Round-robin tables, Net Run Rate standings, and knockout brackets.",
                href: "/tournaments",
                icon: CalendarDays,
              },
              {
                title: "Season Leaderboards",
                desc: "Top run-scorers, wicket-takers, strike rates, and economy leaders.",
                href: "/stats",
                icon: BarChart3,
              },
            ].map((card) => (
              <Link key={card.href} href={card.href}>
                <BentoSpotlight className="h-full transition-transform hover:-translate-y-0.5">
                  <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
                    <card.icon className="h-5 w-5" />
                  </div>
                  <h2 className="font-display text-lg font-bold text-white">{card.title}</h2>
                  <p className="mt-1 text-sm text-slate-400">{card.desc}</p>
                </BentoSpotlight>
              </Link>
            ))}
          </div>

          {announcements.length > 0 ? (
            <div className="mt-8 grid gap-4 md:grid-cols-2">
              {announcements.slice(0, 2).map((a, idx) => (
                <BentoSpotlight key={idx}>
                  <Badge variant={a.priority === "HIGH" ? "gold" : "secondary"} className="mb-2">
                    League Announcement
                  </Badge>
                  <h3 className="font-display text-base font-bold text-white">{a.title}</h3>
                  <p className="mt-1 text-sm text-slate-400">{a.body}</p>
                </BentoSpotlight>
              ))}
            </div>
          ) : null}
        </section>
      </main>
    </div>
  );
}
