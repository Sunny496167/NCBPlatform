import { assignTeamPlayerSchema, objectIdSchema } from "@/lib/validators/core.validators";
import { requireRole, requireSession } from "@/server/auth/rbac";
import { apiSuccess, handleApiError } from "@/server/errors/AppError";
import { assignPlayerToTeam } from "@/server/services/team.service";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const actor = await requireSession();
    requireRole(actor, ["SUPER_ADMIN", "LEAGUE_ADMIN"]);
    const { id } = await context.params;
    const safeId = objectIdSchema.parse(id);
    const body = await request.json();
    const parsed = assignTeamPlayerSchema.parse(body);
    const data = await assignPlayerToTeam(actor, safeId, parsed);
    return apiSuccess(data, undefined, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
