import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { prisma } from "./db";
import { SESSION_COOKIE, SESSION_MAX_AGE, signSession, verifySession } from "./session";
import type { RoleKey } from "./constants";

export type CurrentUser = {
  id: string;
  email: string;
  username: string;
  fullName: string;
  role: RoleKey;
  classId: string | null;
  className: string | null;
  displayName: string;
  avatarUrl: string | null;
  avatarColor: string;
};

export async function createSession(user: { id: string; role: RoleKey; fullName: string }) {
  const token = await signSession({ sub: user.id, role: user.role, name: user.fullName });
  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_MAX_AGE,
  });
}

export async function destroySession() {
  const store = await cookies();
  store.delete(SESSION_COOKIE);
}

/** Current user, re-validated against the database on every request (cached per request). */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const store = await cookies();
  const session = await verifySession(store.get(SESSION_COOKIE)?.value);
  if (!session) return null;
  const user = await prisma.user.findUnique({
    where: { id: session.sub },
    select: {
      id: true,
      email: true,
      username: true,
      fullName: true,
      status: true,
      classId: true,
      role: { select: { key: true } },
      class: { select: { name: true } },
      profile: { select: { displayName: true, avatarUrl: true, avatarColor: true } },
    },
  });
  if (!user || user.status !== "ACTIVE") return null;
  return {
    id: user.id,
    email: user.email,
    username: user.username,
    fullName: user.fullName,
    role: user.role.key as RoleKey,
    classId: user.classId,
    className: user.class?.name ?? null,
    displayName: user.profile?.displayName ?? user.fullName,
    avatarUrl: user.profile?.avatarUrl ?? null,
    avatarColor: user.profile?.avatarColor ?? "#172D4C",
  };
});

/** For pages: redirect to login (or dashboard) when not authorized */
export async function requireUser(roles?: RoleKey[]): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (roles && !roles.includes(user.role)) redirect("/dashboard?denied=1");
  return user;
}

export class AuthError extends Error {
  constructor(message = "Bạn không có quyền thực hiện thao tác này.") {
    super(message);
  }
}

/** For server actions / route handlers: throw instead of redirect */
export async function assertUser(roles?: RoleKey[]): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) throw new AuthError("Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.");
  if (roles && !roles.includes(user.role)) throw new AuthError();
  return user;
}

export const isStaff = (role: RoleKey) => role === "TEACHER" || role === "ADMIN";
