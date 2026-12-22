/**
 * Launch-feature checks: block (excludes from matching), unblock, chat read
 * state (unread count + mark-read), report, and the rate-limit logic.
 *
 *   pnpm --filter api exec tsx scripts/test-launch.ts
 */
import "dotenv/config";
import { AGE_RECHECK_REQUIRED } from "@hgt-client/contract";
import { eq, inArray } from "drizzle-orm";
import { db } from "../src/db/client";
import { bannedStudents, deviceTokens, users, keywords, matchRounds, properties, reports } from "../src/db/schema";
import { runWeeklyMatch } from "../src/matching/engine";
import { DEMO_REVIEWER } from "../src/lib/demo";
import { rateLimit } from "../src/lib/rate-limit";
import { purgeExpiredReports } from "../src/lib/retention";

const BASE = process.env.HGT_QA_BASE ?? "http://localhost:8080";
for (const url of [BASE, process.env.DATABASE_URL!]) {
  if (!["localhost", "127.0.0.1", "[::1]"].includes(new URL(url).hostname)) {
    throw new Error("Run launch checks only against a disposable local API and database.");
  }
}
const PREFIX = "TESTLAUNCH_";
// Isolated PAST Monday — never touches the live (current-week) round.
const WEEK = "2020-01-27";
const SESS_M = "launch_session_m_0000000000000000000000000";
const SESS_F = "launch_session_f_0000000000000000000000000";
const SESS_N = "launch_session_n_0000000000000000000000000";

const authed = (s: string) => ({ "Content-Type": "application/json", Authorization: `Bearer ${s}` });
const j = async (r: Response) => {
  const t = await r.text();
  try {
    return { status: r.status, body: JSON.parse(t) };
  } catch {
    return { status: r.status, body: t };
  }
};

async function cleanup() {
  await db.delete(matchRounds).where(eq(matchRounds.weekStart, WEEK));
  await db.delete(reports).where(eq(reports.reportedStudentId, `${PREFIX}M`));
  await db.delete(bannedStudents).where(eq(bannedStudents.studentId, `${PREFIX}F`));
  await db.delete(users).where(inArray(users.studentId, ["M", "F", "N"].map((suffix) => PREFIX + suffix)));
}

async function isolatedRun(mId: string, fId: string, pending = false) {
  const others = (await db.select({ id: users.id }).from(users).where(eq(users.explore, true)))
    .map((u) => u.id)
    .filter((id) => id !== mId && id !== fId);
  if (others.length) await db.update(users).set({ explore: false }).where(inArray(users.id, others));
  try {
    await db.delete(matchRounds).where(eq(matchRounds.weekStart, WEEK));
    if (pending) await db.insert(matchRounds).values({ weekStart: WEEK });
    return await runWeeklyMatch(WEEK);
  } finally {
    if (others.length) await db.update(users).set({ explore: true }).where(inArray(users.id, others));
  }
}

async function main() {
  let pass = true;
  const check = (n: string, c: boolean) => {
    console.log(`  ${c ? "✅" : "❌"} ${n}`);
    if (!c) pass = false;
  };

  // 0) rate-limit logic (no portal hits)
  const allowed = [1, 2, 3, 4, 5].map(() => rateLimit("unit-test", 5, 60_000));
  const blocked = rateLimit("unit-test", 5, 60_000);
  check("0. 레이트리밋: 5회 허용 후 6번째 차단", allowed.every(Boolean) && blocked === false);

  await cleanup();
  const cat = await db.select().from(keywords);
  const kid = (v: string) => {
    const k = cat.find((x) => x.value === v);
    if (!k) throw new Error("keyword " + v);
    return k.id;
  };

  const m = (await db.insert(users).values({ studentId: `${PREFIX}M`, name: "남", gender: true, age: 25, ageVerifiedAt: new Date(), major: "A", explore: true, canCc: true, academicStatus: "재학", termsAgreedAt: new Date(), session: SESS_M }).returning())[0]!;
  const f = (await db.insert(users).values({ studentId: `${PREFIX}F`, name: "여", gender: false, age: 24, ageVerifiedAt: new Date(), major: "B", explore: true, canCc: true, academicStatus: "재학", termsAgreedAt: new Date(), session: SESS_F }).returning())[0]!;
  await fetch(`${BASE}/me/profile`, { method: "PUT", headers: authed(SESS_M), body: JSON.stringify({ selfKeywordIds: [kid("게임")], idealKeywordIds: [kid("영화감상")] }) });
  await fetch(`${BASE}/me/profile`, { method: "PUT", headers: authed(SESS_F), body: JSON.stringify({ selfKeywordIds: [kid("영화감상")], idealKeywordIds: [kid("게임")] }) });

  await db.update(users).set({ ageVerifiedAt: null }).where(eq(users.id, m.id));
  const unverified = await isolatedRun(m.id, f.id);
  check("생년월일 미확인 계정은 매칭 보류", unverified.males === 0 && unverified.matchCount === 0);
  const recheck = await fetch(`${BASE}/me`, { headers: authed(SESS_M) }).then(j);
  check("기존 세션은 재인증 필요", recheck.status === 401 && recheck.body?.data?.code === AGE_RECHECK_REQUIRED);
  await db.update(users).set({ ageVerifiedAt: new Date() }).where(eq(users.id, m.id));

  // An opted-in reviewer must never take a real user’s slot, even after demo login is disabled.
  await db.update(users).set(DEMO_REVIEWER).where(eq(users.id, m.id));
  const reviewRun = await isolatedRun(m.id, f.id, true);
  check("미리 만든 심사 라운드에서도 정규 첫 매칭이 실행됨", !reviewRun.alreadyCompleted);
  check("심사용 계정은 일반 매칭에서 제외", reviewRun.males === 0 && reviewRun.matchCount === 0);
  await db.update(users).set({ name: "남", major: "A" }).where(eq(users.id, m.id));

  // 1) block excludes from matching
  await fetch(`${BASE}/me/blocks`, { method: "POST", headers: authed(SESS_M), body: JSON.stringify({ userId: f.id }) });
  const blockedRun = await isolatedRun(m.id, f.id);
  check("1. 차단된 쌍은 매칭 안 됨 (matchCount=0)", blockedRun.matchCount === 0);

  // 2) unblock -> they match -> conversation created
  await fetch(`${BASE}/me/blocks/${f.id}`, { method: "DELETE", headers: authed(SESS_M) });
  const okRun = await isolatedRun(m.id, f.id);
  check("2. 차단 해제 후 매칭됨 (matchCount=1)", okRun.matchCount === 1);

  const convs = await fetch(`${BASE}/conversations`, { headers: authed(SESS_F) }).then(j);
  const convId = convs.body?.data?.[0]?.id as string;

  await db.update(users).set({ age: 18 }).where(eq(users.id, m.id));
  const hidden = await fetch(`${BASE}/conversations`, { headers: authed(SESS_F) }).then(j);
  const match = await fetch(`${BASE}/me/match`, { headers: authed(SESS_F) }).then(j);
  const denied = await fetch(`${BASE}/conversations/${convId}/messages`, {
    method: "POST", headers: authed(SESS_F), body: JSON.stringify({ body: "전송 보류" }),
  });
  check("만 19세 미만 상대는 기존 채팅과 매칭에서도 제외", hidden.body?.data?.length === 0 &&
    match.body?.data?.previous === null && denied.status === 404);
  await db.update(users).set({ age: 25 }).where(eq(users.id, m.id));

  // 3) read state — M sends, F sees unread, then marks read
  await fetch(`${BASE}/conversations/${convId}/messages`, { method: "POST", headers: authed(SESS_M), body: JSON.stringify({ body: "안녕!" }) });
  const before = await fetch(`${BASE}/conversations`, { headers: authed(SESS_F) }).then(j);
  check("3. 안읽음 카운트 = 1", before.body?.data?.[0]?.unreadCount === 1);
  await fetch(`${BASE}/conversations/${convId}/read`, { method: "POST", headers: authed(SESS_F) });
  const after = await fetch(`${BASE}/conversations`, { headers: authed(SESS_F) }).then(j);
  check("4. 읽음 처리 후 카운트 = 0", after.body?.data?.[0]?.unreadCount === 0);

  // 4) report
  const report = await fetch(`${BASE}/reports`, { method: "POST", headers: authed(SESS_F), body: JSON.stringify({ userId: m.id, reason: "부적절한 메시지" }) }).then(j);
  check("5. 신고 (201)", report.status === 201);

  // 5) block ends the existing conversation (hidden from list + send 403)
  await fetch(`${BASE}/me/blocks`, { method: "POST", headers: authed(SESS_M), body: JSON.stringify({ userId: f.id }) });
  const afterBlock = await fetch(`${BASE}/conversations`, { headers: authed(SESS_M) }).then(j);
  check("6. 차단 시 대화 목록에서 숨김", (afterBlock.body?.data?.length ?? -1) === 0);
  const blockedSend = await fetch(`${BASE}/conversations/${convId}/messages`, { method: "POST", headers: authed(SESS_M), body: JSON.stringify({ body: "x" }) }).then(j);
  check("7. 차단 시 메시지 전송 403", blockedSend.status === 403);

  // 6) terms consent stamps termsAgreedAt
  await fetch(`${BASE}/me/profile`, { method: "PUT", headers: authed(SESS_F), body: JSON.stringify({ agreedToTerms: true }) });
  const meAfter = await fetch(`${BASE}/me`, { headers: authed(SESS_F) }).then(j);
  check("8. 약관 동의 → termsAgreedAt 기록", Boolean(meAfter.body?.data?.termsAgreedAt));

  // 7) FIRST consent also defaults the user into the matching pool
  // ('매칭 풀에 자동으로 참여됩니다. 설정에서 끌 수 있어요')
  await db.insert(users).values({ studentId: `${PREFIX}N`, name: "신규", gender: false, age: 22, ageVerifiedAt: new Date(), major: "C", explore: false, canCc: true, academicStatus: "재학", session: SESS_N });
  await fetch(`${BASE}/me/profile`, { method: "PUT", headers: authed(SESS_N), body: JSON.stringify({ agreedToTerms: true }) });
  const meNew = await fetch(`${BASE}/me`, { headers: authed(SESS_N) }).then(j);
  check("9. 첫 약관 동의 → explore 자동 활성화", meNew.body?.data?.explore === true && Boolean(meNew.body?.data?.termsAgreedAt));

  const [religion] = await db.select().from(properties).where(eq(properties.type, "religion")).limit(1);
  if (!religion) throw new Error("Missing religion properties (run db:seed first).");
  const religionId = religion.id;
  const edit = (body: Record<string, unknown>) => fetch(`${BASE}/me/profile`, {
    method: "PUT", headers: authed(SESS_N), body: JSON.stringify(body),
  }).then(j);
  check("10. 동의 전 종교 저장 거절", (await edit({ religionId })).status === 400);
  const consent = await edit({ religionId, agreedToSensitive: true });
  check("11. 별도 동의와 종교 저장", Boolean(consent.body.data.sensitiveConsentAt) && consent.body.data.religionId === religionId);
  check("12. 동의 철회와 종교 입력을 동시에 요청하면 거절", (await edit({ religionId, agreedToSensitive: false })).status === 400);
  const other = await edit({ canCc: false });
  check("13. 무관한 변경은 동의 유지", other.body.data.sensitiveConsentAt === consent.body.data.sensitiveConsentAt);
  const revoked = await edit({ agreedToSensitive: false });
  check("14. 철회하면 종교와 동의 시각 모두 삭제", revoked.body.data.sensitiveConsentAt === null && revoked.body.data.religionId === null);
  check("15. 재동의 전 종교 저장 거절", (await edit({ religionId })).status === 400);
  const token = `launch-test-${crypto.randomUUID()}`;
  const registration = await fetch(`${BASE}/me/devices`, {
    method: "POST", headers: authed(SESS_N), body: JSON.stringify({ token, platform: "ios" }),
  });
  const unregister = (session: string, value: string) => fetch(`${BASE}/me/devices`, {
    method: "DELETE", headers: authed(session), body: JSON.stringify({ token: value }),
  });
  const deviceCount = async () => (await db.select({ id: deviceTokens.userId })
    .from(deviceTokens).where(eq(deviceTokens.token, token))).length;
  check("다른 계정의 기기 등록 유지", registration.ok && (await unregister(SESS_F, token)).ok && await deviceCount() === 1);
  check("빈 기기 토큰 거절", (await unregister(SESS_N, "")).status === 400);
  check("알림 해제 시 해당 기기 등록 삭제", (await unregister(SESS_N, token)).ok && await deviceCount() === 0);
  check("알림 해제 재시도 가능", (await unregister(SESS_N, token)).ok);
  await db.update(users).set({ ageVerifiedAt: null }).where(eq(users.session, SESS_N));
  const removed = await fetch(`${BASE}/me`, { method: "DELETE", headers: authed(SESS_N) }).then(j);
  const expired = await fetch(`${BASE}/me`, { headers: authed(SESS_N) });
  check("16. 탈퇴 후 이전 세션 무효", removed.body?.data?.deleted && expired.status === 401);

  // Needs the same ADMIN_TOKEN as the running API.
  if (process.env.ADMIN_TOKEN) {
    await fetch(`${BASE}/me/devices`, {
      method: "POST", headers: authed(SESS_F), body: JSON.stringify({ token, platform: "ios" }),
    });
    const registered = await deviceCount();
    const ban = await fetch(`${BASE}/admin/users/${f.id}/ban`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Admin-Token": process.env.ADMIN_TOKEN },
      body: JSON.stringify({ reason: "테스트" }),
    });
    const bannedMe = await fetch(`${BASE}/me`, { headers: authed(SESS_F) });
    check("17. 이용 제한 시 세션과 푸시 등록 모두 해제",
      ban.status === 201 && bannedMe.status === 401 && registered === 1 && await deviceCount() === 0);

    const admin = (method: string, path: string) => fetch(`${BASE}/admin/${path}`, {
      method, headers: { "X-Admin-Token": process.env.ADMIN_TOKEN! },
    }).then(j);
    const lift = () => admin("DELETE", `bans/${PREFIX}F`);
    check("18. 이용 제한 해제 시 기록 삭제", (await lift()).status === 200 && (await lift()).status === 404);

    const mine = eq(reports.reportedStudentId, `${PREFIX}M`);
    const reportCount = async () => (await db.select({ id: reports.id }).from(reports).where(mine)).length;
    const age = (days: number) => new Date(Date.now() - days * 86_400_000);
    await db.update(reports).set({ createdAt: age(800) }).where(mine);
    await purgeExpiredReports();
    check("19. 처리하지 않은 신고는 오래돼도 유지", await reportCount() === 1);
    const [open] = await db.select({ id: reports.id }).from(reports).where(mine);
    const first = await admin("POST", `reports/${open!.id}/resolve`);
    const again = await admin("POST", `reports/${open!.id}/resolve`);
    check("20. 신고 처리 시각은 처음 값 유지",
      first.status === 200 && first.body.data.resolvedAt === again.body.data.resolvedAt);
    await db.update(reports).set({ resolvedAt: age(364) }).where(mine);
    await purgeExpiredReports();
    const kept = await reportCount();
    await db.update(reports).set({ resolvedAt: age(367) }).where(mine);
    await purgeExpiredReports();
    check("21. 처리 후 1년이 지난 신고만 파기", kept === 1 && await reportCount() === 0);
  } else {
    console.log("  ⏭ 17–21. 이용 제한과 신고 보관 — ADMIN_TOKEN 미설정으로 건너뜀");
  }

  await cleanup();
  console.log(pass ? "\n🎉 런칭 기능 E2E 통과" : "\n❌ 일부 실패");
  process.exit(pass ? 0 : 1);
}

main().catch(async (e) => {
  console.error("error:", e);
  try {
    await cleanup();
  } catch {
    /* ignore */
  }
  process.exit(1);
});
