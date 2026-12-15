import { objectIdSchema } from "@/lib/validators/core.validators";
import { apiSuccess, handleApiError } from "@/server/errors/AppError";
import { getPublicPlayerLeaderboard } from "@/server/services/statistics.service";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const rawTid = searchParams.get("tournamentId");
    const sortBy = searchParams.get("sortBy") as
      "runs" | "wickets" | "strikeRate" | "economy" | null;
    const leaderboard = await getPublicPlayerLeaderboard({
      tournamentId: rawTid ? objectIdSchema.parse(rawTid) : undefined,
      sortBy: sortBy ?? "runs",
      limit: Number(searchParams.get("limit") ?? 25),
    });
    return apiSuccess({ leaderboard });
  } catch (error) {
    return handleApiError(error);
  }
}
