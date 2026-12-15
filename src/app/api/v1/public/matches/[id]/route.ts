import { objectIdSchema } from "@/lib/validators/core.validators";
import { apiSuccess, handleApiError } from "@/server/errors/AppError";
import { getPublicMatchCenter } from "@/server/services/tournament.service";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const safeId = objectIdSchema.parse(id);
    const data = await getPublicMatchCenter(safeId);
    return apiSuccess(data);
  } catch (error) {
    return handleApiError(error);
  }
}
