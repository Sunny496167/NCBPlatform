import bcrypt from "bcryptjs";
import { getEnv } from "../src/server/config/env";
import { logger } from "../src/server/config/logger";
import { connectDB } from "../src/server/db/mongoose";
import {
  AccountModel,
  LeagueModel,
  LeagueSettingsModel,
  UserModel,
  VenueModel,
} from "../src/server/models";

async function seed() {
  const env = getEnv();
  await connectDB();

  let league = await LeagueModel.findOne({ slug: "ncb-premier-league" });
  if (!league) {
    league = await LeagueModel.create({
      name: env.NEXT_PUBLIC_APP_NAME,
      slug: "ncb-premier-league",
      shortName: "NCBPL",
      description: "Official Single-League Cricket Management, Auction & Live Scoring Platform.",
      city: "Bengaluru",
      country: "India",
      currentSeason: "2026",
      isActive: true,
    });
    logger.info({ leagueId: String(league._id) }, "Seeded primary league");
  }

  await LeagueSettingsModel.findOneAndUpdate(
    { leagueId: league._id },
    {
      $setOnInsert: {
        leagueId: league._id,
        currencyCode: "INR",
        currencySymbol: "₹",
        timezone: "Asia/Kolkata",
        playerRegistrationOpen: true,
        defaultPurse: 10_000_000,
        defaultMinSquadSize: 11,
        defaultMaxSquadSize: 18,
        defaultMaxOverseas: 4,
        defaultBidIncrement: 100_000,
        defaultAuctionTimerSec: 30,
        defaultAntiSnipeSec: 15,
        defaultOversPerInnings: 20,
        defaultBallsPerOver: 6,
        freeHitOnNoBall: true,
      },
    },
    { upsert: true }
  );

  const venueCount = await VenueModel.countDocuments({ leagueId: league._id, isDeleted: false });
  if (venueCount === 0) {
    await VenueModel.create({
      leagueId: league._id,
      name: "NCB Central Stadium",
      city: "Bengaluru",
      country: "India",
      pitchType: "BALANCED",
      capacity: 25000,
    });
  }

  if (env.SEED_SUPER_ADMIN_PASSWORD) {
    const existingAdmin = await UserModel.findOne({
      leagueId: league._id,
      email: env.SEED_SUPER_ADMIN_EMAIL.toLowerCase(),
      isDeleted: false,
    });

    if (!existingAdmin) {
      const passwordHash = await bcrypt.hash(env.SEED_SUPER_ADMIN_PASSWORD, 12);
      const user = await UserModel.create({
        leagueId: league._id,
        name: env.SEED_SUPER_ADMIN_NAME,
        email: env.SEED_SUPER_ADMIN_EMAIL.toLowerCase(),
        passwordHash,
        role: "SUPER_ADMIN",
        status: "ACTIVE",
        mustChangePassword: false,
      });

      await AccountModel.create({
        userId: user._id,
        type: "credentials",
        provider: "credentials",
        providerAccountId: String(user._id),
      });
      logger.info({ email: user.email }, "Seeded Super Admin account");
    }
  } else {
    logger.warn("SEED_SUPER_ADMIN_PASSWORD not set; skipped Super Admin bootstrap");
  }

  process.exit(0);
}

seed().catch((err) => {
  logger.error({ err }, "Seed failed");
  process.exit(1);
});
