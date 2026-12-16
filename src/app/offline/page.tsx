"use client";

import Link from "next/link";
import { RefreshCw, WifiOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BentoSpotlight } from "@/components/ui/bento-spotlight";

export default function OfflinePage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#060911] px-4">
      <BentoSpotlight className="max-w-md text-center">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-amber-500/40 bg-amber-500/15 text-amber-300">
          <WifiOff className="h-7 w-7" />
        </div>
        <h1 className="font-display text-2xl font-bold text-white">You&apos;re Offline</h1>
        <p className="mt-2 text-sm text-slate-400">
          Live match scorecards, player auctions, and tournament updates require an active internet
          connection.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Button onClick={() => window.location.reload()}>
            <RefreshCw className="h-4 w-4" /> Retry Connection
          </Button>
          <Button asChild variant="outline">
            <Link href="/">Back to Home</Link>
          </Button>
        </div>
      </BentoSpotlight>
    </div>
  );
}
