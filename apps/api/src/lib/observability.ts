/**
 * Error logging plus optional Sentry tracking (off unless `SENTRY_DSN` is set).
 * Requests here carry portal passwords, session tokens and private messages, so
 * only the error itself may leave the process: never the request, never the
 * console output, never SQL parameters.
 */
import * as Sentry from "@sentry/node";

let enabled = false;

/** Drizzle appends every bound value to the message of a failed query. */
const redact = (message: string) => message.replace(/\nparams: [\s\S]*$/, "\nparams: [redacted]");

export function initObservability() {
  const dsn = process.env.SENTRY_DSN;
  if (!dsn) return; // no DSN → tracking disabled (default)
  Sentry.init({
    dsn,
    environment: process.env.SENTRY_ENVIRONMENT ?? process.env.NODE_ENV ?? "production",
    // Conservative default; tune once real traffic is understood.
    tracesSampleRate: 0,
    // Allowlist. The defaults attach request bodies, headers and console output.
    defaultIntegrations: false,
    integrations: [
      Sentry.linkedErrorsIntegration(),
      Sentry.onUncaughtExceptionIntegration(),
      Sentry.onUnhandledRejectionIntegration(),
    ],
    beforeSend(event) {
      delete event.request;
      delete event.breadcrumbs;
      delete event.user;
      for (const exception of event.exception?.values ?? []) {
        if (exception.value) exception.value = redact(exception.value);
      }
      return event;
    },
  });
  enabled = true;
}

/** Stack traces of an error and its causes, without driver fields such as `detail`. */
function describe(err: unknown): string {
  const parts: string[] = [];
  for (let e = err, depth = 0; e instanceof Error && depth < 5; e = e.cause, depth++) {
    parts.push((e.stack ?? e.message).replace(e.message, () => redact((e as Error).message)));
  }
  return parts.join("\ncaused by: ") || "non-Error value thrown";
}

/** Log an error without user data and report it when tracking is enabled. */
export function logError(label: string, err: unknown, context?: Record<string, string>) {
  console.error(`${label}:`, describe(err));
  if (enabled) Sentry.captureException(err, { extra: { label, ...context } });
}
