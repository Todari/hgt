import { Hono } from "hono";
import { and, eq } from "drizzle-orm";
import { registerDeviceSchema, unregisterDeviceSchema } from "@hgt-client/contract";
import { db } from "../db/client";
import { deviceTokens, users } from "../db/schema";
import { ok, fail } from "../lib/response";
import type { AppEnv } from "../types";

export const deviceRoutes = new Hono<AppEnv>();

// POST /me/devices — register (or re-assign) a push token to the current user.
deviceRoutes.post("/me/devices", async (c) => {
  const me = c.get("user");
  const parsed = registerDeviceSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) {
    return fail(c, parsed.error.issues.map((i) => i.message).join(", "), 400);
  }
  // Serialize late FCM callbacks with logout and session rotation.
  const registered = await db.transaction(async (tx) => {
    if (!me.session) return false;
    const [active] = await tx.select({ id: users.id }).from(users)
      .where(and(eq(users.id, me.id), eq(users.session, me.session))).for("update");
    if (!active) return false;
    await tx
      .insert(deviceTokens)
      .values({ userId: me.id, platform: parsed.data.platform, token: parsed.data.token })
      .onConflictDoUpdate({
        target: deviceTokens.token,
        set: { userId: me.id, platform: parsed.data.platform },
      });
    return true;
  });
  if (!registered) return fail(c, "다시 로그인해주세요.", 401);
  return ok(c, { registered: true }, 201);
});

// New clients send the token in the body to keep it out of access logs.
deviceRoutes.delete("/me/devices/:token?", async (c) => {
  const me = c.get("user");
  const token = c.req.param("token");
  const parsed = unregisterDeviceSchema.safeParse(
    token ? { token } : await c.req.json().catch(() => null),
  );
  if (!parsed.success) return fail(c, "기기 토큰을 확인해주세요.", 400);
  await db
    .delete(deviceTokens)
    .where(and(eq(deviceTokens.token, parsed.data.token), eq(deviceTokens.userId, me.id)));
  return ok(c, { removed: true });
});
