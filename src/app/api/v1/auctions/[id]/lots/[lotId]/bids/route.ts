import { placeBidSchema } from "@/lib/validators/auction.validators";
import { objectIdSchema } from "@/lib/validators/core.validators";
import { requireRole, requireSession } from "@/server/auth/rbac";
import { apiSuccess, handleApiError } from "@/server/errors/AppError";
import { enforceRateLimit, getClientIp } from "@/server/middleware/rateLimit";
import { placeBid } from "@/server/services/auction.service";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string; lotId: string }> }
) {
  try {
    const actor = await requireSession();
    requireRole(actor, ["SUPER_ADMIN", "LEAGUE_ADMIN", "AUCTION_OPERATOR", "TEAM_MANAGER"]);
    await enforceRateLimit(`bid:${actor.id}`, 60, 60);

    const { id, lotId } = await context.params;
    const auctionId = objectIdSchema.parse(id);
    const safeLotId = objectIdSchema.parse(lotId);
    const body = await request.json();
    const parsed = placeBidSchema.parse(body);
    const data = await placeBid(actor, auctionId, safeLotId, parsed, getClientIp(request));
    return apiSuccess(data);
  } catch (error) {
    return handleApiError(error);
  }
}
