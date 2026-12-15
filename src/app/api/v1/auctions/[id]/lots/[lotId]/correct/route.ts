import { correctLotSchema } from "@/lib/validators/auction.validators";
import { objectIdSchema } from "@/lib/validators/core.validators";
import { requireRole, requireSession } from "@/server/auth/rbac";
import { apiSuccess, handleApiError } from "@/server/errors/AppError";
import { correctAuctionLot } from "@/server/services/auction.service";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string; lotId: string }> }
) {
  try {
    const actor = await requireSession();
    requireRole(actor, ["SUPER_ADMIN", "LEAGUE_ADMIN", "AUCTION_OPERATOR"]);
    const { id, lotId } = await context.params;
    const auctionId = objectIdSchema.parse(id);
    const safeLotId = objectIdSchema.parse(lotId);
    const body = await request.json();
    const parsed = correctLotSchema.parse(body);
    const data = await correctAuctionLot(actor, auctionId, safeLotId, parsed);
    return apiSuccess(data);
  } catch (error) {
    return handleApiError(error);
  }
}
