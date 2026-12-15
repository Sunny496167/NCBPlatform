import "server-only";
import { checkMongoHealth } from "@/server/db/mongoose";
import { checkRedisHealth } from "@/server/db/redis";
import { apiSuccess } from "@/server/errors/AppError";

export const dynamic = "force-dynamic";

export async function GET() {
  const [mongoHealthy, redisHealthy] = await Promise.all([checkMongoHealth(), checkRedisHealth()]);

  const status = mongoHealthy ? "healthy" : "degraded";
  return apiSuccess(
    {
      status,
      timestamp: new Date().toISOString(),
      services: {
        mongodb: mongoHealthy ? "up" : "down",
        redis: redisHealthy ? "up" : "down",
      },
    },
    undefined,
    mongoHealthy ? 200 : 503
  );
}
