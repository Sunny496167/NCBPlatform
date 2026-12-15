import { apiSuccess, handleApiError } from "@/server/errors/AppError";
import { listPublicTeams } from "@/server/services/team.service";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const search = searchParams.get("search") ?? undefined;
    const season = searchParams.get("season") ?? undefined;
    const teams = await listPublicTeams({ search, season });
    return apiSuccess({ teams });
  } catch (error) {
    return handleApiError(error);
  }
}
