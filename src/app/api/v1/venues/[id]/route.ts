import { objectIdSchema } from "@/lib/validators/core.validators";
import { requireRole, requireSession } from "@/server/auth/rbac";
import { apiSuccess, handleApiError } from "@/server/errors/AppError";
import { deleteVenue } from "@/server/services/venue.service";

export async function DELETE(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const actor = await requireSession();
    requireRole(actor, ["SUPER_ADMIN", "LEAGUE_ADMIN"]);
    const { id } = await context.params;
    const safeId = objectIdSchema.parse(id);
    const data = await deleteVenue(actor, safeId);
    return apiSuccess(data);
  } catch (error) {
    return handleApiError(error);
  }
}
