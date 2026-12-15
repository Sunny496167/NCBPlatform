import { requireSession } from "@/server/auth/rbac";
import { apiSuccess, handleApiError } from "@/server/errors/AppError";

export async function GET() {
  try {
    const user = await requireSession({ allowPasswordPending: true });
    return apiSuccess({ user });
  } catch (error) {
    return handleApiError(error);
  }
}
