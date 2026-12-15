"use client";

import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { RotateCcw, ShieldAlert, Trophy } from "lucide-react";
import { toast } from "sonner";
import { BentoSpotlight } from "@/components/ui/bento-spotlight";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { LivePulseBadge, StatusBadge } from "@/components/shared/status-badge";
import {
  MatchScorecardView,
  type ScorecardData,
} from "@/features/scoring/components/match-scorecard-view";
import { getSocketClient } from "@/lib/socket-client";
import { DISMISSAL_TYPES } from "@/types/enums";

interface MatchCenterResponse {
  match: {
    _id: string;
    matchNumber: number;
    status: string;
    oversPerInnings: number;
    ballsPerOver: number;
    teamAId: { _id: string; name: string; shortName: string };
    teamBId: { _id: string; name: string; shortName: string };
    tossWinnerTeamId?: { _id: string; shortName: string } | null;
    tossDecision?: string | null;
    playingXI: {
      teamA: Array<{ playerId: { _id: string; fullName: string } }>;
      teamB: Array<{ playerId: { _id: string; fullName: string } }>;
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
    revision: number;
  }>;
  scorecards: ScorecardData[];
  recentDeliveries: Array<{
    _id: string;
    sequenceNumber: number;
    overNumber: number;
    ballInOver: number;
    totalRuns: number;
    extraType: string;
    wicket?: { occurred: boolean; dismissalType?: string };
  }>;
}

export default function LiveScoringConsolePage() {
  const { id: matchId } = useParams<{ id: string }>();
  const queryClient = useQueryClient();

  const [busy, setBusy] = useState(false);
  const [tossTeamId, setTossTeamId] = useState("");
  const [tossDecision, setTossDecision] = useState<"BAT" | "BOWL">("BAT");
  const [openingForm, setOpeningForm] = useState({
    battingTeamId: "",
    strikerId: "",
    nonStrikerId: "",
    bowlerId: "",
  });
  const [wicketMode, setWicketMode] = useState(false);
  const [dismissalType, setDismissalType] = useState<string>("CAUGHT");
  const [nextBatterId, setNextBatterId] = useState("");
  const [undoReason, setUndoReason] = useState("Scorer entry correction");

  const { data, isLoading } = useQuery<MatchCenterResponse>({
    queryKey: ["match-center", matchId],
    queryFn: async () => {
      const r = await fetch(`/api/v1/public/matches/${matchId}`);
      const j = await r.json();
      if (!r.ok || !j.success) throw new Error(j.error?.message ?? "Failed to load match");
      return j.data;
    },
    refetchInterval: 15_000,
  });

  useEffect(() => {
    if (!matchId) return;
    const socket = getSocketClient();
    const join = () => socket.emit("match:join", { matchId });
    const refresh = () =>
      void queryClient.invalidateQueries({ queryKey: ["match-center", matchId] });

    join();
    socket.on("connect", join);
    const events = [
      "match.started",
      "score.delivery.recorded",
      "score.delivery.corrected",
      "score.over.completed",
      "score.innings.completed",
      "match.completed",
    ];
    events.forEach((ev) => socket.on(ev, refresh));

    return () => {
      socket.emit("match:leave", { matchId });
      socket.off("connect", join);
      events.forEach((ev) => socket.off(ev, refresh));
    };
  }, [matchId, queryClient]);

  if (isLoading || !data) {
    return <div className="text-sm text-slate-400">Loading scoring console...</div>;
  }

  const { match, innings, scorecards, recentDeliveries } = data;
  const activeInnings =
    innings.find((i) => i.status === "LIVE") ?? innings[innings.length - 1] ?? null;

  const playerNames: Record<string, string> = {};
  for (const p of [...match.playingXI.teamA, ...match.playingXI.teamB]) {
    if (p.playerId?._id) playerNames[p.playerId._id] = p.playerId.fullName;
  }

  async function mutate(url: string, method: string, body: unknown, okMsg: string) {
    setBusy(true);
    try {
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error?.message ?? "Action failed");
      toast.success(okMsg);
      await queryClient.invalidateQueries({ queryKey: ["match-center", matchId] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  const allBattingOptions =
    activeInnings?.battingTeamId === match.teamAId._id
      ? match.playingXI.teamA
      : match.playingXI.teamB;
  const allBowlingOptions =
    activeInnings?.bowlingTeamId === match.teamAId._id
      ? match.playingXI.teamA
      : match.playingXI.teamB;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-800 bg-[#0a101d] px-5 py-4">
        <div>
          <div className="flex items-center gap-2">
            {match.status === "LIVE" ? <LivePulseBadge /> : <StatusBadge status={match.status} />}
            <span className="text-xs text-slate-400">Match #{match.matchNumber}</span>
          </div>
          <h1 className="font-display mt-1 text-2xl font-bold text-white">
            {match.teamAId.name} vs {match.teamBId.name}
          </h1>
        </div>
        {activeInnings ? (
          <div className="text-right">
            <div className="font-display text-3xl font-bold text-emerald-300 tabular-nums">
              {activeInnings.runs}/{activeInnings.wickets}{" "}
              <span className="text-base text-slate-400">({activeInnings.oversText} ov)</span>
            </div>
            <div className="text-xs text-slate-400">
              CRR: {activeInnings.runRate.toFixed(2)}
              {activeInnings.target ? ` · Target: ${activeInnings.target}` : ""}
              {activeInnings.isFreeHitActive ? " · FREE HIT" : ""}
            </div>
          </div>
        ) : null}
      </div>

      {/* Setup Step 1: Toss & Innings Start */}
      {!activeInnings || activeInnings.status === "COMPLETED" ? (
        <div className="grid gap-6 md:grid-cols-2">
          {!match.tossWinnerTeamId ? (
            <BentoSpotlight>
              <h2 className="font-display mb-3 text-lg font-bold text-white">Record Toss</h2>
              <div className="space-y-3">
                <select
                  className="h-10 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 text-sm text-white"
                  value={tossTeamId}
                  onChange={(e) => setTossTeamId(e.target.value)}
                >
                  <option value="">Select toss winner...</option>
                  <option value={match.teamAId._id}>{match.teamAId.name}</option>
                  <option value={match.teamBId._id}>{match.teamBId.name}</option>
                </select>
                <select
                  className="h-10 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 text-sm text-white"
                  value={tossDecision}
                  onChange={(e) => setTossDecision(e.target.value as "BAT" | "BOWL")}
                >
                  <option value="BAT">Choose to BAT</option>
                  <option value="BOWL">Choose to BOWL</option>
                </select>
                <Button
                  disabled={busy || !tossTeamId}
                  onClick={() =>
                    mutate(
                      `/api/v1/matches/${matchId}/toss`,
                      "PATCH",
                      { tossWinnerTeamId: tossTeamId, tossDecision },
                      "Toss recorded"
                    )
                  }
                >
                  Save Toss
                </Button>
              </div>
            </BentoSpotlight>
          ) : null}

          <BentoSpotlight>
            <h2 className="font-display mb-3 text-lg font-bold text-white">
              Start Innings {innings.length + 1}
            </h2>
            <div className="space-y-3">
              <div className="space-y-1">
                <Label>Batting Team</Label>
                <select
                  className="h-10 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 text-sm text-white"
                  value={openingForm.battingTeamId}
                  onChange={(e) =>
                    setOpeningForm({ ...openingForm, battingTeamId: e.target.value })
                  }
                >
                  <option value="">Select batting team...</option>
                  <option value={match.teamAId._id}>{match.teamAId.name}</option>
                  <option value={match.teamBId._id}>{match.teamBId.name}</option>
                </select>
              </div>
              <div className="grid gap-2 sm:grid-cols-3">
                <Input
                  placeholder="Striker Player ID"
                  value={openingForm.strikerId}
                  onChange={(e) => setOpeningForm({ ...openingForm, strikerId: e.target.value })}
                />
                <Input
                  placeholder="Non-Striker ID"
                  value={openingForm.nonStrikerId}
                  onChange={(e) => setOpeningForm({ ...openingForm, nonStrikerId: e.target.value })}
                />
                <Input
                  placeholder="Opening Bowler ID"
                  value={openingForm.bowlerId}
                  onChange={(e) => setOpeningForm({ ...openingForm, bowlerId: e.target.value })}
                />
              </div>
              <Button
                disabled={busy || !openingForm.battingTeamId}
                onClick={() =>
                  mutate(
                    `/api/v1/matches/${matchId}/innings`,
                    "POST",
                    openingForm,
                    "Innings started"
                  )
                }
              >
                Start Innings
              </Button>
            </div>
          </BentoSpotlight>
        </div>
      ) : null}

      {/* Live Scoring Action Pad */}
      {activeInnings && activeInnings.status === "LIVE" ? (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-7">
            <BentoSpotlight>
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300">
                <span>
                  Striker:{" "}
                  <strong className="text-emerald-300">
                    {activeInnings.strikerId
                      ? (playerNames[activeInnings.strikerId] ?? activeInnings.strikerId.slice(-6))
                      : "Select"}
                  </strong>
                </span>
                <span>
                  Non-Striker:{" "}
                  <strong className="text-white">
                    {activeInnings.nonStrikerId
                      ? (playerNames[activeInnings.nonStrikerId] ??
                        activeInnings.nonStrikerId.slice(-6))
                      : "Select"}
                  </strong>
                </span>
                <span>
                  Bowler:{" "}
                  <strong className="text-amber-300">
                    {activeInnings.currentBowlerId
                      ? (playerNames[activeInnings.currentBowlerId] ??
                        activeInnings.currentBowlerId.slice(-6))
                      : "Select Next Bowler"}
                  </strong>
                </span>
              </div>

              <div className="mb-3 text-xs font-semibold tracking-wider text-slate-400 uppercase">
                Legal Deliveries
              </div>
              <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-6">
                {[0, 1, 2, 3, 4, 6].map((r) => (
                  <Button
                    key={r}
                    size="lg"
                    variant={r === 4 || r === 6 ? "gold" : "outline"}
                    disabled={busy}
                    onClick={() =>
                      mutate(
                        `/api/v1/matches/${matchId}/innings/${activeInnings._id}/deliveries`,
                        "POST",
                        {
                          expectedRevision: activeInnings.revision,
                          batterRuns: r,
                          extraType: "NONE",
                          extraRuns: 0,
                        },
                        `Recorded ${r} run(s)`
                      )
                    }
                  >
                    {r}
                  </Button>
                ))}
              </div>

              <div className="mt-5 mb-3 text-xs font-semibold tracking-wider text-slate-400 uppercase">
                Extras & Wickets
              </div>
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
                {[
                  { label: "Wide (+1)", extraType: "WIDE", extraRuns: 1 },
                  { label: "No-Ball (+1)", extraType: "NO_BALL", extraRuns: 1 },
                  { label: "Bye (+1)", extraType: "BYE", extraRuns: 1 },
                  { label: "Leg Bye (+1)", extraType: "LEG_BYE", extraRuns: 1 },
                ].map((ex) => (
                  <Button
                    key={ex.label}
                    variant="secondary"
                    disabled={busy}
                    onClick={() =>
                      mutate(
                        `/api/v1/matches/${matchId}/innings/${activeInnings._id}/deliveries`,
                        "POST",
                        {
                          expectedRevision: activeInnings.revision,
                          batterRuns: 0,
                          extraType: ex.extraType,
                          extraRuns: ex.extraRuns,
                        },
                        `Recorded ${ex.label}`
                      )
                    }
                  >
                    {ex.label}
                  </Button>
                ))}
                <Button variant="destructive" onClick={() => setWicketMode((w) => !w)}>
                  <ShieldAlert className="h-4 w-4" /> Wicket
                </Button>
              </div>

              {wicketMode ? (
                <div className="mt-4 space-y-3 rounded-xl border border-rose-500/30 bg-rose-500/10 p-4">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <select
                      className="h-10 rounded-lg border border-slate-700 bg-slate-950 px-3 text-sm text-white"
                      value={dismissalType}
                      onChange={(e) => setDismissalType(e.target.value)}
                    >
                      {DISMISSAL_TYPES.map((d) => (
                        <option key={d} value={d}>
                          {d.replaceAll("_", " ")}
                        </option>
                      ))}
                    </select>
                    <select
                      className="h-10 rounded-lg border border-slate-700 bg-slate-950 px-3 text-sm text-white"
                      value={nextBatterId}
                      onChange={(e) => setNextBatterId(e.target.value)}
                    >
                      <option value="">Next batter (optional if 10th)...</option>
                      {allBattingOptions.map((p) => (
                        <option key={p.playerId._id} value={p.playerId._id}>
                          {p.playerId.fullName}
                        </option>
                      ))}
                    </select>
                  </div>
                  <Button
                    variant="destructive"
                    disabled={busy}
                    onClick={() =>
                      mutate(
                        `/api/v1/matches/${matchId}/innings/${activeInnings._id}/deliveries`,
                        "POST",
                        {
                          expectedRevision: activeInnings.revision,
                          batterRuns: 0,
                          extraType: "NONE",
                          extraRuns: 0,
                          wicket: {
                            occurred: true,
                            dismissalType,
                            nextBatterId: nextBatterId || null,
                          },
                        },
                        "Wicket recorded"
                      )
                    }
                  >
                    Confirm Wicket
                  </Button>
                </div>
              ) : null}

              <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-slate-800 pt-4">
                <Input
                  className="max-w-xs"
                  value={undoReason}
                  onChange={(e) => setUndoReason(e.target.value)}
                  placeholder="Audit reason for undo..."
                />
                <Button
                  variant="outline"
                  disabled={busy}
                  onClick={() =>
                    mutate(
                      `/api/v1/matches/${matchId}/innings/${activeInnings._id}/correct`,
                      "POST",
                      {
                        expectedRevision: activeInnings.revision,
                        action: "UNDO_LAST",
                        reason: undoReason,
                      },
                      "Last delivery undone & scorecard rebuilt"
                    )
                  }
                >
                  <RotateCcw className="h-4 w-4" /> Undo Last Ball
                </Button>

                {allBowlingOptions.length > 0 ? (
                  <select
                    className="h-10 rounded-lg border border-slate-700 bg-slate-950 px-3 text-xs text-white"
                    defaultValue=""
                    onChange={(e) => {
                      if (!e.target.value) return;
                      void mutate(
                        `/api/v1/matches/${matchId}/innings/${activeInnings._id}/events`,
                        "POST",
                        {
                          expectedRevision: activeInnings.revision,
                          eventType: "BOWLER_CHANGED",
                          payload: { toBowlerId: e.target.value },
                        },
                        "Active bowler updated"
                      );
                    }}
                  >
                    <option value="">Change Bowler...</option>
                    {allBowlingOptions.map((b) => (
                      <option key={b.playerId._id} value={b.playerId._id}>
                        {b.playerId.fullName}
                      </option>
                    ))}
                  </select>
                ) : null}
              </div>
            </BentoSpotlight>
          </div>

          <div className="space-y-4 lg:col-span-5">
            <BentoSpotlight>
              <h3 className="font-display mb-3 text-base font-bold text-white">Recent Balls</h3>
              <div className="flex flex-wrap gap-2">
                {recentDeliveries.slice(0, 18).map((d) => (
                  <span
                    key={d._id}
                    className={`rounded-lg border px-2.5 py-1 text-xs font-bold tabular-nums ${
                      d.wicket?.occurred
                        ? "border-rose-500/40 bg-rose-500/20 text-rose-200"
                        : d.totalRuns >= 4
                          ? "border-amber-400/40 bg-amber-400/15 text-amber-300"
                          : "border-slate-700 bg-slate-900 text-slate-200"
                    }`}
                  >
                    {d.overNumber}.{d.ballInOver}: {d.wicket?.occurred ? "W" : d.totalRuns}
                  </span>
                ))}
              </div>
            </BentoSpotlight>

            <BentoSpotlight>
              <h3 className="font-display mb-3 text-base font-bold text-white">Finalize Match</h3>
              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  onClick={() =>
                    mutate(
                      `/api/v1/matches/${matchId}/complete`,
                      "PATCH",
                      {
                        outcome: "COMPLETED",
                        winnerTeamId: match.teamAId._id,
                        resultSummary: `${match.teamAId.name} won`,
                      },
                      "Match completed"
                    )
                  }
                >
                  <Trophy className="h-3.5 w-3.5" /> {match.teamAId.shortName} Won
                </Button>
                <Button
                  size="sm"
                  onClick={() =>
                    mutate(
                      `/api/v1/matches/${matchId}/complete`,
                      "PATCH",
                      {
                        outcome: "COMPLETED",
                        winnerTeamId: match.teamBId._id,
                        resultSummary: `${match.teamBId.name} won`,
                      },
                      "Match completed"
                    )
                  }
                >
                  <Trophy className="h-3.5 w-3.5" /> {match.teamBId.shortName} Won
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    mutate(
                      `/api/v1/matches/${matchId}/complete`,
                      "PATCH",
                      { outcome: "TIED", resultSummary: "Match tied" },
                      "Match marked tied"
                    )
                  }
                >
                  Tie
                </Button>
              </div>
            </BentoSpotlight>
          </div>
        </div>
      ) : null}

      <MatchScorecardView scorecards={scorecards} playerNames={playerNames} />
    </div>
  );
}
