"use client";

import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";
import { Gavel, Pause, Play, RotateCcw, Shield, Sparkles, Timer, UserX } from "lucide-react";
import { toast } from "sonner";
import { BentoSpotlight } from "@/components/ui/bento-spotlight";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { LivePulseBadge, StatusBadge } from "@/components/shared/status-badge";
import { getSocketClient } from "@/lib/socket-client";
import { computeMinimumNextBid, resolveBidIncrement } from "@/lib/auction-rules";
import { formatCurrency } from "@/lib/utils";

interface AuctionSnapshot {
  auction: {
    id: string;
    name: string;
    season: string;
    status: string;
    minSquadSize: number;
    maxSquadSize: number;
    maxOverseas: number;
    incrementRules: Array<{ upToAmount: number | null; increment: number }>;
  } | null;
  currentLot: {
    _id: string;
    lotOrder: number;
    roundNumber: number;
    category: string;
    basePrice: number;
    status: string;
    currentBid: number | null;
    currentBidderTeamId: {
      _id: string;
      name: string;
      shortName: string;
      primaryColor: string;
    } | null;
    bidCount: number;
    endsAt: string | null;
    pausedRemainingSec: number | null;
    version: number;
    playerId: {
      _id: string;
      fullName: string;
      photoUrl: string | null;
      playingRole: string;
      battingStyle: string;
      bowlingStyle: string;
      nationality: string;
      isOverseas: boolean;
    };
  } | null;
  lots: Array<{
    _id: string;
    lotOrder: number;
    status: string;
    category: string;
    basePrice: number;
    currentBid: number | null;
    playerId: { fullName: string; playingRole: string };
  }>;
  teams: Array<{
    id: string;
    name: string;
    shortName: string;
    primaryColor: string;
    purseTotal: number;
    purseSpent: number;
    purseRemaining: number;
    squadCount: number;
    overseasCount: number;
  }>;
  recentBids: Array<{
    _id: string;
    amount: number;
    source: string;
    placedAt: string;
    teamId: { name: string; shortName: string; primaryColor: string };
  }>;
}

export function LiveAuctionBoard({
  mode = "public",
  myTeamId = null,
}: {
  mode?: "public" | "control" | "team";
  myTeamId?: string | null;
}) {
  const queryClient = useQueryClient();
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [acting, setActing] = useState(false);
  const [proxyTeamId, setProxyTeamId] = useState("");

  const { data, isLoading } = useQuery<AuctionSnapshot>({
    queryKey: ["live-auction"],
    queryFn: async () => {
      const res = await fetch("/api/v1/public/auctions/live");
      const json = await res.json();
      if (!res.ok || !json.success)
        throw new Error(json.error?.message ?? "Failed to load auction");
      return json.data;
    },
    refetchInterval: 15_000,
  });

  const auctionId = data?.auction?.id;

  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 500);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (!auctionId) return;
    const socket = getSocketClient();

    const join = () => socket.emit("auction:join", { auctionId });
    const refresh = () => void queryClient.invalidateQueries({ queryKey: ["live-auction"] });

    join();
    socket.on("connect", join);
    const events = [
      "auction.started",
      "auction.player.selected",
      "auction.bid.placed",
      "auction.timer.updated",
      "auction.player.sold",
      "auction.player.unsold",
      "auction.paused",
      "auction.resumed",
      "auction.completed",
    ];
    events.forEach((ev) => socket.on(ev, refresh));

    return () => {
      socket.emit("auction:leave", { auctionId });
      socket.off("connect", join);
      events.forEach((ev) => socket.off(ev, refresh));
    };
  }, [auctionId, queryClient]);

  if (isLoading) {
    return (
      <div className="p-8 text-center text-sm text-slate-400">
        Connecting to live auction room...
      </div>
    );
  }

  if (!data?.auction) {
    return (
      <BentoSpotlight className="py-12 text-center">
        <Gavel className="mx-auto mb-3 h-8 w-8 text-amber-400" />
        <h2 className="font-display text-xl font-bold text-white">No Auction Scheduled Yet</h2>
        <p className="mt-1 text-sm text-slate-400">
          An auction will appear here as soon as the league administrator creates one.
        </p>
      </BentoSpotlight>
    );
  }

  const { auction, currentLot, lots, teams, recentBids } = data;
  const endsAtMs = currentLot?.endsAt ? new Date(currentLot.endsAt).getTime() : 0;
  const remainingSec =
    currentLot?.status === "PAUSED"
      ? (currentLot.pausedRemainingSec ?? 0)
      : endsAtMs > 0
        ? Math.max(0, Math.ceil((endsAtMs - nowMs) / 1000))
        : 0;

  const minNextBid = currentLot
    ? computeMinimumNextBid(currentLot.basePrice, currentLot.currentBid, auction.incrementRules)
    : 0;
  const activeStep = currentLot
    ? resolveBidIncrement(currentLot.currentBid ?? currentLot.basePrice, auction.incrementRules)
    : 100_000;

  async function callApi(url: string, body: unknown, successMsg: string) {
    setActing(true);
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error?.message ?? "Action failed");
      toast.success(successMsg);
      await queryClient.invalidateQueries({ queryKey: ["live-auction"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Operation failed");
    } finally {
      setActing(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-800 bg-[#0a101d] px-5 py-4">
        <div>
          <div className="flex items-center gap-2.5">
            {auction.status === "LIVE" ? (
              <LivePulseBadge label="AUCTION LIVE" />
            ) : (
              <StatusBadge status={auction.status} />
            )}
            <span className="text-xs font-semibold tracking-wider text-slate-400 uppercase">
              Season {auction.season}
            </span>
          </div>
          <h2 className="font-display mt-1 text-xl font-bold text-white">{auction.name}</h2>
        </div>

        {mode === "control" ? (
          <div className="flex flex-wrap items-center gap-2">
            {auction.status === "SCHEDULED" || auction.status === "DRAFT" ? (
              <Button
                disabled={acting}
                onClick={() =>
                  callApi(
                    `/api/v1/auctions/${auction.id}/lifecycle`,
                    { action: "START" },
                    "Auction started"
                  )
                }
              >
                <Play className="h-4 w-4" /> Start Auction
              </Button>
            ) : null}
            {auction.status === "LIVE" ? (
              <Button
                variant="outline"
                disabled={acting}
                onClick={() =>
                  callApi(
                    `/api/v1/auctions/${auction.id}/lifecycle`,
                    { action: "PAUSE" },
                    "Auction paused"
                  )
                }
              >
                <Pause className="h-4 w-4" /> Pause
              </Button>
            ) : null}
            {auction.status === "PAUSED" ? (
              <Button
                disabled={acting}
                onClick={() =>
                  callApi(
                    `/api/v1/auctions/${auction.id}/lifecycle`,
                    { action: "RESUME" },
                    "Auction resumed"
                  )
                }
              >
                <Play className="h-4 w-4" /> Resume
              </Button>
            ) : null}
            {auction.status === "LIVE" && !currentLot ? (
              <Button
                variant="gold"
                disabled={acting}
                onClick={() =>
                  callApi(
                    `/api/v1/auctions/${auction.id}/lots/next`,
                    {},
                    "Next player on the block"
                  )
                }
              >
                <Sparkles className="h-4 w-4" /> Next Player
              </Button>
            ) : null}
          </div>
        ) : null}
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left/Main Stage */}
        <div className="space-y-6 lg:col-span-8">
          <BentoSpotlight spotlightColor="rgba(245, 158, 11, 0.22)" className="p-6">
            {currentLot ? (
              <div className="space-y-6">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="flex items-center gap-4">
                    {currentLot.playerId.photoUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={currentLot.playerId.photoUrl}
                        alt={currentLot.playerId.fullName}
                        className="h-20 w-20 rounded-2xl border-2 border-amber-400/50 object-cover"
                      />
                    ) : (
                      <div className="font-display flex h-20 w-20 items-center justify-center rounded-2xl border border-amber-400/40 bg-amber-400/10 text-2xl font-bold text-amber-300">
                        {currentLot.playerId.fullName.slice(0, 2).toUpperCase()}
                      </div>
                    )}
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="gold">Lot #{currentLot.lotOrder}</Badge>
                        <Badge variant="cyan">{currentLot.category}</Badge>
                        {currentLot.playerId.isOverseas ? (
                          <Badge variant="secondary">Overseas</Badge>
                        ) : null}
                      </div>
                      <h3 className="font-display mt-2 text-2xl font-bold text-white sm:text-3xl">
                        {currentLot.playerId.fullName}
                      </h3>
                      <p className="text-sm text-slate-400">
                        {currentLot.playerId.playingRole.replaceAll("_", " ")} ·{" "}
                        {currentLot.playerId.nationality} · Base{" "}
                        {formatCurrency(currentLot.basePrice)}
                      </p>
                    </div>
                  </div>

                  {/* Countdown Timer */}
                  <div
                    className={`flex items-center gap-2 rounded-2xl border px-4 py-3 ${
                      remainingSec <= 5
                        ? "border-rose-500/50 bg-rose-500/15 text-rose-300"
                        : "border-slate-700 bg-slate-950/70 text-emerald-300"
                    }`}
                  >
                    <Timer className="h-5 w-5" />
                    <span className="font-display text-3xl font-bold tabular-nums">
                      {remainingSec}s
                    </span>
                  </div>
                </div>

                {/* Live Bid Spotlight */}
                <AnimatePresence mode="wait">
                  <motion.div
                    key={currentLot.currentBid ?? currentLot.basePrice}
                    initial={{ scale: 0.97, opacity: 0.6 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ duration: 0.2 }}
                    className="rounded-2xl border border-amber-400/30 bg-gradient-to-br from-amber-400/10 via-slate-950/80 to-emerald-500/10 p-6 text-center"
                  >
                    <div className="text-xs font-semibold tracking-widest text-slate-400 uppercase">
                      {currentLot.currentBid ? "Current Highest Bid" : "Opening Base Price"}
                    </div>
                    <div className="font-display mt-1 text-4xl font-bold text-amber-300 tabular-nums sm:text-5xl">
                      {formatCurrency(currentLot.currentBid ?? currentLot.basePrice)}
                    </div>
                    {currentLot.currentBidderTeamId ? (
                      <div className="mt-2 inline-flex items-center gap-2 rounded-full border border-slate-700 bg-slate-900/90 px-4 py-1 text-sm font-semibold text-white">
                        <span
                          className="h-2.5 w-2.5 rounded-full"
                          style={{ backgroundColor: currentLot.currentBidderTeamId.primaryColor }}
                        />
                        Leading: {currentLot.currentBidderTeamId.name} (
                        {currentLot.currentBidderTeamId.shortName})
                      </div>
                    ) : (
                      <div className="mt-2 text-xs text-slate-400">Awaiting opening bid...</div>
                    )}
                  </motion.div>
                </AnimatePresence>

                {/* Team Bidding Dock */}
                {mode === "team" && myTeamId && currentLot.status === "LIVE" ? (
                  <div className="grid gap-3 sm:grid-cols-3">
                    {[minNextBid, minNextBid + activeStep, minNextBid + activeStep * 2].map(
                      (amt) => {
                        const alreadyLeading = currentLot.currentBidderTeamId?._id === myTeamId;
                        return (
                          <Button
                            key={amt}
                            size="lg"
                            variant="gold"
                            disabled={acting || alreadyLeading}
                            onClick={() =>
                              callApi(
                                `/api/v1/auctions/${auction.id}/lots/${currentLot._id}/bids`,
                                { amount: amt, expectedVersion: currentLot.version },
                                `Bid placed: ${formatCurrency(amt)}`
                              )
                            }
                          >
                            Bid {formatCurrency(amt)}
                          </Button>
                        );
                      }
                    )}
                  </div>
                ) : null}

                {/* Control Room Operator Actions */}
                {mode === "control" ? (
                  <div className="space-y-4 border-t border-slate-800 pt-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        className="h-10 rounded-lg border border-slate-700 bg-slate-950 px-3 text-sm text-white"
                        value={proxyTeamId}
                        onChange={(e) => setProxyTeamId(e.target.value)}
                      >
                        <option value="">Select team for floor bid...</option>
                        {teams.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.shortName} — {t.name} ({formatCurrency(t.purseRemaining)})
                          </option>
                        ))}
                      </select>
                      <Button
                        variant="gold"
                        disabled={acting || !proxyTeamId || currentLot.status !== "LIVE"}
                        onClick={() =>
                          callApi(
                            `/api/v1/auctions/${auction.id}/lots/${currentLot._id}/bids`,
                            {
                              amount: minNextBid,
                              teamId: proxyTeamId,
                              expectedVersion: currentLot.version,
                            },
                            `Floor bid ${formatCurrency(minNextBid)}`
                          )
                        }
                      >
                        Place {formatCurrency(minNextBid)}
                      </Button>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <Button
                        disabled={acting || !currentLot.currentBidderTeamId}
                        onClick={() =>
                          callApi(
                            `/api/v1/auctions/${auction.id}/lots/${currentLot._id}/close`,
                            { outcome: "SOLD" },
                            "Player marked SOLD"
                          )
                        }
                      >
                        <Gavel className="h-4 w-4" /> Hammer SOLD
                      </Button>
                      <Button
                        variant="destructive"
                        disabled={acting}
                        onClick={() =>
                          callApi(
                            `/api/v1/auctions/${auction.id}/lots/${currentLot._id}/close`,
                            { outcome: "UNSOLD" },
                            "Player marked UNSOLD"
                          )
                        }
                      >
                        <UserX className="h-4 w-4" /> Unsold
                      </Button>
                      <Button
                        variant="outline"
                        disabled={acting}
                        onClick={() =>
                          callApi(
                            `/api/v1/auctions/${auction.id}/lots/${currentLot._id}/close`,
                            { outcome: "WITHDRAWN" },
                            "Player withdrawn"
                          )
                        }
                      >
                        Withdraw
                      </Button>
                    </div>
                  </div>
                ) : null}
              </div>
            ) : (
              <div className="py-12 text-center">
                <Gavel className="mx-auto mb-3 h-8 w-8 text-slate-500" />
                <p className="font-display text-lg font-bold text-white">
                  No Active Player on Stage
                </p>
                <p className="mt-1 text-sm text-slate-400">
                  {lots.filter((l) => l.status === "QUEUED").length} players queued in pool.
                </p>
              </div>
            )}
          </BentoSpotlight>

          {/* Franchise Purse Grid */}
          <div className="grid gap-3 sm:grid-cols-2">
            {teams.map((t) => {
              const isLeading = currentLot?.currentBidderTeamId?._id === t.id;
              return (
                <div
                  key={t.id}
                  className={`rounded-2xl border p-4 transition-all ${
                    isLeading
                      ? "border-amber-400 bg-amber-400/10"
                      : "border-slate-800 bg-[#0d1320]/80"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <Shield className="h-4 w-4" style={{ color: t.primaryColor }} />
                      <span className="font-display font-bold text-white">{t.name}</span>
                    </div>
                    <span className="text-xs font-semibold text-slate-400">
                      {t.squadCount}/{auction.maxSquadSize}
                    </span>
                  </div>
                  <div className="mt-2 flex items-baseline justify-between">
                    <span className="text-xs text-slate-400">Purse Left</span>
                    <span className="font-display text-lg font-bold text-amber-300 tabular-nums">
                      {formatCurrency(t.purseRemaining)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Sidebar: Live Bid Ticker & Queue */}
        <div className="space-y-6 lg:col-span-4">
          <BentoSpotlight>
            <h3 className="font-display mb-3 text-base font-bold text-white">Live Bid Ticker</h3>
            {recentBids.length === 0 ? (
              <p className="text-xs text-slate-500">No bids placed yet.</p>
            ) : (
              <div className="space-y-2">
                {recentBids.map((b) => (
                  <div
                    key={b._id}
                    className="flex items-center justify-between rounded-xl border border-slate-800/80 bg-slate-950/60 px-3 py-2 text-xs"
                  >
                    <span className="font-semibold text-white">
                      {b.teamId?.shortName ?? "TEAM"}
                      <span className="ml-1.5 text-[10px] text-slate-500">
                        {b.source === "OPERATOR_PROXY" ? "FLOOR" : "LIVE"}
                      </span>
                    </span>
                    <span className="font-bold text-amber-300 tabular-nums">
                      {formatCurrency(b.amount)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </BentoSpotlight>

          <BentoSpotlight>
            <h3 className="font-display mb-3 text-base font-bold text-white">
              Pool Queue ({lots.filter((l) => l.status === "QUEUED").length})
            </h3>
            <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
              {lots.slice(0, 20).map((l) => (
                <div
                  key={l._id}
                  className="flex items-center justify-between rounded-xl border border-slate-800/70 bg-slate-950/50 px-3 py-2 text-xs"
                >
                  <div>
                    <div className="font-semibold text-white">
                      #{l.lotOrder} {l.playerId?.fullName}
                    </div>
                    <div className="text-slate-400">
                      {l.category} · {formatCurrency(l.basePrice)}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={l.status} />
                    {mode === "control" && ["UNSOLD", "WITHDRAWN"].includes(l.status) ? (
                      <button
                        type="button"
                        title="Relist to queue"
                        className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
                        onClick={() =>
                          callApi(
                            `/api/v1/auctions/${auction.id}/lots/${l._id}/correct`,
                            { action: "RELIST", reason: "Re-entered accelerated round" },
                            "Player relisted"
                          )
                        }
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                      </button>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          </BentoSpotlight>
        </div>
      </div>
    </div>
  );
}
