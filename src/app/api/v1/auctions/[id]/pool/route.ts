import { populatePoolSchema } from "@/lib/validators/auction.validators";
import { objectIdSchema } from "@/lib/validators/core.validators";
import { requireRole, requireSession } from "@/server/auth/rbac";
import { apiSuccess, handleApiError } from "@/server/errors/AppError";
import { populateAuctionPool } from "@/server/services/auction.service";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const actor = await requireSession();
    requireRole(actor, ["SUPER_ADMIN", "LEAGUE_ADMIN", "AUCTIONEER"]);
    const { id } = await context.params;
    const auctionId = objectIdSchema.parse(id);
    const body = await request.json().catch(() => ({}));
    const parsed = populatePoolSchema.parse(body);
    const data = await populateAuctionPool(actor, auctionId, parsed);
    return apiSuccess(data);
  } catch (error) {
    return handleApiError(error);
  }
}
