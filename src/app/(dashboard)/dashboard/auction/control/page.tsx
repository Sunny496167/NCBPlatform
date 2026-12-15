import { LiveAuctionBoard } from "@/features/auction/components/live-auction-board";

export default function AuctionControlRoomPage() {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-display text-2xl font-bold text-white">Auction Control Room</h1>
        <p className="text-sm text-slate-400">
          Authoritative auctioneer & operator desk for live lot progression, proxy bids, and hammer
          decisions.
        </p>
      </div>
      <LiveAuctionBoard mode="control" />
    </div>
  );
}
