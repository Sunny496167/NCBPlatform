import mongoose, { type ClientSession } from "mongoose";
import { getEnv } from "../config/env";
import { logger } from "../config/logger";

interface MongooseCache {
  conn: typeof mongoose | null;
  promise: Promise<typeof mongoose> | null;
}

declare global {
  var __ncbMongooseCache: MongooseCache | undefined;
}

const globalCache: MongooseCache = globalThis.__ncbMongooseCache ?? {
  conn: null,
  promise: null,
};
globalThis.__ncbMongooseCache = globalCache;

export async function connectDB(): Promise<typeof mongoose> {
  if (globalCache.conn) return globalCache.conn;

  if (!globalCache.promise) {
    const env = getEnv();
    mongoose.set("strictQuery", true);
    globalCache.promise = mongoose
      .connect(env.MONGODB_URI, {
        maxPoolSize: 20,
        serverSelectionTimeoutMS: 5000,
      })
      .then((m) => {
        logger.info("MongoDB connected");
        return m;
      })
      .catch((err) => {
        globalCache.promise = null;
        throw err;
      });
  }

  globalCache.conn = await globalCache.promise;
  return globalCache.conn;
}

export async function withTransaction<T>(work: (session: ClientSession) => Promise<T>): Promise<T> {
  await connectDB();
  const session = await mongoose.startSession();
  try {
    let result!: T;
    await session.withTransaction(async () => {
      result = await work(session);
    });
    return result;
  } finally {
    await session.endSession();
  }
}

export async function checkMongoHealth(): Promise<boolean> {
  try {
    await connectDB();
    await mongoose.connection.db?.admin().ping();
    return true;
  } catch {
    return false;
  }
}
