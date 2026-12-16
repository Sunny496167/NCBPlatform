import Link from "next/link";
import { Mail, MapPin, Phone, Trophy } from "lucide-react";
import { PublicNavbar } from "@/components/shared/public-navbar";
import { BentoSpotlight } from "@/components/ui/bento-spotlight";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getPublicLeagueSummary } from "@/server/services/league.service";

export const dynamic = "force-dynamic";

interface PublicLeagueView {
  league: {
    name: string;
    logoUrl?: string | null;
    currentSeason?: string;
    description?: string;
    city?: string;
    country?: string;
    contactEmail?: string;
    contactPhone?: string;
  };
  settings?: {
    playerRegistrationOpen?: boolean;
  } | null;
}

export default async function PublicLeaguePage() {
  let data: PublicLeagueView | null = null;
  try {
    data = (await getPublicLeagueSummary()) as unknown as PublicLeagueView;
  } catch {
    data = null;
  }

  return (
    <div className="min-h-screen bg-[#060911]">
      <PublicNavbar />
      <main className="mx-auto max-w-5xl space-y-6 px-4 py-10 sm:px-6">
        <BentoSpotlight className="p-7">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-center gap-4">
              {data?.league.logoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={data.league.logoUrl}
                  alt={data.league.name}
                  className="h-16 w-16 rounded-2xl border border-slate-700 object-cover"
                />
              ) : (
                <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-400">
                  <Trophy className="h-8 w-8" />
                </div>
              )}
              <div>
                <Badge className="mb-1.5">Season {data?.league.currentSeason ?? "2026"}</Badge>
                <h1 className="font-display text-3xl font-bold text-white">
                  {data?.league.name ?? "NCB Premier League"}
                </h1>
              </div>
            </div>

            {data?.settings?.playerRegistrationOpen ? (
              <Button asChild>
                <Link href="/register">Apply as Player</Link>
              </Button>
            ) : null}
          </div>

          <p className="mt-5 text-sm leading-relaxed text-slate-300">
            {data?.league.description || "Official league profile and governance portal."}
          </p>

          <div className="mt-6 grid gap-3 border-t border-slate-800 pt-5 text-xs text-slate-400 sm:grid-cols-3">
            <div className="flex items-center gap-2">
              <MapPin className="h-4 w-4 text-emerald-400" />
              {[data?.league.city, data?.league.country].filter(Boolean).join(", ") || "India"}
            </div>
            <div className="flex items-center gap-2">
              <Mail className="h-4 w-4 text-emerald-400" />
              {data?.league.contactEmail || "league@ncbplatform.local"}
            </div>
            <div className="flex items-center gap-2">
              <Phone className="h-4 w-4 text-emerald-400" />
              {data?.league.contactPhone || "Contact via League Admin"}
            </div>
          </div>
        </BentoSpotlight>
      </main>
    </div>
  );
}
