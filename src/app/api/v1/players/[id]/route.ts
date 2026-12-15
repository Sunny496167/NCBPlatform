import { objectIdSchema, updatePlayerSchema } from "@/lib/validators/core.validators";
import { requireRole, requireSession } from "@/server/auth/rbac";
import { apiSuccess, handleApiError } from "@/server/errors/AppError";
import { updatePlayer } from "@/server/services/player.service";

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const actor = await requireSession();
    requireRole(actor, ["SUPER_ADMIN", "LEAGUE_ADMIN"]);
    const { id } = await context.params;
    const safeId = objectIdSchema.parse(id);
    const body = await request.json();
    const parsed = updatePlayerSchema.parse(body);
    const player = await updatePlayer(actor, safeId, parsed);
    return apiSuccess({ player });
  } catch (error) {
    return handleApiError(error);
  }
}
