import { createTeamSchema } from "@/lib/validators/core.validators";
import { requireRole, requireSession } from "@/server/auth/rbac";
import { apiSuccess, handleApiError } from "@/server/errors/AppError";
import { createTeam } from "@/server/services/team.service";

export async function POST(request: Request) {
  try {
    const actor = await requireSession();
    requireRole(actor, ["SUPER_ADMIN", "LEAGUE_ADMIN"]);
    const body = await request.json();
    const parsed = createTeamSchema.parse(body);
    const team = await createTeam(actor, parsed);
    return apiSuccess({ team }, undefined, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
