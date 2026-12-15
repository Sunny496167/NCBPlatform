import mongoose, { Schema, type Document, type Model } from "mongoose";

export interface IAnnouncement {
  _id?: mongoose.Types.ObjectId;
  title: string;
  body: string;
  priority: "NORMAL" | "HIGH";
  publishedAt: Date;
  expiresAt?: Date | null;
  isActive: boolean;
}

export interface ILeague extends Document {
  name: string;
  slug: string;
  shortName: string;
  logoUrl?: string | null;
  logoPublicId?: string | null;
  description?: string;
  city?: string;
  country?: string;
  contactEmail?: string;
  contactPhone?: string;
  websiteUrl?: string;
  currentSeason: string;
  announcements: IAnnouncement[];
  isActive: boolean;
}

const leagueSchema = new Schema<ILeague>(
  {
    name: { type: String, required: true, trim: true, maxlength: 140 },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    shortName: { type: String, required: true, trim: true, maxlength: 16 },
    logoUrl: { type: String, default: null },
    logoPublicId: { type: String, default: null },
    description: { type: String, default: "" },
    city: { type: String, default: "" },
    country: { type: String, default: "India" },
    contactEmail: { type: String, default: "" },
    contactPhone: { type: String, default: "" },
    websiteUrl: { type: String, default: "" },
    currentSeason: { type: String, required: true, default: "2026" },
    announcements: [
      {
        title: { type: String, required: true },
        body: { type: String, required: true },
        priority: { type: String, enum: ["NORMAL", "HIGH"], default: "NORMAL" },
        publishedAt: { type: Date, default: Date.now },
        expiresAt: { type: Date, default: null },
        isActive: { type: Boolean, default: true },
      },
    ],
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export interface ILeagueSettings extends Document {
  leagueId: mongoose.Types.ObjectId;
  currencyCode: string;
  currencySymbol: string;
  currencyMinorUnit: number;
  timezone: string;
  playerRegistrationOpen: boolean;
  defaultPurse: number;
  defaultMinSquadSize: number;
  defaultMaxSquadSize: number;
  defaultMaxOverseas: number;
  defaultBidIncrement: number;
  defaultAuctionTimerSec: number;
  defaultAntiSnipeSec: number;
  defaultOversPerInnings: number;
  defaultBallsPerOver: number;
  freeHitOnNoBall: boolean;
}

const leagueSettingsSchema = new Schema<ILeagueSettings>(
  {
    leagueId: { type: Schema.Types.ObjectId, ref: "League", required: true, unique: true },
    currencyCode: { type: String, default: "INR" },
    currencySymbol: { type: String, default: "₹" },
    currencyMinorUnit: { type: Number, default: 1 },
    timezone: { type: String, default: "Asia/Kolkata" },
    playerRegistrationOpen: { type: Boolean, default: true },
    defaultPurse: { type: Number, required: true, default: 10_000_000, min: 1 },
    defaultMinSquadSize: { type: Number, default: 11, min: 1 },
    defaultMaxSquadSize: { type: Number, default: 18, min: 1 },
    defaultMaxOverseas: { type: Number, default: 4, min: 0 },
    defaultBidIncrement: { type: Number, required: true, default: 100_000, min: 1 },
    defaultAuctionTimerSec: { type: Number, default: 30, min: 5 },
    defaultAntiSnipeSec: { type: Number, default: 15, min: 3 },
    defaultOversPerInnings: { type: Number, default: 20, min: 1, max: 50 },
    defaultBallsPerOver: { type: Number, default: 6, min: 4, max: 8 },
    freeHitOnNoBall: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export interface INotification extends Document {
  leagueId: mongoose.Types.ObjectId;
  recipientUserId: mongoose.Types.ObjectId;
  type: "REGISTRATION_STATUS" | "MATCH_ASSIGNED" | "AUCTION_ALERT" | "ROLE_UPDATED" | "SYSTEM";
  title: string;
  message: string;
  linkUrl?: string | null;
  isRead: boolean;
  readAt?: Date | null;
}

const notificationSchema = new Schema<INotification>(
  {
    leagueId: { type: Schema.Types.ObjectId, ref: "League", required: true },
    recipientUserId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    type: {
      type: String,
      enum: ["REGISTRATION_STATUS", "MATCH_ASSIGNED", "AUCTION_ALERT", "ROLE_UPDATED", "SYSTEM"],
      required: true,
    },
    title: { type: String, required: true },
    message: { type: String, required: true },
    linkUrl: { type: String, default: null },
    isRead: { type: Boolean, default: false },
    readAt: { type: Date, default: null },
  },
  { timestamps: true }
);

notificationSchema.index({ recipientUserId: 1, isRead: 1, createdAt: -1 });

export interface IAuditLog extends Document {
  leagueId: mongoose.Types.ObjectId;
  actorUserId?: mongoose.Types.ObjectId | null;
  actorName: string;
  actorRole: string;
  action: string;
  entityType: string;
  entityId?: mongoose.Types.ObjectId | null;
  entityLabel: string;
  changes?: Record<string, { from: unknown; to: unknown }>;
  reason?: string | null;
  ipAddress?: string | null;
  requestId?: string | null;
  occurredAt: Date;
}

const auditLogSchema = new Schema<IAuditLog>(
  {
    leagueId: { type: Schema.Types.ObjectId, ref: "League", required: true },
    actorUserId: { type: Schema.Types.ObjectId, ref: "User", default: null },
    actorName: { type: String, required: true, default: "system" },
    actorRole: { type: String, required: true, default: "SYSTEM" },
    action: { type: String, required: true },
    entityType: { type: String, required: true },
    entityId: { type: Schema.Types.ObjectId, default: null },
    entityLabel: { type: String, default: "" },
    changes: { type: Schema.Types.Mixed, default: {} },
    reason: { type: String, default: null },
    ipAddress: { type: String, default: null },
    requestId: { type: String, default: null },
    occurredAt: { type: Date, required: true, default: Date.now },
  },
  { timestamps: false }
);

auditLogSchema.index({ leagueId: 1, occurredAt: -1 });
auditLogSchema.index({ entityType: 1, entityId: 1, occurredAt: -1 });
auditLogSchema.index({ actorUserId: 1, occurredAt: -1 });

export const LeagueModel: Model<ILeague> =
  mongoose.models.League || mongoose.model<ILeague>("League", leagueSchema, "leagues");
export const LeagueSettingsModel: Model<ILeagueSettings> =
  mongoose.models.LeagueSettings ||
  mongoose.model<ILeagueSettings>("LeagueSettings", leagueSettingsSchema, "league_settings");
export const NotificationModel: Model<INotification> =
  mongoose.models.Notification ||
  mongoose.model<INotification>("Notification", notificationSchema, "notifications");
export const AuditLogModel: Model<IAuditLog> =
  mongoose.models.AuditLog || mongoose.model<IAuditLog>("AuditLog", auditLogSchema, "audit_logs");
