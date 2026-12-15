import "server-only";
import type { z } from "zod";
import { withTransaction } from "../db/mongoose";
import { withDistributedLock } from "../db/redis";
import { invalidateCachePrefix } from "../cache/redisCache";
import { BadRequestError, ConflictError, DomainRuleError, NotFoundError } from "../errors/AppError";
import {
  DeliveryModel,
  MatchEventModel,
  MatchInningsModel,
  MatchModel,
  ScorecardModel,
} from "../models/match-scoring.models";
import type { AppSessionUser } from "../auth/auth";
import { requireMatchScorerScope } from "../auth/rbac";
import { emitToRoom } from "../realtime/socketBus";
import { recordAuditLog } from "./audit.service";
import { getLeagueSettings } from "./league.service";
import { updateStandingsAndStatsForMatch } from "./statistics.service";
import {
  replayInnings,
  validateDeliveryRules,
  type EngineDeliveryInput,
} from "@/lib/cricket-engine";
import type {
  completeMatchSchema,
  correctDeliverySchema,
  matchEventActionSchema,
  recordDeliverySchema,
  startInningsSchema,
} from "@/lib/validators/tournament-scoring.validators";

function matchRoom(matchId: string) {
  return `match:${matchId}`;
}

async function rebuildAndPersistInnings(params: {
  inningsId: string;
  match: {
    _id: unknown;
    leagueId: unknown;
    oversPerInnings: number;
    ballsPerOver: number;
    playingXI: { teamA: unknown[]; teamB: unknown[] };
    teamAId: unknown;
  };
  freeHitOnNoBall: boolean;
  session: Parameters<typeof withTransaction>[0] extends (s: infer S) => unknown ? S : never;
}) {
  const { inningsId, match, freeHitOnNoBall, session } = params;
  const innings = await MatchInningsModel.findById(inningsId).session(session);
  if (!innings) throw new NotFoundError("Innings not found");

  const [activeDeliveries, events] = await Promise.all([
    DeliveryModel.find({ inningsId: innings._id, isVoided: false })
      .sort({ sequenceNumber: 1 })
      .session(session)
      .lean(),
    MatchEventModel.find({ inningsId: innings._id })
      .sort({ eventSequence: 1 })
      .session(session)
      .lean(),
  ]);

  const openingEv = events.find((e) => e.eventType === "OPENING_PLAYERS_SET");
  const openingStrikerId =
    (openingEv?.payload?.strikerId as string | undefined) ??
    (activeDeliveries[0]
      ? String(activeDeliveries[0].strikerId)
      : innings.strikerId
        ? String(innings.strikerId)
        : null);
  const openingNonStrikerId =
    (openingEv?.payload?.nonStrikerId as string | undefined) ??
    (activeDeliveries[0]
      ? String(activeDeliveries[0].nonStrikerId)
      : innings.nonStrikerId
        ? String(innings.nonStrikerId)
        : null);
  const openingBowlerId =
    (openingEv?.payload?.bowlerId as string | undefined) ??
    (activeDeliveries[0]
      ? String(activeDeliveries[0].bowlerId)
      : innings.currentBowlerId
        ? String(innings.currentBowlerId)
        : null);

  const isTeamABatting = String(innings.battingTeamId) === String(match.teamAId);
  const xiCount = isTeamABatting ? match.playingXI.teamA.length : match.playingXI.teamB.length;
  const maxWickets = xiCount >= 2 ? xiCount - 1 : 10;

  const engineDeliveries: EngineDeliveryInput[] = activeDeliveries.map((d) => ({
    id: String(d._id),
    sequenceNumber: d.sequenceNumber,
    strikerId: String(d.strikerId),
    nonStrikerId: String(d.nonStrikerId),
    bowlerId: String(d.bowlerId),
    batterRuns: d.batterRuns,
    extraType: d.extraType,
    extraRuns: d.extraRuns,
    secondaryExtraType: d.secondaryExtraType,
    secondaryExtraRuns: d.secondaryExtraRuns,
    wicket: d.wicket?.occurred
      ? {
          occurred: true,
          dismissalType: d.wicket.dismissalType ?? null,
          dismissedPlayerId: d.wicket.dismissedPlayerId ? String(d.wicket.dismissedPlayerId) : null,
          fielderId: d.wicket.fielderId ? String(d.wicket.fielderId) : null,
        }
      : undefined,
  }));

  const projection = replayInnings({
    openingStrikerId,
    openingNonStrikerId,
    openingBowlerId,
    ballsPerOver: innings.isSuperOver ? 6 : match.ballsPerOver,
    oversPerInnings: innings.isSuperOver ? 1 : match.oversPerInnings,
    maxWickets: innings.isSuperOver ? 2 : maxWickets,
    target: innings.target ?? null,
    freeHitOnNoBall,
    deliveries: engineDeliveries,
    events: events.map((e) => ({ eventType: e.eventType, payload: e.payload ?? {} })),
  });

  // Preserve manual batter/bowler overrides recorded AFTER the last delivery
  const lastDeliveryEventSeq =
    events
      .filter((e) => e.eventType === "DELIVERY_CORRECTED" || e.eventType === "DELIVERY_UNDONE")
      .reduce((m, e) => Math.max(m, e.eventSequence), 0) || 0;
  const tailEvents = events.filter((e) => e.eventSequence >= lastDeliveryEventSeq);
  let resolvedStriker = projection.strikerId;
  let resolvedNonStriker = projection.nonStrikerId;
  let resolvedBowler = projection.currentBowlerId;

  for (const ev of tailEvents) {
    if (ev.eventType === "BOWLER_CHANGED" && typeof ev.payload.toBowlerId === "string") {
      resolvedBowler = ev.payload.toBowlerId;
    }
    if (ev.eventType === "BATTER_REPLACED" && typeof ev.payload.nextBatterId === "string") {
      if (!resolvedStriker) resolvedStriker = ev.payload.nextBatterId;
      else if (!resolvedNonStriker) resolvedNonStriker = ev.payload.nextBatterId;
    }
  }

  innings.runs = projection.runs;
  innings.wickets = projection.wickets;
  innings.legalBalls = projection.legalBalls;
  innings.oversText = projection.oversText;
  innings.runRate = projection.runRate;
  innings.extras = projection.extras;
  innings.strikerId = resolvedStriker as unknown as typeof innings.strikerId;
  innings.nonStrikerId = resolvedNonStriker as unknown as typeof innings.nonStrikerId;
  innings.currentBowlerId = resolvedBowler as unknown as typeof innings.currentBowlerId;
  innings.previousOverBowlerId =
    projection.previousOverBowlerId as unknown as typeof innings.previousOverBowlerId;
  innings.isFreeHitActive = projection.isFreeHitActive;
  innings.allOut = projection.allOut;
  innings.status = projection.isCompleted ? "COMPLETED" : "LIVE";
  if (projection.isCompleted && !innings.completedAt) innings.completedAt = new Date();
  if (!projection.isCompleted) innings.completedAt = null;
  innings.revision += 1;
  await innings.save({ session });

  const scorecard = await ScorecardModel.findOneAndUpdate(
    { inningsId: innings._id },
    {
      $set: {
        leagueId: match.leagueId,
        matchId: match._id,
        inningsId: innings._id,
        inningsNumber: innings.inningsNumber,
        battingRows: projection.battingRows,
        bowlingRows: projection.bowlingRows,
        fallOfWickets: projection.fallOfWickets,
        partnerships: projection.partnerships,
        overSummaries: projection.overSummaries,
        revision: innings.revision,
      },
    },
    { upsert: true, new: true, session }
  );

  return { innings: innings.toObject(), scorecard: scorecard.toObject(), projection };
}

export async function startInnings(
  actor: AppSessionUser,
  matchId: string,
  input: z.infer<typeof startInningsSchema>
) {
  return withDistributedLock(`match:${matchId}`, 5000, async () => {
    const out = await withTransaction(async (session) => {
      const match = await MatchModel.findOne({
        _id: matchId,
        leagueId: actor.leagueId,
        isDeleted: false,
      }).session(session);
      if (!match) throw new NotFoundError("Match not found");

      requireMatchScorerScope(actor, matchId, match.assignedScorerIds.map(String));

      if (![String(match.teamAId), String(match.teamBId)].includes(input.battingTeamId)) {
        throw new BadRequestError("battingTeamId must be one of the competing teams");
      }
      if (input.strikerId === input.nonStrikerId) {
        throw new BadRequestError("Striker and non-striker must be different players");
      }

      const existingInnings = await MatchInningsModel.find({ matchId: match._id })
        .sort({ inningsNumber: 1 })
        .session(session);
      if (existingInnings.some((i) => i.status === "LIVE")) {
        throw new DomainRuleError("An innings is already LIVE for this match");
      }

      const nextInningsNumber = existingInnings.length + 1;
      if (nextInningsNumber > 4) {
        throw new DomainRuleError("Maximum innings limit (4) reached");
      }

      const bowlingTeamId =
        String(match.teamAId) === input.battingTeamId
          ? String(match.teamBId)
          : String(match.teamAId);

      let target: number | null = null;
      if (nextInningsNumber === 2 && existingInnings[0]) {
        target = existingInnings[0].runs + 1;
      } else if (nextInningsNumber === 4 && existingInnings[2]) {
        target = existingInnings[2].runs + 1;
      }

      const [innings] = await MatchInningsModel.create(
        [
          {
            leagueId: actor.leagueId,
            matchId: match._id,
            inningsNumber: nextInningsNumber,
            battingTeamId: input.battingTeamId,
            bowlingTeamId,
            isSuperOver: input.isSuperOver || nextInningsNumber > 2,
            status: "LIVE",
            target,
            strikerId: input.strikerId,
            nonStrikerId: input.nonStrikerId,
            currentBowlerId: input.bowlerId,
            startedAt: new Date(),
          },
        ],
        { session }
      );
      if (!innings) throw new Error("Failed to create innings");

      const lastEvent = await MatchEventModel.findOne({ matchId: match._id })
        .sort({ eventSequence: -1 })
        .session(session);
      const baseSeq = lastEvent?.eventSequence ?? 0;

      await MatchEventModel.create(
        [
          {
            leagueId: actor.leagueId,
            matchId: match._id,
            inningsId: innings._id,
            eventSequence: baseSeq + 1,
            eventType: "INNINGS_STARTED",
            payload: { inningsNumber: nextInningsNumber, target },
            actorUserId: actor.id,
          },
          {
            leagueId: actor.leagueId,
            matchId: match._id,
            inningsId: innings._id,
            eventSequence: baseSeq + 2,
            eventType: "OPENING_PLAYERS_SET",
            payload: {
              strikerId: input.strikerId,
              nonStrikerId: input.nonStrikerId,
              bowlerId: input.bowlerId,
            },
            actorUserId: actor.id,
          },
        ],
        { session }
      );

      match.status = "LIVE";
      match.currentInningsNumber = nextInningsNumber;
      match.revision += 1;
      await match.save({ session });

      const settings = await getLeagueSettings(String(match.leagueId));
      const rebuilt = await rebuildAndPersistInnings({
        inningsId: String(innings._id),
        match,
        freeHitOnNoBall: settings.freeHitOnNoBall,
        session,
      });

      return { match: match.toObject(), ...rebuilt };
    });

    await invalidateCachePrefix("public:matches");
    emitToRoom(matchRoom(matchId), "match.started", {
      matchId,
      inningsId: String(out.innings._id),
      inningsNumber: out.innings.inningsNumber,
      battingTeamId: String(out.innings.battingTeamId),
      bowlingTeamId: String(out.innings.bowlingTeamId),
      strikerId: input.strikerId,
      nonStrikerId: input.nonStrikerId,
      bowlerId: input.bowlerId,
      revision: out.innings.revision,
    });

    return out;
  });
}

export async function recordDelivery(
  actor: AppSessionUser,
  matchId: string,
  inningsId: string,
  input: z.infer<typeof recordDeliverySchema>
) {
  return withDistributedLock(`match:${matchId}`, 5000, async () => {
    const out = await withTransaction(async (session) => {
      const [match, innings] = await Promise.all([
        MatchModel.findOne({ _id: matchId, leagueId: actor.leagueId, isDeleted: false }).session(
          session
        ),
        MatchInningsModel.findOne({ _id: inningsId, matchId }).session(session),
      ]);
      if (!match) throw new NotFoundError("Match not found");
      if (!innings) throw new NotFoundError("Innings not found");

      requireMatchScorerScope(actor, matchId, match.assignedScorerIds.map(String));

      if (match.status !== "LIVE" || innings.status !== "LIVE") {
        throw new DomainRuleError("Innings is not currently LIVE", "INNINGS_NOT_LIVE");
      }
      if (innings.revision !== input.expectedRevision) {
        throw new ConflictError("Scoreboard changed; refresh before recording next ball", {
          currentRevision: innings.revision,
        });
      }

      const bowlerId =
        input.bowlerId ?? (innings.currentBowlerId ? String(innings.currentBowlerId) : null);
      const strikerId = innings.strikerId ? String(innings.strikerId) : null;
      const nonStrikerId = innings.nonStrikerId ? String(innings.nonStrikerId) : null;

      if (!strikerId || !nonStrikerId || !bowlerId) {
        throw new DomainRuleError("Striker, non-striker, and bowler must be selected first");
      }
      if (
        innings.legalBalls > 0 &&
        innings.legalBalls % match.ballsPerOver === 0 &&
        !innings.currentBowlerId &&
        innings.previousOverBowlerId &&
        String(innings.previousOverBowlerId) === bowlerId
      ) {
        throw new DomainRuleError("The same bowler cannot bowl consecutive overs");
      }

      const ruleErr = validateDeliveryRules({
        batterRuns: input.batterRuns,
        extraType: input.extraType,
        extraRuns: input.extraRuns,
        secondaryExtraType: input.secondaryExtraType,
        secondaryExtraRuns: input.secondaryExtraRuns,
        isFreeHitActive: innings.isFreeHitActive,
        wicket: input.wicket
          ? {
              occurred: input.wicket.occurred,
              dismissalType: input.wicket.dismissalType ?? null,
              dismissedPlayerId: input.wicket.dismissedPlayerId ?? null,
            }
          : undefined,
        strikerId,
        nonStrikerId,
      });
      if (ruleErr) throw new DomainRuleError(ruleErr, "INVALID_DELIVERY");

      const lastDelivery = await DeliveryModel.findOne({ inningsId: innings._id, isVoided: false })
        .sort({ sequenceNumber: -1 })
        .session(session);
      const seq = (lastDelivery?.sequenceNumber ?? 0) + 1;
      const isLegal = !["WIDE", "NO_BALL", "PENALTY"].includes(input.extraType);
      const overNumber = Math.floor(innings.legalBalls / match.ballsPerOver);
      const ballInOver = (innings.legalBalls % match.ballsPerOver) + 1;
      const totalRuns = input.batterRuns + input.extraRuns + input.secondaryExtraRuns;
      const canCreditBoundary =
        input.extraType === "NONE" ||
        (input.extraType === "NO_BALL" && input.secondaryExtraType === "NONE");

      const dismissedId = input.wicket?.occurred
        ? (input.wicket.dismissedPlayerId ?? strikerId)
        : null;
      const dismissalType = input.wicket?.occurred ? (input.wicket.dismissalType ?? null) : null;

      const [delivery] = await DeliveryModel.create(
        [
          {
            leagueId: actor.leagueId,
            matchId: match._id,
            inningsId: innings._id,
            sequenceNumber: seq,
            overNumber,
            ballInOver,
            strikerId,
            nonStrikerId,
            bowlerId,
            batterRuns: input.batterRuns,
            extraType: input.extraType,
            extraRuns: input.extraRuns,
            secondaryExtraType: input.secondaryExtraType,
            secondaryExtraRuns: input.secondaryExtraRuns,
            totalRuns,
            isLegalDelivery: isLegal,
            isFreeHit: innings.isFreeHitActive,
            isFour: canCreditBoundary && input.batterRuns === 4,
            isSix: canCreditBoundary && input.batterRuns === 6,
            wicket: {
              occurred: Boolean(input.wicket?.occurred),
              dismissalType,
              dismissedPlayerId: dismissedId,
              fielderId: input.wicket?.fielderId ?? null,
              countsAsTeamWicket: Boolean(
                input.wicket?.occurred && dismissalType !== "RETIRED_HURT"
              ),
              creditedToBowler: Boolean(
                input.wicket?.occurred &&
                dismissalType &&
                ["BOWLED", "CAUGHT", "LBW", "STUMPED", "HIT_WICKET"].includes(dismissalType)
              ),
            },
            commentaryText: input.commentaryText ?? "",
            recordedBy: actor.id,
            recordedAt: new Date(),
          },
        ],
        { session }
      );

      const settings = await getLeagueSettings(String(match.leagueId));
      const rebuilt = await rebuildAndPersistInnings({
        inningsId: String(innings._id),
        match,
        freeHitOnNoBall: settings.freeHitOnNoBall,
        session,
      });

      // Handle incoming replacement batter immediately if provided on wicket
      if (input.wicket?.occurred && input.wicket.nextBatterId) {
        const refreshedInnings = await MatchInningsModel.findById(innings._id).session(session);
        if (refreshedInnings) {
          if (dismissedId === strikerId) {
            refreshedInnings.strikerId = input.wicket
              .nextBatterId as unknown as typeof refreshedInnings.strikerId;
          } else {
            refreshedInnings.nonStrikerId = input.wicket
              .nextBatterId as unknown as typeof refreshedInnings.nonStrikerId;
          }
          await refreshedInnings.save({ session });
          rebuilt.innings = refreshedInnings.toObject();
        }
      }

      if (rebuilt.innings.status === "COMPLETED" && match.currentInningsNumber === 1) {
        match.status = "INNINGS_BREAK";
        match.revision += 1;
        await match.save({ session });
      }

      return { delivery: delivery?.toObject(), match: match.toObject(), ...rebuilt };
    });

    await invalidateCachePrefix("public:matches");
    const room = matchRoom(matchId);
    emitToRoom(room, "score.delivery.recorded", {
      matchId,
      inningsId,
      sequenceNumber: out.delivery?.sequenceNumber,
      delivery: out.delivery,
      inningsSummary: out.innings,
      scorecardDelta: out.scorecard,
      revision: out.innings.revision,
    });

    if (out.innings.legalBalls > 0 && out.innings.legalBalls % out.match.ballsPerOver === 0) {
      const lastOver = out.projection.overSummaries[out.projection.overSummaries.length - 1];
      if (lastOver) {
        emitToRoom(room, "score.over.completed", {
          matchId,
          inningsId,
          ...lastOver,
          inningsSummary: out.innings,
          revision: out.innings.revision,
        });
      }
    }

    if (out.innings.status === "COMPLETED") {
      emitToRoom(room, "score.innings.completed", {
        matchId,
        inningsId,
        inningsNumber: out.innings.inningsNumber,
        runs: out.innings.runs,
        wickets: out.innings.wickets,
        oversText: out.innings.oversText,
        targetForNextInnings: out.innings.runs + 1,
        matchStatus: out.match.status,
        revision: out.innings.revision,
      });
    }

    return out;
  });
}

export async function recordMatchEvent(
  actor: AppSessionUser,
  matchId: string,
  inningsId: string,
  input: z.infer<typeof matchEventActionSchema>
) {
  return withDistributedLock(`match:${matchId}`, 5000, async () => {
    const out = await withTransaction(async (session) => {
      const [match, innings] = await Promise.all([
        MatchModel.findOne({ _id: matchId, leagueId: actor.leagueId, isDeleted: false }).session(
          session
        ),
        MatchInningsModel.findOne({ _id: inningsId, matchId }).session(session),
      ]);
      if (!match || !innings) throw new NotFoundError("Match or innings not found");
      requireMatchScorerScope(actor, matchId, match.assignedScorerIds.map(String));

      if (innings.revision !== input.expectedRevision) {
        throw new ConflictError("Scoreboard changed; refresh before applying event");
      }

      const lastEv = await MatchEventModel.findOne({ matchId: match._id })
        .sort({ eventSequence: -1 })
        .session(session);
      const nextSeq = (lastEv?.eventSequence ?? 0) + 1;

      const [ev] = await MatchEventModel.create(
        [
          {
            leagueId: actor.leagueId,
            matchId: match._id,
            inningsId: innings._id,
            eventSequence: nextSeq,
            eventType: input.eventType,
            payload: input.payload,
            commentaryText: input.commentaryText ?? null,
            actorUserId: actor.id,
          },
        ],
        { session }
      );

      const settings = await getLeagueSettings(String(match.leagueId));
      const rebuilt = await rebuildAndPersistInnings({
        inningsId: String(innings._id),
        match,
        freeHitOnNoBall: settings.freeHitOnNoBall,
        session,
      });

      return { event: ev?.toObject(), ...rebuilt };
    });

    await invalidateCachePrefix("public:matches");
    return out;
  });
}

export async function correctDelivery(
  actor: AppSessionUser,
  matchId: string,
  inningsId: string,
  input: z.infer<typeof correctDeliverySchema>
) {
  return withDistributedLock(`match:${matchId}`, 5000, async () => {
    const out = await withTransaction(async (session) => {
      const [match, innings] = await Promise.all([
        MatchModel.findOne({ _id: matchId, leagueId: actor.leagueId, isDeleted: false }).session(
          session
        ),
        MatchInningsModel.findOne({ _id: inningsId, matchId }).session(session),
      ]);
      if (!match || !innings) throw new NotFoundError("Match or innings not found");

      requireMatchScorerScope(actor, matchId, match.assignedScorerIds.map(String));

      if (["COMPLETED", "TIED", "NO_RESULT", "ABANDONED"].includes(match.status)) {
        throw new DomainRuleError("Cannot modify deliveries on a finalized match");
      }
      if (innings.revision !== input.expectedRevision) {
        throw new ConflictError("Scoreboard changed; refresh before correcting");
      }

      const lastEv = await MatchEventModel.findOne({ matchId: match._id })
        .sort({ eventSequence: -1 })
        .session(session);
      const nextEvSeq = (lastEv?.eventSequence ?? 0) + 1;

      let targetDeliveryId: string | null = null;

      if (input.action === "UNDO_LAST") {
        const last = await DeliveryModel.findOne({ inningsId: innings._id, isVoided: false })
          .sort({ sequenceNumber: -1 })
          .session(session);
        if (!last) throw new DomainRuleError("No active deliveries to undo");

        last.isVoided = true;
        last.voidedAt = new Date();
        last.voidedBy = actor.id as unknown as typeof last.voidedBy;
        last.voidReason = input.reason;
        await last.save({ session });
        targetDeliveryId = String(last._id);

        await MatchEventModel.create(
          [
            {
              leagueId: actor.leagueId,
              matchId: match._id,
              inningsId: innings._id,
              eventSequence: nextEvSeq,
              eventType: "DELIVERY_UNDONE",
              payload: { deliveryId: targetDeliveryId, sequenceNumber: last.sequenceNumber },
              actorUserId: actor.id,
            },
          ],
          { session }
        );
      } else {
        if (!input.targetDeliveryId || !input.replacement) {
          throw new BadRequestError("targetDeliveryId and replacement are required");
        }
        const target = await DeliveryModel.findOne({
          _id: input.targetDeliveryId,
          inningsId: innings._id,
          isVoided: false,
        }).session(session);
        if (!target) throw new NotFoundError("Target delivery not found");

        target.isVoided = true;
        target.voidedAt = new Date();
        target.voidedBy = actor.id as unknown as typeof target.voidedBy;
        target.voidReason = input.reason;
        await target.save({ session });
        targetDeliveryId = String(target._id);

        const rep = input.replacement;
        const isLegal = !["WIDE", "NO_BALL", "PENALTY"].includes(rep.extraType);
        const totalRuns = rep.batterRuns + rep.extraRuns + rep.secondaryExtraRuns;
        const canBoundary =
          rep.extraType === "NONE" ||
          (rep.extraType === "NO_BALL" && rep.secondaryExtraType === "NONE");

        await DeliveryModel.create(
          [
            {
              leagueId: actor.leagueId,
              matchId: match._id,
              inningsId: innings._id,
              sequenceNumber: target.sequenceNumber,
              overNumber: target.overNumber,
              ballInOver: target.ballInOver,
              strikerId: target.strikerId,
              nonStrikerId: target.nonStrikerId,
              bowlerId: rep.bowlerId ?? target.bowlerId,
              batterRuns: rep.batterRuns,
              extraType: rep.extraType,
              extraRuns: rep.extraRuns,
              secondaryExtraType: rep.secondaryExtraType,
              secondaryExtraRuns: rep.secondaryExtraRuns,
              totalRuns,
              isLegalDelivery: isLegal,
              isFreeHit: target.isFreeHit,
              isFour: canBoundary && rep.batterRuns === 4,
              isSix: canBoundary && rep.batterRuns === 6,
              wicket: {
                occurred: Boolean(rep.wicket?.occurred),
                dismissalType: rep.wicket?.dismissalType ?? null,
                dismissedPlayerId: rep.wicket?.dismissedPlayerId ?? null,
                fielderId: rep.wicket?.fielderId ?? null,
                countsAsTeamWicket: Boolean(
                  rep.wicket?.occurred && rep.wicket?.dismissalType !== "RETIRED_HURT"
                ),
                creditedToBowler: Boolean(
                  rep.wicket?.occurred &&
                  rep.wicket?.dismissalType &&
                  ["BOWLED", "CAUGHT", "LBW", "STUMPED", "HIT_WICKET"].includes(
                    rep.wicket.dismissalType
                  )
                ),
              },
              commentaryText: rep.commentaryText ?? target.commentaryText,
              replacesDeliveryId: target._id,
              recordedBy: actor.id,
              recordedAt: new Date(),
            },
          ],
          { session }
        );

        await MatchEventModel.create(
          [
            {
              leagueId: actor.leagueId,
              matchId: match._id,
              inningsId: innings._id,
              eventSequence: nextEvSeq,
              eventType: "DELIVERY_CORRECTED",
              payload: { targetDeliveryId, sequenceNumber: target.sequenceNumber },
              actorUserId: actor.id,
            },
          ],
          { session }
        );
      }

      const settings = await getLeagueSettings(String(match.leagueId));
      const rebuilt = await rebuildAndPersistInnings({
        inningsId: String(innings._id),
        match,
        freeHitOnNoBall: settings.freeHitOnNoBall,
        session,
      });

      await recordAuditLog({
        leagueId: actor.leagueId,
        actorUserId: actor.id,
        actorName: actor.name,
        actorRole: actor.role,
        action: `scoring.delivery.${input.action.toLowerCase()}`,
        entityType: "MatchInnings",
        entityId: innings._id,
        reason: input.reason,
        session,
      });

      return { targetDeliveryId, ...rebuilt };
    });

    await invalidateCachePrefix("public:matches");
    emitToRoom(matchRoom(matchId), "score.delivery.corrected", {
      matchId,
      inningsId,
      action: input.action,
      targetDeliveryId: out.targetDeliveryId,
      rebuiltInnings: out.innings,
      rebuiltScorecard: out.scorecard,
      reason: input.reason,
      revision: out.innings.revision,
    });

    return out;
  });
}

export async function completeMatch(
  actor: AppSessionUser,
  matchId: string,
  input: z.infer<typeof completeMatchSchema>
) {
  return withDistributedLock(`match:${matchId}`, 5000, async () => {
    const out = await withTransaction(async (session) => {
      const match = await MatchModel.findOne({
        _id: matchId,
        leagueId: actor.leagueId,
        isDeleted: false,
      }).session(session);
      if (!match) throw new NotFoundError("Match not found");

      requireMatchScorerScope(actor, matchId, match.assignedScorerIds.map(String));

      if (["COMPLETED", "TIED", "NO_RESULT", "ABANDONED"].includes(match.status)) {
        throw new DomainRuleError("Match is already finalized");
      }

      match.status = input.outcome;
      match.winnerTeamId = (input.winnerTeamId ?? null) as unknown as typeof match.winnerTeamId;
      match.playerOfTheMatchId = (input.playerOfTheMatchId ??
        null) as unknown as typeof match.playerOfTheMatchId;
      match.resultSummary = input.resultSummary ?? input.outcome;
      match.winMarginType =
        input.outcome === "TIED"
          ? "TIE"
          : input.outcome === "NO_RESULT"
            ? "NO_RESULT"
            : input.outcome === "ABANDONED"
              ? "ABANDONED"
              : "RUNS";
      match.revision += 1;
      await match.save({ session });

      await updateStandingsAndStatsForMatch(matchId, session);
      return match.toObject();
    });

    await invalidateCachePrefix("public:matches");
    await invalidateCachePrefix("public:tournaments");

    emitToRoom(matchRoom(matchId), "match.completed", {
      matchId,
      status: out.status,
      winnerTeamId: out.winnerTeamId ? String(out.winnerTeamId) : null,
      resultSummary: out.resultSummary,
      playerOfTheMatchId: out.playerOfTheMatchId ? String(out.playerOfTheMatchId) : null,
      updatedStandingsTrigger: true,
      revision: out.revision,
    });

    return out;
  });
}
