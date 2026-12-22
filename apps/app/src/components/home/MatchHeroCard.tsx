"use client";

import { GlassButton } from "@/components/ui/glass";
import { motion } from "framer-motion";
import type { MatchResult } from "@hgt-client/contract";
import { css } from "_panda/css";
import { formatWeekLabel } from "@/lib/format";

/*
 * Canonical keyword category order — mirrors `keywordCategorySchema` in
 * packages/contract (not imported to keep zod out of the client bundle).
 */
const CATEGORY_ORDER = ["성격", "취미", "관심사", "라이프스타일", "가치관"];

function orderedCategories(
  byCategory: Record<string, string[]>,
): [string, string[]][] {
  const known = CATEGORY_ORDER.filter((c) => byCategory[c]?.length);
  const extra = Object.keys(byCategory).filter(
    (c) => !CATEGORY_ORDER.includes(c) && byCategory[c]?.length,
  );
  return [...known, ...extra].map((c) => [c, byCategory[c] ?? []]);
}

export function MatchHeroCard({
  match,
  hasMessages,
}: {
  match: MatchResult;
  hasMessages: boolean;
}) {
  const { partner } = match;
  const shared = new Set(match.sharedKeywords);
  const categories = orderedCategories(partner.partnerKeywords);
  const propertyMeta = [
    partner.partnerProperties.height,
    partner.partnerProperties.smoke,
    partner.partnerProperties.religion,
    partner.partnerProperties.mbti,
  ]
    .filter(Boolean)
    .join(" · ");
  const chatHref = match.conversationId
    ? `/conversations/chat?c=${match.conversationId}`
    : "/conversations";

  return (
    <motion.section
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.24 }}
      aria-label="이번 주 매칭 프로필"
      className={css({
        display: "flex",
        flexDirection: "column",
        gap: "4",
        padding: "4",
        borderRadius: "vessel",
        background: "surface.card",
        boxShadow: "cardSoft",
      })}
    >
      <div>
        <div
          className={css({
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "2",
          })}
        >
          <p
            className={css({
              color: "ink.500",
              fontSize: "13px",
              fontWeight: "semibold",
            })}
          >
            {formatWeekLabel(match.weekStart)}
          </p>
          <span
            className={css({
              display: "inline-flex",
              alignItems: "center",
              gap: "1",
              color: "primary.700",
              fontSize: "13px",
              fontWeight: "semibold",
            })}
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinejoin="round"
              strokeLinecap="round"
              aria-hidden
            >
              <path d="M12 2 4 5v6c0 5 4 9 8 11 4-2 8-6 8-11V5ZM8.5 11.5 11 14l4.5-5" />
            </svg>
            학교 인증
          </span>
        </div>
        <h2
          className={css({
            marginTop: "3",
            fontSize: "24px",
            fontWeight: "bold",
          })}
        >
          {partner.name}
        </h2>
        <p className={css({ marginTop: "0.5", color: "ink.700" })}>
          {partner.major} · {partner.age}세
        </p>
        {propertyMeta && (
          <p
            className={css({
              marginTop: "1",
              color: "ink.500",
              fontSize: "14px",
            })}
          >
            {propertyMeta}
          </p>
        )}
      </div>

      {partner.description && (
        <p
          className={css({
            borderRadius: "control",
            background: "ink.50",
            padding: "3.5",
            color: "ink.700",
            lineHeight: "1.65",
            whiteSpace: "pre-wrap",
          })}
        >
          {partner.description}
        </p>
      )}

      {categories.length > 0 && (
        <div
          className={css({
            borderTop: "1px solid",
            borderColor: "surface.hairline",
            paddingTop: "4",
          })}
        >
          <h3 className={css({ fontSize: "16px", fontWeight: "semibold" })}>
            {partner.name}님의 키워드
          </h3>
          <dl
            className={css({
              display: "grid",
              gridTemplateColumns: "auto 1fr",
              gap: "2.5",
              marginTop: "3",
            })}
          >
            {categories.map(([category, values]) => (
              <div key={category} className={css({ display: "contents" })}>
                <dt
                  className={css({
                    fontSize: "13px",
                    lineHeight: "32px",
                    color: "ink.500",
                  })}
                >
                  {category}
                </dt>
                <dd
                  className={css({
                    display: "flex",
                    flexWrap: "wrap",
                    gap: "1.5",
                  })}
                >
                  {values.map((value) => {
                    const common = shared.has(value);
                    return (
                      <span
                        key={value}
                        className={css({
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "1",
                          minHeight: "32px",
                          paddingX: "3",
                          borderRadius: "capsule",
                          background: common ? "primary.50" : "ink.50",
                          color: common ? "primary.700" : "ink.700",
                          fontWeight: common ? "semibold" : "medium",
                          fontSize: "14px",
                        })}
                      >
                        {common && (
                          <svg
                            role="img"
                            aria-label="함께 고른 키워드"
                            width="14"
                            height="14"
                            viewBox="0 0 24 24"
                            fill="currentColor"
                          >
                            <path d="M12 21C8 18 2 13.5 2 8a5.5 5.5 0 0 1 10-3 5.5 5.5 0 0 1 10 3c0 5.5-6 10-10 13Z" />
                          </svg>
                        )}
                        {value}
                      </span>
                    );
                  })}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      )}

      <div className={css({ display: "grid", gap: "2", marginTop: "1" })}>
        {match.sharedKeywords[0] && !hasMessages && (
          <p
            className={css({
              color: "ink.500",
              fontSize: "13px",
              textAlign: "center",
            })}
          >
            둘 다 고른 ‘{match.sharedKeywords[0]}’ 이야기로 시작해 보세요.
          </p>
        )}
        <GlassButton
          href={chatHref}
          className={css({ width: "100%", gap: "2" })}
        >
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden
          >
            <path d="M21 11c0 5-4 8-9 8-1 0-2 0-3-.4L4 21l1-5c-1.3-1.4-2-3-2-5 0-4.6 4-8 9-8s9 3.4 9 8Z" />
            <path d="M8 11h.1m3.9 0h.1m3.9 0h.1" strokeWidth="2.5" />
          </svg>
          {hasMessages ? "대화 이어가기" : "대화 시작하기"}
        </GlassButton>
      </div>
    </motion.section>
  );
}
