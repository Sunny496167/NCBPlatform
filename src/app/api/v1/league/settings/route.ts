import { updateLeagueSettingsSchema } from "@/lib/validators/core.validators";
import { requireRole, requireSession } from "@/server/auth/rbac";
import { apiSuccess, handleApiError } from "@/server/errors/AppError";
import {
  getActiveLeague,
  getLeagueSettings,
  updateLeagueSettings,
} from "@/server/services/league.service";

export async function GET() {
  try {
    const actor = await requireSession();
    requireRole(actor, [
      "SUPER_ADMIN",
      "LEAGUE_ADMIN",
      "TOURNAMENT_MANAGER",
      "AUCTIONEER",
      "AUCTION_OPERATOR",
      "STATISTICIAN",
    ]);
    const league = await getActiveLeague();
    const settings = await getLeagueSettings(String(league._id));
    return apiSuccess({ settings });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: Request) {
  try {
    const actor = await requireSession();
    requireRole(actor, ["SUPER_ADMIN", "LEAGUE_ADMIN"]);
    const body = await request.json();
    const parsed = updateLeagueSettingsSchema.parse(body);
    const settings = await updateLeagueSettings(actor, parsed);
    return apiSuccess({ settings });
  } catch (error) {
    return handleApiError(error);
  }
}
