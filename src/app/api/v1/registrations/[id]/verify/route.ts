import { objectIdSchema, verifyRegistrationSchema } from "@/lib/validators/core.validators";
import { requireRole, requireSession } from "@/server/auth/rbac";
import { apiSuccess, handleApiError } from "@/server/errors/AppError";
import { verifyPlayerRegistration } from "@/server/services/player.service";

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const actor = await requireSession();
    requireRole(actor, ["SUPER_ADMIN", "LEAGUE_ADMIN"]);
    const { id } = await context.params;
    const safeId = objectIdSchema.parse(id);
    const body = await request.json();
    const parsed = verifyRegistrationSchema.parse(body);
    const data = await verifyPlayerRegistration(actor, safeId, parsed);
    return apiSuccess(data);
  } catch (error) {
    return handleApiError(error);
  }
}
