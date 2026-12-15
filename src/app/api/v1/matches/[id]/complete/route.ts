import { objectIdSchema } from "@/lib/validators/core.validators";
import { completeMatchSchema } from "@/lib/validators/tournament-scoring.validators";
import { requireRole, requireSession } from "@/server/auth/rbac";
import { apiSuccess, handleApiError } from "@/server/errors/AppError";
import { completeMatch } from "@/server/services/scoring.service";

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const actor = await requireSession();
    requireRole(actor, ["SUPER_ADMIN", "LEAGUE_ADMIN", "SCORER"]);
    const { id } = await context.params;
    const matchId = objectIdSchema.parse(id);
    const body = await request.json();
    const parsed = completeMatchSchema.parse(body);
    const match = await completeMatch(actor, matchId, parsed);
    return apiSuccess({ match });
  } catch (error) {
    return handleApiError(error);
  }
}
