import { PublicNavbar } from "@/components/shared/public-navbar";
import { LiveAuctionBoard } from "@/features/auction/components/live-auction-board";

export default function PublicAuctionPage() {
  return (
    <div className="min-h-screen bg-[#060911]">
      <PublicNavbar />
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        <div className="mb-6">
          <h1 className="font-display text-3xl font-bold text-white">Live Player Auction</h1>
          <p className="text-sm text-slate-400">
            Real-time auction broadcast with live franchise purse balances and bid ticker.
          </p>
        </div>
        <LiveAuctionBoard mode="public" />
      </main>
    </div>
  );
}
