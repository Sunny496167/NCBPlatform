"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, UserCheck, X } from "lucide-react";
import { toast } from "sonner";
import { BentoSpotlight } from "@/components/ui/bento-spotlight";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/shared/empty-state";
import { StatusBadge } from "@/components/shared/status-badge";
import { formatCurrency } from "@/lib/utils";

interface RegItem {
  _id: string;
  season: string;
  status: string;
  requestedCategory?: string;
  requestedBasePrice?: number;
  playerId?: {
    fullName: string;
    playingRole: string;
    nationality: string;
    basePrice: number;
  };
}

export default function RegistrationsDashboardPage() {
  const queryClient = useQueryClient();
  const { data: regs = [], isLoading: loading } = useQuery<RegItem[]>({
    queryKey: ["registrations"],
    queryFn: async () => {
      const res = await fetch("/api/v1/registrations");
      const json = await res.json();
      return json.success ? (json.data.registrations ?? []) : [];
    },
  });

  const loadRegs = () => queryClient.invalidateQueries({ queryKey: ["registrations"] });

  async function decide(id: string, decision: "APPROVED" | "REJECTED") {
    const res = await fetch(`/api/v1/registrations/${id}/verify`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ decision }),
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      toast.error(json.error?.message ?? "Verification failed");
      return;
    }
    toast.success(`Registration ${decision.toLowerCase()}`);
    await loadRegs();
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-white">Player Verifications</h1>
        <p className="text-sm text-slate-400">
          Review incoming player registrations before admitting them to the auction pool.
        </p>
      </div>

      {loading ? (
        <div className="text-sm text-slate-400">Loading registrations...</div>
      ) : regs.length === 0 ? (
        <EmptyState
          icon={UserCheck}
          title="No pending registrations"
          description="Player applications submitted via the registration workflow will appear here for review."
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {regs.map((r) => (
            <BentoSpotlight key={r._id}>
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h3 className="font-display text-lg font-bold text-white">
                    {r.playerId?.fullName ?? "Applicant"}
                  </h3>
                  <p className="text-xs text-slate-400">
                    Season {r.season} · {r.playerId?.playingRole?.replaceAll("_", " ")} ·{" "}
                    {formatCurrency(r.requestedBasePrice ?? r.playerId?.basePrice ?? 0)}
                  </p>
                </div>
                <StatusBadge status={r.status} />
              </div>

              {r.status === "SUBMITTED" || r.status === "UNDER_REVIEW" ? (
                <div className="mt-4 flex gap-2">
                  <Button size="sm" onClick={() => decide(r._id, "APPROVED")}>
                    <Check className="h-3.5 w-3.5" />
                    Approve
                  </Button>
                  <Button size="sm" variant="destructive" onClick={() => decide(r._id, "REJECTED")}>
                    <X className="h-3.5 w-3.5" />
                    Reject
                  </Button>
                </div>
              ) : null}
            </BentoSpotlight>
          ))}
        </div>
      )}
    </div>
  );
}
