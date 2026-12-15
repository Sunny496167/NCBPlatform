import mongoose from "mongoose";
import { logger } from "../src/server/config/logger";
import { connectDB } from "../src/server/db/mongoose";
import "../src/server/models";

async function migrateIndexes() {
  await connectDB();
  const modelNames = mongoose.modelNames();
  for (const name of modelNames) {
    await mongoose.model(name).syncIndexes();
    logger.info({ model: name }, "Synced indexes");
  }
  process.exit(0);
}

migrateIndexes().catch((err) => {
  logger.error({ err }, "Index migration failed");
  process.exit(1);
});
