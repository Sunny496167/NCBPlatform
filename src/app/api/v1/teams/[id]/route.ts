import { objectIdSchema, updateTeamSchema } from "@/lib/validators/core.validators";
import { requireRole, requireSession } from "@/server/auth/rbac";
import { apiSuccess, handleApiError } from "@/server/errors/AppError";
import { updateTeam } from "@/server/services/team.service";

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const actor = await requireSession();
    requireRole(actor, ["SUPER_ADMIN", "LEAGUE_ADMIN", "TEAM_MANAGER"]);
    const { id } = await context.params;
    const safeId = objectIdSchema.parse(id);
    const body = await request.json();
    const parsed = updateTeamSchema.parse(body);
    const team = await updateTeam(actor, safeId, parsed);
    return apiSuccess({ team });
  } catch (error) {
    return handleApiError(error);
  }
}
