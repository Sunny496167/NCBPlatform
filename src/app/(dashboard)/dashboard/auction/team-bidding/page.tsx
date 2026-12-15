import { auth } from "@/server/auth/auth";
import { LiveAuctionBoard } from "@/features/auction/components/live-auction-board";

export default async function TeamBiddingDeskPage() {
  const session = await auth();
  const teamId = session?.user?.assignedTeamId ?? null;

  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-display text-2xl font-bold text-white">Team Bidding Desk</h1>
        <p className="text-sm text-slate-400">
          Place real-time bids for your franchise with automatic squad-cap and purse-reserve
          enforcement.
        </p>
      </div>
      <LiveAuctionBoard mode="team" myTeamId={teamId} />
    </div>
  );
}
