"use client";

import { useEffect, useState } from "react";
import { css } from "_panda/css";

/* KST (Asia/Seoul) is UTC+9, no DST — mirrors apps/app/src/lib/format.ts. */
const KST_OFFSET_MS = 9 * 60 * 60 * 1000;
const REVEAL_HOUR_KST = 19; // matches MATCH_CRON fire time (Monday 19:00 KST)

/**
 * The UTC instant of the next match reveal — the upcoming Monday 19:00 KST.
 * If it is already past this week's reveal time, rolls to next Monday.
 */
function nextRevealTime(now: Date): Date {
  const kst = new Date(now.getTime() + KST_OFFSET_MS); // read UTC fields as KST
  const day = kst.getUTCDay(); // 0=Sun .. 6=Sat
  const daysUntilMonday = day === 1 ? 0 : (8 - day) % 7;
  const reveal = new Date(
    Date.UTC(
      kst.getUTCFullYear(),
      kst.getUTCMonth(),
      kst.getUTCDate() + daysUntilMonday,
      REVEAL_HOUR_KST,
    ),
  );
  // Already past today's reveal moment → jump a week.
  if (reveal.getTime() <= kst.getTime()) {
    reveal.setUTCDate(reveal.getUTCDate() + 7);
  }
  return new Date(reveal.getTime() - KST_OFFSET_MS); // back to a real UTC instant
}

type Remaining = {
  days: number;
  hours: number;
  minutes: number;
  total: number;
};

function remainingUntil(target: Date, now: Date): Remaining {
  const total = Math.max(0, target.getTime() - now.getTime());
  const minutes = Math.floor(total / 60_000);
  return {
    days: Math.floor(minutes / (60 * 24)),
    hours: Math.floor((minutes % (60 * 24)) / 60),
    minutes: minutes % 60,
    total,
  };
}

function CountUnit({ value, label }: { value: number; label: string }) {
  return (
    <div
      className={css({
        flex: "1",
        borderRadius: "control",
        paddingY: "3",
        background: "ink.50",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: "0.5",
      })}
    >
      <span
        className={css({
          color: "primary.700",
          fontSize: "2xl",
          fontWeight: "black",
          lineHeight: "1",
        })}
      >
        {String(value).padStart(2, "0")}
      </span>
      <span
        className={css({
          color: "ink.500",
          fontSize: "11px",
          fontWeight: "bold",
        })}
      >
        {label}
      </span>
    </div>
  );
}

export function MatchWaitingCard({
  noMatchThisWeek = false,
}: {
  noMatchThisWeek?: boolean;
}) {
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    setNow(new Date()); // client-only: avoids SSR/hydration time mismatch
    const id = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(id);
  }, []);

  const remaining = now ? remainingUntil(nextRevealTime(now), now) : null;

  return (
    <section
      className={css({
        padding: "5",
        borderRadius: "vessel",
        background: "surface.card",
        boxShadow: "cardSoft",
        textAlign: "center",
      })}
    >
      <svg
        aria-hidden
        width="52"
        height="52"
        viewBox="0 0 48 48"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.25"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={css({ color: "primary.600", marginX: "auto" })}
      >
        <rect x="6" y="9" width="36" height="33" rx="8" />
        <path d="M15 5v8m18-8v8M6 19h36" />
        <path
          d="M24 36c-3-2-7-5-7-8a3.8 3.8 0 0 1 7-2 3.8 3.8 0 0 1 7 2c0 3-4 6-7 8Z"
          fill="currentColor"
          stroke="none"
        />
      </svg>
      <h2
        className={css({
          marginTop: "3",
          fontSize: "20px",
          fontWeight: "bold",
        })}
      >
        {noMatchThisWeek
          ? "이번 주는 인연을 찾지 못했어요"
          : "잘 맞는 한 사람을 찾고 있어요"}
      </h2>
      <p
        className={css({
          marginTop: "1.5",
          color: "ink.500",
          fontSize: "14px",
          lineHeight: "1.6",
        })}
      >
        {noMatchThisWeek
          ? "다음 주에도 자동으로 참여해요. 그동안 내 키워드를 다시 살펴보세요."
          : "매주 월요일 저녁 7시에 매칭 결과를 확인할 수 있어요."}
      </p>
      <div
        className={css({
          borderTop: "1px solid",
          borderColor: "surface.hairline",
          paddingTop: "4",
          marginTop: "5",
        })}
      >
        <p
          className={css({
            color: "ink.700",
            fontSize: "14px",
            fontWeight: "semibold",
          })}
        >
          다음 매칭까지
        </p>
        <div
          className={css({ display: "flex", gap: "2", marginTop: "3" })}
          role="timer"
        >
          <CountUnit value={remaining?.days ?? 0} label="일" />
          <CountUnit value={remaining?.hours ?? 0} label="시간" />
          <CountUnit value={remaining?.minutes ?? 0} label="분" />
        </div>
      </div>
    </section>
  );
}
