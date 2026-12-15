import { resetPasswordSchema } from "@/lib/validators/core.validators";
import { apiSuccess, handleApiError } from "@/server/errors/AppError";
import { enforceRateLimit, getClientIp } from "@/server/middleware/rateLimit";
import { resetPasswordWithToken } from "@/server/services/auth-user.service";

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    await enforceRateLimit(`reset:${ip}`, 5, 900);

    const body = await request.json();
    const parsed = resetPasswordSchema.parse(body);
    const data = await resetPasswordWithToken(parsed);
    return apiSuccess(data);
  } catch (error) {
    return handleApiError(error);
  }
}
