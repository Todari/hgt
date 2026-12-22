"use client";

import { useRouter } from "next/navigation";
import { css } from "_panda/css";
import { ScreenHeader } from "@/components/ui/ScreenHeader";
import { SUPPORT_EMAIL } from "@hgt-client/ui/brand";
import { getSession } from "@/lib/session";

const guideItems = [
  {
    title: "첫 만남은 공개된 장소에서",
    body: "사람이 많은 카페나 식당에서 만나고, 늦은 시간이나 외진 곳은 피해주세요.",
  },
  {
    title: "개인정보는 천천히 공유해요",
    body: "전화번호, 주소, SNS, 금융 정보는 충분히 신뢰가 생긴 뒤에 신중하게 알려주세요.",
  },
  {
    title: "불편하면 바로 멈춰요",
    body: "강요, 성희롱, 비방, 집요한 연락이 있으면 대화를 멈추고 차단하거나 신고하세요.",
  },
  {
    title: "약속은 주변에 알려요",
    body: "만남 시간과 장소를 친구에게 공유하고, 이동 경로를 스스로 정해두세요.",
  },
];

function ShieldIcon() {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M12 3 5 6v6c0 4 3 6.7 7 9 4-2.3 7-5 7-9V6l-7-3Z" />
      <path d="m9 12 2 2 4-4" />
    </svg>
  );
}

const card = css({
  background: "surface.card",
  boxShadow: "cardSoft",
  borderRadius: "vessel",
  padding: "5",
});

const body = css({
  color: "ink.500",
  fontSize: "sm",
  lineHeight: "1.65",
  marginTop: "1",
});

export default function SafetyPage() {
  const router = useRouter();

  return (
    <main
      className={css({
        maxWidth: "480px",
        marginX: "auto",
        paddingX: "4",
        paddingY: "3",
        display: "flex",
        flexDirection: "column",
        gap: "3",
      })}
    >
      <ScreenHeader
        onBack={() =>
          window.history.length > 1
            ? router.back()
            : router.replace(getSession() ? "/settings" : "/")
        }
      >
        안전 가이드
      </ScreenHeader>
      <section className={card}>
        <h2
          className={css({
            display: "flex",
            alignItems: "center",
            gap: "2",
            fontSize: "20px",
            fontWeight: "bold",
            lineHeight: "1.35",
          })}
        >
          <span className={css({ color: "primary.600", flexShrink: 0 })}>
            <ShieldIcon />
          </span>
          안전하게 만나는 법
        </h2>
        <ol className={css({ marginTop: "1" })}>
          {guideItems.map(({ title, body: detail }, index) => (
            <li
              key={title}
              className={css({
                display: "flex",
                alignItems: "flex-start",
                gap: "3",
                paddingY: "4",
                borderBottom: "1px solid",
                borderColor: "surface.hairline",
                _last: { borderBottom: "none", paddingBottom: "0" },
              })}
            >
              <span
                aria-hidden
                className={css({
                  display: "grid",
                  placeItems: "center",
                  borderRadius: "50%",
                  color: "primary.700",
                  background: "primary.50",
                  width: "24px",
                  height: "24px",
                  flexShrink: 0,
                  fontSize: "xs",
                  fontWeight: "bold",
                })}
              >
                {index + 1}
              </span>
              <div>
                <h3 className={css({ fontSize: "15px", fontWeight: "bold" })}>
                  {title}
                </h3>
                <p className={body}>{detail}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>
      <section className={card}>
        <h2 className={css({ fontSize: "lg", fontWeight: "bold" })}>
          차단과 신고
        </h2>
        <p className={body}>
          대화방 오른쪽 위의 더보기(···)를 누르고 ‘차단하기’ 또는 ‘신고하기’를
          선택하세요. 차단하면 상대와의 대화와 매칭이 중단돼요. 신고 내용은
          운영자가 확인해요.
        </p>
        <a
          href={`mailto:${SUPPORT_EMAIL}`}
          className={css({
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            gap: "2",
            minHeight: "48px",
            marginTop: "4",
            background: "primary.50",
            color: "primary.700",
            borderRadius: "control",
            fontWeight: "bold",
            fontSize: "sm",
            _active: { background: "primary.100" },
          })}
        >
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinejoin="round"
            aria-hidden
          >
            <rect x="3" y="5" width="18" height="14" rx="3" />
            <path d="m4 7 8 6 8-6" />
          </svg>
          {SUPPORT_EMAIL}
        </a>
      </section>
    </main>
  );
}
