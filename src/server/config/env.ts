import { z } from "zod";

const booleanString = z.union([z.boolean(), z.string()]).transform((val) => {
  if (typeof val === "boolean") return val;
  const normalized = val.trim().toLowerCase();
  return normalized === "true" || normalized === "1";
});

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  NEXT_PUBLIC_APP_URL: z.string().url().default("http://localhost:3000"),
  NEXT_PUBLIC_APP_NAME: z.string().min(1).default("NCB Premier League"),
  AUTH_SECRET: z.string().min(16).default("dev-only-change-me-auth-secret-32chars"),
  AUTH_URL: z.string().url().optional(),
  MONGODB_URI: z.string().min(1).default("mongodb://127.0.0.1:27017/ncbplatform?replicaSet=rs0"),
  REDIS_URL: z.string().min(1).default("redis://127.0.0.1:6379"),
  CLOUDINARY_CLOUD_NAME: z.string().optional().default(""),
  CLOUDINARY_API_KEY: z.string().optional().default(""),
  CLOUDINARY_API_SECRET: z.string().optional().default(""),
  LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"]).default("info"),
  SENTRY_DSN: z.string().optional().default(""),
  SKIP_ENV_VALIDATION: booleanString.optional().default(false),
  SEED_SUPER_ADMIN_NAME: z.string().default("League Owner"),
  SEED_SUPER_ADMIN_EMAIL: z.string().email().default("owner@ncbplatform.local"),
  SEED_SUPER_ADMIN_PASSWORD: z.string().default(""),
});

export type EnvConfig = z.infer<typeof envSchema>;

let cachedEnv: EnvConfig | null = null;

export function getEnv(): EnvConfig {
  if (cachedEnv) return cachedEnv;

  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    if (process.env.SKIP_ENV_VALIDATION === "true" || process.env.SKIP_ENV_VALIDATION === "1") {
      cachedEnv = envSchema.parse({});
      return cachedEnv;
    }
    const details = parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ");
    throw new Error(`Invalid environment configuration: ${details}`);
  }

  const isBuildPhase = process.env.NEXT_PHASE === "phase-production-build";
  if (
    parsed.data.NODE_ENV === "production" &&
    !parsed.data.SKIP_ENV_VALIDATION &&
    !isBuildPhase &&
    parsed.data.AUTH_SECRET.startsWith("dev-only")
  ) {
    throw new Error("AUTH_SECRET must be explicitly configured in production");
  }

  cachedEnv = Object.freeze(parsed.data);
  return cachedEnv;
}
