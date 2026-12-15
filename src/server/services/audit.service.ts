import "server-only";
import type { ClientSession } from "mongoose";
import type mongoose from "mongoose";
import { AuditLogModel } from "../models/league.models";

export interface RecordAuditParams {
  leagueId: string | mongoose.Types.ObjectId;
  actorUserId?: string | mongoose.Types.ObjectId | null;
  actorName: string;
  actorRole: string;
  action: string;
  entityType: string;
  entityId?: string | mongoose.Types.ObjectId | null;
  entityLabel?: string;
  changes?: Record<string, { from: unknown; to: unknown }>;
  reason?: string | null;
  ipAddress?: string | null;
  requestId?: string | null;
  session?: ClientSession;
}

export async function recordAuditLog(params: RecordAuditParams): Promise<void> {
  const doc = {
    leagueId: params.leagueId,
    actorUserId: params.actorUserId ?? null,
    actorName: params.actorName,
    actorRole: params.actorRole,
    action: params.action,
    entityType: params.entityType,
    entityId: params.entityId ?? null,
    entityLabel: params.entityLabel ?? "",
    changes: params.changes ?? {},
    reason: params.reason ?? null,
    ipAddress: params.ipAddress ?? null,
    requestId: params.requestId ?? null,
    occurredAt: new Date(),
  };

  if (params.session) {
    await AuditLogModel.create([doc], { session: params.session });
  } else {
    await AuditLogModel.create(doc);
  }
}
