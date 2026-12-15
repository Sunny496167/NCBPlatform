import { createVenueSchema } from "@/lib/validators/core.validators";
import { requireRole, requireSession } from "@/server/auth/rbac";
import { apiSuccess, handleApiError } from "@/server/errors/AppError";
import { createVenue, listVenues } from "@/server/services/venue.service";

export async function GET() {
  try {
    const venues = await listVenues();
    return apiSuccess({ venues });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const actor = await requireSession();
    requireRole(actor, ["SUPER_ADMIN", "LEAGUE_ADMIN", "TOURNAMENT_MANAGER"]);
    const body = await request.json();
    const parsed = createVenueSchema.parse(body);
    const venue = await createVenue(actor, parsed);
    return apiSuccess({ venue }, undefined, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
