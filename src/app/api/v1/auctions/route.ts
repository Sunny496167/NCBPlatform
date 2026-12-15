import { createAuctionSchema } from "@/lib/validators/auction.validators";
import { requireRole, requireSession } from "@/server/auth/rbac";
import { apiSuccess, handleApiError } from "@/server/errors/AppError";
import { createAuction, listAuctions } from "@/server/services/auction.service";

export async function GET() {
  try {
    const actor = await requireSession();
    requireRole(actor, [
      "SUPER_ADMIN",
      "LEAGUE_ADMIN",
      "AUCTIONEER",
      "AUCTION_OPERATOR",
      "TEAM_MANAGER",
      "STATISTICIAN",
    ]);
    const auctions = await listAuctions(actor.leagueId);
    return apiSuccess({ auctions });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const actor = await requireSession();
    requireRole(actor, ["SUPER_ADMIN", "LEAGUE_ADMIN"]);
    const body = await request.json();
    const parsed = createAuctionSchema.parse(body);
    const auction = await createAuction(actor, parsed);
    return apiSuccess({ auction }, undefined, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
