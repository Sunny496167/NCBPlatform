import { requireSession } from "@/server/auth/rbac";
import { apiSuccess, handleApiError } from "@/server/errors/AppError";
import { revokeAllUserSessions } from "@/server/services/auth-user.service";

export async function POST() {
  try {
    const user = await requireSession({ allowPasswordPending: true });
    const data = await revokeAllUserSessions(user.id, "USER_LOGOUT_ALL");
    return apiSuccess(data);
  } catch (error) {
    return handleApiError(error);
  }
}
