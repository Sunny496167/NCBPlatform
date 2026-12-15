import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import NextAuth, { type DefaultSession } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { z } from "zod";
import { connectDB } from "../db/mongoose";
import { getEnv } from "../config/env";
import { SessionModel, UserModel } from "../models/identity.models";
import type { Role } from "@/types/enums";

export interface AppSessionUser {
  id: string;
  leagueId: string;
  name: string;
  email: string;
  role: Role;
  mustChangePassword: boolean;
  assignedTeamId: string | null;
  assignedTournamentIds: string[];
  assignedMatchIds: string[];
  sessionTokenHash: string;
}

declare module "next-auth" {
  interface Session {
    user: AppSessionUser & DefaultSession["user"];
  }
  interface User {
    id: string;
    leagueId: string;
    name: string;
    email: string;
    role: Role;
    mustChangePassword: boolean;
    assignedTeamId: string | null;
    assignedTournamentIds: string[];
    assignedMatchIds: string[];
    sessionTokenHash: string;
  }
}

const credentialsSchema = z.object({
  email: z
    .string()
    .email()
    .transform((v) => v.toLowerCase().trim()),
  password: z.string().min(1),
});

export function hashToken(raw: string): string {
  return crypto.createHash("sha256").update(raw).digest("hex");
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  secret: getEnv().AUTH_SECRET,
  trustHost: true,
  session: {
    strategy: "jwt",
    maxAge: 7 * 24 * 60 * 60,
  },
  pages: {
    signIn: "/login",
  },
  providers: [
    Credentials({
      name: "Credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(rawCredentials) {
        const parsed = credentialsSchema.safeParse(rawCredentials);
        if (!parsed.success) return null;

        await connectDB();
        const user = await UserModel.findOne({
          email: parsed.data.email,
          isDeleted: false,
        }).select("+passwordHash");

        if (!user || user.status !== "ACTIVE") return null;

        const valid = await bcrypt.compare(parsed.data.password, user.passwordHash);
        if (!valid) return null;

        const rawSessionToken = crypto.randomBytes(32).toString("hex");
        const sessionTokenHash = hashToken(rawSessionToken);

        await SessionModel.create({
          userId: user._id,
          sessionTokenHash,
          expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        });

        await UserModel.updateOne({ _id: user._id }, { $set: { lastLoginAt: new Date() } });

        return {
          id: String(user._id),
          leagueId: String(user.leagueId),
          name: user.name,
          email: user.email,
          role: user.role,
          mustChangePassword: user.mustChangePassword,
          assignedTeamId: user.assignedTeamId ? String(user.assignedTeamId) : null,
          assignedTournamentIds: (user.assignedTournamentIds ?? []).map(String),
          assignedMatchIds: (user.assignedMatchIds ?? []).map(String),
          sessionTokenHash,
        };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.sub = user.id;
        token.leagueId = user.leagueId;
        token.role = user.role;
        token.mustChangePassword = user.mustChangePassword;
        token.assignedTeamId = user.assignedTeamId;
        token.assignedTournamentIds = user.assignedTournamentIds;
        token.assignedMatchIds = user.assignedMatchIds;
        token.sessionTokenHash = user.sessionTokenHash;
        token.validatedAt = Date.now();
        return token;
      }

      // Periodically revalidate live session and account status against MongoDB (every 15s)
      const lastCheck = typeof token.validatedAt === "number" ? token.validatedAt : 0;
      if (token.sub && token.sessionTokenHash && Date.now() - lastCheck > 15_000) {
        try {
          await connectDB();
          const [activeSession, dbUser] = await Promise.all([
            SessionModel.findOne({
              sessionTokenHash: token.sessionTokenHash as string,
              revokedAt: null,
              expiresAt: { $gt: new Date() },
            }).lean(),
            UserModel.findOne({ _id: token.sub, isDeleted: false }).lean(),
          ]);

          if (!activeSession || !dbUser || dbUser.status !== "ACTIVE") {
            return { ...token, invalidated: true };
          }

          token.role = dbUser.role;
          token.mustChangePassword = dbUser.mustChangePassword;
          token.assignedTeamId = dbUser.assignedTeamId ? String(dbUser.assignedTeamId) : null;
          token.assignedTournamentIds = (dbUser.assignedTournamentIds ?? []).map(String);
          token.assignedMatchIds = (dbUser.assignedMatchIds ?? []).map(String);
          token.validatedAt = Date.now();
        } catch {
          return { ...token, invalidated: true };
        }
      }

      return token;
    },
    async session({ session, token }) {
      if (token.invalidated || !token.sub) {
        return { ...session, user: undefined as unknown as AppSessionUser };
      }

      session.user = {
        ...session.user,
        id: token.sub,
        leagueId: String(token.leagueId ?? ""),
        name: String(token.name ?? ""),
        email: String(token.email ?? ""),
        role: token.role as Role,
        mustChangePassword: Boolean(token.mustChangePassword),
        assignedTeamId: (token.assignedTeamId as string | null) ?? null,
        assignedTournamentIds: (token.assignedTournamentIds as string[]) ?? [],
        assignedMatchIds: (token.assignedMatchIds as string[]) ?? [],
        sessionTokenHash: String(token.sessionTokenHash ?? ""),
      };
      return session;
    },
  },
  events: {
    async signOut(message) {
      if ("token" in message && message.token?.sessionTokenHash) {
        try {
          await connectDB();
          await SessionModel.updateOne(
            { sessionTokenHash: message.token.sessionTokenHash as string },
            { $set: { revokedAt: new Date(), revokedReason: "USER_SIGNOUT" } }
          );
        } catch {
          // Best-effort revocation
        }
      }
    },
  },
});
