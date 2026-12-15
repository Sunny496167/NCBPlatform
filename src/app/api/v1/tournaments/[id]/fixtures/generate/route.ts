import { objectIdSchema } from "@/lib/validators/core.validators";
import { generateFixturesSchema } from "@/lib/validators/tournament-scoring.validators";
import { requireRole, requireSession } from "@/server/auth/rbac";
import { apiSuccess, handleApiError } from "@/server/errors/AppError";
import { generateTournamentFixtures } from "@/server/services/tournament.service";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const actor = await requireSession();
    requireRole(actor, ["SUPER_ADMIN", "LEAGUE_ADMIN", "TOURNAMENT_MANAGER"]);
    const { id } = await context.params;
    const safeId = objectIdSchema.parse(id);
    const body = await request.json();
    const parsed = generateFixturesSchema.parse(body);
    const fixtures = await generateTournamentFixtures(actor, safeId, parsed);
    return apiSuccess({ fixtures }, undefined, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
