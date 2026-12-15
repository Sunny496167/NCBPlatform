import { requireRole, requireSession } from "@/server/auth/rbac";
import { connectDB } from "@/server/db/mongoose";
import { apiSuccess, handleApiError } from "@/server/errors/AppError";
import { AuditLogModel } from "@/server/models/league.models";

export async function GET(request: Request) {
  try {
    const actor = await requireSession();
    requireRole(actor, ["SUPER_ADMIN", "LEAGUE_ADMIN", "STATISTICIAN"]);
    await connectDB();

    const { searchParams } = new URL(request.url);
    const limit = Math.min(200, Math.max(1, Number(searchParams.get("limit") ?? 50) || 50));
    const entityType = searchParams.get("entityType");

    const filter: Record<string, unknown> = { leagueId: actor.leagueId };
    if (entityType) filter.entityType = entityType;

    const logs = await AuditLogModel.find(filter).sort({ occurredAt: -1 }).limit(limit).lean();
    return apiSuccess({ logs });
  } catch (error) {
    return handleApiError(error);
  }
}
