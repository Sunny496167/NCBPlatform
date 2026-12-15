"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, ShieldCheck } from "lucide-react";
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
import { CloudinaryUploader } from "@/components/shared/cloudinary-uploader";
import { EmptyState } from "@/components/shared/empty-state";
import { formatCurrency } from "@/lib/utils";

interface TeamItem {
  id: string;
  name: string;
  shortName: string;
  logoUrl: string | null;
  primaryColor: string;
  ownerName: string;
  coachName: string;
  purseTotal: number;
  purseSpent: number;
  purseRemaining: number;
  squadCount: number;
  overseasCount: number;
}

export default function TeamsDashboardPage() {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    name: "",
    shortName: "",
    logoUrl: "",
    logoPublicId: "",
    primaryColor: "#10b981",
    ownerName: "",
    coachName: "",
    purseTotal: 10000000,
  });

  const { data: teams = [], isLoading: loading } = useQuery<TeamItem[]>({
    queryKey: ["public-teams"],
    queryFn: async () => {
      const res = await fetch("/api/v1/public/teams");
      const json = await res.json();
      return json.success ? (json.data.teams ?? []) : [];
    },
  });

  const loadTeams = () => queryClient.invalidateQueries({ queryKey: ["public-teams"] });

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    try {
      const res = await fetch("/api/v1/teams", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          logoUrl: form.logoUrl || null,
          logoPublicId: form.logoPublicId || null,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error?.message ?? "Failed to create team");
      toast.success("Team created");
      setOpen(false);
      setForm({
        name: "",
        shortName: "",
        logoUrl: "",
        logoPublicId: "",
        primaryColor: "#10b981",
        ownerName: "",
        coachName: "",
        purseTotal: 10000000,
      });
      await loadTeams();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to create team");
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-white">Teams & Squad Budgets</h1>
          <p className="text-sm text-slate-400">
            Register franchise teams, configure budgets, and inspect rosters.
          </p>
        </div>

        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="h-4 w-4" />
              Add Team
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Register New Franchise Team</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleCreate} className="space-y-4">
              <CloudinaryUploader
                folder="teams"
                value={form.logoUrl}
                label="Team Crest"
                onUploaded={({ url, publicId }) =>
                  setForm((p) => ({ ...p, logoUrl: url, logoPublicId: publicId }))
                }
              />
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label>Team Name</Label>
                  <Input
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <Label>Short Code</Label>
                  <Input
                    required
                    maxLength={8}
                    value={form.shortName}
                    onChange={(e) => setForm({ ...form, shortName: e.target.value.toUpperCase() })}
                  />
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label>Owner</Label>
                  <Input
                    value={form.ownerName}
                    onChange={(e) => setForm({ ...form, ownerName: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <Label>Coach</Label>
                  <Input
                    value={form.coachName}
                    onChange={(e) => setForm({ ...form, coachName: e.target.value })}
                  />
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label>Total Purse</Label>
                  <Input
                    type="number"
                    required
                    value={form.purseTotal}
                    onChange={(e) => setForm({ ...form, purseTotal: Number(e.target.value) })}
                  />
                </div>
                <div className="space-y-1">
                  <Label>Brand Color</Label>
                  <Input
                    type="color"
                    className="h-10 p-1"
                    value={form.primaryColor}
                    onChange={(e) => setForm({ ...form, primaryColor: e.target.value })}
                  />
                </div>
              </div>
              <Button type="submit" className="w-full">
                Create Team
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {loading ? (
        <div className="text-sm text-slate-400">Loading teams...</div>
      ) : teams.length === 0 ? (
        <EmptyState
          icon={ShieldCheck}
          title="No teams registered yet"
          description="Add your league franchise teams and configure their auction purse before opening the auction pool."
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {teams.map((team) => {
            const pct =
              team.purseTotal > 0 ? Math.round((team.purseSpent / team.purseTotal) * 100) : 0;
            return (
              <BentoSpotlight key={team.id} spotlightColor={`${team.primaryColor}33`}>
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <div
                      className="font-display flex h-12 w-12 items-center justify-center rounded-xl border text-sm font-bold text-white"
                      style={{
                        borderColor: team.primaryColor,
                        backgroundColor: `${team.primaryColor}22`,
                      }}
                    >
                      {team.shortName}
                    </div>
                    <div>
                      <h3 className="font-display text-lg font-bold text-white">{team.name}</h3>
                      <p className="text-xs text-slate-400">
                        {team.squadCount} players · {team.overseasCount} overseas
                      </p>
                    </div>
                  </div>
                </div>
                <div className="mt-4 space-y-2">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-400">Purse Remaining</span>
                    <span className="font-semibold text-amber-300 tabular-nums">
                      {formatCurrency(team.purseRemaining)} / {formatCurrency(team.purseTotal)}
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-slate-800">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{ width: `${pct}%`, backgroundColor: team.primaryColor }}
                    />
                  </div>
                </div>
              </BentoSpotlight>
            );
          })}
        </div>
      )}
    </div>
  );
}
