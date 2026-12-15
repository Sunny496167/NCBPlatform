import { updateLeagueSchema } from "@/lib/validators/core.validators";
import { requireRole, requireSession } from "@/server/auth/rbac";
import { apiSuccess, handleApiError } from "@/server/errors/AppError";
import { updateLeagueProfile } from "@/server/services/league.service";

export async function PATCH(request: Request) {
  try {
    const actor = await requireSession();
    requireRole(actor, ["SUPER_ADMIN", "LEAGUE_ADMIN"]);
    const body = await request.json();
    const parsed = updateLeagueSchema.parse(body);
    const league = await updateLeagueProfile(actor, parsed);
    return apiSuccess({ league });
  } catch (error) {
    return handleApiError(error);
  }
}
