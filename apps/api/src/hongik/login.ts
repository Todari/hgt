import * as cheerio from "cheerio";
import iconv from "iconv-lite";

/**
 * Hongik-portal authentication + profile extraction.
 *
 * Ported from the legacy Flutter app (`flutter/hgt/lib/http/crawl.dart`) and
 * adapted to the current portal (verified live 2026-06):
 *   1. POST 학번/비번 to ap.hongik.ac.kr/login/LoginExec3.php (plaintext form).
 *   2. The response body sets cookies via `SetCookie(...)` JS — including the
 *      `.hongik.ac.kr` SSO `pni_token` (a JWT) that cn.hongik.ac.kr requires.
 *   3. GET cn.hongik.ac.kr to exchange the token for a cn session, then GET the
 *      학적 basic-info page (UTF-8) and scrape the profile.
 *
 * The password is used only here and never stored or logged.
 */

const LOGIN_URL = "https://ap.hongik.ac.kr/login/LoginExec3.php";
const HOME_URL = "https://cn.hongik.ac.kr/";
const INFO_URL = "https://cn.hongik.ac.kr/stud/A/01000/01000.jsp";
/** One deadline for the whole exchange, so a stalled portal cannot hold a sign-in open. */
const PORTAL_TIMEOUT_MS = 20_000;
const UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36";

export type HongikProfile = {
  studentId: string;
  name: string;
  major: string;
  gender: "남" | "여";
  age: number | null;
  academicStatus: string | null; // 재학 / 휴학 / 졸업 / 수료 ...
};

export type HongikAuthErrorCode = "INVALID_CREDENTIALS" | "PORTAL_UNAVAILABLE" | "PROFILE_UNAVAILABLE";

export class HongikAuthError extends Error {
  constructor(
    public readonly code: HongikAuthErrorCode,
    message: string,
    options?: ErrorOptions,
  ) {
    super(message, options);
    this.name = "HongikAuthError";
  }
}

const portalUnavailable = (cause?: unknown) =>
  new HongikAuthError("PORTAL_UNAVAILABLE", "학교 포털에 연결하지 못했어요. 잠시 후 다시 시도해주세요.", { cause });

type Jar = Map<string, string>;

/** Completed years on today's Korean calendar date. Never infer age from a year alone. */
export function ageFromSchoolRecord(value: string | null, now = new Date()): number | null {
  if (!value) return null;
  const raw = value.trim();
  const parts =
    /^(\d{4})(\d{2})(\d{2})$/.exec(raw) ??
    /^(\d{4})\s*[-./]\s*(\d{1,2})\s*[-./]\s*(\d{1,2})\.?$/.exec(raw) ??
    /^(\d{4})년\s*(\d{1,2})월\s*(\d{1,2})일$/.exec(raw);
  if (!parts) return null;
  const year = Number(parts[1]);
  const month = Number(parts[2]);
  const day = Number(parts[3]);
  const birth = new Date(Date.UTC(year, month - 1, day));
  if (
    year < 1900 ||
    birth.getUTCFullYear() !== year ||
    birth.getUTCMonth() + 1 !== month ||
    birth.getUTCDate() !== day
  ) return null;

  const today = new Date(now.getTime() + 9 * 60 * 60 * 1000);
  const beforeBirthday = (today.getUTCMonth() + 1) * 100 + today.getUTCDate() < month * 100 + day;
  const age = today.getUTCFullYear() - year - Number(beforeBirthday);
  return age >= 0 ? age : null;
}

function decodeBody(buf: Buffer, res: Response): string {
  const ct = res.headers.get("content-type") ?? "";
  const cs = (ct.match(/charset=([\w-]+)/i)?.[1] ?? "").toLowerCase();
  const enc = /euc-?kr|ks_c_5601|cp949/.test(cs) ? "euc-kr" : "utf-8";
  return iconv.decode(buf, enc);
}

function absorb(jar: Jar, res: Response): void {
  for (const sc of res.headers.getSetCookie?.() ?? []) {
    const nv = sc.split(";")[0] ?? "";
    const eq = nv.indexOf("=");
    if (eq > 0) jar.set(nv.slice(0, eq).trim(), nv.slice(eq + 1).trim());
  }
}

const cookieHeader = (jar: Jar) => [...jar].map(([k, v]) => `${k}=${v}`).join("; ");

/** Capture every `SetCookie('name','value', ...)` call from the login body. */
function seedCookiesFromBody(jar: Jar, body: string): number {
  const re = /SetCookie\(\s*'([^']*)'\s*,\s*'([^']*)'/g;
  let m: RegExpExecArray | null;
  let count = 0;
  while ((m = re.exec(body)) !== null) {
    if (m[1]) {
      jar.set(m[1], m[2] ?? "");
      count++;
    }
  }
  return count;
}

/** One portal request. Network failures and timeouts are not credential errors. */
async function request(url: string, init: RequestInit) {
  try {
    const res = await fetch(url, { ...init, redirect: "manual" });
    return { res, body: decodeBody(Buffer.from(await res.arrayBuffer()), res) };
  } catch (cause) {
    throw portalUnavailable(cause);
  }
}

/** GET following redirects manually while accumulating cookies. */
async function get(url: string, jar: Jar, signal: AbortSignal): Promise<string> {
  let current = url;
  for (let hop = 0; hop < 6; hop++) {
    const { res, body } = await request(current, { headers: { Cookie: cookieHeader(jar), "User-Agent": UA }, signal });
    absorb(jar, res);
    const loc = res.headers.get("location");
    if (res.status >= 300 && res.status < 400 && loc) {
      current = new URL(loc, current).toString();
      continue;
    }
    return body;
  }
  return "";
}

export async function authenticateHongik(id: string, pw: string): Promise<HongikProfile> {
  const jar: Jar = new Map();
  const signal = AbortSignal.timeout(PORTAL_TIMEOUT_MS);

  const { res: loginRes, body: loginBody } = await request(LOGIN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded", "User-Agent": UA },
    body: new URLSearchParams({ USER_ID: id, PASSWD: pw, Refer: "https://cn.hongik.ac.kr" }),
    signal,
  });
  seedCookiesFromBody(jar, loginBody);
  absorb(jar, loginRes);

  if (jar.size === 0) {
    if (loginRes.status >= 500) throw portalUnavailable();
    throw new HongikAuthError("INVALID_CREDENTIALS", "학번 또는 비밀번호가 올바르지 않습니다.");
  }

  // Establish the cn session (token handoff) then load the 학적 info page.
  await get(HOME_URL, jar, signal);
  const html = await get(INFO_URL, jar, signal);
  if (html.length < 1200 || /통합로그인 후 접속/.test(html)) {
    throw new HongikAuthError("PROFILE_UNAVAILABLE", "학적 정보를 불러오지 못했습니다.");
  }

  const $ = cheerio.load(html);
  const cells = $("#body > div.table1.mato10 > table > tbody > tr > td")
    .map((_, el) => $(el).text().trim().replace(/\s+/g, " "))
    .get();

  // Label-based lookup (robust to column shifts): each label cell is followed by its value.
  const norm = (s: string) => s.replace(/\s/g, "");
  const valueAfter = (label: string): string | null => {
    const i = cells.findIndex((c) => norm(c).includes(norm(label)));
    return i >= 0 ? (cells[i + 1] ?? null) : null;
  };

  const studentId = valueAfter("학번");
  const name = valueAfter("성명(국문)");
  if (!studentId || !name) {
    throw new HongikAuthError("PROFILE_UNAVAILABLE", "프로필 파싱에 실패했습니다.");
  }
  // The record has no gender field (checked live 2026-12-22, male account): only
  // men have a 군복무여부 row. An explicit value wins if the portal ever adds one.
  const gender = /^([남여])(?:자|성)?$/.exec(valueAfter("성별") ?? "")?.[1];
  const male = gender ? gender === "남" : cells.some((cell) => norm(cell).includes("군복무"));
  return {
    studentId,
    name,
    major: valueAfter("전공(국문)") ?? "",
    gender: male ? "남" : "여",
    age: ageFromSchoolRecord(valueAfter("생년월일")),
    academicStatus: valueAfter("학적상태"),
  };
}
