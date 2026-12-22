import "dotenv/config";
import { Hono } from "hono";
import { serve } from "@hono/node-server";
import { WebSocketServer } from "ws";
import { cors } from "hono/cors";
import { logger } from "hono/logger";
import { bodyLimit } from "hono/body-limit";
import { HTTPException } from "hono/http-exception";
import { matchedRoutes } from "hono/route";
import { sql } from "drizzle-orm";
import { db } from "./db/client";
import { authRoutes } from "./routes/auth";
import { propertyRoutes } from "./routes/properties";
import { keywordRoutes } from "./routes/keywords";
import { meRoutes } from "./routes/me";
import { matchRoutes } from "./routes/match";
import { chatRoutes } from "./routes/chat";
import { deviceRoutes } from "./routes/devices";
import { safetyRoutes } from "./routes/safety";
import { adminRoutes } from "./routes/admin";
import { sessionAuth } from "./middleware/session";
import { fail } from "./lib/response";
import { initObservability, logError } from "./lib/observability";
import { startRetention } from "./lib/retention";
import { startMatchScheduler } from "./matching/scheduler";
import { setupWebSocket } from "./ws/socket";

// Error tracking (no-op unless SENTRY_DSN is set) — init before anything throws.
initObservability();

const app = new Hono();

// Avoid logging WS credentials or legacy device-token URLs.
const maskTokens = (line: string) =>
  line
    .replace(/(\/ws\?[^\s]*?token=)[^&\s]+/g, "$1[redacted]")
    .replace(/(\/me\/devices\/)[^\s]+/g, "$1[redacted]");
app.use("*", logger((line, ...rest) => console.log(maskTokens(line), ...rest)));
app.use(
  "*",
  cors({
    origin: [
      ...(process.env.CORS_ORIGINS ?? "http://localhost:3000").split(","),
      // Capacitor native webview origins (iOS / Android)
      "capacitor://localhost",
      "http://localhost",
      "https://localhost",
    ],
    allowMethods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allowHeaders: ["Content-Type", "Authorization"],
  }),
);
// No endpoint accepts more than a short text body — cap requests at 64 KiB.
app.use(
  "*",
  bodyLimit({
    maxSize: 64 * 1024,
    onError: (c) => fail(c, "요청 본문이 너무 큽니다.", 413),
  }),
);

// Last-resort error handler: keep the `{ success, data }` envelope, log the
// real error server-side only.
app.onError((err, c) => {
  if (err instanceof HTTPException) {
    return fail(c, err.message || "요청을 처리할 수 없습니다.", err.status);
  }
  // Log the route pattern: legacy device URLs carry a push token in the path.
  const route = matchedRoutes(c).filter((r) => !r.path.includes("*")).at(-1)?.path ?? "unknown";
  logError("unhandled error", err, { route, method: c.req.method });
  return fail(c, "서버 오류가 발생했습니다. 잠시 후 다시 시도해주세요.", 500);
});

// Unknown routes also use the envelope.
app.notFound((c) => fail(c, "요청한 리소스를 찾을 수 없습니다.", 404));

// Health check.
app.get("/", (c) => c.text("Hello, World!"));
app.get("/health", async (c) => {
  try {
    await db.execute(sql`select 1`);
    return c.json({ ok: true });
  } catch {
    return c.json({ ok: false }, 503);
  }
});

// Public routes.
app.route("/", authRoutes);

// Admin routes (token-gated via X-Admin-Token; not session-based).
app.route("/", adminRoutes);

// Realtime WebSocket (/ws?token=...) — token-authed; registered BEFORE the
// protected wildcard so session auth doesn't reject the upgrade.
setupWebSocket(app);

// Protected routes (require a valid bearer session).
const protectedRoutes = new Hono();
protectedRoutes.use("*", sessionAuth);
protectedRoutes.route("/", propertyRoutes);
protectedRoutes.route("/", keywordRoutes);
protectedRoutes.route("/", meRoutes);
protectedRoutes.route("/", matchRoutes);
protectedRoutes.route("/", chatRoutes);
protectedRoutes.route("/", deviceRoutes);
protectedRoutes.route("/", safetyRoutes);
app.route("/", protectedRoutes);

const port = Number(process.env.PORT ?? 8080);
const webSocketServer = new WebSocketServer({ noServer: true });
serve({ fetch: app.fetch, port, websocket: { server: webSocketServer } }, (info) => {
  console.log(`hgt api listening on http://localhost:${info.port}`);
});

// Opt-in weekly matching (no-op unless MATCH_CRON_ENABLED=true).
startMatchScheduler();
// Delete reports past the period promised in the privacy policy.
startRetention();

export type AppType = typeof app;
