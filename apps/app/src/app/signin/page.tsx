"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { css } from "_panda/css";
import { hongikLoginSchema, MIN_MEMBER_AGE } from "@hgt-client/contract";
import { ScreenHeader } from "@/components/ui/ScreenHeader";
import { GlassButton, GlassPanel, GlassTextField } from "@/components/ui/glass";
import { api, ApiError } from "@/lib/api";
import { getPostAuthRoute } from "@/lib/release";
import { getSession, setSession } from "@/lib/session";
import { ConsentRow } from "@/components/onboarding/StepTerms";
import { AccountSection } from "@/components/settings/AccountSection";

const policyLink = css({
  display: "inline-flex",
  alignItems: "center",
  minHeight: "44px",
  textDecoration: "underline",
  textUnderlineOffset: "3px",
  color: "ink.700",
  fontSize: "13px",
});

export default function SignInPage() {
  const router = useRouter();
  const [id, setId] = useState("");
  const [pw, setPw] = useState("");
  const [agreed, setAgreed] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [previousSession, setPreviousSession] = useState<string | null>(null);

  useEffect(() => {
    setPreviousSession(getSession());
  }, []);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);

    const parsed = hongikLoginSchema.safeParse({
      id,
      pw,
      agreedToPrivacy: agreed,
    });
    if (!parsed.success) {
      setError(
        id && pw
          ? "개인정보 수집·이용에 동의해주세요."
          : "학번과 비밀번호를 입력해주세요.",
      );
      return;
    }

    setLoading(true);
    try {
      const response = await api.hongikLogin(parsed.data);
      setSession(response.session);
      // A different account can take over this device during re-verification.
      // Same-account login has already revoked the previous session.
      if (previousSession && previousSession !== response.session) {
        void api.logout(previousSession).catch(() => {});
      }
      setPw("");
      router.replace(getPostAuthRoute(response.user?.termsAgreedAt));
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "로그인에 실패했어요. 잠시 후 다시 시도해주세요.",
      );
      setLoading(false);
    }
  }

  return (
    <main
      className={css({
        minHeight: "var(--hgt-page-height)",
        maxWidth: "480px",
        marginX: "auto",
        paddingX: "4",
        paddingY: "3",
      })}
    >
      <ScreenHeader
        onBack={previousSession ? undefined : () => router.replace("/")}
      >
        홍익대 인증
      </ScreenHeader>
      <div className={css({ marginY: "6", textAlign: "center" })}>
        <svg
          aria-hidden
          width="64"
          height="64"
          viewBox="0 0 64 64"
          fill="none"
          className={css({ marginX: "auto", color: "primary.600" })}
        >
          <rect width="64" height="64" rx="20" fill="white" />
          <path
            d="M32 12 16 18v11c0 11 7 19 16 23 9-4 16-12 16-23V18L32 12Z"
            fill="currentColor"
            fillOpacity=".08"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <path
            d="m25 31 5 5 10-11"
            stroke="currentColor"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        <h2
          className={css({
            marginTop: "4",
            fontSize: "22px",
            fontWeight: "bold",
          })}
        >
          {previousSession
            ? "학교 포털로 다시 인증해주세요"
            : "학교 포털 계정으로 시작해요"}
        </h2>
        <p
          className={css({
            marginTop: "1",
            color: "ink.700",
            fontSize: "14px",
          })}
        >
          만 {MIN_MEMBER_AGE}세 이상 홍익대 구성원만 이용할 수 있어요.
        </p>
      </div>

      <GlassPanel>
        <form
          onSubmit={onSubmit}
          className={css({ flexDirection: "column", gap: "4" })}
        >
          <GlassTextField
            id="hongik-id"
            label="학번"
            value={id}
            onChange={(event) => setId(event.target.value)}
            autoComplete="username"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            inputMode="text"
            placeholder="B000000"
            disabled={loading}
          />
          <GlassTextField
            id="hongik-password"
            label="포털 비밀번호"
            type="password"
            value={pw}
            onChange={(event) => setPw(event.target.value)}
            autoComplete="current-password"
            enterKeyHint="go"
            placeholder="포털 비밀번호"
            disabled={loading}
            error={error ?? undefined}
          />
          <div
            className={css({
              fontSize: "13px",
              color: "ink.500",
              lineHeight: "1.6",
            })}
          >
            <dl
              className={css({
                "& dt": { fontWeight: "semibold", color: "ink.700" },
                "& dd": { marginBottom: "2" },
              })}
            >
              <dt>이용 목적</dt>
              <dd>홍익대 구성원과 나이 확인, 사전 등록, 계정 관리</dd>
              <dt>수집 항목</dt>
              <dd>
                학번, 이름, 학과, 학적 상태, 성별, 만 나이, 연령 확인 시각. 포털
                비밀번호와 생년월일은 인증에만 쓰고 저장하지 않아요.
              </dd>
              <dt>보유 기간</dt>
              <dd>탈퇴할 때까지. 백업에는 탈퇴 후 최대 30일 동안 남아요.</dd>
            </dl>
            <p>
              동의하지 않을 수 있어요. 이 경우 사전 등록과 가입은 할 수 없어요.
            </p>
            <div className={css({ display: "flex", gap: "4" })}>
              <Link href="/privacy" className={policyLink}>
                개인정보처리방침
              </Link>
              <Link href="/terms" className={policyLink}>
                이용약관
              </Link>
            </div>
          </div>
          {/* Cancel the row's own padding to align it with the form. */}
          <div className={css({ margin: "-3.5" })}>
            <ConsentRow
              checked={agreed}
              onToggle={() => setAgreed(!agreed)}
              title="개인정보 수집·이용 동의"
              required
              disabled={loading}
            />
          </div>
          <GlassButton type="submit" disabled={loading || !agreed}>
            {loading ? "인증하고 있어요" : "포털 인증하기"}
          </GlassButton>
        </form>
      </GlassPanel>
      {previousSession && (
        <div className={css({ marginTop: "6" })}>
          <p
            className={css({
              fontSize: "sm",
              color: "ink.700",
              marginBottom: "3",
            })}
          >
            재인증 전에도 기존 계정에서 로그아웃하거나 탈퇴할 수 있어요.
          </p>
          <AccountSection session={previousSession} />
        </div>
      )}
    </main>
  );
}
