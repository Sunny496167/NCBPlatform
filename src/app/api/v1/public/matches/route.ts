import { objectIdSchema } from "@/lib/validators/core.validators";
import { apiSuccess, handleApiError } from "@/server/errors/AppError";
import { listPublicMatches } from "@/server/services/tournament.service";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const rawTid = searchParams.get("tournamentId");
    const rawTeamId = searchParams.get("teamId");
    const matches = await listPublicMatches({
      status: searchParams.get("status") ?? undefined,
      tournamentId: rawTid ? objectIdSchema.parse(rawTid) : undefined,
      teamId: rawTeamId ? objectIdSchema.parse(rawTeamId) : undefined,
      limit: Number(searchParams.get("limit") ?? 40),
    });
    return apiSuccess({ matches });
  } catch (error) {
    return handleApiError(error);
  }
}
