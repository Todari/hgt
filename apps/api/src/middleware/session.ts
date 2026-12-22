import { createMiddleware } from "hono/factory";
import { AGE_RECHECK_REQUIRED } from "@hgt-client/contract";
import { and, eq, isNotNull } from "drizzle-orm";
import { db } from "../db/client";
import { users } from "../db/schema";
import { verifiedAdult } from "../db/verified-member";
import { logError } from "../lib/observability";
import { fail } from "../lib/response";
import type { AppEnv } from "../types";

/** Refresh `lastActiveAt` at most this often (fire-and-forget write). */
const LAST_ACTIVE_STALE_MS = 15 * 60 * 1000;

/**
 * Bearer-session auth (ported from `legacy/hgt-server/middlewares` +
 * `utils/token`): extract the token from `Authorization: Bearer <token>` and
 * resolve it to a user row. A null/empty stored session (logged out) can
 * never match.
 */
export const sessionAuth = createMiddleware<AppEnv>(async (c, next) => {
  const header = c.req.header("Authorization") ?? "";
  const [scheme, token] = header.split(" ");

  if (scheme !== "Bearer" || !token || token.trim() === "") {
    return fail(c, "Missing bearer token", 401);
  }

  // A legacy session can still be revoked or used to withdraw the account.
  const leaving = (c.req.method === "DELETE" && c.req.path === "/me")
    || (c.req.method === "POST" && c.req.path === "/auth/logout");
  const [member] = await db
    .select({ user: users, verified: verifiedAdult })
    .from(users)
    // isNotNull is belt-and-braces: SQL NULL never equals a string, but make
    // the "logged-out sessions are unmatchable" invariant explicit.
    .where(and(isNotNull(users.session), eq(users.session, token)))
    .limit(1);

  if (!member) {
    return fail(c, "Invalid or expired session", 401);
  }
  if (!member.verified && !leaving) {
    return c.json({
      success: false,
      data: { code: AGE_RECHECK_REQUIRED, message: "만 나이를 확인하려면 학교 포털로 다시 인증해주세요." },
    }, 401);
  }
  const { user } = member;

  // Touch lastActiveAt when stale — fire-and-forget so it never adds latency.
  if (!user.lastActiveAt || Date.now() - user.lastActiveAt.getTime() > LAST_ACTIVE_STALE_MS) {
    void db
      .update(users)
      .set({ lastActiveAt: new Date() })
      .where(eq(users.id, user.id))
      .catch((err) => logError("lastActiveAt touch failed", err));
  }

  c.set("user", user);
  await next();
});
