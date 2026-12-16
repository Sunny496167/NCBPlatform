"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSession } from "next-auth/react";
import { Gavel, Radio, Shield, Trophy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { InstallAppButton } from "@/components/pwa/install-app-button";
import { cn } from "@/lib/utils";

const PUBLIC_LINKS = [
  { href: "/", label: "Home" },
  { href: "/matches", label: "Matches" },
  { href: "/tournaments", label: "Tournaments" },
  { href: "/auction", label: "Live Auction", icon: Gavel },
  { href: "/teams", label: "Teams" },
  { href: "/players", label: "Players" },
  { href: "/stats", label: "Stats" },
  { href: "/league", label: "League" },
];

export function PublicNavbar() {
  const pathname = usePathname();
  const { data: session } = useSession();

  return (
    <header className="sticky top-0 z-40 border-b border-slate-800/80 bg-[#060911]/85 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-400 to-cyan-500 text-slate-950 shadow-lg shadow-emerald-500/20">
            <Trophy className="h-5 w-5" />
          </div>
          <div className="leading-tight">
            <span className="font-display block text-base font-bold tracking-tight text-white">
              NCBPL
            </span>
            <span className="block text-[10px] font-semibold tracking-widest text-emerald-400 uppercase">
              Cricket Operations
            </span>
          </div>
        </Link>

        <nav className="hidden items-center gap-1 lg:flex">
          {PUBLIC_LINKS.map((item) => {
            const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors",
                  active
                    ? "bg-emerald-500/15 text-emerald-300"
                    : "text-slate-300 hover:bg-slate-800/60 hover:text-white"
                )}
              >
                {item.icon ? <item.icon className="h-3.5 w-3.5 text-amber-400" /> : null}
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-2">
          <InstallAppButton
            label="Install"
            size="sm"
            variant="ghost"
            hideWhenInstalled
            className="hidden sm:inline-flex"
          />
          <Link href="/matches?status=LIVE" className="hidden sm:inline-flex">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-500/35 bg-rose-500/10 px-2.5 py-1 text-xs font-semibold text-rose-300">
              <Radio className="h-3 w-3 animate-pulse" />
              Live Center
            </span>
          </Link>
          {session?.user ? (
            <Button asChild size="sm">
              <Link href="/dashboard">
                <Shield className="h-3.5 w-3.5" />
                Console
              </Link>
            </Button>
          ) : (
            <Button asChild size="sm" variant="outline">
              <Link href="/login">Sign In</Link>
            </Button>
          )}
        </div>
      </div>
    </header>
  );
}
