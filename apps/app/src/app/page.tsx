"use client";

import Link from "next/link";
import { BrandMark } from "@hgt-client/ui/brand";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { css } from "_panda/css";
import { isNativeApp, isWebWaitlistMode } from "@/lib/release";
import { getSession } from "@/lib/session";

const reasons = [
  {
    title: "홍익대 구성원끼리",
    body: "만 19세 이상 재학생, 휴학생, 졸업생이 만나요.",
    icon: "M12 3 4 6v6c0 4.5 3.6 7.5 8 9 4.4-1.5 8-4.5 8-9V6L12 3Zm-3.5 9 2.5 2.5 5-5",
  },
  {
    title: "사진 없이 키워드로",
    body: "서로의 취향과 가치관을 먼저 알아가요.",
    icon: "M3 4a1 1 0 0 1 1-1h7l9.5 9.5a1.5 1.5 0 0 1 0 2.1l-5.9 5.9a1.5 1.5 0 0 1-2.1 0L3 11V4ZM7.5 7.5h.1",
  },
  {
    title: "매주 월요일 저녁 7시",
    body: "서로 잘 맞는 한 사람과 대화를 시작해요.",
    icon: "M7 3v4m10-4v4M3 10h18M6 5h12a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V8a3 3 0 0 1 3-3Zm2 10 2.5 2.5 5-5",
  },
];

export default function IntroPage() {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [webWaitlist, setWebWaitlist] = useState(false);

  useEffect(() => {
    if (isNativeApp() && window.location.search === "?signin") {
      router.replace("/signin");
      return;
    }
    const waitlist = isWebWaitlistMode();
    if (getSession()) {
      router.replace(waitlist ? "/waitlist" : "/home");
      return;
    }
    setWebWaitlist(waitlist);
    setReady(true);
  }, [router]);

  if (!ready) {
    return (
      <div
        role="status"
        aria-label="인증 정보를 확인하고 있어요"
        className={css({
          minHeight: "var(--hgt-page-height)",
          display: "grid",
          placeItems: "center",
        })}
      >
        <BrandMark width={80} />
      </div>
    );
  }

  return (
    <main
      className={css({
        minHeight: "var(--hgt-page-height)",
        maxWidth: "480px",
        marginX: "auto",
        padding: "4",
        display: "flex",
        flexDirection: "column",
        gap: "6",
      })}
    >
      <header
        className={css({
          marginTop: "auto",
          display: "grid",
          justifyItems: "center",
          textAlign: "center",
          gap: "3",
        })}
      >
        <BrandMark />
        <h1
          className={css({
            fontSize: "28px",
            fontWeight: "bold",
            lineHeight: "1.3",
            letterSpacing: "-0.025em",
          })}
        >
          이번 주, 나와 통하는 한 사람
        </h1>
        <p className={css({ color: "ink.700", fontSize: "15px" })}>
          홍익대 키워드 소개팅, <strong>HGT</strong>
        </p>
      </header>

      <ul
        className={css({
          paddingX: "4",
          background: "surface.card",
          borderRadius: "liquid",
          boxShadow: "cardSoft",
        })}
      >
        {reasons.map(({ title, body, icon }) => (
          <li
            key={title}
            className={css({
              display: "flex",
              alignItems: "center",
              gap: "3",
              paddingY: "4",
              "&:not(:last-child)": {
                borderBottom: "1px solid",
                borderColor: "surface.hairline",
              },
            })}
          >
            <svg
              aria-hidden
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinejoin="round"
              strokeLinecap="round"
              className={css({
                width: "24px",
                height: "24px",
                flexShrink: 0,
                color: "primary.600",
              })}
            >
              <path d={icon} />
            </svg>
            <div>
              <h2 className={css({ fontSize: "16px", fontWeight: "semibold" })}>
                {title}
              </h2>
              <p
                className={css({
                  marginTop: "1",
                  color: "ink.500",
                  fontSize: "14px",
                  lineHeight: "1.5",
                })}
              >
                {body}
              </p>
            </div>
          </li>
        ))}
      </ul>

      <footer className={css({ marginTop: "auto", textAlign: "center" })}>
        <Link
          href="/signin"
          className={css({
            display: "grid",
            placeItems: "center",
            minHeight: "48px",
            borderRadius: "control",
            color: "white",
            background: "primary.600",
            fontWeight: "semibold",
            _active: { background: "primary.700" },
          })}
        >
          {webWaitlist
            ? "홍익대 인증하고 사전 등록하기"
            : "홍익대 인증하고 시작하기"}
        </Link>
        <p
          className={css({
            marginTop: "3",
            color: "ink.500",
            fontSize: "13px",
          })}
        >
          포털 비밀번호는 인증에만 사용하고 저장하지 않아요.
        </p>
      </footer>
    </main>
  );
}
