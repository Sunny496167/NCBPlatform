import mongoose, { Schema, type Document, type Model } from "mongoose";
import { ROLES, USER_STATUSES, type Role, type UserStatus } from "@/types/enums";

export interface IUser extends Document {
  leagueId: mongoose.Types.ObjectId;
  name: string;
  email: string;
  phone?: string | null;
  passwordHash: string;
  role: Role;
  status: UserStatus;
  mustChangePassword: boolean;
  emailVerifiedAt?: Date | null;
  assignedTeamId?: mongoose.Types.ObjectId | null;
  assignedTournamentIds: mongoose.Types.ObjectId[];
  assignedMatchIds: mongoose.Types.ObjectId[];
  avatarUrl?: string | null;
  lastLoginAt?: Date | null;
  isDeleted: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const userSchema = new Schema<IUser>(
  {
    leagueId: { type: Schema.Types.ObjectId, ref: "League", required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    email: { type: String, required: true, lowercase: true, trim: true, maxlength: 190 },
    phone: { type: String, trim: true, default: null },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ROLES, required: true, default: "VIEWER" },
    status: { type: String, enum: USER_STATUSES, required: true, default: "ACTIVE" },
    mustChangePassword: { type: Boolean, default: false },
    emailVerifiedAt: { type: Date, default: null },
    assignedTeamId: { type: Schema.Types.ObjectId, ref: "Team", default: null },
    assignedTournamentIds: [{ type: Schema.Types.ObjectId, ref: "Tournament" }],
    assignedMatchIds: [{ type: Schema.Types.ObjectId, ref: "Match" }],
    avatarUrl: { type: String, default: null },
    lastLoginAt: { type: Date, default: null },
    isDeleted: { type: Boolean, default: false },
  },
  { timestamps: true }
);

userSchema.index(
  { leagueId: 1, email: 1 },
  { unique: true, partialFilterExpression: { isDeleted: false } }
);
userSchema.index({ leagueId: 1, role: 1, status: 1 });
userSchema.index({ assignedTeamId: 1 });

export interface IAccount extends Document {
  userId: mongoose.Types.ObjectId;
  type: "credentials" | "oauth";
  provider: string;
  providerAccountId: string;
  resetTokenHash?: string | null;
  resetTokenExpiresAt?: Date | null;
  verificationTokenHash?: string | null;
  verificationExpiresAt?: Date | null;
}

const accountSchema = new Schema<IAccount>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    type: { type: String, enum: ["credentials", "oauth"], required: true, default: "credentials" },
    provider: { type: String, required: true, default: "credentials" },
    providerAccountId: { type: String, required: true },
    resetTokenHash: { type: String, default: null },
    resetTokenExpiresAt: { type: Date, default: null },
    verificationTokenHash: { type: String, default: null },
    verificationExpiresAt: { type: Date, default: null },
  },
  { timestamps: true }
);

accountSchema.index({ provider: 1, providerAccountId: 1 }, { unique: true });
accountSchema.index({ resetTokenHash: 1 });

export interface ISession extends Document {
  userId: mongoose.Types.ObjectId;
  sessionTokenHash: string;
  expiresAt: Date;
  revokedAt?: Date | null;
  revokedReason?: string | null;
  userAgent?: string | null;
  ipAddress?: string | null;
}

const sessionSchema = new Schema<ISession>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    sessionTokenHash: { type: String, required: true, unique: true },
    expiresAt: { type: Date, required: true },
    revokedAt: { type: Date, default: null },
    revokedReason: { type: String, default: null },
    userAgent: { type: String, default: null },
    ipAddress: { type: String, default: null },
  },
  { timestamps: true }
);

sessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
sessionSchema.index({ userId: 1, revokedAt: 1 });

export const UserModel: Model<IUser> =
  mongoose.models.User || mongoose.model<IUser>("User", userSchema, "users");
export const AccountModel: Model<IAccount> =
  mongoose.models.Account || mongoose.model<IAccount>("Account", accountSchema, "accounts");
export const SessionModel: Model<ISession> =
  mongoose.models.Session || mongoose.model<ISession>("Session", sessionSchema, "sessions");
