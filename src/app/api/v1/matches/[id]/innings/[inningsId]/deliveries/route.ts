import { objectIdSchema } from "@/lib/validators/core.validators";
import { recordDeliverySchema } from "@/lib/validators/tournament-scoring.validators";
import { requireRole, requireSession } from "@/server/auth/rbac";
import { apiSuccess, handleApiError } from "@/server/errors/AppError";
import { recordDelivery } from "@/server/services/scoring.service";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string; inningsId: string }> }
) {
  try {
    const actor = await requireSession();
    requireRole(actor, ["SUPER_ADMIN", "LEAGUE_ADMIN", "SCORER"]);
    const { id, inningsId } = await context.params;
    const matchId = objectIdSchema.parse(id);
    const safeInningsId = objectIdSchema.parse(inningsId);
    const body = await request.json();
    const parsed = recordDeliverySchema.parse(body);
    const data = await recordDelivery(actor, matchId, safeInningsId, parsed);
    return apiSuccess(data, undefined, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
