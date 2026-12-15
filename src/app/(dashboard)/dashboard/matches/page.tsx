"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { CalendarDays, Play } from "lucide-react";
import { BentoSpotlight } from "@/components/ui/bento-spotlight";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/shared/empty-state";
import { StatusBadge } from "@/components/shared/status-badge";

interface MatchRow {
  _id: string;
  matchNumber: number;
  stage: string;
  status: string;
  scheduledAt: string;
  teamAId?: { name: string; shortName: string };
  teamBId?: { name: string; shortName: string };
  venueId?: { name: string; city: string };
  innings?: Array<{ inningsNumber: number; runs: number; wickets: number; oversText: string }>;
}

export default function MatchesDashboardPage() {
  const { data: matches = [], isLoading } = useQuery<MatchRow[]>({
    queryKey: ["public-matches"],
    queryFn: async () => {
      const r = await fetch("/api/v1/public/matches");
      const j = await r.json();
      return j.success ? (j.data.matches ?? []) : [];
    },
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-white">Matches & Live Scoring</h1>
        <p className="text-sm text-slate-400">
          Open any scheduled or live match to manage toss, Playing XI, and ball-by-ball scoring.
        </p>
      </div>

      {isLoading ? (
        <div className="text-sm text-slate-400">Loading matches...</div>
      ) : matches.length === 0 ? (
        <EmptyState
          icon={CalendarDays}
          title="No matches scheduled"
          description="Generate fixtures inside Tournaments or create a standalone match to start scoring."
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {matches.map((m) => (
            <BentoSpotlight key={m._id}>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-xs font-semibold tracking-wider text-slate-400 uppercase">
                    Match #{m.matchNumber} · {m.stage}
                  </div>
                  <h3 className="font-display mt-1 text-lg font-bold text-white">
                    {m.teamAId?.shortName ?? "TBA"} vs {m.teamBId?.shortName ?? "TBA"}
                  </h3>
                  <p className="text-xs text-slate-400">
                    {m.venueId?.name ?? "Venue TBA"} · {new Date(m.scheduledAt).toLocaleString()}
                  </p>
                </div>
                <StatusBadge status={m.status} />
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-slate-800 pt-3">
                <div className="text-xs text-emerald-300 tabular-nums">
                  {m.innings
                    ?.map(
                      (inn) =>
                        `Inn ${inn.inningsNumber}: ${inn.runs}/${inn.wickets} (${inn.oversText})`
                    )
                    .join(" | ") || "Not started"}
                </div>
                <Button asChild size="sm">
                  <Link href={`/dashboard/matches/${m._id}/scoring`}>
                    <Play className="h-3.5 w-3.5" /> Open Console
                  </Link>
                </Button>
              </div>
            </BentoSpotlight>
          ))}
        </div>
      )}
    </div>
  );
}
