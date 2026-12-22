import { Hono } from "hono";
import { desc, eq, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { z } from "zod";
import { runWeeklyMatch, weekStartMonday } from "../matching/engine";
import { db } from "../db/client";
import { bannedStudents, deviceTokens, reports, users } from "../db/schema";
import { adminAuth } from "../middleware/admin";
import { ok, fail } from "../lib/response";
import { closeUser } from "../ws/registry";

export const adminRoutes = new Hono();

adminRoutes.use("/admin/*", adminAuth);

// POST /admin/match/run — run the weekly match (the weekly cron also calls this).
// Body: { weekStart?: "YYYY-MM-DD" } (defaults to this week's Monday).
adminRoutes.post("/admin/match/run", async (c) => {
  const body = (await c.req.json().catch(() => ({}))) as { weekStart?: string };
  const weekStart = typeof body?.weekStart === "string" ? body.weekStart : weekStartMonday();
  return ok(c, await runWeeklyMatch(weekStart));
});

// GET /admin/reports — review user reports (newest first). Left joins +
// snapshot columns: reports remain reviewable after either account is deleted.
adminRoutes.get("/admin/reports", async (c) => {
  const reporter = alias(users, "reporter");
  const reported = alias(users, "reported");
  const rows = await db
    .select({
      id: reports.id,
      reason: reports.reason,
      createdAt: reports.createdAt,
      resolvedAt: reports.resolvedAt,
      reportedId: reports.reportedId,
      reporterName: reporter.name,
      reporterStudentId: reporter.studentId,
      reportedName: reported.name,
      reportedStudentId: reported.studentId,
      snapshotName: reports.reportedName,
      snapshotStudentId: reports.reportedStudentId,
    })
    .from(reports)
    .leftJoin(reporter, eq(reports.reporterId, reporter.id))
    .leftJoin(reported, eq(reports.reportedId, reported.id))
    .orderBy(desc(reports.createdAt));
  return ok(
    c,
    rows.map(({ snapshotName, snapshotStudentId, ...r }) => ({
      ...r,
      reportedName: r.reportedName ?? snapshotName,
      reportedStudentId: r.reportedStudentId ?? snapshotStudentId,
      createdAt: r.createdAt.toISOString(),
      resolvedAt: r.resolvedAt?.toISOString() ?? null,
    })),
  );
});

// POST /admin/reports/:id/resolve — close a report, which starts its one-year
// retention period. Repeating the call keeps the original time.
adminRoutes.post("/admin/reports/:id/resolve", async (c) => {
  const id = c.req.param("id");
  if (!z.string().uuid().safeParse(id).success) return fail(c, "존재하지 않는 신고입니다.", 404);
  const [report] = await db
    .update(reports)
    .set({ resolvedAt: sql`coalesce(${reports.resolvedAt}, now())` })
    .where(eq(reports.id, id))
    .returning({ resolvedAt: reports.resolvedAt });
  if (!report) return fail(c, "존재하지 않는 신고입니다.", 404);
  return ok(c, { resolvedAt: report.resolvedAt!.toISOString() });
});

// DELETE /admin/bans/:studentId — lift a restriction and delete its record.
adminRoutes.delete("/admin/bans/:studentId", async (c) => {
  const [lifted] = await db
    .delete(bannedStudents)
    .where(eq(bannedStudents.studentId, c.req.param("studentId")))
    .returning({ studentId: bannedStudents.studentId });
  if (!lifted) return fail(c, "이용 제한 기록이 없습니다.", 404);
  return ok(c, { lifted: true });
});

const banUserSchema = z.object({ reason: z.string().min(1).max(1000) });

// POST /admin/users/:id/ban — ban by student id (survives account deletion),
// revoke the session, stop push to their devices and close live sockets.
adminRoutes.post("/admin/users/:id/ban", async (c) => {
  const parsed = banUserSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) {
    return fail(c, parsed.error.issues.map((i) => i.message).join(", "), 400);
  }

  const userId = c.req.param("id");
  // Non-uuid ids would make Postgres throw — treat them as "not found".
  if (!z.string().uuid().safeParse(userId).success) {
    return fail(c, "존재하지 않는 사용자입니다.", 404);
  }
  const [user] = await db
    .select({ id: users.id, studentId: users.studentId })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  if (!user) return fail(c, "존재하지 않는 사용자입니다.", 404);

  await db.transaction(async (tx) => {
    await tx
      .insert(bannedStudents)
      .values({ studentId: user.studentId, reason: parsed.data.reason })
      .onConflictDoUpdate({
        target: bannedStudents.studentId,
        set: { reason: parsed.data.reason },
      });
    // Lock the user row first, as device registration does, so a late token cannot slip in.
    await tx.update(users).set({ session: null, updatedAt: new Date() }).where(eq(users.id, user.id));
    await tx.delete(deviceTokens).where(eq(deviceTokens.userId, user.id));
  });
  closeUser(user.id);

  return ok(c, { banned: true, studentId: user.studentId }, 201);
});
