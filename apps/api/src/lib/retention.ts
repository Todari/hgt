import { lt, sql } from "drizzle-orm";
import { db } from "../db/client";
import { reports } from "../db/schema";
import { logError } from "./observability";

const DAY_MS = 24 * 60 * 60 * 1000;

/** The privacy policy promises deletion one year after a report is resolved. */
export async function purgeExpiredReports(): Promise<number> {
  const purged = await db
    .delete(reports)
    .where(lt(reports.resolvedAt, sql`now() - interval '1 year'`))
    .returning({ id: reports.id });
  return purged.length;
}

/** Purge on boot and daily. Safe on any number of instances. */
export function startRetention(): void {
  const run = () =>
    purgeExpiredReports()
      .then((count) => {
        if (count > 0) console.log(`[retention] deleted ${count} expired reports`);
      })
      .catch((err) => logError("[retention] purge failed", err));
  void run();
  setInterval(run, DAY_MS).unref();
}
