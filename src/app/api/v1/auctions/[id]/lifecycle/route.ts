import { auctionLifecycleSchema } from "@/lib/validators/auction.validators";
import { objectIdSchema } from "@/lib/validators/core.validators";
import { requireRole, requireSession } from "@/server/auth/rbac";
import { apiSuccess, handleApiError } from "@/server/errors/AppError";
import { transitionAuctionLifecycle } from "@/server/services/auction.service";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const actor = await requireSession();
    requireRole(actor, ["SUPER_ADMIN", "LEAGUE_ADMIN", "AUCTIONEER"]);
    const { id } = await context.params;
    const auctionId = objectIdSchema.parse(id);
    const body = await request.json();
    const { action } = auctionLifecycleSchema.parse(body);
    const auction = await transitionAuctionLifecycle(actor, auctionId, action);
    return apiSuccess({ auction });
  } catch (error) {
    return handleApiError(error);
  }
}
