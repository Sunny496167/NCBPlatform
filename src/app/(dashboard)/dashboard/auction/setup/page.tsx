"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { BentoSpotlight } from "@/components/ui/bento-spotlight";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { StatusBadge } from "@/components/shared/status-badge";

export default function AuctionSetupPage() {
  const queryClient = useQueryClient();
  const [name, setName] = useState("Season 2026 Mega Auction");
  const [pursePerTeam, setPursePerTeam] = useState(10000000);
  const [minSquadSize, setMinSquadSize] = useState(11);
  const [maxSquadSize, setMaxSquadSize] = useState(18);
  const [timerSeconds, setTimerSeconds] = useState(30);
  const [selectedTeams, setSelectedTeams] = useState<string[]>([]);

  const { data: teams = [] } = useQuery<Array<{ id: string; name: string; shortName: string }>>({
    queryKey: ["public-teams"],
    queryFn: async () => {
      const r = await fetch("/api/v1/public/teams");
      const j = await r.json();
      return j.success ? (j.data.teams ?? []) : [];
    },
  });

  const { data: auctions = [] } = useQuery<
    Array<{ _id: string; name: string; status: string; season: string }>
  >({
    queryKey: ["admin-auctions"],
    queryFn: async () => {
      const r = await fetch("/api/v1/auctions");
      const j = await r.json();
      return j.success ? (j.data.auctions ?? []) : [];
    },
  });

  function toggleTeam(id: string) {
    setSelectedTeams((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/v1/auctions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name,
        season: "2026",
        auctionDate: new Date().toISOString(),
        teamIds: selectedTeams,
        pursePerTeam,
        minSquadSize,
        maxSquadSize,
        maxOverseas: 4,
        timerSeconds,
        antiSnipeSeconds: 15,
        incrementRules: [{ upToAmount: null, increment: 100000 }],
      }),
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      toast.error(json.error?.message ?? "Failed to create auction");
      return;
    }
    toast.success("Auction created");
    await queryClient.invalidateQueries({ queryKey: ["admin-auctions"] });
  }

  async function importEligiblePool(auctionId: string) {
    const res = await fetch(`/api/v1/auctions/${auctionId}/pool`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      toast.error(json.error?.message ?? "Pool import failed");
      return;
    }
    toast.success(`Imported ${json.data.addedCount} verified players into auction queue`);
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-white">Auction Setup & Pool Builder</h1>
        <p className="text-sm text-slate-400">
          Configure rules, enroll franchise teams, and import verified players.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <BentoSpotlight>
          <h2 className="font-display mb-4 text-lg font-bold text-white">Create Auction</h2>
          <form onSubmit={handleCreate} className="space-y-4">
            <div className="space-y-1">
              <Label>Auction Title</Label>
              <Input value={name} onChange={(e) => setName(e.target.value)} required />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>Purse Per Team</Label>
                <Input
                  type="number"
                  value={pursePerTeam}
                  onChange={(e) => setPursePerTeam(Number(e.target.value))}
                />
              </div>
              <div className="space-y-1">
                <Label>Countdown (sec)</Label>
                <Input
                  type="number"
                  value={timerSeconds}
                  onChange={(e) => setTimerSeconds(Number(e.target.value))}
                />
              </div>
              <div className="space-y-1">
                <Label>Min Squad</Label>
                <Input
                  type="number"
                  value={minSquadSize}
                  onChange={(e) => setMinSquadSize(Number(e.target.value))}
                />
              </div>
              <div className="space-y-1">
                <Label>Max Squad</Label>
                <Input
                  type="number"
                  value={maxSquadSize}
                  onChange={(e) => setMaxSquadSize(Number(e.target.value))}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label>Participating Teams (select at least 2)</Label>
              <div className="flex flex-wrap gap-2">
                {teams.map((t) => {
                  const active = selectedTeams.includes(t.id);
                  return (
                    <button
                      type="button"
                      key={t.id}
                      onClick={() => toggleTeam(t.id)}
                      className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                        active
                          ? "border-emerald-400 bg-emerald-500/20 text-emerald-200"
                          : "border-slate-700 bg-slate-900 text-slate-300"
                      }`}
                    >
                      {t.shortName} · {t.name}
                    </button>
                  );
                })}
              </div>
            </div>

            <Button type="submit" disabled={selectedTeams.length < 2}>
              Create Auction
            </Button>
          </form>
        </BentoSpotlight>

        <BentoSpotlight>
          <h2 className="font-display mb-4 text-lg font-bold text-white">Configured Auctions</h2>
          <div className="space-y-3">
            {auctions.map((a) => (
              <div
                key={a._id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-950/60 p-4"
              >
                <div>
                  <div className="font-display font-bold text-white">{a.name}</div>
                  <div className="mt-1">
                    <StatusBadge status={a.status} />
                  </div>
                </div>
                <Button size="sm" variant="outline" onClick={() => importEligiblePool(a._id)}>
                  Import Verified Players
                </Button>
              </div>
            ))}
          </div>
        </BentoSpotlight>
      </div>
    </div>
  );
}
