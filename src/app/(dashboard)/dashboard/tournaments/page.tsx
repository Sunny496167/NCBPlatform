"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarPlus, Plus, Trophy } from "lucide-react";
import { toast } from "sonner";
import { BentoSpotlight } from "@/components/ui/bento-spotlight";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input, Label } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { EmptyState } from "@/components/shared/empty-state";
import { StatusBadge } from "@/components/shared/status-badge";
import { TOURNAMENT_FORMATS } from "@/types/enums";

interface TournamentItem {
  _id: string;
  name: string;
  season: string;
  format: string;
  oversPerInnings: number;
  status: string;
}

export default function TournamentsDashboardPage() {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [selectedTournamentId, setSelectedTournamentId] = useState<string>("");
  const [selectedTeamIds, setSelectedTeamIds] = useState<string[]>([]);
  const [form, setForm] = useState({
    name: "",
    season: "2026",
    format: "ROUND_ROBIN",
    oversPerInnings: 20,
    startDate: "2026-04-01",
    endDate: "2026-05-15",
  });

  const { data: tournaments = [] } = useQuery<TournamentItem[]>({
    queryKey: ["public-tournaments"],
    queryFn: async () => {
      const r = await fetch("/api/v1/public/tournaments");
      const j = await r.json();
      return j.success ? (j.data.tournaments ?? []) : [];
    },
  });

  const { data: teams = [] } = useQuery<Array<{ id: string; name: string; shortName: string }>>({
    queryKey: ["public-teams"],
    queryFn: async () => {
      const r = await fetch("/api/v1/public/teams");
      const j = await r.json();
      return j.success ? (j.data.teams ?? []) : [];
    },
  });

  const { data: venues = [] } = useQuery<Array<{ _id: string; name: string }>>({
    queryKey: ["venues"],
    queryFn: async () => {
      const r = await fetch("/api/v1/venues");
      const j = await r.json();
      return j.success ? (j.data.venues ?? []) : [];
    },
  });

  async function createTournament(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/v1/tournaments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      toast.error(json.error?.message ?? "Failed to create tournament");
      return;
    }
    toast.success("Tournament created");
    setOpen(false);
    await queryClient.invalidateQueries({ queryKey: ["public-tournaments"] });
  }

  async function enrollAndGenerate() {
    if (!selectedTournamentId || selectedTeamIds.length < 2) {
      toast.error("Select a tournament and at least 2 teams");
      return;
    }
    const defaultVenueId = venues[0]?._id;
    if (!defaultVenueId) {
      toast.error("Create a venue first before generating fixtures");
      return;
    }

    const enrollRes = await fetch(`/api/v1/tournaments/${selectedTournamentId}/teams`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        teams: selectedTeamIds.map((teamId) => ({ teamId })),
      }),
    });
    const enrollJson = await enrollRes.json();
    if (!enrollRes.ok || !enrollJson.success) {
      toast.error(enrollJson.error?.message ?? "Enrollment failed");
      return;
    }

    const genRes = await fetch(`/api/v1/tournaments/${selectedTournamentId}/fixtures/generate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        doubleRoundRobin: false,
        startDate: new Date().toISOString(),
        defaultVenueId,
        matchIntervalHours: 24,
      }),
    });
    const genJson = await genRes.json();
    if (!genRes.ok || !genJson.success) {
      toast.error(genJson.error?.message ?? "Fixture generation failed");
      return;
    }
    toast.success(`Generated ${genJson.data.fixtures?.length ?? 0} fixtures and matches`);
    await queryClient.invalidateQueries({ queryKey: ["public-matches"] });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-white">Tournaments & Fixtures</h1>
          <p className="text-sm text-slate-400">
            Create competitions, enroll teams, and auto-generate schedules.
          </p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="h-4 w-4" /> New Tournament
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Create Tournament</DialogTitle>
            </DialogHeader>
            <form onSubmit={createTournament} className="space-y-4">
              <div className="space-y-1">
                <Label>Name</Label>
                <Input
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label>Format</Label>
                  <Select
                    value={form.format}
                    onValueChange={(v) => setForm({ ...form, format: v })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {TOURNAMENT_FORMATS.map((f) => (
                        <SelectItem key={f} value={f}>
                          {f.replaceAll("_", " ")}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label>Overs / Innings</Label>
                  <Input
                    type="number"
                    value={form.oversPerInnings}
                    onChange={(e) => setForm({ ...form, oversPerInnings: Number(e.target.value) })}
                  />
                </div>
                <div className="space-y-1">
                  <Label>Start Date</Label>
                  <Input
                    type="date"
                    value={form.startDate}
                    onChange={(e) => setForm({ ...form, startDate: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <Label>End Date</Label>
                  <Input
                    type="date"
                    value={form.endDate}
                    onChange={(e) => setForm({ ...form, endDate: e.target.value })}
                  />
                </div>
              </div>
              <Button type="submit" className="w-full">
                Create Tournament
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {tournaments.length === 0 ? (
        <EmptyState
          icon={Trophy}
          title="No tournaments created"
          description="Create your first league tournament and auto-generate fixtures."
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="space-y-3">
            {tournaments.map((t) => (
              <BentoSpotlight
                key={t._id}
                className={selectedTournamentId === t._id ? "ring-1 ring-emerald-500" : ""}
              >
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="font-display text-lg font-bold text-white">{t.name}</h3>
                    <p className="text-xs text-slate-400">
                      {t.format.replaceAll("_", " ")} · {t.oversPerInnings} overs · Season{" "}
                      {t.season}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={t.status} />
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setSelectedTournamentId(t._id)}
                    >
                      Select
                    </Button>
                  </div>
                </div>
              </BentoSpotlight>
            ))}
          </div>

          <BentoSpotlight>
            <h2 className="font-display mb-2 text-lg font-bold text-white">
              Quick Fixture Generator
            </h2>
            <p className="mb-4 text-xs text-slate-400">
              Select teams for the chosen tournament and generate round-robin fixtures
              automatically.
            </p>
            <div className="mb-4 flex flex-wrap gap-2">
              {teams.map((tm) => {
                const active = selectedTeamIds.includes(tm.id);
                return (
                  <button
                    key={tm.id}
                    type="button"
                    onClick={() =>
                      setSelectedTeamIds((prev) =>
                        prev.includes(tm.id) ? prev.filter((x) => x !== tm.id) : [...prev, tm.id]
                      )
                    }
                    className={`rounded-lg border px-3 py-1.5 text-xs font-semibold ${
                      active
                        ? "border-emerald-400 bg-emerald-500/20 text-emerald-200"
                        : "border-slate-700 bg-slate-900 text-slate-300"
                    }`}
                  >
                    {tm.shortName}
                  </button>
                );
              })}
            </div>
            <Button
              onClick={enrollAndGenerate}
              disabled={!selectedTournamentId || selectedTeamIds.length < 2}
            >
              <CalendarPlus className="h-4 w-4" /> Enroll & Generate Fixtures
            </Button>
          </BentoSpotlight>
        </div>
      )}
    </div>
  );
}
