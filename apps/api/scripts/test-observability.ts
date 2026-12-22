/**
 * What leaves the process when a request fails: runs a real HTTP server against
 * a local Sentry stand-in and asserts that no request data or SQL value is sent
 * or logged. No database or network access.
 *
 *   pnpm --filter api test:observability
 */
import assert from "node:assert/strict";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { gunzipSync } from "node:zlib";
import { serve } from "@hono/node-server";
import * as Sentry from "@sentry/node";
import { DrizzleQueryError } from "drizzle-orm";
import { Hono } from "hono";
import { initObservability, logError } from "../src/lib/observability";

async function main() {
  let sent = "";
  const sink = createServer((req, res) => {
    const chunks: Buffer[] = [];
    req.on("data", (chunk: Buffer) => chunks.push(chunk));
    req.on("end", () => {
      const body = Buffer.concat(chunks);
      sent += (req.headers["content-encoding"] === "gzip" ? gunzipSync(body) : body).toString();
      res.end("{}");
    });
  }).listen(0, "127.0.0.1");
  await new Promise((resolve) => sink.once("listening", resolve));
  process.env.SENTRY_DSN = `http://key@127.0.0.1:${(sink.address() as AddressInfo).port}/1`;
  initObservability();

  const app = new Hono();
  app.post("/fail", async (c) => {
    const { pw } = await c.req.json<{ pw: string }>();
    console.log("SECRET_CONSOLE");
    const cause = Object.assign(new Error("driver failure"), { detail: "Key (student_id)=(SECRET_DETAIL)" });
    throw new DrizzleQueryError("insert into messages", [pw, "SECRET_MULTI\n    at line"], cause);
  });
  let logged = "";
  app.onError((err, c) => {
    const original = console.error;
    console.error = (...args: unknown[]) => { logged += args.map(String).join(" "); };
    try {
      logError("unhandled error", err, { route: "/fail" });
    } finally {
      console.error = original;
    }
    return c.text("failed", 500);
  });
  const server = serve({ fetch: app.fetch, port: 0, hostname: "127.0.0.1" });
  await new Promise((resolve) => server.once("listening", resolve));

  const res = await fetch(`http://127.0.0.1:${(server.address() as AddressInfo).port}/fail?token=SECRET_QUERY`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: "Bearer SECRET_SESSION" },
    body: JSON.stringify({ pw: "SECRET_PASSWORD" }),
  });
  assert.equal(res.status, 500);
  await Sentry.flush(5000);

  for (const output of [sent, logged]) {
    assert.match(output, /insert into messages/);
    assert.match(output, /driver failure/);
    assert.deepEqual(output.match(/SECRET_\w+/g), null);
  }
  console.log("PASS: failures are reported without request data or SQL values");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
