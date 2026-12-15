import { apiSuccess, handleApiError } from "@/server/errors/AppError";
import { listPublicPlayers } from "@/server/services/player.service";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const data = await listPublicPlayers({
      role: searchParams.get("role") ?? undefined,
      category: searchParams.get("category") ?? undefined,
      search: searchParams.get("search") ?? undefined,
      page: Number(searchParams.get("page") ?? 1),
      limit: Number(searchParams.get("limit") ?? 24),
    });
    return apiSuccess(
      { players: data.players },
      { total: data.total, page: data.page, limit: data.limit }
    );
  } catch (error) {
    return handleApiError(error);
  }
}
