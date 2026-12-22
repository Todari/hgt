# HGT Architecture

> Audience: engineers and coding agents. Keep this file in sync when flows change —
> it is referenced from the root `CLAUDE.md`.

## System overview

```
┌────────────────────┐         HTTPS/WSS         ┌─────────────────────────┐
│ apps/app           │  ───────────────────────▶ │ apps/api (Hono, :8080)  │
│ Next.js web        │   bearer session token    │  ├ REST routes          │
│ + Capacitor iOS/   │ ◀───────────────────────  │  ├ WS /ws (realtime)    │
│   Android webview  │   {success,data} / WS evt │  ├ matching engine      │
└────────────────────┘                           │  └ FCM push (optional)  │
        ▲ types                                  └───────────┬─────────────┘
        │                                                    │ Drizzle
┌───────┴────────────┐                           ┌───────────▼─────────────┐
│ packages/contract  │ ◀── zod validation ────── │ PostgreSQL              │
│ zod schemas/types  │                           │ (docker :5433 local,    │
└────────────────────┘                           │  Docker on EC2)         │
                                                 └─────────────────────────┘
External: Hongik portal (scraped at login, EUC-KR), Firebase FCM (push).
```

## Error envelope & global middleware

Product routes use the
`{ success, data }` envelope (`src/lib/response.ts`). `app.onError` logs and
returns a generic Korean 500 (`HTTPException`s keep their own status);
`app.notFound` returns the envelope too. A global `bodyLimit` rejects bodies
over 64 KiB with a 413 envelope. The request logger redacts WS tokens and
legacy device-token paths. The Nginx access log uses the sanitized URI without
query parameters. `GET /health` is a separate database probe returning `{ ok }` (200/503).

## Auth flow

1. `POST /auth/hongik` with `{ id: 학번, pw }` (`apps/api/src/routes/auth.ts`).
2. `src/hongik/login.ts` reads name, student ID, major, academic status and
   birth date from the portal. The parser prefers an explicit gender field and
   falls back to the military-service row. Verify both fields against live school records
   before launch. The password and birth date are transient.
3. The same checks apply to pre-registration and app login. A complete, valid
   birth date must establish age 19+ on the current Korean calendar date.
   An unreadable date or a year alone returns 403 before issuing a session.
   Academic status must be allowed by `HONGIK_ALLOWED_STATUSES` (default
   재학,휴학,졸업). The student ID must be absent from `banned_students`.
   Login is rate-limited to 5 attempts per ID and 300 per IP every 10 minutes.
4. Save age at authentication and `users.age_verified_at` (migration 0004).
   The server rotates the single session, removes old push registrations and
   closes old sockets. The client stores the new session in `localStorage.hgt_session`
   and sends it as a bearer token. `last_active_at` updates at most every 15 min.
5. Legacy rows have no verification timestamp. The only permitted actions on
   their old session are `POST /auth/logout` and `DELETE /me`. A 401 with
   `data.code = AGE_RECHECK_REQUIRED` or a WS close 1008 with that reason
   redirects to school re-verification while keeping those actions available.
   Other 401s for the active session clear the token, draft and device preference.
   Responses from an older session cannot clear a newer login.
6. The public web app defaults to `waitlist`. Authenticated users land on
   `/waitlist` before protected screens fetch matches or conversations. Native
   builds and `NEXT_PUBLIC_WEB_APP_MODE=open` continue to onboarding or home.
   Capacitor restarts at `/?signin` for full resets so Next can resolve `/signin`
   after the local WebView loads the exported index.

- `POST /auth/logout` atomically removes the current session and push registrations.
  `POST /me/devices` registers a token. `DELETE /me/devices` accepts `{ token }`
  and only removes a registration belonging to that account. The old URL form
  remains available for older builds.
- App Review uses a reserved profile with a fixed adult age. Only an exact
  `DEMO_ACCOUNTS` entry enables that login. Run `scripts/demo-seed.ts` for a
  synthetic conversation, then remove access after review. See
  [review notes](store-submission.md).

## Profile & keywords

- Static selectable attributes live in `properties` (height/smoke/religion/mbti).
  Reading them requires a bearer session. `POST /property` also requires `X-Admin-Token`.
- The product's core profile model is **keywords** (`keywords` table, 5 categories:
  성격/취미/관심사/라이프스타일/가치관, seeded by `apps/api/scripts/seed-keywords.ts`):
  - `user_self_keywords` — how the user describes themself
  - `user_ideal_keywords` — what they want in a partner
- `PUT /me/profile` validates every referenced keyword id AND property id (the
  property's `type` must match the slot it's submitted for) and replaces the
  keyword sets transactionally (`apps/api/src/routes/me.ts`). Rate limit 30/h.
- **Sensitive-info consent (PIPA 제23조)**: `religionId` is 민감정보. The server
  refuses to store a non-null `religionId` (400) unless the user already has
  `users.sensitive_consent_at` set OR the same request sends
  `agreedToSensitive: true` (which stamps it). Onboarding `StepTerms` collects
  this as a separate optional consent and gates the religion picker. Saving
  `agreedToSensitive: false` clears both `religionId` and the consent timestamp
  in the same transaction.
- **Activation default-in**: the FIRST `agreedToTerms: true` (i.e. while
  `termsAgreedAt` is still NULL) also sets `explore = true` unless the same
  request sets `explore` explicitly. The app should message this:
  '매칭 풀에 자동으로 참여됩니다. 설정에서 끌 수 있어요'.

## Weekly matching (`apps/api/src/matching/`)

- **Time base**: all week boundaries are **Asia/Seoul** (KST, fixed UTC+9 —
  no DST). `weekStartMonday()` (engine.ts) returns the KST Monday of the week.
- **Trigger** (`scheduler.ts`, only when `MATCH_CRON_ENABLED=true` — exactly one
  instance): a setTimeout chain fires at **Monday 19:00 KST** and re-arms weekly;
  a daily catch-up tick heals missed Mondays (server down) but never runs early —
  it no-ops until this week's fire time has passed. Manual:
  `POST /admin/match/run` (X-Admin-Token). Idempotent per week via
  `match_rounds.weekStart` unique; re-runs only pair still-unmatched users.
- **Candidates** must have a verified age of at least 19. Both reserved review
  profiles are excluded. Other requirements include `explore = true` AND `termsAgreedAt` set AND studentId not in
  `banned_students` (banned users keep their row until deletion) AND not
  long-dormant (`last_active_at` within `MATCH_INACTIVE_DAYS`, default 21; NULL
  counts as active; set 0 to disable during cold-start), with ≥1 self and ≥1
  ideal keyword, split by portal-derived gender.
- **Scoring** (`score.ts`, pure functions — safe to unit-test):
  `directionalScore(ideal, self)` = 1.0 per exact keyword match, 0.3 per same-category
  match; `pairScore` symmetrizes, adds an age-window bonus, and returns 0 for past
  partners (prior `matches` rows) or same-major pairs unless both `canCc`.
  Blocked pairs (either direction) are also forbidden.
- **Assignment** (`assign.ts`): max-weight bipartite matching over the score matrix.
- **Persist & notify** (`engine.ts`): write `matches`, create a `conversations` row per
  pair (pre-existing pair conversations are kept), then notify both sides:
  WS `{ type: "match", partner: PartnerUser, conversationId }` + FCM push whose
  `data` includes `conversationId` for deep-linking.
- **Read model**: `GET /me/match` returns `{ current, previous, thisWeekRevealed }`
  (`myMatchResponseSchema`): `current` = this KST week's match, `previous` = the
  most recent earlier one. Only a completed round sets `thisWeekRevealed`.
  A demo match can exist before the weekly run without triggering a no-match
  notice for other members. Each `matchResultSchema` carries an **enriched
  partner** (`matchPartnerSchema` = `partnerUserSchema` + `partnerKeywords`
  grouped by category + `partnerProperties` resolved to display values),
  `sharedKeywords`, and the `conversationId` (nullable). Pairs with a block in
  either direction and unverified partners are excluded from matches and chat. The raw compatibility `score` is **not** exposed
  to the client (server-side only, for assignment/debug).

## Chat & realtime

- REST: `GET /conversations` (partner + last message + unread count),
  `GET/POST /conversations/:id/messages` (`?before` must be ISO 8601 → 400
  otherwise; non-UUID conversation ids are 404s), `POST /conversations/:id/read`.
- Partner objects everywhere use `partnerUserSchema`/`toPartnerUser()`
  (`src/lib/public-user.ts`) — id, name, major, age, gender, army,
  academicStatus, description only. **Never** return a full user row for anyone
  but the profile owner; `toPublicUser()` (owner shape) strips `session`, `ageVerifiedAt` and
  `lastActiveAt`.
- Send path (`src/routes/chat.ts`): content filter → persist →
  `broadcastToUser()` over WS → FCM push (body truncated to 80 chars; `data`
  carries `conversationId`).
- **Content filter** (`src/lib/content-filter.ts`): Korean profanity/성희롱
  wordlist (~30 starter entries — **ops owns curation**) plus phone-number and
  주민등록번호 patterns, matched against a separator-stripped copy of the text.
  Hits are rejected 400 "부적절한 표현이나 개인정보가 포함되어 있어요.".
- Rate limits (per user): messages 20/10s + 300/h; reports 5/day; WS connects
  10/min (excess closed with code 1013). All 429s use the envelope.
- WS (`src/ws/`): client connects with the session token (must match a live,
  non-NULL session); server keeps a per-user registry of `{ send, close }`.
  Events are typed by `wsServerEventSchema` (discriminated union:
  `message` | `match` | `ping`). Liveness is two-layered: protocol-level
  ping/pong every 30s per socket (2 misses → terminate) and an app-level
  `{ type: "ping" }` broadcast every ~25s — clients should treat >30s of
  silence as a dead connection and reconnect. `closeUser(userId)` force-closes
  all of a user's sockets on logout, session rotation, account deletion and ban.
  The app reconnects with exponential backoff (1s→30s cap) in
  `apps/app/src/lib/api.ts#connectRealtime`.
- Safety: blocks (either direction) hide conversations, 403 new messages and
  exclude the pair from `/me/match`; reports land in `reports` with
  `reportedStudentId`/`reportedName` snapshots (reviewable after either account
  is deleted), readable via `GET /admin/reports`. Block/report of nonexistent
  users → 404 envelope.
- **Admin ban**: `POST /admin/users/:id/ban { reason }` (X-Admin-Token) upserts
  `banned_students` from the user's studentId, nulls the session and closes
  sockets. Banned users cannot log back in (see Auth) and are excluded from the
  matching pool. Their push registrations are removed too.
  `DELETE /admin/bans/:studentId` lifts the restriction and deletes the record.
- **Retention**: `POST /admin/reports/:id/resolve` closes a report. The API
  deletes resolved reports after one year (`src/lib/retention.ts`, on boot and
  daily). Unresolved reports are kept. The privacy policy states these periods.

## Removed/changed surface (privacy audit, 2026-06)

- `GET /user` and `GET /user/:userId` are **deleted** (user enumeration risk);
  partner data flows only through conversations/match results in partner shape.
- `POST /property` now requires `X-Admin-Token` on top of the session.
- `matchResultSchema.partner` and the WS `match` event switched from full
  `userSchema` to the partner shape; `GET /me/match` switched from a single
  nullable result to `{ current, previous }`.

## Data model quick reference (`apps/api/src/db/schema.ts`)

```
users (session, studentId, gender, academicStatus, explore, canCc,
       age, ageVerifiedAt, targetMin/MaxAge, termsAgreedAt, sensitiveConsentAt, lastActiveAt)
├─ user_self_keywords / user_ideal_keywords → keywords(category, value)
├─ height/smoke/religion/mbti property ids → properties(type, value)
├─ device_tokens (push), blocks, reports (+ reported_* snapshots, FKs set-null)
matches (roundId → match_rounds.weekStart [KST Monday], maleUserId, femaleUserId, score)
conversations (userA, userB, matchId set-null) ─ messages (senderId, body, readAt)
banned_students (student_id PK, reason, created_at) — survives user deletion
```

Indexes: `users.session`, `messages(conversation_id, created_at)`.
Deleting a user cascades through keywords/devices/blocks/conversations/messages/
matches; reports are kept with snapshots.

**Deprecated-dead** (Mongo-era leftovers; no code path reads or writes them —
do **NOT** drop yet, removal is a future migration): `user_hobbies`,
`user_targets`, `user_ex_partners`, `users.partnerId`. Past-partner exclusion
actually uses prior `matches` rows.

## Deployment topology

- The EC2 host runs the API on port 8090 and PostgreSQL in Docker. Nginx
  terminates HTTPS/WSS. See [DEPLOY.md](../DEPLOY.md) for migrations, release
  ordering, backups, recovery and CI triggers.
- Vercel serves the landing site and app separately. A Capacitor export bakes
  the API origin into its JS bundle. See [CAPACITOR.md](../apps/app/CAPACITOR.md).

## Testing

Run `pnpm build && pnpm lint && pnpm check-types` with Next dev servers stopped.
Integration scripts require a disposable database. Some change the current
match round or temporarily disable other participants. See
[API checks](../apps/api/README.md) and the [launch checklist](launch-checklist.md).
