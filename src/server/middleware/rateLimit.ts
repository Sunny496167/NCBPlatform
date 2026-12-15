import "server-only";
import { getRedisClient } from "../db/redis";
import { RateLimitError } from "../errors/AppError";

const memoryCounts = new Map<string, { count: number; resetAt: number }>();

export async function enforceRateLimit(
  bucketKey: string,
  maxRequests: number,
  windowSeconds: number
): Promise<void> {
  const fullKey = `ncb:rl:${bucketKey}`;
  const redis = getRedisClient();

  if (redis) {
    try {
      const count = await redis.incr(fullKey);
      if (count === 1) {
        await redis.expire(fullKey, windowSeconds);
      }
      if (count > maxRequests) {
        throw new RateLimitError();
      }
      return;
    } catch (err) {
      if (err instanceof RateLimitError) throw err;
      // Fall back to memory limiter if Redis is unavailable
    }
  }

  const now = Date.now();
  const entry = memoryCounts.get(fullKey);
  if (!entry || entry.resetAt <= now) {
    memoryCounts.set(fullKey, { count: 1, resetAt: now + windowSeconds * 1000 });
    return;
  }

  entry.count += 1;
  if (entry.count > maxRequests) {
    throw new RateLimitError();
  }
}

export function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return request.headers.get("x-real-ip") ?? "unknown";
}
