"use client";

import { BentoSpotlight } from "@/components/ui/bento-spotlight";
import { StatusBadge } from "@/components/shared/status-badge";

export interface ScorecardData {
  inningsNumber: number;
  battingRows: Array<{
    playerId: string;
    runs: number;
    balls: number;
    fours: number;
    sixes: number;
    strikeRate: number;
    status: string;
    dismissalText: string;
  }>;
  bowlingRows: Array<{
    playerId: string;
    oversText: string;
    maidens: number;
    runsConceded: number;
    wickets: number;
    wides: number;
    noBalls: number;
    economy: number;
  }>;
  fallOfWickets: Array<{
    wicketNumber: number;
    scoreAtFall: number;
    oversText: string;
    playerId: string;
  }>;
  partnerships: Array<{
    wicketNumber: number;
    runs: number;
    balls: number;
    isActive: boolean;
  }>;
  overSummaries: Array<{
    overNumber: number;
    runsInOver: number;
    wicketsInOver: number;
    isMaiden: boolean;
    ballChips: string[];
  }>;
}

export function MatchScorecardView({
  scorecards,
  playerNames,
}: {
  scorecards: ScorecardData[];
  playerNames: Record<string, string>;
}) {
  if (scorecards.length === 0) {
    return (
      <BentoSpotlight>
        <p className="text-sm text-slate-400">
          Scorecard will populate once the first innings begins.
        </p>
      </BentoSpotlight>
    );
  }

  return (
    <div className="space-y-6">
      {scorecards.map((sc) => (
        <BentoSpotlight key={sc.inningsNumber} className="space-y-5">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-lg font-bold text-white">
              Innings {sc.inningsNumber} Scorecard
            </h3>
            <span className="text-xs text-slate-400">{sc.overSummaries.length} overs bowled</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="border-b border-slate-800 text-[11px] text-slate-400 uppercase">
                <tr>
                  <th className="py-2 pr-4">Batter</th>
                  <th className="py-2 pr-4">Dismissal</th>
                  <th className="py-2 text-right">R</th>
                  <th className="py-2 text-right">B</th>
                  <th className="py-2 text-right">4s</th>
                  <th className="py-2 text-right">6s</th>
                  <th className="py-2 text-right">SR</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {sc.battingRows.map((b) => (
                  <tr key={b.playerId}>
                    <td className="py-2 pr-4 font-semibold text-white">
                      {playerNames[b.playerId] ?? b.playerId.slice(-6)}
                      {b.status === "NOT_OUT" ? "*" : ""}
                    </td>
                    <td className="py-2 pr-4 text-slate-400">
                      {b.status === "NOT_OUT" ? <StatusBadge status="ACTIVE" /> : b.dismissalText}
                    </td>
                    <td className="py-2 text-right font-bold text-white tabular-nums">{b.runs}</td>
                    <td className="py-2 text-right text-slate-300 tabular-nums">{b.balls}</td>
                    <td className="py-2 text-right text-slate-300 tabular-nums">{b.fours}</td>
                    <td className="py-2 text-right text-slate-300 tabular-nums">{b.sixes}</td>
                    <td className="py-2 text-right text-emerald-300 tabular-nums">
                      {b.strikeRate.toFixed(1)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="border-b border-slate-800 text-[11px] text-slate-400 uppercase">
                <tr>
                  <th className="py-2 pr-4">Bowler</th>
                  <th className="py-2 text-right">O</th>
                  <th className="py-2 text-right">M</th>
                  <th className="py-2 text-right">R</th>
                  <th className="py-2 text-right">W</th>
                  <th className="py-2 text-right">Econ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {sc.bowlingRows.map((bw) => (
                  <tr key={bw.playerId}>
                    <td className="py-2 pr-4 font-semibold text-white">
                      {playerNames[bw.playerId] ?? bw.playerId.slice(-6)}
                    </td>
                    <td className="py-2 text-right text-slate-300 tabular-nums">{bw.oversText}</td>
                    <td className="py-2 text-right text-slate-300 tabular-nums">{bw.maidens}</td>
                    <td className="py-2 text-right text-slate-300 tabular-nums">
                      {bw.runsConceded}
                    </td>
                    <td className="py-2 text-right font-bold text-amber-300 tabular-nums">
                      {bw.wickets}
                    </td>
                    <td className="py-2 text-right text-cyan-300 tabular-nums">
                      {bw.economy.toFixed(2)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {sc.fallOfWickets.length > 0 ? (
            <div className="rounded-xl border border-slate-800/80 bg-slate-950/60 p-3 text-xs text-slate-300">
              <span className="font-semibold text-slate-400">Fall of Wickets: </span>
              {sc.fallOfWickets
                .map(
                  (f) =>
                    `${f.wicketNumber}-${f.scoreAtFall} (${playerNames[f.playerId] ?? "Batter"}, ${f.oversText} ov)`
                )
                .join(" · ")}
            </div>
          ) : null}
        </BentoSpotlight>
      ))}
    </div>
  );
}
