import { registerSchema } from "@/lib/validators/core.validators";
import { apiSuccess, handleApiError } from "@/server/errors/AppError";
import { enforceRateLimit, getClientIp } from "@/server/middleware/rateLimit";
import { registerPublicUser } from "@/server/services/auth-user.service";

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    await enforceRateLimit(`register:${ip}`, 10, 900);

    const body = await request.json();
    const parsed = registerSchema.parse(body);
    const data = await registerPublicUser(parsed);
    return apiSuccess(data, undefined, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
