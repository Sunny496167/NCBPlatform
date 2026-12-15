import { z } from "zod";
import { objectIdSchema } from "@/lib/validators/core.validators";
import { requireRole, requireSession } from "@/server/auth/rbac";
import { apiSuccess, handleApiError } from "@/server/errors/AppError";
import { recomputeAllStatistics } from "@/server/services/statistics.service";

const recomputeSchema = z.object({
  tournamentId: objectIdSchema.optional(),
});

export async function POST(request: Request) {
  try {
    const actor = await requireSession();
    requireRole(actor, ["SUPER_ADMIN", "STATISTICIAN"]);
    const body = await request.json().catch(() => ({}));
    const parsed = recomputeSchema.parse(body);
    const data = await recomputeAllStatistics(actor.leagueId, parsed.tournamentId);
    return apiSuccess(data);
  } catch (error) {
    return handleApiError(error);
  }
}
