import { Badge } from "@/components/ui/badge";

export function LivePulseBadge({ label = "LIVE" }: { label?: string }) {
  return (
    <Badge variant="live" className="gap-1.5 font-bold tracking-widest uppercase">
      <span className="relative flex h-2 w-2">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-rose-400 opacity-75" />
        <span className="relative inline-flex h-2 w-2 rounded-full bg-rose-500" />
      </span>
      {label}
    </Badge>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const upper = status.toUpperCase();
  if (upper === "LIVE") return <LivePulseBadge label="LIVE" />;
  if (["SOLD", "ACTIVE", "COMPLETED", "APPROVED", "VERIFIED"].includes(upper)) {
    return <Badge variant="default">{status}</Badge>;
  }
  if (
    ["PAUSED", "PENDING", "UNDER_REVIEW", "INNINGS_BREAK", "SCHEDULED", "UPCOMING"].includes(upper)
  ) {
    return <Badge variant="gold">{status.replaceAll("_", " ")}</Badge>;
  }
  if (["UNSOLD", "REJECTED", "CANCELLED", "ABANDONED", "SUSPENDED"].includes(upper)) {
    return <Badge variant="destructive">{status.replaceAll("_", " ")}</Badge>;
  }
  return <Badge variant="secondary">{status.replaceAll("_", " ")}</Badge>;
}
