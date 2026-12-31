import "dotenv/config";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { hongikLoginResponseSchema, httpResponseSchema, updateProfileSchema } from "@hgt-client/contract";
import { db } from "../src/db/client";
import { deviceTokens, users } from "../src/db/schema";
import { ageFromSchoolRecord, authenticateHongik, HongikAuthError } from "../src/hongik/login";
import { authRoutes } from "../src/routes/auth";

async function main() {
  if (
    !["localhost", "127.0.0.1", "[::1]"].includes(
      new URL(process.env.DATABASE_URL!).hostname,
    )
  ) {
    throw new Error(
      "Run eligibility checks only against a disposable local database.",
    );
  }
  const birthday = new Date("2026-12-20T15:00:00Z");
  for (const value of [
    "2007.12.21.",
    "2007/12/21",
    "2007-12-21",
    "2007년 12월 21일",
    "20071221",
  ]) {
    assert.equal(ageFromSchoolRecord(value, new Date(+birthday - 1)), 18);
    assert.equal(ageFromSchoolRecord(value, birthday), 19);
  }
  for (const value of [
    null,
    "",
    "2007",
    "2007-12-**",
    "2007-02-29",
    "2026-12-22",
  ]) {
    assert.equal(ageFromSchoolRecord(value, birthday), null);
  }
  assert.equal(
    ageFromSchoolRecord("2008.2.29", new Date("2027-02-28T12:00:00Z")),
    18,
  );
  assert.equal(
    ageFromSchoolRecord("2008.2.29", new Date("2027-02-28T15:00:00Z")),
    19,
  );
  assert.equal(
    updateProfileSchema.safeParse({ targetMinAge: 18 }).success,
    false,
  );
  assert.equal(
    updateProfileSchema.safeParse({ targetMinAge: 19 }).success,
    true,
  );

  // Exercise the real parser and login handler without sending credentials to the portal.
  const id = `AGE_TEST_${randomUUID()}`;
  const fixture = eq(users.studentId, id);
  const year = new Date(Date.now() + 9 * 3600_000).getUTCFullYear();
  const originalFetch = globalThis.fetch;
  let birth = "";
  let genderRow = "<td>성별</td><td>여</td><td>군복무여부</td><td>해당없음</td>";
  globalThis.fetch = async (input) => {
    if (String(input).endsWith("LoginExec3.php"))
      return new Response("SetCookie('fixture','ok')");
    if (!String(input).endsWith("01000.jsp")) return new Response("home");
    return new Response(`
      <div id="body"><div class="table1 mato10"><table><tbody><tr>
        <td>학번</td><td>${id}</td><td>성명(국문)</td><td>테스트</td>
        <td>전공(국문)</td><td>예술</td><td>생년월일</td><td>${birth}</td>
        <td>학적상태</td><td>재학</td>${genderRow}
      </tr></tbody></table></div></div>${" ".repeat(1300)}`);
  };
  const login = (consent: object = { agreedToPrivacy: true }) =>
    authRoutes.request("/auth/hongik", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, pw: "fixture", ...consent }),
    });
  try {
    for (birth of ["", String(year - 20), `${year - 18}-01-01`]) {
      assert.equal((await login()).status, 403);
      assert.equal(
        (await db.select({ id: users.id }).from(users).where(fixture)).length,
        0,
      );
    }
    birth = `${year - 19}-01-01`;
    // Without consent the portal must not even be contacted.
    const eligibleFetch = globalThis.fetch;
    globalThis.fetch = async () => assert.fail("portal contacted without consent");
    for (const consent of [{}, { agreedToPrivacy: false }])
      assert.equal((await login(consent)).status, 400);
    globalThis.fetch = eligibleFetch;
    const consentedAt = async () =>
      (await db.select({ at: users.privacyAgreedAt }).from(users).where(fixture))[0]?.at;
    const created = await login();
    const firstConsent = await consentedAt();
    assert.ok(firstConsent);
    assert.equal(created.status, 201);
    const loginResponse = httpResponseSchema(hongikLoginResponseSchema);
    const raw = await created.json();
    const { data } = loginResponse.parse(raw);
    assert.equal(data.user.age, 19);
    assert.equal(data.user.gender, false);
    assert.ok(!/ageVerifiedAt|privacyAgreedAt/.test(JSON.stringify(raw)));
    assert.equal(JSON.stringify(raw).match(/"session":/g)?.length, 1);
    assert.ok(!JSON.stringify(raw).includes(birth));
    const registerDevice = () =>
      db.insert(deviceTokens).values({
        userId: data.user.id,
        platform: "ios",
        token: randomUUID(),
      });
    const deviceCount = async () =>
      (await db.select({ id: deviceTokens.id }).from(deviceTokens)
        .where(eq(deviceTokens.userId, data.user.id))).length;
    const logout = (session: string) => authRoutes.request("/auth/logout", {
      method: "POST",
      headers: { Authorization: `Bearer ${session}` },
    });
    await registerDevice();
    await db.update(users).set({ ageVerifiedAt: null }).where(fixture);
    genderRow = "<td>성별</td><td>남성</td>";
    const reverified = await login();
    assert.equal(reverified.status, 200);
    assert.deepEqual(await consentedAt(), firstConsent);
    assert.equal(await deviceCount(), 0);
    const refreshed = loginResponse.parse(await reverified.json());
    // Signing in again must not undo an operator's gender correction.
    assert.equal(refreshed.data.user.gender, false);
    assert.equal((await authenticateHongik(id, "fixture")).gender, "남");
    genderRow = "<td>군복무여부</td><td>미필</td>";
    assert.equal((await authenticateHongik(id, "fixture")).gender, "남");
    genderRow = "";
    assert.equal((await authenticateHongik(id, "fixture")).gender, "여");

    // An outage must not be reported as a wrong password.
    const portalFetch = globalThis.fetch;
    const failsWith = (code: string) => assert.rejects(
      authenticateHongik(id, "fixture"),
      (error) => error instanceof HongikAuthError && error.code === code,
    );
    globalThis.fetch = async (_input, init) => {
      assert.ok(init?.signal, "portal requests need a deadline");
      throw new TypeError("fetch failed");
    };
    await failsWith("PORTAL_UNAVAILABLE");
    globalThis.fetch = async () => new Response("maintenance", { status: 503 });
    await failsWith("PORTAL_UNAVAILABLE");
    globalThis.fetch = async () => new Response("wrong password");
    await failsWith("INVALID_CREDENTIALS");
    globalThis.fetch = portalFetch;
    const [member] = await db
      .select({ verified: users.ageVerifiedAt })
      .from(users)
      .where(fixture);
    assert.ok(member?.verified);
    await registerDevice();
    assert.equal((await logout(data.session)).status, 401);
    assert.equal(await deviceCount(), 1);
    assert.equal((await logout(refreshed.data.session)).status, 200);
    assert.equal(await deviceCount(), 0);
    console.log(
      "PASS: KST birthdays, invalid dates, signup, re-verification, portal outages and push cleanup",
    );
  } finally {
    globalThis.fetch = originalFetch;
    await db.delete(users).where(fixture);
  }
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
