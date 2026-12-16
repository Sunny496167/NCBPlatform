import { notFound } from "next/navigation";
import { PublicNavbar } from "@/components/shared/public-navbar";
import {
  PublicMatchCenter,
  type PublicMatchCenterPayload,
} from "@/features/scoring/components/public-match-center";
import { getPublicMatchCenter } from "@/server/services/tournament.service";

export const dynamic = "force-dynamic";

export default async function PublicMatchDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  let initialData: PublicMatchCenterPayload;
  try {
    const raw = await getPublicMatchCenter(id);
    initialData = JSON.parse(JSON.stringify(raw)) as PublicMatchCenterPayload;
  } catch {
    notFound();
  }

  return (
    <div className="min-h-screen bg-[#060911]">
      <PublicNavbar />
      <main className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
        <PublicMatchCenter matchId={id} initialData={initialData} />
      </main>
    </div>
  );
}
