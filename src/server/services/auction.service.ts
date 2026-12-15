import "server-only";
import type { z } from "zod";
import { connectDB, withTransaction } from "../db/mongoose";
import { withDistributedLock } from "../db/redis";
import { invalidateCachePrefix } from "../cache/redisCache";
import {
  BadRequestError,
  ConflictError,
  DomainRuleError,
  ForbiddenError,
  NotFoundError,
} from "../errors/AppError";
import {
  AuctionBidModel,
  AuctionModel,
  AuctionPlayerModel,
  AuctionResultModel,
} from "../models/auction.models";
import { PlayerModel, TeamModel, TeamPlayerModel } from "../models/team-player.models";
import type { AppSessionUser } from "../auth/auth";
import { isLeagueAdminRole } from "../auth/rbac";
import { emitToRoom } from "../realtime/socketBus";
import { recordAuditLog } from "./audit.service";
import { getActiveLeague } from "./league.service";
import {
  computeDynamicMinimumReserve,
  computeMinimumNextBid,
  resolveBidIncrement,
} from "@/lib/auction-rules";
import type {
  auctionLifecycleSchema,
  closeLotSchema,
  correctLotSchema,
  createAuctionSchema,
  placeBidSchema,
  populatePoolSchema,
} from "@/lib/validators/auction.validators";

function auctionRoom(auctionId: string) {
  return `auction:${auctionId}`;
}

export async function listAuctions(leagueId?: string) {
  await connectDB();
  const resolvedLeagueId = leagueId ?? String((await getActiveLeague())._id);
  return AuctionModel.find({ leagueId: resolvedLeagueId })
    .sort({ auctionDate: -1, createdAt: -1 })
    .lean();
}

export async function createAuction(
  actor: AppSessionUser,
  input: z.infer<typeof createAuctionSchema>
) {
  await connectDB();
  const teamsCount = await TeamModel.countDocuments({
    _id: { $in: input.teamIds },
    leagueId: actor.leagueId,
    isDeleted: false,
  });
  if (teamsCount !== input.teamIds.length) {
    throw new BadRequestError("One or more selected teams do not belong to this league");
  }

  const auction = await AuctionModel.create({
    leagueId: actor.leagueId,
    ...input,
    status: "SCHEDULED",
    createdBy: actor.id,
  });

  await recordAuditLog({
    leagueId: actor.leagueId,
    actorUserId: actor.id,
    actorName: actor.name,
    actorRole: actor.role,
    action: "auction.created",
    entityType: "Auction",
    entityId: auction._id,
    entityLabel: auction.name,
  });

  return auction.toObject();
}

export async function populateAuctionPool(
  actor: AppSessionUser,
  auctionId: string,
  input: z.infer<typeof populatePoolSchema>
) {
  await connectDB();
  const auction = await AuctionModel.findOne({ _id: auctionId, leagueId: actor.leagueId });
  if (!auction) throw new NotFoundError("Auction not found");

  const filter: Record<string, unknown> = {
    leagueId: actor.leagueId,
    isDeleted: false,
    verificationStatus: "VERIFIED",
    auctionEligible: true,
  };
  if (input.playerIds?.length) filter._id = { $in: input.playerIds };
  if (input.categoryFilter) filter.playerCategory = input.categoryFilter;

  const eligiblePlayers = await PlayerModel.find(filter)
    .sort({ basePrice: -1, fullName: 1 })
    .lean();
  const existingLots = await AuctionPlayerModel.find({ auctionId: auction._id })
    .select("playerId lotOrder")
    .lean();
  const existingIds = new Set(existingLots.map((l) => String(l.playerId)));
  let nextOrder = existingLots.reduce((max, l) => Math.max(max, l.lotOrder), 0) + 1;

  const toInsert = eligiblePlayers
    .filter((p) => !existingIds.has(String(p._id)))
    .map((p) => ({
      leagueId: actor.leagueId,
      auctionId: auction._id,
      playerId: p._id,
      lotOrder: nextOrder++,
      roundNumber: 1,
      category: p.playerCategory || "General",
      basePrice: p.basePrice,
      status: "QUEUED" as const,
    }));

  if (toInsert.length > 0) {
    await AuctionPlayerModel.insertMany(toInsert);
  }

  const lots = await AuctionPlayerModel.find({ auctionId: auction._id })
    .populate("playerId", "fullName playingRole isOverseas photoUrl basePrice playerCategory")
    .sort({ lotOrder: 1 })
    .lean();

  return { addedCount: toInsert.length, lots };
}

export async function transitionAuctionLifecycle(
  actor: AppSessionUser,
  auctionId: string,
  action: z.infer<typeof auctionLifecycleSchema>["action"]
) {
  return withDistributedLock(`auction:${auctionId}`, 5000, async () => {
    const result = await withTransaction(async (session) => {
      const auction = await AuctionModel.findOne({
        _id: auctionId,
        leagueId: actor.leagueId,
      }).session(session);
      if (!auction) throw new NotFoundError("Auction not found");

      const now = new Date();
      let pausedLotId: string | null = null;
      let pausedRemainingSec: number | null = null;
      let resumedEndsAt: Date | null = null;

      if (action === "START") {
        if (!["DRAFT", "SCHEDULED"].includes(auction.status)) {
          throw new DomainRuleError("Auction has already started or completed");
        }
        auction.status = "LIVE";
        auction.startedAt = now;
      } else if (action === "PAUSE") {
        if (auction.status !== "LIVE") {
          throw new DomainRuleError("Only a LIVE auction can be paused");
        }
        auction.status = "PAUSED";
        if (auction.currentLotId) {
          const lot = await AuctionPlayerModel.findById(auction.currentLotId).session(session);
          if (lot && lot.status === "LIVE") {
            const rem = lot.endsAt
              ? Math.max(5, Math.ceil((lot.endsAt.getTime() - now.getTime()) / 1000))
              : auction.timerSeconds;
            lot.status = "PAUSED";
            lot.pausedRemainingSec = rem;
            lot.version += 1;
            await lot.save({ session });
            pausedLotId = String(lot._id);
            pausedRemainingSec = rem;
          }
        }
      } else if (action === "RESUME") {
        if (auction.status !== "PAUSED") {
          throw new DomainRuleError("Only a PAUSED auction can be resumed");
        }
        auction.status = "LIVE";
        if (auction.currentLotId) {
          const lot = await AuctionPlayerModel.findById(auction.currentLotId).session(session);
          if (lot && lot.status === "PAUSED") {
            const rem = lot.pausedRemainingSec ?? auction.timerSeconds;
            resumedEndsAt = new Date(now.getTime() + rem * 1000);
            lot.status = "LIVE";
            lot.endsAt = resumedEndsAt;
            lot.pausedRemainingSec = null;
            lot.version += 1;
            await lot.save({ session });
            pausedLotId = String(lot._id);
          }
        }
      } else if (action === "COMPLETE") {
        if (auction.currentLotId) {
          const openLot = await AuctionPlayerModel.findById(auction.currentLotId).session(session);
          if (openLot && ["LIVE", "PAUSED"].includes(openLot.status)) {
            throw new DomainRuleError("Close the active player lot before completing the auction");
          }
        }
        auction.status = "COMPLETED";
        auction.completedAt = now;
      }

      auction.version += 1;
      await auction.save({ session });

      return { auction: auction.toObject(), pausedLotId, pausedRemainingSec, resumedEndsAt, now };
    });

    const room = auctionRoom(auctionId);
    if (action === "START") {
      emitToRoom(room, "auction.started", {
        auctionId,
        status: "LIVE",
        startedAt: result.now.toISOString(),
        revision: result.auction.version,
      });
    } else if (action === "PAUSE") {
      emitToRoom(room, "auction.paused", {
        auctionId,
        lotId: result.pausedLotId,
        pausedRemainingSec: result.pausedRemainingSec,
        pausedAt: result.now.toISOString(),
        revision: result.auction.version,
      });
    } else if (action === "RESUME") {
      emitToRoom(room, "auction.resumed", {
        auctionId,
        lotId: result.pausedLotId,
        newEndsAt: result.resumedEndsAt?.toISOString() ?? null,
        resumedAt: result.now.toISOString(),
        revision: result.auction.version,
      });
    } else if (action === "COMPLETE") {
      const [soldCount, unsoldCount] = await Promise.all([
        AuctionPlayerModel.countDocuments({ auctionId, status: "SOLD" }),
        AuctionPlayerModel.countDocuments({ auctionId, status: "UNSOLD" }),
      ]);
      emitToRoom(room, "auction.completed", {
        auctionId,
        completedAt: result.now.toISOString(),
        summary: { soldCount, unsoldCount },
        revision: result.auction.version,
      });
    }

    return result.auction;
  });
}

export async function openNextLot(
  actor: AppSessionUser,
  auctionId: string,
  auctionPlayerId?: string
) {
  return withDistributedLock(`auction:${auctionId}`, 5000, async () => {
    const data = await withTransaction(async (session) => {
      const auction = await AuctionModel.findOne({
        _id: auctionId,
        leagueId: actor.leagueId,
      }).session(session);
      if (!auction) throw new NotFoundError("Auction not found");
      if (auction.status !== "LIVE") {
        throw new DomainRuleError("Auction must be LIVE to open a player lot");
      }

      const activeLot = await AuctionPlayerModel.findOne({
        auctionId: auction._id,
        status: { $in: ["LIVE", "PAUSED"] },
      }).session(session);
      if (activeLot) {
        throw new ConflictError("Close the current active lot before selecting the next player");
      }

      const lotQuery = auctionPlayerId
        ? AuctionPlayerModel.findOne({
            _id: auctionPlayerId,
            auctionId: auction._id,
            status: "QUEUED",
          })
        : AuctionPlayerModel.findOne({ auctionId: auction._id, status: "QUEUED" }).sort({
            lotOrder: 1,
          });

      const lot = await lotQuery.session(session);
      if (!lot) {
        throw new DomainRuleError("No queued players remaining in the pool", "POOL_EXHAUSTED");
      }

      const now = new Date();
      const endsAt = new Date(now.getTime() + auction.timerSeconds * 1000);
      lot.status = "LIVE";
      lot.startedAt = now;
      lot.endsAt = endsAt;
      lot.pausedRemainingSec = null;
      lot.version += 1;
      await lot.save({ session });

      auction.currentLotId = lot._id;
      auction.version += 1;
      await auction.save({ session });

      const player = await PlayerModel.findById(lot.playerId).session(session).lean();
      return { auction, lot: lot.toObject(), player };
    });

    emitToRoom(auctionRoom(auctionId), "auction.player.selected", {
      auctionId,
      lotId: String(data.lot._id),
      player: data.player
        ? {
            id: String(data.player._id),
            fullName: data.player.fullName,
            photoUrl: data.player.photoUrl ?? null,
            playingRole: data.player.playingRole,
            category: data.lot.category,
            isOverseas: data.player.isOverseas,
            basePrice: data.lot.basePrice,
          }
        : null,
      currentBid: data.lot.currentBid,
      endsAt: data.lot.endsAt?.toISOString() ?? null,
      timerSeconds: data.auction.timerSeconds,
      revision: data.lot.version,
    });

    return data.lot;
  });
}

export async function placeBid(
  actor: AppSessionUser,
  auctionId: string,
  lotId: string,
  input: z.infer<typeof placeBidSchema>,
  ipAddress: string
) {
  let targetTeamId: string | undefined;
  if (actor.role === "TEAM_MANAGER") {
    if (!actor.assignedTeamId) {
      throw new ForbiddenError("No team is assigned to your account");
    }
    targetTeamId = actor.assignedTeamId;
  } else if (actor.role === "AUCTION_OPERATOR" || isLeagueAdminRole(actor.role)) {
    targetTeamId = input.teamId;
  } else {
    throw new ForbiddenError("You are not authorized to place auction bids");
  }

  if (!targetTeamId) {
    throw new BadRequestError("teamId is required");
  }

  const bidSource = actor.role === "TEAM_MANAGER" ? "TEAM_PORTAL" : "OPERATOR_PROXY";

  return withDistributedLock(`auction:${auctionId}`, 5000, async () => {
    const result = await withTransaction(async (session) => {
      const [auction, lot, team] = await Promise.all([
        AuctionModel.findOne({ _id: auctionId, leagueId: actor.leagueId }).session(session),
        AuctionPlayerModel.findOne({ _id: lotId, auctionId }).session(session),
        TeamModel.findOne({
          _id: targetTeamId,
          leagueId: actor.leagueId,
          isDeleted: false,
        }).session(session),
      ]);

      if (!auction) throw new NotFoundError("Auction not found");
      if (!lot) throw new NotFoundError("Auction lot not found");
      if (!team) throw new NotFoundError("Team not found");

      if (!auction.teamIds.map(String).includes(String(team._id))) {
        throw new ForbiddenError("This team is not enrolled in this auction");
      }
      if (auction.status !== "LIVE" || lot.status !== "LIVE") {
        throw new DomainRuleError("Bidding is not currently live on this lot", "LOT_NOT_LIVE");
      }
      if (lot.version !== input.expectedVersion) {
        throw new ConflictError("Auction state changed; please confirm the latest bid", {
          currentVersion: lot.version,
          currentBid: lot.currentBid,
        });
      }

      const now = new Date();
      if (lot.endsAt && now.getTime() > lot.endsAt.getTime()) {
        throw new DomainRuleError("Countdown timer expired for this lot", "LOT_EXPIRED");
      }

      if (lot.currentBidderTeamId && String(lot.currentBidderTeamId) === String(team._id)) {
        throw new DomainRuleError("Your team already holds the highest bid", "ALREADY_LEADING");
      }

      const player = await PlayerModel.findById(lot.playerId).session(session);
      if (!player) throw new NotFoundError("Player not found");

      if (team.squadCount >= auction.maxSquadSize) {
        throw new DomainRuleError(
          `Team has reached maximum squad size (${auction.maxSquadSize})`,
          "SQUAD_FULL"
        );
      }
      if (player.isOverseas && team.overseasCount >= auction.maxOverseas) {
        throw new DomainRuleError(
          `Team has reached overseas player limit (${auction.maxOverseas})`,
          "OVERSEAS_LIMIT"
        );
      }

      const minNext = computeMinimumNextBid(
        lot.basePrice,
        lot.currentBid ?? null,
        auction.incrementRules
      );
      if (input.amount < minNext) {
        throw new DomainRuleError(`Bid must be at least ${minNext}`, "BID_TOO_LOW", {
          minimumBid: minNext,
        });
      }

      const refForStep = lot.currentBid ?? lot.basePrice;
      const step = resolveBidIncrement(refForStep, auction.incrementRules);
      if ((input.amount - (lot.currentBid ?? lot.basePrice)) % step !== 0) {
        throw new DomainRuleError(
          `Bid must align to increment step of ${step}`,
          "BID_NOT_ALIGNED",
          { step }
        );
      }

      const purseRemaining = team.purseTotal - team.purseSpent;
      const queuedPricesDocs = await AuctionPlayerModel.find({
        auctionId: auction._id,
        status: "QUEUED",
        _id: { $ne: lot._id },
      })
        .select("basePrice")
        .sort({ basePrice: 1 })
        .limit(auction.minSquadSize)
        .session(session)
        .lean();

      const { minimumReserve, slotsStillNeeded } = computeDynamicMinimumReserve(
        auction.minSquadSize,
        team.squadCount,
        queuedPricesDocs.map((d) => d.basePrice)
      );
      const maxAllowedBid = purseRemaining - minimumReserve;

      if (input.amount > maxAllowedBid) {
        throw new DomainRuleError(
          `Bid exceeds max allowed (${maxAllowedBid}) after reserving ${minimumReserve} for ${slotsStillNeeded} mandatory remaining squad slots`,
          "RESERVE_VIOLATION",
          { maxAllowedBid, minimumReserve, slotsStillNeeded }
        );
      }

      const nextSeq = lot.bidCount + 1;
      const [bid] = await AuctionBidModel.create(
        [
          {
            leagueId: actor.leagueId,
            auctionId: auction._id,
            auctionPlayerId: lot._id,
            playerId: lot.playerId,
            teamId: team._id,
            placedByUserId: actor.id,
            roundNumber: lot.roundNumber,
            sequenceNumber: nextSeq,
            amount: input.amount,
            source: bidSource,
            ipAddress,
            placedAt: now,
          },
        ],
        { session }
      );

      const antiSnipeMs = auction.antiSnipeSeconds * 1000;
      const extendedEndsAt = new Date(
        Math.max(lot.endsAt?.getTime() ?? 0, now.getTime() + antiSnipeMs)
      );

      lot.currentBid = input.amount;
      lot.currentBidderTeamId = team._id;
      lot.bidCount = nextSeq;
      lot.endsAt = extendedEndsAt;
      lot.version += 1;
      await lot.save({ session });

      return { auction, lot: lot.toObject(), bid: bid?.toObject(), team: team.toObject(), now };
    });

    const room = auctionRoom(auctionId);
    emitToRoom(room, "auction.bid.placed", {
      auctionId,
      lotId,
      bidId: result.bid ? String(result.bid._id) : null,
      teamId: String(result.team._id),
      teamShortName: result.team.shortName,
      amount: result.lot.currentBid,
      bidCount: result.lot.bidCount,
      endsAt: result.lot.endsAt?.toISOString() ?? null,
      placedAt: result.now.toISOString(),
      revision: result.lot.version,
    });
    emitToRoom(room, "auction.timer.updated", {
      auctionId,
      lotId,
      endsAt: result.lot.endsAt?.toISOString() ?? null,
      remainingSeconds: result.lot.endsAt
        ? Math.max(0, Math.ceil((result.lot.endsAt.getTime() - result.now.getTime()) / 1000))
        : 0,
      serverTimestamp: result.now.toISOString(),
      isPaused: false,
    });

    return { lot: result.lot, bid: result.bid };
  });
}

export async function closeLot(
  actor: AppSessionUser,
  auctionId: string,
  lotId: string,
  input: z.infer<typeof closeLotSchema>
) {
  return withDistributedLock(`auction:${auctionId}`, 5000, async () => {
    const out = await withTransaction(async (session) => {
      const [auction, lot] = await Promise.all([
        AuctionModel.findOne({ _id: auctionId, leagueId: actor.leagueId }).session(session),
        AuctionPlayerModel.findOne({ _id: lotId, auctionId }).session(session),
      ]);
      if (!auction) throw new NotFoundError("Auction not found");
      if (!lot) throw new NotFoundError("Lot not found");
      if (!["LIVE", "PAUSED"].includes(lot.status)) {
        throw new DomainRuleError("Lot is already closed");
      }

      const now = new Date();
      let updatedTeam: Record<string, unknown> | null = null;
      let resultDoc;

      if (input.outcome === "SOLD") {
        if (!lot.currentBidderTeamId || lot.currentBid === null || lot.currentBid === undefined) {
          throw new DomainRuleError("Cannot mark lot SOLD without a valid leading bid");
        }
        const [team, player] = await Promise.all([
          TeamModel.findById(lot.currentBidderTeamId).session(session),
          PlayerModel.findById(lot.playerId).session(session),
        ]);
        if (!team || !player) throw new NotFoundError("Team or player missing");

        if (team.purseSpent + lot.currentBid > team.purseTotal) {
          throw new DomainRuleError(
            "Team purse is insufficient to finalize sale",
            "INSUFFICIENT_PURSE"
          );
        }
        if (team.squadCount >= auction.maxSquadSize) {
          throw new DomainRuleError("Team squad is already full", "SQUAD_FULL");
        }

        await AuctionBidModel.updateOne(
          {
            auctionPlayerId: lot._id,
            roundNumber: lot.roundNumber,
            sequenceNumber: lot.bidCount,
          },
          { $set: { isWinning: true } },
          { session }
        );

        await TeamPlayerModel.create(
          [
            {
              leagueId: actor.leagueId,
              teamId: team._id,
              playerId: player._id,
              season: auction.season,
              acquisitionType: "AUCTION",
              purchasePrice: lot.currentBid,
              status: "ACTIVE",
              joinedAt: now,
            },
          ],
          { session }
        );

        team.purseSpent += lot.currentBid;
        team.squadCount += 1;
        if (player.isOverseas) team.overseasCount += 1;
        await team.save({ session });
        updatedTeam = {
          id: String(team._id),
          name: team.name,
          purseSpent: team.purseSpent,
          purseRemaining: team.purseTotal - team.purseSpent,
          squadCount: team.squadCount,
        };

        lot.status = "SOLD";
        lot.closedAt = now;
        lot.version += 1;
        await lot.save({ session });

        [resultDoc] = await AuctionResultModel.create(
          [
            {
              leagueId: actor.leagueId,
              auctionId: auction._id,
              auctionPlayerId: lot._id,
              playerId: lot.playerId,
              roundNumber: lot.roundNumber,
              outcome: "SOLD",
              soldToTeamId: team._id,
              finalPrice: lot.currentBid,
              processedByUserId: actor.id,
              notes: input.notes ?? "",
              finalizedAt: now,
            },
          ],
          { session }
        );

        await recordAuditLog({
          leagueId: actor.leagueId,
          actorUserId: actor.id,
          actorName: actor.name,
          actorRole: actor.role,
          action: "auction.player.sold",
          entityType: "AuctionPlayer",
          entityId: lot._id,
          entityLabel: `${player.fullName} -> ${team.shortName}`,
          changes: { finalPrice: { from: lot.basePrice, to: lot.currentBid } },
          session,
        });
      } else {
        lot.status = input.outcome;
        lot.closedAt = now;
        lot.version += 1;
        await lot.save({ session });

        [resultDoc] = await AuctionResultModel.create(
          [
            {
              leagueId: actor.leagueId,
              auctionId: auction._id,
              auctionPlayerId: lot._id,
              playerId: lot.playerId,
              roundNumber: lot.roundNumber,
              outcome: input.outcome,
              processedByUserId: actor.id,
              notes: input.notes ?? "",
              finalizedAt: now,
            },
          ],
          { session }
        );
      }

      auction.currentLotId = null;
      auction.version += 1;
      await auction.save({ session });

      return { lot: lot.toObject(), result: resultDoc?.toObject(), updatedTeam };
    });

    await invalidateCachePrefix("public:teams");
    const room = auctionRoom(auctionId);
    if (input.outcome === "SOLD") {
      emitToRoom(room, "auction.player.sold", {
        auctionId,
        lotId,
        playerId: String(out.lot.playerId),
        soldToTeamId: out.updatedTeam?.id ?? null,
        soldToTeamName: out.updatedTeam?.name ?? null,
        finalPrice: out.lot.currentBid,
        updatedTeamPurse: out.updatedTeam,
        revision: out.lot.version,
      });
    } else {
      emitToRoom(room, "auction.player.unsold", {
        auctionId,
        lotId,
        playerId: String(out.lot.playerId),
        roundNumber: out.lot.roundNumber,
        revision: out.lot.version,
      });
    }

    return out;
  });
}

export async function correctAuctionLot(
  actor: AppSessionUser,
  auctionId: string,
  lotId: string,
  input: z.infer<typeof correctLotSchema>
) {
  return withDistributedLock(`auction:${auctionId}`, 5000, async () => {
    const res = await withTransaction(async (session) => {
      const [auction, lot] = await Promise.all([
        AuctionModel.findOne({ _id: auctionId, leagueId: actor.leagueId }).session(session),
        AuctionPlayerModel.findOne({ _id: lotId, auctionId }).session(session),
      ]);
      if (!auction) throw new NotFoundError("Auction not found");
      if (!lot) throw new NotFoundError("Lot not found");

      const now = new Date();

      if (input.action === "REVERSE_SALE") {
        if (lot.status !== "SOLD") {
          throw new DomainRuleError("Only a SOLD lot can be reversed");
        }
        const prevResult = await AuctionResultModel.findOne({
          auctionPlayerId: lot._id,
          outcome: "SOLD",
        })
          .sort({ finalizedAt: -1 })
          .session(session);
        if (!prevResult || !prevResult.soldToTeamId || !prevResult.finalPrice) {
          throw new NotFoundError("Original sale result not found");
        }

        const [team, player] = await Promise.all([
          TeamModel.findById(prevResult.soldToTeamId).session(session),
          PlayerModel.findById(lot.playerId).session(session),
        ]);
        if (team && player) {
          team.purseSpent = Math.max(0, team.purseSpent - prevResult.finalPrice);
          team.squadCount = Math.max(0, team.squadCount - 1);
          if (player.isOverseas) team.overseasCount = Math.max(0, team.overseasCount - 1);
          await team.save({ session });
        }

        await TeamPlayerModel.deleteOne({
          leagueId: actor.leagueId,
          season: auction.season,
          playerId: lot.playerId,
          status: "ACTIVE",
        }).session(session);

        prevResult.outcome = "REVERSED";
        prevResult.reversedByUserId = actor.id as unknown as typeof prevResult.reversedByUserId;
        prevResult.reversedAt = now;
        prevResult.reversalReason = input.reason;
        await prevResult.save({ session });

        lot.status = "QUEUED";
        lot.roundNumber += 1;
        lot.currentBid = null;
        lot.currentBidderTeamId = null;
        lot.bidCount = 0;
        lot.startedAt = null;
        lot.endsAt = null;
        lot.closedAt = null;
        lot.version += 1;
        await lot.save({ session });
      } else if (input.action === "RELIST") {
        if (!["UNSOLD", "WITHDRAWN"].includes(lot.status)) {
          throw new DomainRuleError("Only UNSOLD or WITHDRAWN lots can be relisted");
        }
        lot.status = "QUEUED";
        lot.roundNumber += 1;
        lot.currentBid = null;
        lot.currentBidderTeamId = null;
        lot.bidCount = 0;
        lot.startedAt = null;
        lot.endsAt = null;
        lot.closedAt = null;
        lot.version += 1;
        await lot.save({ session });
      } else if (input.action === "MANUAL_SOLD") {
        if (!input.teamId || !input.price) {
          throw new BadRequestError("teamId and price are required for MANUAL_SOLD");
        }
        if (!["LIVE", "PAUSED", "QUEUED", "UNSOLD"].includes(lot.status)) {
          throw new DomainRuleError("Reverse existing sale before reassigning a SOLD lot");
        }
        const [team, player] = await Promise.all([
          TeamModel.findOne({
            _id: input.teamId,
            leagueId: actor.leagueId,
            isDeleted: false,
          }).session(session),
          PlayerModel.findById(lot.playerId).session(session),
        ]);
        if (!team || !player) throw new NotFoundError("Team or player not found");
        if (team.purseSpent + input.price > team.purseTotal) {
          throw new DomainRuleError("Insufficient team purse", "INSUFFICIENT_PURSE");
        }
        if (team.squadCount >= auction.maxSquadSize) {
          throw new DomainRuleError("Team squad full", "SQUAD_FULL");
        }

        await TeamPlayerModel.create(
          [
            {
              leagueId: actor.leagueId,
              teamId: team._id,
              playerId: player._id,
              season: auction.season,
              acquisitionType: "AUCTION",
              purchasePrice: input.price,
              status: "ACTIVE",
              joinedAt: now,
            },
          ],
          { session }
        );

        team.purseSpent += input.price;
        team.squadCount += 1;
        if (player.isOverseas) team.overseasCount += 1;
        await team.save({ session });

        lot.status = "SOLD";
        lot.currentBid = input.price;
        lot.currentBidderTeamId = team._id;
        lot.closedAt = now;
        lot.version += 1;
        await lot.save({ session });

        await AuctionResultModel.create(
          [
            {
              leagueId: actor.leagueId,
              auctionId: auction._id,
              auctionPlayerId: lot._id,
              playerId: lot.playerId,
              roundNumber: lot.roundNumber,
              outcome: "SOLD",
              soldToTeamId: team._id,
              finalPrice: input.price,
              processedByUserId: actor.id,
              notes: `Manual assignment: ${input.reason}`,
              finalizedAt: now,
            },
          ],
          { session }
        );

        if (String(auction.currentLotId) === String(lot._id)) {
          auction.currentLotId = null;
          auction.version += 1;
          await auction.save({ session });
        }
      }

      await recordAuditLog({
        leagueId: actor.leagueId,
        actorUserId: actor.id,
        actorName: actor.name,
        actorRole: actor.role,
        action: `auction.lot.${input.action.toLowerCase()}`,
        entityType: "AuctionPlayer",
        entityId: lot._id,
        reason: input.reason,
        session,
      });

      return { lot: lot.toObject() };
    });

    await invalidateCachePrefix("public:teams");
    return res;
  });
}

export async function getPublicLiveAuctionSnapshot(auctionId?: string) {
  await connectDB();
  const league = await getActiveLeague();
  const auction = auctionId
    ? await AuctionModel.findOne({ _id: auctionId, leagueId: league._id }).lean()
    : await AuctionModel.findOne({ leagueId: league._id }).sort({ createdAt: -1 }).lean();

  if (!auction) {
    return {
      auction: null,
      currentLot: null,
      lots: [],
      teams: [],
      recentBids: [],
      recentResults: [],
    };
  }

  const [lots, teams, recentBids, recentResults] = await Promise.all([
    AuctionPlayerModel.find({ auctionId: auction._id })
      .populate(
        "playerId",
        "fullName photoUrl playingRole battingStyle bowlingStyle nationality isOverseas playerCategory basePrice"
      )
      .populate("currentBidderTeamId", "name shortName primaryColor")
      .sort({ lotOrder: 1 })
      .lean(),
    TeamModel.find({ _id: { $in: auction.teamIds }, isDeleted: false })
      .select("name shortName logoUrl primaryColor purseTotal purseSpent squadCount overseasCount")
      .lean(),
    AuctionBidModel.find({ auctionId: auction._id })
      .populate("teamId", "name shortName primaryColor")
      .sort({ placedAt: -1 })
      .limit(15)
      .lean(),
    AuctionResultModel.find({ auctionId: auction._id, outcome: { $ne: "REVERSED" } })
      .populate("playerId", "fullName playingRole")
      .populate("soldToTeamId", "name shortName primaryColor")
      .sort({ finalizedAt: -1 })
      .limit(15)
      .lean(),
  ]);

  const currentLot =
    lots.find((l) => String(l._id) === String(auction.currentLotId)) ??
    lots.find((l) => l.status === "LIVE" || l.status === "PAUSED") ??
    null;

  return {
    auction: {
      id: String(auction._id),
      name: auction.name,
      season: auction.season,
      status: auction.status,
      auctionType: auction.auctionType,
      pursePerTeam: auction.pursePerTeam,
      minSquadSize: auction.minSquadSize,
      maxSquadSize: auction.maxSquadSize,
      maxOverseas: auction.maxOverseas,
      timerSeconds: auction.timerSeconds,
      antiSnipeSeconds: auction.antiSnipeSeconds,
      incrementRules: auction.incrementRules,
      version: auction.version,
    },
    currentLot,
    lots,
    teams: teams.map((t) => ({
      id: String(t._id),
      name: t.name,
      shortName: t.shortName,
      logoUrl: t.logoUrl ?? null,
      primaryColor: t.primaryColor,
      purseTotal: t.purseTotal,
      purseSpent: t.purseSpent,
      purseRemaining: Math.max(0, t.purseTotal - t.purseSpent),
      squadCount: t.squadCount,
      overseasCount: t.overseasCount,
    })),
    recentBids,
    recentResults,
  };
}
