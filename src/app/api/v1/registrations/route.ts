import { submitRegistrationSchema } from "@/lib/validators/core.validators";
import { requireRole, requireSession } from "@/server/auth/rbac";
import { apiSuccess, handleApiError } from "@/server/errors/AppError";
import { enforceRateLimit } from "@/server/middleware/rateLimit";
import { listRegistrations, submitPlayerRegistration } from "@/server/services/player.service";

export async function GET(request: Request) {
  try {
    const actor = await requireSession();
    requireRole(actor, ["SUPER_ADMIN", "LEAGUE_ADMIN"]);
    const { searchParams } = new URL(request.url);
    const registrations = await listRegistrations(
      actor.leagueId,
      searchParams.get("status") ?? undefined
    );
    return apiSuccess({ registrations });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const actor = await requireSession();
    await enforceRateLimit(`reg:${actor.id}`, 5, 3600);
    const body = await request.json();
    const parsed = submitRegistrationSchema.parse(body);
    const data = await submitPlayerRegistration(actor, parsed);
    return apiSuccess(data, undefined, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
