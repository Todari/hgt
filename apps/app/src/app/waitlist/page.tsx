"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { MeProfile } from "@hgt-client/contract";
import { css } from "_panda/css";
import { GlassPanel } from "@/components/ui/glass";
import { ScreenHeader } from "@/components/ui/ScreenHeader";
import { AccountSection } from "@/components/settings/AccountSection";
import { api } from "@/lib/api";
import { getPostAuthRoute, isWebWaitlistMode } from "@/lib/release";
import { getSession } from "@/lib/session";

export default function WaitlistPage() {
  const router = useRouter();
  const [me, setMe] = useState<MeProfile | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [session, setSession] = useState<string | null>(null);

  useEffect(() => {
    const session = getSession();
    if (!session) {
      router.replace("/signin");
      return;
    }

    setSession(session);
    let active = true;
    void api
      .getMe(session)
      .then((profile) => {
        if (!active) return;
        if (!isWebWaitlistMode()) {
          router.replace(getPostAuthRoute(profile.termsAgreedAt));
          return;
        }
        setMe(profile);
      })
      .catch(() => {
        if (active)
          setError("인증 정보를 불러오지 못했어요. 잠시 후 다시 시도해주세요.");
      });

    return () => {
      active = false;
    };
  }, [router]);

  return (
    <main
      className={css({
        display: "flex",
        flexDirection: "column",
        maxWidth: "480px",
        marginX: "auto",
        paddingX: "4",
        paddingY: "3",
        gap: "5",
      })}
    >
      <ScreenHeader>사전 등록</ScreenHeader>
      {error ? (
        <GlassPanel>
          <p role="alert">{error}</p>
          <button
            className={css({
              color: "primary.700",
              minHeight: "44px",
              fontWeight: "semibold",
            })}
            type="button"
            onClick={() => window.location.reload()}
          >
            다시 시도
          </button>
        </GlassPanel>
      ) : me ? (
        <>
          <div className={css({ textAlign: "center", paddingY: "5" })}>
            <svg
              aria-hidden
              width="64"
              height="64"
              viewBox="0 0 64 64"
              fill="none"
              className={css({ marginX: "auto", color: "primary.600" })}
            >
              <circle cx="32" cy="32" r="32" fill="white" />
              <path
                d="m18 32 10 10 19-21"
                stroke="currentColor"
                strokeWidth="4"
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
              {me.name}님, 사전 등록을 마쳤어요
            </h2>
            <p className={css({ marginTop: "1", color: "ink.700" })}>
              {me.major} · {me.academicStatus ?? "홍익대 구성원"}
            </p>
          </div>
          <GlassPanel>
            <h2 className={css({ fontSize: "16px", fontWeight: "semibold" })}>
              앱이 출시되면
            </h2>
            <p
              className={css({
                marginTop: "2",
                color: "ink.500",
                lineHeight: "1.65",
              })}
            >
              같은 학번으로 로그인해 나와 잘 맞는 키워드를 골라주세요. 프로필을
              완성하면 매주 월요일 저녁 7시 매칭에 참여할 수 있어요.
            </p>
          </GlassPanel>
        </>
      ) : (
        <p role="status">인증 정보를 확인하고 있어요.</p>
      )}
      {session && <AccountSection session={session} />}
    </main>
  );
}
