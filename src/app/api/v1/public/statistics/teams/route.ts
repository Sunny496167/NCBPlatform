import { objectIdSchema } from "@/lib/validators/core.validators";
import { apiSuccess, handleApiError } from "@/server/errors/AppError";
import { getPublicTeamStatistics } from "@/server/services/statistics.service";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const rawTid = searchParams.get("tournamentId");
    const teamStats = await getPublicTeamStatistics(
      rawTid ? objectIdSchema.parse(rawTid) : undefined
    );
    return apiSuccess({ teamStats });
  } catch (error) {
    return handleApiError(error);
  }
}
