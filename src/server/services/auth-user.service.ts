import "server-only";
import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import type { z } from "zod";
import { connectDB, withTransaction } from "../db/mongoose";
import { BadRequestError, ConflictError, ForbiddenError, NotFoundError } from "../errors/AppError";
import { AccountModel, SessionModel, UserModel } from "../models/identity.models";
import { hashToken, type AppSessionUser } from "../auth/auth";
import type {
  changePasswordSchema,
  createUserSchema,
  registerSchema,
  resetPasswordSchema,
  updateUserSchema,
} from "@/lib/validators/core.validators";
import { getActiveLeague } from "./league.service";
import { recordAuditLog } from "./audit.service";

const BCRYPT_ROUNDS = 12;

export async function registerPublicUser(input: z.infer<typeof registerSchema>) {
  await connectDB();
  const league = await getActiveLeague();

  const existing = await UserModel.findOne({
    leagueId: league._id,
    email: input.email,
    isDeleted: false,
  });
  if (existing) {
    throw new ConflictError("An account with this email already exists");
  }

  const passwordHash = await bcrypt.hash(input.password, BCRYPT_ROUNDS);

  return withTransaction(async (session) => {
    const [user] = await UserModel.create(
      [
        {
          leagueId: league._id,
          name: input.name,
          email: input.email,
          phone: input.phone ?? null,
          passwordHash,
          role: "VIEWER",
          status: "ACTIVE",
          mustChangePassword: false,
        },
      ],
      { session }
    );
    if (!user) throw new Error("Failed to create user");

    await AccountModel.create(
      [
        {
          userId: user._id,
          type: "credentials",
          provider: "credentials",
          providerAccountId: String(user._id),
        },
      ],
      { session }
    );

    return {
      userId: String(user._id),
      name: user.name,
      email: user.email,
      role: user.role,
    };
  });
}

export async function initiatePasswordReset(email: string): Promise<{ issued: boolean }> {
  await connectDB();
  const league = await getActiveLeague();
  const user = await UserModel.findOne({
    leagueId: league._id,
    email: email.toLowerCase().trim(),
    isDeleted: false,
  });

  if (!user || user.status !== "ACTIVE") {
    return { issued: false };
  }

  const rawToken = crypto.randomBytes(32).toString("hex");
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + 15 * 60 * 1000);

  await AccountModel.findOneAndUpdate(
    { userId: user._id, provider: "credentials" },
    {
      $set: {
        userId: user._id,
        type: "credentials",
        provider: "credentials",
        providerAccountId: String(user._id),
        resetTokenHash: tokenHash,
        resetTokenExpiresAt: expiresAt,
      },
    },
    { upsert: true }
  );

  return { issued: true };
}

export async function resetPasswordWithToken(input: z.infer<typeof resetPasswordSchema>) {
  await connectDB();
  const tokenHash = hashToken(input.token);

  const account = await AccountModel.findOne({
    resetTokenHash: tokenHash,
    resetTokenExpiresAt: { $gt: new Date() },
  });

  if (!account) {
    throw new BadRequestError("Invalid or expired password reset token");
  }

  const passwordHash = await bcrypt.hash(input.newPassword, BCRYPT_ROUNDS);

  await withTransaction(async (session) => {
    const user = await UserModel.findOne({ _id: account.userId, isDeleted: false }).session(
      session
    );
    if (!user) throw new NotFoundError("Account not found");

    user.passwordHash = passwordHash;
    user.mustChangePassword = false;
    await user.save({ session });

    account.resetTokenHash = null;
    account.resetTokenExpiresAt = null;
    await account.save({ session });

    await SessionModel.updateMany(
      { userId: user._id, revokedAt: null },
      { $set: { revokedAt: new Date(), revokedReason: "PASSWORD_RESET" } },
      { session }
    );
  });

  return { reset: true };
}

export async function changeOwnPassword(
  actor: AppSessionUser,
  input: z.infer<typeof changePasswordSchema>
) {
  await connectDB();
  const user = await UserModel.findOne({ _id: actor.id, isDeleted: false }).select("+passwordHash");
  if (!user) throw new NotFoundError("User not found");

  const valid = await bcrypt.compare(input.currentPassword, user.passwordHash);
  if (!valid) {
    throw new BadRequestError("Current password is incorrect");
  }

  user.passwordHash = await bcrypt.hash(input.newPassword, BCRYPT_ROUNDS);
  user.mustChangePassword = false;
  await user.save();

  return { changed: true };
}

export async function revokeAllUserSessions(userId: string, reason = "USER_LOGOUT_ALL") {
  await connectDB();
  const res = await SessionModel.updateMany(
    { userId, revokedAt: null },
    { $set: { revokedAt: new Date(), revokedReason: reason } }
  );
  return { revokedCount: res.modifiedCount };
}

export async function listUsers(actor: AppSessionUser) {
  await connectDB();
  const users = await UserModel.find({
    leagueId: actor.leagueId,
    isDeleted: false,
  })
    .sort({ createdAt: -1 })
    .lean();

  return users.map((u) => ({
    id: String(u._id),
    name: u.name,
    email: u.email,
    phone: u.phone ?? null,
    role: u.role,
    status: u.status,
    mustChangePassword: u.mustChangePassword,
    assignedTeamId: u.assignedTeamId ? String(u.assignedTeamId) : null,
    assignedTournamentIds: (u.assignedTournamentIds ?? []).map(String),
    assignedMatchIds: (u.assignedMatchIds ?? []).map(String),
    lastLoginAt: u.lastLoginAt ?? null,
    createdAt: u.createdAt,
  }));
}

export async function createStaffUser(
  actor: AppSessionUser,
  input: z.infer<typeof createUserSchema>
) {
  await connectDB();
  if (actor.role !== "SUPER_ADMIN" && input.role === "SUPER_ADMIN") {
    throw new ForbiddenError("Only Super Admin can provision a Super Admin account");
  }
  if (input.role === "TEAM_MANAGER" && !input.assignedTeamId) {
    throw new BadRequestError("TEAM_MANAGER requires an assignedTeamId");
  }

  const existing = await UserModel.findOne({
    leagueId: actor.leagueId,
    email: input.email,
    isDeleted: false,
  });
  if (existing) {
    throw new ConflictError("Email is already registered");
  }

  const passwordHash = await bcrypt.hash(input.tempPassword, BCRYPT_ROUNDS);

  const created = await withTransaction(async (session) => {
    const [user] = await UserModel.create(
      [
        {
          leagueId: actor.leagueId,
          name: input.name,
          email: input.email,
          phone: input.phone ?? null,
          passwordHash,
          role: input.role,
          status: "ACTIVE",
          mustChangePassword: true,
          assignedTeamId: input.assignedTeamId ?? null,
          assignedTournamentIds: input.assignedTournamentIds ?? [],
          assignedMatchIds: input.assignedMatchIds ?? [],
        },
      ],
      { session }
    );
    if (!user) throw new Error("Failed to create user");

    await AccountModel.create(
      [
        {
          userId: user._id,
          type: "credentials",
          provider: "credentials",
          providerAccountId: String(user._id),
        },
      ],
      { session }
    );

    await recordAuditLog({
      leagueId: actor.leagueId,
      actorUserId: actor.id,
      actorName: actor.name,
      actorRole: actor.role,
      action: "user.created",
      entityType: "User",
      entityId: user._id,
      entityLabel: `${user.name} (${user.role})`,
      session,
    });

    return user;
  });

  return {
    id: String(created._id),
    name: created.name,
    email: created.email,
    role: created.role,
    status: created.status,
    mustChangePassword: created.mustChangePassword,
  };
}

export async function updateStaffUser(
  actor: AppSessionUser,
  userId: string,
  input: z.infer<typeof updateUserSchema>
) {
  await connectDB();
  const target = await UserModel.findOne({
    _id: userId,
    leagueId: actor.leagueId,
    isDeleted: false,
  });
  if (!target) throw new NotFoundError("User not found");

  if (
    actor.role !== "SUPER_ADMIN" &&
    (target.role === "SUPER_ADMIN" || input.role === "SUPER_ADMIN")
  ) {
    throw new ForbiddenError("Only Super Admin can modify Super Admin privileges");
  }

  const nextRole = input.role ?? target.role;
  const nextTeamId =
    input.assignedTeamId !== undefined ? input.assignedTeamId : target.assignedTeamId;
  if (nextRole === "TEAM_MANAGER" && !nextTeamId) {
    throw new BadRequestError("TEAM_MANAGER requires an assignedTeamId");
  }

  const prevState = { role: target.role, status: target.status };
  Object.assign(target, input);
  await target.save();

  if (
    (input.role && input.role !== prevState.role) ||
    (input.status && input.status !== "ACTIVE")
  ) {
    await revokeAllUserSessions(String(target._id), "ADMIN_ROLE_OR_STATUS_CHANGE");
  }

  await recordAuditLog({
    leagueId: actor.leagueId,
    actorUserId: actor.id,
    actorName: actor.name,
    actorRole: actor.role,
    action: "user.updated",
    entityType: "User",
    entityId: target._id,
    entityLabel: target.name,
    changes: {
      role: { from: prevState.role, to: target.role },
      status: { from: prevState.status, to: target.status },
    },
  });

  return {
    id: String(target._id),
    name: target.name,
    email: target.email,
    role: target.role,
    status: target.status,
    assignedTeamId: target.assignedTeamId ? String(target.assignedTeamId) : null,
    assignedTournamentIds: (target.assignedTournamentIds ?? []).map(String),
    assignedMatchIds: (target.assignedMatchIds ?? []).map(String),
  };
}
