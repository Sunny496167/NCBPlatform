import { objectIdSchema } from "@/lib/validators/core.validators";
import { startInningsSchema } from "@/lib/validators/tournament-scoring.validators";
import { requireRole, requireSession } from "@/server/auth/rbac";
import { apiSuccess, handleApiError } from "@/server/errors/AppError";
import { startInnings } from "@/server/services/scoring.service";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const actor = await requireSession();
    requireRole(actor, ["SUPER_ADMIN", "LEAGUE_ADMIN", "SCORER"]);
    const { id } = await context.params;
    const matchId = objectIdSchema.parse(id);
    const body = await request.json();
    const parsed = startInningsSchema.parse(body);
    const data = await startInnings(actor, matchId, parsed);
    return apiSuccess(data, undefined, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
