import "server-only";
import { auth, type AppSessionUser } from "./auth";
import { ForbiddenError, UnauthorizedError } from "../errors/AppError";
import type { Role } from "@/types/enums";

export async function getOptionalSession(): Promise<AppSessionUser | null> {
  const session = await auth();
  if (!session?.user?.id) return null;
  return session.user;
}

export async function requireSession(options?: {
  allowPasswordPending?: boolean;
}): Promise<AppSessionUser> {
  const user = await getOptionalSession();
  if (!user) {
    throw new UnauthorizedError("Authentication required");
  }
  if (!options?.allowPasswordPending && user.mustChangePassword) {
    throw new ForbiddenError("Password change required before accessing this resource");
  }
  return user;
}

export function requireRole(user: AppSessionUser, allowedRoles: readonly Role[]): void {
  if (!allowedRoles.includes(user.role)) {
    throw new ForbiddenError("You do not have permission to perform this action");
  }
}

export function isLeagueAdminRole(role: Role): boolean {
  return role === "SUPER_ADMIN" || role === "LEAGUE_ADMIN";
}

export function requireTournamentScope(user: AppSessionUser, tournamentId: string): void {
  if (isLeagueAdminRole(user.role)) return;
  if (user.role === "TOURNAMENT_MANAGER") {
    if (!user.assignedTournamentIds.includes(tournamentId)) {
      throw new ForbiddenError("You are not assigned to this tournament");
    }
    return;
  }
  throw new ForbiddenError("Insufficient tournament privileges");
}

export function requireTeamScope(user: AppSessionUser, teamId: string): void {
  if (isLeagueAdminRole(user.role)) return;
  if (user.role === "TEAM_MANAGER" && user.assignedTeamId === teamId) {
    return;
  }
  throw new ForbiddenError("You do not have access to this team");
}

export function requireMatchScorerScope(
  user: AppSessionUser,
  matchId: string,
  matchScorerIds: string[] = []
): void {
  if (isLeagueAdminRole(user.role)) return;
  if (user.role === "SCORER") {
    const allowed = user.assignedMatchIds.includes(matchId) || matchScorerIds.includes(user.id);
    if (!allowed) {
      throw new ForbiddenError("You are not assigned as a scorer for this match");
    }
    return;
  }
  throw new ForbiddenError("Insufficient scoring privileges");
}
