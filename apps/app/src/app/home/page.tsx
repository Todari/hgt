"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type {
  Conversation,
  MeProfile,
  MyMatchResponse,
} from "@hgt-client/contract";
import { css } from "_panda/css";
import { AppShell } from "@/components/shell/AppShell";
import { ScreenHeader } from "@/components/ui/ScreenHeader";
import { OfflineBanner } from "@/components/ui/status";
import { ActivationChecklist } from "@/components/home/ActivationChecklist";
import { HomePushPanel } from "@/components/home/HomePushPanel";
import { MatchHeroCard } from "@/components/home/MatchHeroCard";
import { MatchWaitingCard } from "@/components/home/MatchWaitingCard";
import { PreviousMatchCard } from "@/components/home/PreviousMatchCard";
import { api, ApiError, connectRealtime } from "@/lib/api";
import { isNativePushAvailable } from "@/lib/push";
import { getSession } from "@/lib/session";

function TrustFooter() {
  return (
    <p
      className={css({
        color: "ink.500",
        fontSize: "12px",
        fontWeight: "medium",
        textAlign: "center",
        lineHeight: "1.7",
        paddingX: "4",
      })}
    >
      홍익대 포털로 인증한 만 19세 이상 구성원만 만날 수 있어요.
    </p>
  );
}

function StatePanel({ children }: { children: React.ReactNode }) {
  return (
    <section
      className={css({
        minHeight: "240px",
        display: "grid",
        placeItems: "center",
        borderRadius: "vessel",
        padding: "6",
        background: "var(--content-surface)",
        border: "1px solid",
        borderColor: "surface.hairline",
        boxShadow: "var(--content-shadow)",
        textAlign: "center",
      })}
    >
      {children}
    </section>
  );
}

export default function HomePage() {
  const router = useRouter();
  const [session, setSession] = useState<string | null>(null);
  const [me, setMe] = useState<MeProfile | null>(null);
  const [match, setMatch] = useState<MyMatchResponse | null>(null);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async (activeSession: string) => {
    const [profile, matchData, conversationList] = await Promise.all([
      api.getMe(activeSession),
      api.getMyMatch(activeSession),
      api.getConversations(activeSession),
    ]);
    setError(null);
    setMe(profile);
    setMatch(matchData);
    setConversations(conversationList);
  }, []);

  useEffect(() => {
    if (!loading) return;
    const activeSession = getSession();
    if (!activeSession) {
      router.replace("/signin");
      return;
    }
    setSession(activeSession);

    let alive = true;
    void (async () => {
      try {
        await loadData(activeSession);
      } catch (err) {
        if (alive)
          setError(
            err instanceof ApiError ? err.message : "불러오지 못했어요.",
          );
      } finally {
        if (alive) setLoading(false);
      }
    })();

    return () => {
      alive = false;
    };
  }, [router, loadData, loading]);

  // Realtime: a new match arrives mid-session → refetch so the hero card
  // re-keys (by roundId) and replays its reveal. Reconnects also refetch in
  // case the match landed while the socket was down.
  useEffect(() => {
    if (!session) return;
    const conn = connectRealtime(
      session,
      (event) => {
        if (event.type === "match")
          void loadData(session).catch(() => undefined);
      },
      { onReconnect: () => void loadData(session).catch(() => undefined) },
    );
    return () => conn.close();
  }, [session, loadData]);

  const unreadDot = conversations.some((c) => c.unreadCount > 0);

  // current is null between Monday 00:00 and the 19:00 KST reveal — that's the
  // normal "finding your match" state, distinct from "never matched".
  const current = match?.current ?? null;
  const previous = match?.previous ?? null;
  // A fully-activated participant (so a never-matched-yet eligible user sees the
  // waiting card, not the activation checklist).
  const isEligible =
    !!me &&
    me.explore &&
    me.termsAgreedAt != null &&
    me.selfKeywords.length > 0 &&
    me.idealKeywords.length > 0;
  // This week's round ran but didn't pair me → acknowledge it instead of a
  // countdown that says a match is "coming soon".
  const noMatchThisWeek = !current && (match?.thisWeekRevealed ?? false);

  return (
    <AppShell unreadDot={unreadDot}>
      <div
        className={css({
          display: "flex",
          flexDirection: "column",
          gap: "3",
        })}
      >
        <ScreenHeader>이번 주의 인연</ScreenHeader>

        <OfflineBanner />

        {loading ? (
          <StatePanel>
            <p
              className={css({
                color: "ink.500",
                fontSize: "sm",
                fontWeight: "bold",
              })}
            >
              이번 주 인연을 불러오는 중이에요.
            </p>
          </StatePanel>
        ) : error ? (
          <StatePanel>
            <div
              className={css({
                display: "flex",
                flexDirection: "column",
                gap: "3",
                alignItems: "center",
              })}
            >
              <p
                className={css({
                  color: "ink.700",
                  fontSize: "sm",
                  fontWeight: "bold",
                  lineHeight: "1.7",
                })}
              >
                {error}
              </p>
              <button
                type="button"
                onClick={() => {
                  setLoading(true);
                  setError(null);
                }}
                className={css({
                  minHeight: "44px",
                  paddingX: "5",
                  borderRadius: "capsule",
                  background: "primary.600",
                  color: "white",
                  fontSize: "sm",
                  fontWeight: "black",
                })}
              >
                다시 시도
              </button>
            </div>
          </StatePanel>
        ) : me && session ? (
          <>
            {/* STATE A — this week's match is in. Hero reveal. */}
            {current ? (
              <MatchHeroCard
                key={current.roundId}
                match={current}
                hasMessages={conversations.some(
                  (item) =>
                    item.id === current.conversationId &&
                    item.lastMessage != null,
                )}
              />
            ) : (
              <>
                {isEligible ? (
                  <MatchWaitingCard noMatchThisWeek={noMatchThisWeek} />
                ) : (
                  <ActivationChecklist
                    session={session}
                    me={me}
                    onProfileChange={setMe}
                  />
                )}
                {previous && (
                  <div
                    className={css({
                      display: "flex",
                      flexDirection: "column",
                      gap: "2",
                    })}
                  >
                    <p
                      className={css({
                        color: "ink.500",
                        fontSize: "xs",
                        fontWeight: "black",
                        paddingLeft: "1",
                      })}
                    >
                      이전에 만난 인연
                    </p>
                    <PreviousMatchCard match={previous} />
                  </div>
                )}
              </>
            )}

            {/* Native-only push opt-in — never on web. */}
            {isNativePushAvailable() && <HomePushPanel session={session} />}

            <TrustFooter />
          </>
        ) : null}
      </div>
    </AppShell>
  );
}
