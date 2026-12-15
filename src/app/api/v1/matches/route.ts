import { createMatchSchema } from "@/lib/validators/tournament-scoring.validators";
import { requireRole, requireSession } from "@/server/auth/rbac";
import { apiSuccess, handleApiError } from "@/server/errors/AppError";
import { createMatch } from "@/server/services/tournament.service";

export async function POST(request: Request) {
  try {
    const actor = await requireSession();
    requireRole(actor, ["SUPER_ADMIN", "LEAGUE_ADMIN", "TOURNAMENT_MANAGER"]);
    const body = await request.json();
    const parsed = createMatchSchema.parse(body);
    const match = await createMatch(actor, parsed);
    return apiSuccess({ match }, undefined, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
