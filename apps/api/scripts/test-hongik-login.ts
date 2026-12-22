/**
 * Manual test harness for Hongik-portal login — ported from the legacy Flutter
 * app (`flutter/hgt/lib/http/crawl.dart`) and adapted to the current portal.
 *
 * SAFETY: your portal password is read from a hidden prompt (or HONGIK_PW env),
 * used ONCE to log in to https://ap.hongik.ac.kr, and is never stored, logged,
 * or sent anywhere else.
 *
 *   pnpm --filter api test:hongik
 */
import * as readline from "node:readline";
import { MIN_MEMBER_AGE } from "@hgt-client/contract";
import { authenticateHongik, HongikAuthError } from "../src/hongik/login";

function ask(query: string): Promise<string> {
  return new Promise((resolve) => {
    // Terminal mode keeps input private when no output stream is attached.
    const rl = readline.createInterface({ input: process.stdin, terminal: true });
    process.stdout.write(query);
    rl.question("", (answer) => {
      rl.close();
      process.stdout.write("\n");
      resolve(answer);
    });
  });
}

async function main() {
  const id = process.env.HONGIK_ID ?? (process.stdin.isTTY ? (await ask("학번(USER_ID): ")).trim() : "");
  const pw = process.env.HONGIK_PW ?? (process.stdin.isTTY ? await ask("포털 비밀번호: ") : "");
  if (!id || !pw) {
    console.log("\n자격증명 필요: pnpm --filter api test:hongik (또는 HONGIK_ID/HONGIK_PW env)");
    process.exit(2);
  }

  const profile = await authenticateHongik(id, pw);
  console.log("홍익대 포털 인증 성공");
  console.log("학적 상태 확인", Boolean(profile.academicStatus));
  console.log("생년월일 형식 확인", profile.age !== null);
  console.log("가입 연령 충족", profile.age !== null && profile.age >= MIN_MEMBER_AGE);
  if (!profile.academicStatus || profile.age === null || profile.age < MIN_MEMBER_AGE) {
    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error(error instanceof HongikAuthError ? error.message : "학교 포털 연결에 실패했어요.");
  process.exitCode = 1;
});
