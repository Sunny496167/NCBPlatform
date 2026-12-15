"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import { useState, type ReactNode } from "react";
import {
  Activity,
  Award,
  CalendarDays,
  ClipboardCheck,
  Gavel,
  LayoutDashboard,
  LogOut,
  Menu,
  Radio,
  Settings,
  ShieldCheck,
  Trophy,
  UserCheck,
  Users,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { Role } from "@/types/enums";

interface NavItem {
  href: string;
  label: string;
  icon: typeof LayoutDashboard;
  roles: Role[];
}

const DASHBOARD_NAV: NavItem[] = [
  {
    href: "/dashboard",
    label: "Overview",
    icon: LayoutDashboard,
    roles: [
      "SUPER_ADMIN",
      "LEAGUE_ADMIN",
      "TOURNAMENT_MANAGER",
      "AUCTIONEER",
      "AUCTION_OPERATOR",
      "TEAM_MANAGER",
      "SCORER",
      "STATISTICIAN",
      "VIEWER",
    ],
  },
  {
    href: "/dashboard/league",
    label: "League & Settings",
    icon: Settings,
    roles: ["SUPER_ADMIN", "LEAGUE_ADMIN"],
  },
  {
    href: "/dashboard/teams",
    label: "Teams & Squads",
    icon: ShieldCheck,
    roles: ["SUPER_ADMIN", "LEAGUE_ADMIN", "TEAM_MANAGER"],
  },
  {
    href: "/dashboard/players",
    label: "Players Pool",
    icon: Users,
    roles: ["SUPER_ADMIN", "LEAGUE_ADMIN", "AUCTIONEER", "AUCTION_OPERATOR", "TOURNAMENT_MANAGER"],
  },
  {
    href: "/dashboard/registrations",
    label: "Verifications",
    icon: UserCheck,
    roles: ["SUPER_ADMIN", "LEAGUE_ADMIN", "VIEWER"],
  },
  {
    href: "/dashboard/auction/setup",
    label: "Auction Setup",
    icon: Gavel,
    roles: ["SUPER_ADMIN", "LEAGUE_ADMIN", "AUCTIONEER"],
  },
  {
    href: "/dashboard/auction/control",
    label: "Auction Control",
    icon: Radio,
    roles: ["SUPER_ADMIN", "LEAGUE_ADMIN", "AUCTIONEER", "AUCTION_OPERATOR"],
  },
  {
    href: "/dashboard/auction/team-bidding",
    label: "Team Bid Desk",
    icon: Award,
    roles: ["TEAM_MANAGER", "SUPER_ADMIN"],
  },
  {
    href: "/dashboard/tournaments",
    label: "Tournaments",
    icon: Trophy,
    roles: ["SUPER_ADMIN", "LEAGUE_ADMIN", "TOURNAMENT_MANAGER"],
  },
  {
    href: "/dashboard/matches",
    label: "Matches & Scoring",
    icon: CalendarDays,
    roles: ["SUPER_ADMIN", "LEAGUE_ADMIN", "TOURNAMENT_MANAGER", "TEAM_MANAGER", "SCORER"],
  },
  {
    href: "/dashboard/users",
    label: "Staff & Audit",
    icon: ClipboardCheck,
    roles: ["SUPER_ADMIN", "LEAGUE_ADMIN", "STATISTICIAN"],
  },
];

export function DashboardShell({
  user,
  children,
}: {
  user: { name: string; email: string; role: Role };
  children: ReactNode;
}) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  const visibleLinks = DASHBOARD_NAV.filter((item) => item.roles.includes(user.role));

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between p-4">
      <div>
        <Link href="/" className="mb-6 flex items-center gap-2.5 px-2">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-400 to-cyan-500 text-slate-950">
            <Activity className="h-5 w-5" />
          </div>
          <div>
            <div className="font-display text-sm font-bold text-white">NCB Operations</div>
            <div className="text-[10px] font-semibold tracking-widest text-emerald-400 uppercase">
              {user.role.replaceAll("_", " ")}
            </div>
          </div>
        </Link>

        <nav className="space-y-1">
          {visibleLinks.map((item) => {
            const active =
              item.href === "/dashboard"
                ? pathname === "/dashboard"
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={cn(
                  "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all",
                  active
                    ? "bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-500/30"
                    : "text-slate-400 hover:bg-slate-800/60 hover:text-slate-100"
                )}
              >
                <item.icon className="h-4 w-4 shrink-0" />
                {item.label}
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="border-t border-slate-800/80 pt-4">
        <div className="mb-3 rounded-xl bg-slate-900/80 p-3">
          <div className="truncate text-sm font-semibold text-white">{user.name}</div>
          <div className="truncate text-xs text-slate-400">{user.email}</div>
        </div>
        <div className="flex gap-2">
          <Button asChild variant="outline" size="sm" className="flex-1">
            <Link href="/">Public Site</Link>
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => signOut({ callbackUrl: "/login" })}
            title="Sign out"
          >
            <LogOut className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#060911] text-slate-100">
      <aside className="hidden w-64 shrink-0 border-r border-slate-800/80 bg-[#090e1a] lg:block">
        {sidebarContent}
      </aside>

      {mobileOpen ? (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 w-64 border-r border-slate-800 bg-[#090e1a]">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="absolute top-3 right-3 rounded-lg p-1.5 text-slate-400 hover:bg-slate-800"
            >
              <X className="h-4 w-4" />
            </button>
            {sidebarContent}
          </aside>
        </div>
      ) : null}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 items-center justify-between border-b border-slate-800/80 bg-[#090e1a]/70 px-4 lg:hidden">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="rounded-lg border border-slate-800 p-2 text-slate-300"
          >
            <Menu className="h-4 w-4" />
          </button>
          <span className="font-display text-sm font-bold text-white">NCB Operations Console</span>
          <Link href="/" className="text-xs font-semibold text-emerald-400">
            Public
          </Link>
        </header>
        <main className="flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
