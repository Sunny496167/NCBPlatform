import { Trophy } from "lucide-react";

export default function SetupHomePage() {
  return (
    <main className="stadium-grid flex min-h-screen flex-col items-center justify-center px-6 py-16 text-center">
      <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-1 text-xs font-semibold tracking-widest text-emerald-300 uppercase">
        <Trophy className="h-3.5 w-3.5" />
        NCB Premier League Platform
      </div>
      <h1 className="font-display text-4xl font-bold tracking-tight text-white sm:text-5xl">
        Foundation Ready
      </h1>
      <p className="mt-3 max-w-xl text-sm text-slate-400 sm:text-base">
        Next.js App Router, TypeScript strict mode, MongoDB, Redis, Socket.IO, and Tailwind CSS
        configured. Proceeding to domain modules.
      </p>
    </main>
  );
}
