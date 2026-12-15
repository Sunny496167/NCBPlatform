import { changePasswordSchema } from "@/lib/validators/core.validators";
import { requireSession } from "@/server/auth/rbac";
import { apiSuccess, handleApiError } from "@/server/errors/AppError";
import { changeOwnPassword } from "@/server/services/auth-user.service";

export async function POST(request: Request) {
  try {
    const user = await requireSession({ allowPasswordPending: true });
    const body = await request.json();
    const parsed = changePasswordSchema.parse(body);
    const data = await changeOwnPassword(user, parsed);
    return apiSuccess(data);
  } catch (error) {
    return handleApiError(error);
  }
}
