import { uploadSignatureSchema } from "@/lib/validators/core.validators";
import { requireSession } from "@/server/auth/rbac";
import { createUploadSignature } from "@/server/config/cloudinary";
import { apiSuccess, handleApiError } from "@/server/errors/AppError";
import { enforceRateLimit } from "@/server/middleware/rateLimit";

export async function POST(request: Request) {
  try {
    const actor = await requireSession();
    await enforceRateLimit(`upload-sig:${actor.id}`, 20, 900);
    const body = await request.json();
    const parsed = uploadSignatureSchema.parse(body);
    const signature = createUploadSignature(parsed);
    return apiSuccess(signature);
  } catch (error) {
    return handleApiError(error);
  }
}
