import { createUserSchema } from "@/lib/validators/core.validators";
import { requireRole, requireSession } from "@/server/auth/rbac";
import { apiSuccess, handleApiError } from "@/server/errors/AppError";
import { createStaffUser, listUsers } from "@/server/services/auth-user.service";

export async function GET() {
  try {
    const actor = await requireSession();
    requireRole(actor, ["SUPER_ADMIN", "LEAGUE_ADMIN"]);
    const users = await listUsers(actor);
    return apiSuccess({ users });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const actor = await requireSession();
    requireRole(actor, ["SUPER_ADMIN", "LEAGUE_ADMIN"]);
    const body = await request.json();
    const parsed = createUserSchema.parse(body);
    const user = await createStaffUser(actor, parsed);
    return apiSuccess({ user }, undefined, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
