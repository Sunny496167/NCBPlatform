import { objectIdSchema } from "@/lib/validators/core.validators";
import { playingXiSchema } from "@/lib/validators/tournament-scoring.validators";
import { requireRole, requireSession } from "@/server/auth/rbac";
import { apiSuccess, handleApiError } from "@/server/errors/AppError";
import { updatePlayingXI } from "@/server/services/tournament.service";

export async function PUT(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const actor = await requireSession();
    requireRole(actor, [
      "SUPER_ADMIN",
      "LEAGUE_ADMIN",
      "TOURNAMENT_MANAGER",
      "TEAM_MANAGER",
      "SCORER",
    ]);
    const { id } = await context.params;
    const matchId = objectIdSchema.parse(id);
    const body = await request.json();
    const parsed = playingXiSchema.parse(body);
    const match = await updatePlayingXI(actor, matchId, parsed);
    return apiSuccess({ match });
  } catch (error) {
    return handleApiError(error);
  }
}
