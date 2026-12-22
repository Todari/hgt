/**
 * App Review demo seed — give the DEMO_ACCOUNTS reviewer a COMPLETE experience:
 * a finished profile, a current-week match with a demo partner, and a
 * conversation with a couple of messages. Run ONCE on the target server before
 * submitting to the stores.
 *
 *   # uses the first DEMO_ACCOUNTS entry (id:pw) from the env:
 *   DEMO_ACCOUNTS="review01:somepass" pnpm --filter api exec tsx scripts/demo-seed.ts
 *   # or pass the id explicitly:
 *   pnpm --filter api exec tsx scripts/demo-seed.ts review01
 *
 * It can create a pending round. It never runs the weekly matcher or marks
 * the round complete. Only its own demo partner is replaced. The reviewer
 * logs in normally afterwards. Temporary sessions are revoked on exit.
 */
import "dotenv/config";
import { and, eq, inArray, or } from "drizzle-orm";
import { DEMO_PARTNER_ID, DEMO_REVIEWER } from "../src/lib/demo";
import { createSessionToken } from "../src/lib/session-token";
import { db } from "../src/db/client";
import {
  users,
  keywords,
  matchRounds,
  matches,
  conversations,
  messages,
} from "../src/db/schema";
import { weekStartMonday } from "../src/matching/engine";

// Follow the API's own PORT from .env (prod runs on 8090; 8080 may belong to
// another service on a shared host). DEMO_SEED_BASE still overrides.
const BASE =
  process.env.DEMO_SEED_BASE ?? `http://localhost:${process.env.PORT ?? 8080}`;
const DEMO_SESSION = createSessionToken();
const PARTNER_SESSION = createSessionToken();
const authed = (s: string) => ({ "Content-Type": "application/json", Authorization: `Bearer ${s}` });

function resolveDemoId(): string {
  const fromArg = process.argv[2];
  if (fromArg) return fromArg;
  const first = (process.env.DEMO_ACCOUNTS ?? "").split(",")[0]?.trim() ?? "";
  const id = first.includes(":") ? first.slice(0, first.indexOf(":")) : "";
  if (!id) {
    throw new Error(
      "No demo id. Set DEMO_ACCOUNTS='id:pw' or pass the id as the first arg.",
    );
  }
  return id;
}

async function setProfile(session: string, body: Record<string, unknown>) {
  const res = await fetch(`${BASE}/me/profile`, {
    method: "PUT",
    headers: authed(session),
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`PUT /me/profile failed (${res.status}): ${await res.text()}`);
}

async function main() {
  const demoId = resolveDemoId();
  if (demoId === DEMO_PARTNER_ID) throw new Error("Reserved demo partner ID.");
  const cat = await db.select().from(keywords);
  const kid = (v: string) => {
    const k = cat.find((x) => x.value === v);
    if (!k) throw new Error(`keyword not found: ${v} (run db:seed first)`);
    return k.id;
  };

  // Upsert the demo user (studentId = the DEMO_ACCOUNTS id so login finds it).
  const [existingDemo] = await db
    .select({ id: users.id, name: users.name, major: users.major })
    .from(users)
    .where(eq(users.studentId, demoId))
    .limit(1);
  let demoUserId: string;
  if (existingDemo) {
    if (existingDemo.name !== DEMO_REVIEWER.name || existingDemo.major !== DEMO_REVIEWER.major) {
      throw new Error("Refusing to overwrite a non-demo user.");
    }
    await db
      .update(users)
      .set({ session: DEMO_SESSION, ageVerifiedAt: new Date(), explore: true, updatedAt: new Date() })
      .where(eq(users.id, existingDemo.id));
    demoUserId = existingDemo.id;
  } else {
    const inserted = (
      await db
        .insert(users)
        .values({
          studentId: demoId,
          ...DEMO_REVIEWER,
          gender: true,
          age: 24,
          ageVerifiedAt: new Date(),
          description: "데모 계정입니다. 영화와 음악을 좋아해요.",
          explore: true,
          canCc: true,
          academicStatus: "재학",
          session: DEMO_SESSION,
        })
        .returning()
    )[0]!;
    demoUserId = inserted.id;
  }

  // Only replace the reserved partner, never other accounts with a similar ID.
  const identity = { studentId: DEMO_PARTNER_ID, name: "이서연", major: "시각디자인과" };
  await db.delete(users).where(and(
    eq(users.studentId, identity.studentId),
    eq(users.name, identity.name),
    eq(users.major, identity.major),
  ));
  const partner = (
    await db
      .insert(users)
      .values({
        ...identity,
        gender: false,
        age: 23,
        ageVerifiedAt: new Date(),
        description: "그림 그리고 전시 보러 다니는 걸 좋아해요. 영화도 자주 봐요.",
        explore: true,
        canCc: true,
        academicStatus: "재학",
        session: PARTNER_SESSION,
      })
      .returning()
  )[0]!;

  // Profiles + keywords through the API (validation + join tables + consent).
  await setProfile(DEMO_SESSION, {
    selfKeywordIds: [kid("게임"), kid("영화감상"), kid("음악감상")],
    idealKeywordIds: [kid("감성적인"), kid("그림")],
    targetMinAge: 20,
    targetMaxAge: 26,
    agreedToTerms: true,
  });
  await setProfile(PARTNER_SESSION, {
    selfKeywordIds: [kid("감성적인"), kid("그림"), kid("영화감상")],
    idealKeywordIds: [kid("게임"), kid("음악감상")],
    agreedToTerms: true,
  });

  // Ensure this KST week's round exists WITHOUT disturbing real matches.
  const week = weekStartMonday();
  const [round] =
    (await db.select().from(matchRounds).where(eq(matchRounds.weekStart, week)).limit(1)) ?? [];
  const roundId =
    round?.id ?? (await db.insert(matchRounds).values({ weekStart: week }).returning())[0]!.id;

  // Insert the demo match directly (male = demo, female = partner). The partner
  // was just recreated so no stale match row exists for this round.
  await db
    .insert(matches)
    .values({ roundId, maleUserId: demoUserId, femaleUserId: partner.id, score: 3 })
    .onConflictDoNothing();

  // Conversation for the pair + starter messages.
  const [conv] = await db
    .insert(conversations)
    .values({ userAId: demoUserId, userBId: partner.id })
    .onConflictDoNothing()
    .returning();
  const conversation =
    conv ??
    (
      await db
        .select()
        .from(conversations)
        .where(
          or(
            and(eq(conversations.userAId, demoUserId), eq(conversations.userBId, partner.id)),
            and(eq(conversations.userAId, partner.id), eq(conversations.userBId, demoUserId)),
          ),
        )
        .limit(1)
    )[0]!;

  const existingMsgs = await db
    .select({ id: messages.id })
    .from(messages)
    .where(eq(messages.conversationId, conversation.id))
    .limit(1);
  if (existingMsgs.length === 0) {
    // A multi-row insert otherwise gives both messages the same timestamp.
    const now = Date.now();
    await db.insert(messages).values([
      {
        conversationId: conversation.id, senderId: partner.id, createdAt: new Date(now - 60_000),
        body: "안녕하세요! 저도 영화 보는 걸 좋아해요. 요즘 어떤 영화 보세요?",
      },
      {
        conversationId: conversation.id, senderId: demoUserId, createdAt: new Date(now),
        body: "반가워요! 요즘은 독립 영화를 자주 봐요. 서연님은요?",
      },
    ]);
  }

  console.log(
    JSON.stringify(
      {
        ok: true,
        demoId,
        conversationId: conversation.id,
      },
      null,
      2,
    ),
  );
}

main()
  .finally(async () => {
    // A reviewer may already have signed in and rotated their session.
    await db.update(users).set({ session: null })
      .where(inArray(users.session, [DEMO_SESSION, PARTNER_SESSION]));
  })
  .then(() => process.exit(0))
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
