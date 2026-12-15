import { apiSuccess, handleApiError } from "@/server/errors/AppError";
import { listPublicTournaments } from "@/server/services/tournament.service";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const tournaments = await listPublicTournaments({
      status: searchParams.get("status") ?? undefined,
      season: searchParams.get("season") ?? undefined,
    });
    return apiSuccess({ tournaments });
  } catch (error) {
    return handleApiError(error);
  }
}
