import { createPlayerSchema } from "@/lib/validators/core.validators";
import { requireRole, requireSession } from "@/server/auth/rbac";
import { apiSuccess, handleApiError } from "@/server/errors/AppError";
import { createPlayer, listAdminPlayers } from "@/server/services/player.service";

export async function GET() {
  try {
    const actor = await requireSession();
    requireRole(actor, [
      "SUPER_ADMIN",
      "LEAGUE_ADMIN",
      "AUCTIONEER",
      "AUCTION_OPERATOR",
      "TOURNAMENT_MANAGER",
      "STATISTICIAN",
    ]);
    const players = await listAdminPlayers(actor.leagueId);
    return apiSuccess({ players });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const actor = await requireSession();
    requireRole(actor, ["SUPER_ADMIN", "LEAGUE_ADMIN"]);
    const body = await request.json();
    const parsed = createPlayerSchema.parse(body);
    const player = await createPlayer(actor, parsed);
    return apiSuccess({ player }, undefined, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
