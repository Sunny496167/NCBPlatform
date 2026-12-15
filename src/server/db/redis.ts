import Redis from "ioredis";
import { getEnv } from "../config/env";
import { logger } from "../config/logger";

declare global {
  var __ncbRedisClient: Redis | undefined;
}

export function getRedisClient(): Redis | null {
  if (globalThis.__ncbRedisClient) return globalThis.__ncbRedisClient;

  const env = getEnv();
  if (!env.REDIS_URL) return null;

  try {
    const client = new Redis(env.REDIS_URL, {
      maxRetriesPerRequest: 2,
      enableReadyCheck: true,
      lazyConnect: true,
      retryStrategy(times) {
        if (times > 5) return null;
        return Math.min(times * 200, 2000);
      },
    });

    client.on("error", (err) => {
      logger.warn({ err: err.message }, "Redis connection error");
    });

    globalThis.__ncbRedisClient = client;
    return client;
  } catch (err) {
    logger.warn({ err }, "Failed to initialize Redis client");
    return null;
  }
}

export async function withDistributedLock<T>(
  lockKey: string,
  ttlMs: number,
  fn: () => Promise<T>
): Promise<T> {
  const client = getRedisClient();
  if (!client) {
    return fn();
  }

  const token = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const fullKey = `ncb:lock:${lockKey}`;

  let acquired = false;
  const maxAttempts = 12;
  for (let i = 0; i < maxAttempts; i++) {
    try {
      const res = await client.set(fullKey, token, "PX", ttlMs, "NX");
      if (res === "OK") {
        acquired = true;
        break;
      }
    } catch {
      // Redis unavailable: fall back to Mongo transaction lock
      return fn();
    }
    await new Promise((r) => setTimeout(r, 40));
  }

  if (!acquired) {
    throw new Error("RESOURCE_BUSY: Could not acquire distributed lock");
  }

  try {
    return await fn();
  } finally {
    try {
      const lua = `
        if redis.call("get", KEYS[1]) == ARGV[1] then
          return redis.call("del", KEYS[1])
        else
          return 0
        end
      `;
      await client.eval(lua, 1, fullKey, token);
    } catch {
      // Lock expires via TTL
    }
  }
}

export async function checkRedisHealth(): Promise<boolean> {
  const client = getRedisClient();
  if (!client) return false;
  try {
    const pong = await client.ping();
    return pong === "PONG";
  } catch {
    return false;
  }
}
