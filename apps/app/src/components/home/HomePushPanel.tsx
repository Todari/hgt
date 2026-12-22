"use client";

import { useState } from "react";
import { css } from "_panda/css";
import { GlassButton } from "@/components/ui/glass";
import { enablePush, getStoredPushToken } from "@/lib/push";

/**
 * Push opt-in, shown only inside the native app (the caller gates on
 * `isNativePushAvailable()` so this never renders on web).
 */
export function HomePushPanel({ session }: { session: string }) {
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [enabled, setEnabled] = useState(false);
  const [dismissed, setDismissed] = useState(
    () => getStoredPushToken() != null,
  );

  async function onEnable() {
    setBusy(true);
    setNotice(null);
    try {
      if (await enablePush(session)) {
        setEnabled(true);
        setNotice("알림을 켰어요. 새 인연과 메시지를 바로 알려드릴게요.");
        setTimeout(() => setDismissed(true), 1800);
      } else {
        setNotice(
          "알림을 켜지 못했어요. 기기 설정에서 알림 권한을 확인해주세요.",
        );
      }
    } catch {
      setNotice("알림 권한을 설정하지 못했어요. 기기 설정을 확인해주세요.");
    } finally {
      setBusy(false);
    }
  }

  if (dismissed) return null;

  return (
    <section
      className={css({
        borderRadius: "liquid",
        padding: "4",
        background: "surface.card",
        boxShadow: "cardSoft",
        display: "grid",
        gridTemplateColumns: "1fr auto",
        alignItems: "center",
        gap: "3",
        "@media (max-width: 349px)": { gridTemplateColumns: "1fr" },
      })}
    >
      <div
        className={css({ display: "flex", flexDirection: "column", gap: "1" })}
      >
        <p
          className={css({
            color: "ink.950",
            fontSize: "sm",
            fontWeight: "black",
          })}
        >
          새 인연 알림 받기
        </p>
        <p
          className={css({
            color: "ink.500",
            fontSize: "xs",
            lineHeight: "1.6",
          })}
        >
          매칭 결과와 새 메시지를 알려드려요.
        </p>
      </div>
      {!enabled && (
        <GlassButton
          type="button"
          variant="secondary"
          onClick={onEnable}
          disabled={busy}
        >
          {busy ? "확인 중..." : "알림 켜기"}
        </GlassButton>
      )}
      {notice && (
        <p
          role="status"
          className={css({
            gridColumn: "1 / -1",
            color: "ink.700",
            fontSize: "xs",
            fontWeight: "bold",
            lineHeight: "1.6",
          })}
        >
          {notice}
        </p>
      )}
    </section>
  );
}
