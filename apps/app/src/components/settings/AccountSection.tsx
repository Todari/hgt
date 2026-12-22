"use client";

import { useState } from "react";
import { css } from "_panda/css";
import { api, ApiError } from "@/lib/api";
import { disablePush, getStoredPushToken } from "@/lib/push";
import { clearSession } from "@/lib/session";
import { restartAtSignIn } from "@/lib/release";
import { SettingsButtonRow, SettingsSection } from "./SettingsList";

export function AccountSection({ session }: { session: string }) {
  const [busy, setBusy] = useState<"logout" | "delete" | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function clearAndLeave() {
    // Best-effort device-token cleanup so the backend stops pushing here.
    await disablePush();
    clearSession();
    restartAtSignIn();
  }

  async function onLogout() {
    setBusy("logout");
    setNotice(null);
    try {
      try {
        await api.logout(session, getStoredPushToken() ?? undefined);
      } catch {
        /* session may already be dead — proceed with local logout */
      }
      await clearAndLeave();
    } finally {
      setBusy(null);
    }
  }

  async function onDelete() {
    // Two-step: an explicit confirm dialog, then a type-to-confirm prompt.
    const confirmed = window.confirm(
      "탈퇴하면 계정과 연결된 프로필, 매칭, 대화 기록이 삭제돼요. 되돌릴 수 없어요. 계속할까요?",
    );
    if (!confirmed) return;

    const typed = window.prompt('탈퇴를 진행하려면 "탈퇴"라고 입력해주세요.');
    if (typed?.trim() !== "탈퇴") {
      if (typed != null) setNotice("입력이 일치하지 않아 탈퇴를 취소했어요.");
      return;
    }

    setBusy("delete");
    setNotice(null);
    try {
      await api.deleteAccount(session);
      await clearAndLeave();
    } catch (err) {
      setNotice(
        err instanceof ApiError ? err.message : "회원 탈퇴에 실패했어요.",
      );
      setBusy(null);
    }
  }

  return (
    <SettingsSection title="계정">
      <SettingsButtonRow
        label="로그아웃"
        onClick={() => void onLogout()}
        disabled={busy != null}
        trailing={
          busy === "logout" ? (
            <span className={css({ color: "ink.500", fontSize: "sm" })}>
              처리 중...
            </span>
          ) : undefined
        }
      />
      <SettingsButtonRow
        label="회원 탈퇴"
        description="계정과 연결된 프로필, 매칭, 대화를 삭제해요."
        danger
        onClick={() => void onDelete()}
        disabled={busy != null}
        trailing={
          busy === "delete" ? (
            <span className={css({ color: "primary.700", fontSize: "sm" })}>
              처리 중...
            </span>
          ) : undefined
        }
      />
      {notice && (
        <p
          role="alert"
          className={css({
            color: "primary.700",
            fontSize: "13px",
            padding: "4",
          })}
        >
          {notice}
        </p>
      )}
    </SettingsSection>
  );
}
