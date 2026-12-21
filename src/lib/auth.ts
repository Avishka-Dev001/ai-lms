import "server-only";
import { cache } from "react";
import { auth, clerkClient, currentUser } from "@clerk/nextjs/server";
import { forbidden, redirect } from "next/navigation";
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
  const email = clerkUser.primaryEmailAddress?.emailAddress ?? clerkUser.emailAddresses[0]?.emailAddress;
  if (!email) throw new Error("Authenticated Clerk user has no email address");
  const profile = {
    email,
    name: [clerkUser.firstName, clerkUser.lastName].filter(Boolean).join(" ") || null,
    imageUrl: clerkUser.imageUrl || null,
  };
  try {
    return await db.user.upsert({ where: { clerkId }, create: { clerkId, ...profile }, update: profile });
  } catch (error) {
    // Two parallel first requests can race on the unique clerkId; the loser just reads the winner's row.
    const raced = await db.user.findUnique({ where: { clerkId } });
    if (raced) return raced;
    throw error;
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
  if (existing && Date.now() - existing.updatedAt.getTime() < PROFILE_REFRESH_MS) return existing;
  return (await syncUser(userId)) ?? existing;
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
  try {
    const client = await clerkClient();
    await client.users.updateUserMetadata(user.clerkId, { publicMetadata: { role } });
  } catch (error) {
    // The database is authoritative; the Clerk mirror is best-effort and must not block onboarding.
    console.error("Clerk publicMetadata mirror failed:", error instanceof Error ? error.name : "unknown error");
  }
  return role;
}
