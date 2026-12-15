import { objectIdSchema } from "@/lib/validators/core.validators";
import { enrollTournamentTeamsSchema } from "@/lib/validators/tournament-scoring.validators";
import { requireRole, requireSession } from "@/server/auth/rbac";
import { apiSuccess, handleApiError } from "@/server/errors/AppError";
import { enrollTournamentTeams } from "@/server/services/tournament.service";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const actor = await requireSession();
    requireRole(actor, ["SUPER_ADMIN", "LEAGUE_ADMIN", "TOURNAMENT_MANAGER"]);
    const { id } = await context.params;
    const safeId = objectIdSchema.parse(id);
    const body = await request.json();
    const parsed = enrollTournamentTeamsSchema.parse(body);
    const tournamentTeams = await enrollTournamentTeams(actor, safeId, parsed);
    return apiSuccess({ tournamentTeams });
  } catch (error) {
    return handleApiError(error);
  }
}
