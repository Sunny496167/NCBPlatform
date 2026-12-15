import { objectIdSchema } from "@/lib/validators/core.validators";
import { apiSuccess, handleApiError } from "@/server/errors/AppError";
import { getPublicLiveAuctionSnapshot } from "@/server/services/auction.service";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const rawId = searchParams.get("auctionId");
    const auctionId = rawId ? objectIdSchema.parse(rawId) : undefined;
    const data = await getPublicLiveAuctionSnapshot(auctionId);
    return apiSuccess(data);
  } catch (error) {
    return handleApiError(error);
  }
}
