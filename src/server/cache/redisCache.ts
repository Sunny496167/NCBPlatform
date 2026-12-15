import "server-only";
import { getRedisClient } from "../db/redis";
import { logger } from "../config/logger";

const memoryFallback = new Map<string, { value: string; expiresAt: number }>();
const MAX_MEMORY_ENTRIES = 500;

export async function getCachedJson<T>(key: string): Promise<T | null> {
  const fullKey = `ncb:cache:${key}`;
  const redis = getRedisClient();

  if (redis) {
    try {
      const raw = await redis.get(fullKey);
      if (raw) return JSON.parse(raw) as T;
    } catch {
      // Fall back silently
    }
  }

  const mem = memoryFallback.get(fullKey);
  if (mem) {
    if (mem.expiresAt > Date.now()) {
      return JSON.parse(mem.value) as T;
    }
    memoryFallback.delete(fullKey);
  }
  return null;
}

export async function setCachedJson(key: string, value: unknown, ttlSeconds = 30): Promise<void> {
  const fullKey = `ncb:cache:${key}`;
  const serialized = JSON.stringify(value);
  const redis = getRedisClient();

  if (redis) {
    try {
      await redis.set(fullKey, serialized, "EX", ttlSeconds);
      return;
    } catch {
      // Fall back to bounded memory cache
    }
  }

  if (memoryFallback.size >= MAX_MEMORY_ENTRIES) {
    const firstKey = memoryFallback.keys().next().value;
    if (firstKey) memoryFallback.delete(firstKey);
  }
  memoryFallback.set(fullKey, {
    value: serialized,
    expiresAt: Date.now() + ttlSeconds * 1000,
  });
}

export async function invalidateCachePrefix(prefix: string): Promise<void> {
  const fullPrefix = `ncb:cache:${prefix}`;

  for (const k of memoryFallback.keys()) {
    if (k.startsWith(fullPrefix)) memoryFallback.delete(k);
  }

  const redis = getRedisClient();
  if (!redis) return;

  try {
    let cursor = "0";
    do {
      const [nextCursor, keys] = await redis.scan(cursor, "MATCH", `${fullPrefix}*`, "COUNT", 100);
      cursor = nextCursor;
      if (keys.length > 0) {
        await redis.del(...keys);
      }
    } while (cursor !== "0");
  } catch (err) {
    logger.warn({ err, prefix }, "Failed to invalidate Redis cache prefix");
  }
}
