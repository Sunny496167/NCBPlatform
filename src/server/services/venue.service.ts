import "server-only";
import type { z } from "zod";
import { connectDB } from "../db/mongoose";
import { NotFoundError } from "../errors/AppError";
import { VenueModel } from "../models/tournament.models";
import type { createVenueSchema } from "@/lib/validators/core.validators";
import type { AppSessionUser } from "../auth/auth";
import { getActiveLeague } from "./league.service";

export async function listVenues() {
  await connectDB();
  const league = await getActiveLeague();
  return VenueModel.find({ leagueId: league._id, isDeleted: false }).sort({ name: 1 }).lean();
}

export async function createVenue(actor: AppSessionUser, input: z.infer<typeof createVenueSchema>) {
  await connectDB();
  const venue = await VenueModel.create({
    leagueId: actor.leagueId,
    ...input,
  });
  return venue.toObject();
}

export async function deleteVenue(actor: AppSessionUser, venueId: string) {
  await connectDB();
  const venue = await VenueModel.findOneAndUpdate(
    { _id: venueId, leagueId: actor.leagueId, isDeleted: false },
    { $set: { isDeleted: true, isActive: false } },
    { new: true }
  );
  if (!venue) throw new NotFoundError("Venue not found");
  return { deleted: true };
}
