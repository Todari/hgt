# api

HGT backend — **Hono + Drizzle ORM + PostgreSQL**.

Rewritten in TypeScript from the legacy Go/Gin/MongoDB service. The HTTP shape is kept compatible
(`{ success, data }` envelope, session bearer auth) while the data store moved
from MongoDB to PostgreSQL (Docker on EC2 in production).

## Quick start

```bash
# 1. from the repo root, start a local Postgres
docker compose up -d postgres

# 2. for a new checkout, configure a disposable local DB on port 5433
cp -n apps/api/.env.example apps/api/.env

# 3. create the schema (dev: push straight from the Drizzle schema)
pnpm --filter api db:push

# 4. seed the keyword catalog, then run
pnpm --filter api db:seed
pnpm --filter api dev        # or: pnpm dev (runs all apps via turbo)
```

API listens on `http://localhost:8080`.

## Endpoints

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| GET | `/health` | public | Database connectivity, 200 or 503 |
| POST | `/auth/hongik` | public | Check portal status and full date of birth. Return a session and own profile for eligible members aged 19+ |
| POST | `/auth/logout` | session | Revoke the session and its push registrations |
| GET | `/property`, `/keyword` | bearer | Selectable values and five keyword categories |
| GET, DELETE | `/me` | bearer | Own profile or account withdrawal |
| PUT | `/me/profile` | bearer | Profile, consent, keywords and matching preferences |
| GET | `/me/match` | bearer | Current match, previous match and weekly reveal status |
| GET | `/conversations` | bearer | Conversations with previews and unread counts |
| GET, POST | `/conversations/:id/messages` | bearer | Read or send messages |
| POST | `/conversations/:id/read` | bearer | Mark messages read |
| POST, DELETE | `/me/devices` | bearer | Register a token or remove it with JSON `{ token }` |
| GET, POST | `/me/blocks` | bearer | List or block users |
| DELETE | `/me/blocks/:userId` | bearer | Unblock a user |
| POST | `/reports` | bearer | Submit a report |
| POST | `/admin/match/run`, `/admin/users/:id/ban` | admin | Trigger matching or restrict an account |
| GET | `/admin/reports` | admin | Review reports |
| POST | `/admin/reports/:id/resolve` | admin | Close a report (deleted one year later) |
| DELETE | `/admin/bans/:studentId` | admin | Lift a restriction and delete its record |
| WS | `/ws?token=` | session | Realtime messages and match events |

Use `Authorization: Bearer <session>` for authenticated HTTP requests. Admin
routes require `X-Admin-Token`. Session rotation invalidates previous devices.
Legacy sessions without a verified age can only log out or delete the account
until portal re-authentication. See [API shapes](../../packages/contract/src/index.ts)
and [data flow](../../docs/architecture.md).

## Database

- Schema lives in [`src/db/schema.ts`](src/db/schema.ts) (Drizzle).
- Dev: `pnpm --filter api db:push` applies the schema directly.
- Proper migrations: `db:generate` then `db:migrate`.
- `db:studio` opens Drizzle Studio.

## Checks

Use a disposable local API and database. Some scenarios write rounds, change
matching participation or delete test profiles.

`DATABASE_URL=postgres://hgt@127.0.0.1:5433/hgt_test pnpm --filter api test:integration`
runs everything below except the real portal check: it migrates and seeds the
database and starts its own API. CI and the deploy gate run the same command.

- `pnpm --filter api test:eligibility` exercises the portal parser, age boundary,
  re-verification and session rotation using synthetic records.
- `pnpm --filter api test:observability` checks that error reports and logs carry
  no request data or SQL values.
- `pnpm --filter api test:match` checks scoring and assignment.
  `pnpm --filter api test:match-persistence` exercises the database.
- With the local API running, use `pnpm --filter api exec tsx scripts/test-launch.ts`
  and the sibling `test-chat.ts`, `test-ws.ts` and `test-e2e.ts` scripts.
- `pnpm --filter api test:hongik` contacts the real school portal. Run it
  interactively only with an authorized test account. It reports verification
  results without printing the school record. A skipped login is not a pass.
