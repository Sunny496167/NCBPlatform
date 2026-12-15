"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Users } from "lucide-react";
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
import { Switch } from "@/components/ui/switch";
import { CloudinaryUploader } from "@/components/shared/cloudinary-uploader";
import { EmptyState } from "@/components/shared/empty-state";
import { StatusBadge } from "@/components/shared/status-badge";
import { formatCurrency } from "@/lib/utils";
import { BATTING_STYLES, BOWLING_STYLES, PLAYING_ROLES } from "@/types/enums";

interface AdminPlayer {
  id: string;
  fullName: string;
  nationality: string;
  isOverseas: boolean;
  playingRole: string;
  playerCategory: string;
  basePrice: number;
  verificationStatus: string;
  auctionEligible: boolean;
  email: string | null;
  phone: string | null;
}

export default function PlayersDashboardPage() {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    fullName: "",
    dateOfBirth: "1998-01-01",
    nationality: "India",
    isOverseas: false,
    email: "",
    phone: "",
    photoUrl: "",
    photoPublicId: "",
    playingRole: "BATSMAN",
    battingStyle: "RIGHT_HAND",
    bowlingStyle: "NONE",
    playerCategory: "Category B",
    basePrice: 200000,
    auctionEligible: true,
  });

  const { data: players = [], isLoading: loading } = useQuery<AdminPlayer[]>({
    queryKey: ["admin-players"],
    queryFn: async () => {
      const res = await fetch("/api/v1/players");
      const json = await res.json();
      return json.success ? (json.data.players ?? []) : [];
    },
  });

  const loadPlayers = () => queryClient.invalidateQueries({ queryKey: ["admin-players"] });

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    try {
      const res = await fetch("/api/v1/players", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          email: form.email || null,
          phone: form.phone || null,
          photoUrl: form.photoUrl || null,
          photoPublicId: form.photoPublicId || null,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success)
        throw new Error(json.error?.message ?? "Failed to create player");
      toast.success("Player added to verified pool");
      setOpen(false);
      await loadPlayers();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to create player");
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-white">Players Pool</h1>
          <p className="text-sm text-slate-400">
            Manage player profiles, duplicate checks, and auction eligibility.
          </p>
        </div>

        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="h-4 w-4" />
              Add Player
            </Button>
          </DialogTrigger>
          <DialogContent className="max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Register Verified Player</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleCreate} className="space-y-4">
              <CloudinaryUploader
                folder="players"
                value={form.photoUrl}
                label="Player Photo"
                onUploaded={({ url, publicId }) =>
                  setForm((p) => ({ ...p, photoUrl: url, photoPublicId: publicId }))
                }
              />
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label>Full Name</Label>
                  <Input
                    required
                    value={form.fullName}
                    onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <Label>Date of Birth</Label>
                  <Input
                    type="date"
                    required
                    value={form.dateOfBirth}
                    onChange={(e) => setForm({ ...form, dateOfBirth: e.target.value })}
                  />
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label>Playing Role</Label>
                  <Select
                    value={form.playingRole}
                    onValueChange={(v) => setForm({ ...form, playingRole: v })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {PLAYING_ROLES.map((r) => (
                        <SelectItem key={r} value={r}>
                          {r.replaceAll("_", " ")}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label>Batting Style</Label>
                  <Select
                    value={form.battingStyle}
                    onValueChange={(v) => setForm({ ...form, battingStyle: v })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {BATTING_STYLES.map((b) => (
                        <SelectItem key={b} value={b}>
                          {b.replaceAll("_", " ")}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label>Bowling Style</Label>
                  <Select
                    value={form.bowlingStyle}
                    onValueChange={(v) => setForm({ ...form, bowlingStyle: v })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {BOWLING_STYLES.map((b) => (
                        <SelectItem key={b} value={b}>
                          {b.replaceAll("_", " ")}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label>Base Price</Label>
                  <Input
                    type="number"
                    required
                    value={form.basePrice}
                    onChange={(e) => setForm({ ...form, basePrice: Number(e.target.value) })}
                  />
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label>Category</Label>
                  <Input
                    value={form.playerCategory}
                    onChange={(e) => setForm({ ...form, playerCategory: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <Label>Nationality</Label>
                  <Input
                    value={form.nationality}
                    onChange={(e) => setForm({ ...form, nationality: e.target.value })}
                  />
                </div>
              </div>
              <div className="flex items-center justify-between rounded-xl border border-slate-800 p-3">
                <span className="text-sm text-slate-300">Overseas Player</span>
                <Switch
                  checked={form.isOverseas}
                  onCheckedChange={(v) => setForm({ ...form, isOverseas: v })}
                />
              </div>
              <Button type="submit" className="w-full">
                Save Player
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {loading ? (
        <div className="text-sm text-slate-400">Loading players...</div>
      ) : players.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No players in pool"
          description="Create verified players directly or approve incoming player registrations."
        />
      ) : (
        <BentoSpotlight className="overflow-x-auto p-0">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-800 bg-slate-950/60 text-xs text-slate-400 uppercase">
              <tr>
                <th className="px-4 py-3">Player</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Base Price</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Auction</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {players.map((p) => (
                <tr key={p.id} className="hover:bg-slate-900/40">
                  <td className="px-4 py-3 font-medium text-white">
                    {p.fullName}
                    {p.isOverseas ? (
                      <span className="ml-2 rounded bg-cyan-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-cyan-300">
                        OS
                      </span>
                    ) : null}
                  </td>
                  <td className="px-4 py-3 text-slate-300">{p.playingRole.replaceAll("_", " ")}</td>
                  <td className="px-4 py-3 text-slate-300">{p.playerCategory}</td>
                  <td className="px-4 py-3 font-semibold text-amber-300 tabular-nums">
                    {formatCurrency(p.basePrice)}
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={p.verificationStatus} />
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-400">
                    {p.auctionEligible ? "Eligible" : "Hold"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </BentoSpotlight>
      )}
    </div>
  );
}
