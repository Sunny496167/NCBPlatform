import { apiSuccess, handleApiError } from "@/server/errors/AppError";
import { getPublicLeagueSummary } from "@/server/services/league.service";

export async function GET() {
  try {
    const data = await getPublicLeagueSummary();
    return apiSuccess(data);
  } catch (error) {
    return handleApiError(error);
  }
}
