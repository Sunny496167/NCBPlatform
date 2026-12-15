import { objectIdSchema, updateUserSchema } from "@/lib/validators/core.validators";
import { requireRole, requireSession } from "@/server/auth/rbac";
import { apiSuccess, handleApiError } from "@/server/errors/AppError";
import { updateStaffUser } from "@/server/services/auth-user.service";

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const actor = await requireSession();
    requireRole(actor, ["SUPER_ADMIN", "LEAGUE_ADMIN"]);
    const { id } = await context.params;
    const safeId = objectIdSchema.parse(id);
    const body = await request.json();
    const parsed = updateUserSchema.parse(body);
    const user = await updateStaffUser(actor, safeId, parsed);
    return apiSuccess({ user });
  } catch (error) {
    return handleApiError(error);
  }
}
