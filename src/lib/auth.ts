import "server-only";
import { cache } from "react";
import { auth, clerkClient, currentUser } from "@clerk/nextjs/server";
import { forbidden, redirect } from "next/navigation";
import { after } from "next/server";
import type { Role } from "@/generated/prisma/enums";
import type { User } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { ROLE_HOME } from "@/lib/roles";

/**
 * Auth architecture
 * - Clerk proves identity; our `User` row (keyed by clerkId) is the source of truth for the role.
 * - The role is never read from the client, a cookie, or session claims.
 * - proxy.ts only does a coarse signed-in gate. Every page / server action / route handler
 *   must call one of the helpers below. Layouts do not re-render on navigation, so a layout
 *   check never replaces a page-level check.
 */

export type UserWithRole = User & { role: Role };

const PROFILE_REFRESH_MS = 24 * 60 * 60 * 1000;

async function syncUser(clerkId: string): Promise<User | null> {
  const clerkUser = await currentUser();
  if (!clerkUser) return null;
  const primary = clerkUser.primaryEmailAddress ?? clerkUser.emailAddresses[0];
  if (!primary) throw new Error("Authenticated Clerk user has no email address");
  const profile = {
    email: primary.emailAddress,
    name: [clerkUser.firstName, clerkUser.lastName].filter(Boolean).join(" ") || null,
    imageUrl: clerkUser.imageUrl || null,
  };
  try {
    return await db.user.upsert({ where: { clerkId }, create: { clerkId, ...profile }, update: profile });
  } catch (error) {
    // Two parallel first requests can race on the unique clerkId; the loser just reads the winner's row.
    const raced = await db.user.findUnique({ where: { clerkId } });
    if (raced) return raced;
    if (!(await db.user.findUnique({ where: { email: profile.email } }))) throw error;
    return resolveEmailConflict(clerkId, profile, primary.verification?.status === "verified");
  }
}

/**
 * A different account already owns this email in our table (the old Clerk account was deleted and
 * recreated, or the person switched sign-in method). We never crash and never guess:
 * - Verified email: Clerk guarantees only the mailbox owner holds a verified address, so the person
 *   is the same human. Re-bind the existing row to the new clerkId, keeping their role and courses.
 * - Unverified email: someone could merely have typed another person's address, so we must not hand
 *   over that account. Create a separate row with a placeholder email that can never collide.
 */
async function resolveEmailConflict(clerkId: string, profile: { email: string; name: string | null; imageUrl: string | null }, verified: boolean): Promise<User> {
  if (verified) {
    await db.user.updateMany({
      where: { email: profile.email, clerkId: { not: clerkId } },
      data: { clerkId, name: profile.name, imageUrl: profile.imageUrl, clerkRoleSynced: false },
    });
    const row = await db.user.findUnique({ where: { clerkId } });
    if (row) return row;
  }
  return db.user.upsert({
    where: { clerkId },
    create: { clerkId, ...profile, email: `${clerkId}@unverified.invalid` },
    update: { name: profile.name, imageUrl: profile.imageUrl },
  });
}

/** Mirrors the DB role to Clerk publicMetadata when an earlier attempt failed. DB stays the source of truth. */
async function mirrorRoleToClerk(user: { id: string; clerkId: string; role: Role }): Promise<void> {
  try {
    const client = await clerkClient();
    await client.users.updateUserMetadata(user.clerkId, { publicMetadata: { role: user.role } });
    await db.user.updateMany({ where: { id: user.id, role: user.role }, data: { clerkRoleSynced: true } });
  } catch (error) {
    console.error("Clerk publicMetadata mirror failed:", error instanceof Error ? error.name : "unknown error");
  }
}

/**
 * The signed-in user's database row, or null when signed out.
 * Lazy sync: created on first authenticated request, profile refreshed at most daily.
 * Memoised per request, so calling it from layout and page costs one query.
 */
export const getCurrentUser = cache(async (): Promise<User | null> => {
  const { userId } = await auth();
  if (!userId) return null;
  const existing = await db.user.findUnique({ where: { clerkId: userId } });
  const user = existing && Date.now() - existing.updatedAt.getTime() < PROFILE_REFRESH_MS ? existing : ((await syncUser(userId)) ?? existing);
  // Self-heal: a role whose Clerk mirror failed earlier is retried after the response, until it succeeds.
  if (user?.role && !user.clerkRoleSynced) {
    const { id, clerkId, role } = user;
    after(() => mirrorRoleToClerk({ id, clerkId, role }));
  }
  return user;
});

/** Pages: signed-in user (any role state) or redirect to /sign-in. */
export async function requireUser(): Promise<User> {
  const user = await getCurrentUser();
  if (!user) redirect("/sign-in");
  return user;
}

/** Pages: guarantees a signed-in user whose role is exactly `role`.
 *  Signed out → /sign-in · no role yet → /onboarding · other role → 403 (src/app/forbidden.tsx). */
export async function requireRole(role: Role): Promise<UserWithRole> {
  const user = await requireUser();
  if (!user.role) redirect("/onboarding");
  if (user.role !== role) forbidden();
  return user as UserWithRole;
}

/** Onboarding page: guarantees a signed-in user with NO role; users who already have one are sent home. */
export async function requireUnassigned(): Promise<User> {
  const user = await requireUser();
  if (user.role) redirect(ROLE_HOME[user.role]);
  return user;
}

export type AuthorizeResult =
  | { ok: true; user: UserWithRole }
  | { ok: false; status: 401 | 403; message: string };

/** Server actions and route handlers: same guarantees as requireRole but returns a result
 *  (401 signed out / 403 no role or wrong role) instead of redirecting, so callers can respond with JSON. */
export async function authorize(role: Role): Promise<AuthorizeResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, status: 401, message: "Sign in to continue." };
  if (user.role !== role) return { ok: false, status: 403, message: "Your role cannot do this." };
  return { ok: true, user: user as UserWithRole };
}

/** One-time role assignment. Atomic: only succeeds while role is still null, so replays or
 *  concurrent requests can never change an assigned role. Returns the user's final role. */
export async function assignRoleOnce(user: User, role: Role): Promise<Role> {
  const { count } = await db.user.updateMany({ where: { id: user.id, role: null }, data: { role } });
  if (count === 0) {
    const current = await db.user.findUniqueOrThrow({ where: { id: user.id }, select: { role: true } });
    return current.role ?? role;
  }
  // Best-effort; if it fails, getCurrentUser() retries it on later requests.
  await mirrorRoleToClerk({ id: user.id, clerkId: user.clerkId, role });
  return role;
}
