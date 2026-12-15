import { objectIdSchema } from "@/lib/validators/core.validators";
import { tossSchema } from "@/lib/validators/tournament-scoring.validators";
import { requireRole, requireSession } from "@/server/auth/rbac";
import { apiSuccess, handleApiError } from "@/server/errors/AppError";
import { recordToss } from "@/server/services/tournament.service";

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const actor = await requireSession();
    requireRole(actor, ["SUPER_ADMIN", "LEAGUE_ADMIN", "TOURNAMENT_MANAGER", "SCORER"]);
    const { id } = await context.params;
    const matchId = objectIdSchema.parse(id);
    const body = await request.json();
    const parsed = tossSchema.parse(body);
    const match = await recordToss(actor, matchId, parsed);
    return apiSuccess({ match });
  } catch (error) {
    return handleApiError(error);
  }
}
