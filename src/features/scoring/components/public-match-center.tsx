"use client";

import Link from "next/link";
import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Calendar, MapPin, Shield, Trophy } from "lucide-react";
import { BentoSpotlight } from "@/components/ui/bento-spotlight";
import { Badge } from "@/components/ui/badge";
import { LivePulseBadge, StatusBadge } from "@/components/shared/status-badge";
import {
  MatchScorecardView,
  type ScorecardData,
} from "@/features/scoring/components/match-scorecard-view";
import { getSocketClient } from "@/lib/socket-client";

export interface PublicMatchCenterPayload {
  match: {
    _id: string;
    matchNumber: number;
    stage: string;
    status: string;
    scheduledAt: string;
    oversPerInnings: number;
    ballsPerOver: number;
    resultSummary?: string;
    tossDecision?: "BAT" | "BOWL" | null;
    tossWinnerTeamId?: { _id: string; name: string; shortName: string } | null;
    winnerTeamId?: { _id: string; name: string; shortName: string } | null;
    tournamentId?: { _id: string; name: string; season: string } | null;
    teamAId: { _id: string; name: string; shortName: string; primaryColor?: string };
    teamBId: { _id: string; name: string; shortName: string; primaryColor?: string };
    venueId?: { _id: string; name: string; city?: string; pitchType?: string } | null;
    playerOfTheMatchId?: { _id: string; fullName: string; playingRole?: string } | null;
    officials?: {
      umpire1Name?: string;
      umpire2Name?: string;
      thirdUmpireName?: string;
      refereeName?: string;
    };
    playingXI: {
      teamA: Array<{
        playerId: { _id: string; fullName: string; playingRole?: string };
        isCaptain?: boolean;
        isWicketKeeper?: boolean;
      }>;
      teamB: Array<{
        playerId: { _id: string; fullName: string; playingRole?: string };
        isCaptain?: boolean;
        isWicketKeeper?: boolean;
      }>;
    };
  };
  innings: Array<{
    _id: string;
    inningsNumber: number;
    battingTeamId: string;
    bowlingTeamId: string;
    status: string;
    runs: number;
    wickets: number;
    oversText: string;
    runRate: number;
    target: number | null;
    strikerId: string | null;
    nonStrikerId: string | null;
    currentBowlerId: string | null;
    isFreeHitActive: boolean;
  }>;
  scorecards: ScorecardData[];
  recentDeliveries: Array<{
    _id: string;
    sequenceNumber: number;
    overNumber: number;
    ballInOver: number;
    totalRuns: number;
    extraType: string;
    commentary?: string;
    wicket?: { occurred: boolean; dismissalType?: string };
  }>;
  recentEvents: Array<{
    _id: string;
    eventType: string;
    createdAt: string;
  }>;
}

export function PublicMatchCenter({
  matchId,
  initialData,
}: {
  matchId: string;
  initialData: PublicMatchCenterPayload;
}) {
  const queryClient = useQueryClient();

  const { data } = useQuery<PublicMatchCenterPayload>({
    queryKey: ["public-match-center", matchId],
    initialData,
    queryFn: async () => {
      const res = await fetch(`/api/v1/public/matches/${matchId}`);
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error?.message ?? "Failed to load match");
      }
      return json.data;
    },
    refetchInterval: 20_000,
  });

  useEffect(() => {
    const socket = getSocketClient();
    const join = () => socket.emit("match:join", { matchId });
    const handleUpdate = () =>
      void queryClient.invalidateQueries({ queryKey: ["public-match-center", matchId] });

    join();
    socket.on("connect", join);
    socket.on("match.started", handleUpdate);
    socket.on("score.delivery.recorded", handleUpdate);
    socket.on("score.delivery.corrected", handleUpdate);
    socket.on("score.over.completed", handleUpdate);
    socket.on("score.innings.completed", handleUpdate);
    socket.on("match.completed", handleUpdate);

    return () => {
      socket.emit("match:leave", { matchId });
      socket.off("connect", join);
      socket.off("match.started", handleUpdate);
      socket.off("score.delivery.recorded", handleUpdate);
      socket.off("score.delivery.corrected", handleUpdate);
      socket.off("score.over.completed", handleUpdate);
      socket.off("score.innings.completed", handleUpdate);
      socket.off("match.completed", handleUpdate);
    };
  }, [matchId, queryClient]);

  const { match, innings, scorecards, recentDeliveries } = data;
  const playerNames: Record<string, string> = {};
  for (const p of [...(match.playingXI?.teamA ?? []), ...(match.playingXI?.teamB ?? [])]) {
    if (p.playerId?._id) {
      playerNames[String(p.playerId._id)] = p.playerId.fullName;
    }
  }

  const innA = innings.find((i) => String(i.battingTeamId) === String(match.teamAId._id));
  const innB = innings.find((i) => String(i.battingTeamId) === String(match.teamBId._id));
  const activeInnings =
    innings.find((i) => i.status === "IN_PROGRESS") ?? innings[innings.length - 1];

  const isLive = ["LIVE", "INNINGS_BREAK", "SUPER_OVER"].includes(match.status);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/matches"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 transition-colors hover:text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> All Matches
        </Link>
        {match.tournamentId ? (
          <Link
            href={`/tournaments/${String(match.tournamentId._id)}`}
            className="text-xs font-semibold text-emerald-300 hover:text-emerald-200"
          >
            {match.tournamentId.name} ({match.tournamentId.season}) →
          </Link>
        ) : null}
      </div>

      {/* Hero Scoreboard */}
      <BentoSpotlight>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="cyan">
              Match #{match.matchNumber} · {match.stage.replaceAll("_", " ")}
            </Badge>
            <span className="text-xs text-slate-400">{match.oversPerInnings} Overs</span>
          </div>
          {isLive ? <LivePulseBadge /> : <StatusBadge status={match.status} />}
        </div>

        <div className="mt-5 grid gap-4 md:grid-cols-2">
          <div className="flex items-center justify-between rounded-xl border border-slate-800/80 bg-slate-900/60 p-4">
            <div className="flex items-center gap-3">
              <div
                className="font-display flex h-11 w-11 items-center justify-center rounded-xl border text-xs font-bold text-white"
                style={{
                  borderColor: match.teamAId.primaryColor ?? "#10B981",
                  backgroundColor: `${match.teamAId.primaryColor ?? "#10B981"}25`,
                }}
              >
                {match.teamAId.shortName}
              </div>
              <div>
                <Link
                  href={`/teams/${String(match.teamAId._id)}`}
                  className="font-display text-lg font-bold text-white hover:text-emerald-300"
                >
                  {match.teamAId.name}
                </Link>
                <div className="text-xs text-slate-400">
                  {innA ? `Run Rate: ${innA.runRate.toFixed(2)}` : "Yet to bat"}
                </div>
              </div>
            </div>
            <div className="text-right">
              <div className="font-display text-2xl font-bold text-white tabular-nums">
                {innA ? `${innA.runs}/${innA.wickets}` : "—"}
              </div>
              <div className="text-xs text-slate-400 tabular-nums">
                {innA ? `${innA.oversText} ov` : ""}
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between rounded-xl border border-slate-800/80 bg-slate-900/60 p-4">
            <div className="flex items-center gap-3">
              <div
                className="font-display flex h-11 w-11 items-center justify-center rounded-xl border text-xs font-bold text-white"
                style={{
                  borderColor: match.teamBId.primaryColor ?? "#06B6D4",
                  backgroundColor: `${match.teamBId.primaryColor ?? "#06B6D4"}25`,
                }}
              >
                {match.teamBId.shortName}
              </div>
              <div>
                <Link
                  href={`/teams/${String(match.teamBId._id)}`}
                  className="font-display text-lg font-bold text-white hover:text-emerald-300"
                >
                  {match.teamBId.name}
                </Link>
                <div className="text-xs text-slate-400">
                  {innB
                    ? `Run Rate: ${innB.runRate.toFixed(2)}${innB.target ? ` · Target ${innB.target}` : ""}`
                    : "Yet to bat"}
                </div>
              </div>
            </div>
            <div className="text-right">
              <div className="font-display text-2xl font-bold text-white tabular-nums">
                {innB ? `${innB.runs}/${innB.wickets}` : "—"}
              </div>
              <div className="text-xs text-slate-400 tabular-nums">
                {innB ? `${innB.oversText} ov` : ""}
              </div>
            </div>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 pt-4 text-xs">
          <div className="flex flex-wrap items-center gap-4 text-slate-300">
            {match.resultSummary ? (
              <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-300">
                <Trophy className="h-3.5 w-3.5" /> {match.resultSummary}
              </span>
            ) : activeInnings?.target ? (
              <span className="font-semibold text-amber-300">
                Chasing target {activeInnings.target} (Need{" "}
                {Math.max(0, activeInnings.target - activeInnings.runs)} runs)
              </span>
            ) : match.tossWinnerTeamId ? (
              <span>
                Toss: {match.tossWinnerTeamId.shortName} elected to {match.tossDecision}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-slate-400">
                <Calendar className="h-3.5 w-3.5" /> {new Date(match.scheduledAt).toLocaleString()}
              </span>
            )}
          </div>

          {match.playerOfTheMatchId ? (
            <Badge variant="gold">POTM: {match.playerOfTheMatchId.fullName}</Badge>
          ) : null}
        </div>
      </BentoSpotlight>

      {/* Active crease + recent ball-by-ball */}
      {activeInnings && (activeInnings.strikerId || recentDeliveries.length > 0) ? (
        <BentoSpotlight>
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-4 text-xs sm:text-sm">
              {activeInnings.strikerId ? (
                <div>
                  <span className="text-slate-400">Striker: </span>
                  <span className="font-semibold text-white">
                    {playerNames[activeInnings.strikerId] ?? "Batter"}*
                  </span>
                </div>
              ) : null}
              {activeInnings.nonStrikerId ? (
                <div>
                  <span className="text-slate-400">Non-Striker: </span>
                  <span className="font-semibold text-slate-200">
                    {playerNames[activeInnings.nonStrikerId] ?? "Batter"}
                  </span>
                </div>
              ) : null}
              {activeInnings.currentBowlerId ? (
                <div>
                  <span className="text-slate-400">Bowler: </span>
                  <span className="font-semibold text-cyan-300">
                    {playerNames[activeInnings.currentBowlerId] ?? "Bowler"}
                  </span>
                </div>
              ) : null}
              {activeInnings.isFreeHitActive ? <Badge variant="gold">FREE HIT</Badge> : null}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1 text-xs text-slate-400">Recent:</span>
              {recentDeliveries.slice(0, 12).map((d) => {
                const label = d.wicket?.occurred
                  ? "W"
                  : d.extraType === "WIDE"
                    ? `${d.totalRuns}Wd`
                    : d.extraType === "NO_BALL"
                      ? `${d.totalRuns}Nb`
                      : String(d.totalRuns);
                return (
                  <span
                    key={String(d._id)}
                    className={`inline-flex h-7 min-w-7 items-center justify-center rounded-md border px-1.5 text-xs font-bold tabular-nums ${
                      d.wicket?.occurred
                        ? "border-rose-500/50 bg-rose-500/20 text-rose-300"
                        : d.totalRuns >= 4
                          ? "border-emerald-500/50 bg-emerald-500/20 text-emerald-300"
                          : "border-slate-700 bg-slate-900 text-slate-200"
                    }`}
                  >
                    {label}
                  </span>
                );
              })}
            </div>
          </div>
        </BentoSpotlight>
      ) : null}

      {/* Full Scorecard */}
      <MatchScorecardView scorecards={scorecards} playerNames={playerNames} />

      {/* Match Info & Playing XI */}
      <div className="grid gap-4 lg:grid-cols-3">
        <BentoSpotlight className="space-y-3">
          <h3 className="font-display flex items-center gap-2 text-base font-bold text-white">
            <MapPin className="h-4 w-4 text-emerald-400" /> Match Info & Officials
          </h3>
          <dl className="space-y-2 text-xs">
            <div className="flex justify-between gap-2">
              <dt className="text-slate-400">Venue</dt>
              <dd className="text-right font-medium text-white">
                {match.venueId?.name ?? "TBA"}
                {match.venueId?.city ? `, ${match.venueId.city}` : ""}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-slate-400">Scheduled</dt>
              <dd className="text-right text-slate-200">
                {new Date(match.scheduledAt).toLocaleString()}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-slate-400">Umpires</dt>
              <dd className="text-right text-slate-200">
                {[match.officials?.umpire1Name, match.officials?.umpire2Name]
                  .filter(Boolean)
                  .join(" · ") || "TBA"}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-slate-400">Match Referee</dt>
              <dd className="text-right text-slate-200">{match.officials?.refereeName || "TBA"}</dd>
            </div>
          </dl>
        </BentoSpotlight>

        {[
          { title: `${match.teamAId.shortName} Playing XI`, list: match.playingXI?.teamA ?? [] },
          { title: `${match.teamBId.shortName} Playing XI`, list: match.playingXI?.teamB ?? [] },
        ].map((side) => (
          <BentoSpotlight key={side.title} className="space-y-3">
            <h3 className="font-display flex items-center gap-2 text-base font-bold text-white">
              <Shield className="h-4 w-4 text-cyan-400" /> {side.title}
            </h3>
            {side.list.length === 0 ? (
              <p className="text-xs text-slate-400">Playing XI not announced yet.</p>
            ) : (
              <ul className="space-y-1.5 text-xs">
                {side.list.map((entry) => (
                  <li
                    key={String(entry.playerId._id)}
                    className="flex items-center justify-between"
                  >
                    <Link
                      href={`/players/${String(entry.playerId._id)}`}
                      className="font-medium text-slate-200 hover:text-emerald-300"
                    >
                      {entry.playerId.fullName}
                      {entry.isCaptain ? " (C)" : ""}
                      {entry.isWicketKeeper ? " (WK)" : ""}
                    </Link>
                    <span className="text-[11px] text-slate-500">
                      {entry.playerId.playingRole?.replaceAll("_", " ")}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </BentoSpotlight>
        ))}
      </div>
    </div>
  );
}
