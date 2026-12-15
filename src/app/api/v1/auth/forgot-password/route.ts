import { forgotPasswordSchema } from "@/lib/validators/core.validators";
import { apiSuccess, handleApiError } from "@/server/errors/AppError";
import { enforceRateLimit, getClientIp } from "@/server/middleware/rateLimit";
import { initiatePasswordReset } from "@/server/services/auth-user.service";

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    await enforceRateLimit(`forgot:${ip}`, 5, 900);

    const body = await request.json();
    const { email } = forgotPasswordSchema.parse(body);
    await initiatePasswordReset(email);
    return apiSuccess({
      message: "If an active account exists for this email, a password reset link has been issued.",
    });
  } catch (error) {
    return handleApiError(error);
  }
}
