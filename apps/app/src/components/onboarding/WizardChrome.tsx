"use client";

import type { ReactNode } from "react";
import { css, cx } from "_panda/css";
import { ScreenHeader } from "@/components/ui/ScreenHeader";
import { GlassButton } from "@/components/ui/glass";

/**
 * Fullscreen onboarding wizard shell — its own progress header + sticky
 * safe-area-padded bottom action bar. Intentionally does NOT use AppShell
 * (no TabBar): onboarding is a focused, exit-only flow.
 */

export type WizardStep = {
  /** Short label shown under the dots (e.g. "약관 동의"). */
  label: string;
};

function StepDots({
  steps,
  current,
  reachable,
  onJump,
}: {
  steps: WizardStep[];
  current: number;
  /** Indices the user may jump to directly (edit mode). */
  reachable: (index: number) => boolean;
  onJump: (index: number) => void;
}) {
  return (
    <div
      className={css({ display: "flex", alignItems: "center", gap: "2" })}
      role="tablist"
      aria-label="가입 단계"
    >
      {steps.map((step, index) => {
        const active = index === current;
        const done = index < current;
        const canJump = reachable(index) && index !== current;
        return (
          <button
            key={step.label}
            type="button"
            role="tab"
            aria-selected={active}
            aria-label={`${index + 1}단계 ${step.label}`}
            disabled={!canJump}
            onClick={() => canJump && onJump(index)}
            className={css({
              flex: 1,
              height: "44px",
              display: "flex",
              alignItems: "center",
              padding: 0,
              cursor: canJump ? "pointer" : "default",
              background: "transparent",
              border: "none",
            })}
          >
            <span
              aria-hidden
              className={css({
                width: "100%",
                height: "4px",
                borderRadius: "capsule",
                background:
                  active || done ? "primary.500" : "rgba(15,23,42,.12)",
                opacity: done && !active ? 0.78 : 1,
                transition: "background 200ms ease, opacity 200ms ease",
              })}
            />
          </button>
        );
      })}
    </div>
  );
}

export function WizardChrome({
  steps,
  current,
  title,
  subtitle,
  reachable,
  onJump,
  onBack,
  children,
  footer,
}: {
  steps: WizardStep[];
  current: number;
  title: string;
  subtitle: string;
  reachable: (index: number) => boolean;
  onJump: (index: number) => void;
  /** Back affordance in the header. Null hides it (first reachable step). */
  onBack: (() => void) | null;
  children: ReactNode;
  /** The sticky action bar content. */
  footer: ReactNode;
}) {
  return (
    <div
      className={css({
        position: "relative",
        minHeight: "var(--hgt-page-height)",
        display: "flex",
        flexDirection: "column",
      })}
    >
      <div
        className={css({
          width: "100%",
          maxWidth: "480px",
          marginX: "auto",
          paddingX: "4",
          paddingTop: "3",
        })}
      >
        <ScreenHeader onBack={onBack ?? undefined}>
          프로필 설정
          <span
            className={css({
              marginLeft: "2",
              fontWeight: "semibold",
              color: "primary.700",
              fontSize: "13px",
            })}
          >
            {current + 1} / {steps.length}
          </span>
        </ScreenHeader>
        <StepDots
          steps={steps}
          current={current}
          reachable={reachable}
          onJump={onJump}
        />

        <div className={css({ marginTop: "1" })}>
          <h2
            className={css({
              color: "ink.950",
              fontSize: "22px",
              fontWeight: "black",
              lineHeight: "1.2",
            })}
          >
            {title}
          </h2>
          <p
            className={css({
              marginTop: "1.5",
              color: "ink.500",
              fontSize: "sm",
              lineHeight: "1.6",
            })}
          >
            {subtitle}
          </p>
        </div>
      </div>

      {/* Scrollable step body */}
      <div
        className={css({
          position: "relative",
          zIndex: 1,
          flex: 1,
          width: "100%",
          maxWidth: "480px",
          marginX: "auto",
          paddingX: "4",
          paddingTop: "4",
          // clear the floating glass action dock + its safe-area inset
          paddingBottom: "104px",
        })}
      >
        {children}
      </div>

      {/* Sticky bottom action bar */}
      <div
        className={css({
          position: "fixed",
          bottom: 0,
          left: 0,
          right: 0,
          zIndex: 10,
          paddingTop: "2",
          paddingBottom: "calc(env(safe-area-inset-bottom) + 8px)",
          paddingLeft: "calc(12px + env(safe-area-inset-left))",
          paddingRight: "calc(12px + env(safe-area-inset-right))",
          pointerEvents: "none",
        })}
      >
        <div
          className={cx(
            "liquid-glass",
            css({
              width: "100%",
              maxWidth: "456px",
              marginX: "auto",
              padding: "1.5",
              display: "flex",
              gap: "2",
              alignItems: "center",
              borderRadius: "18px",
              overflow: "hidden",
              pointerEvents: "auto",
            }),
          )}
        >
          {footer}
        </div>
      </div>
    </div>
  );
}

export function WizardPrimaryButton({
  children,
  onClick,
  disabled = false,
  type = "button",
}: {
  children: ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  type?: "button" | "submit";
}) {
  return (
    <GlassButton
      type={type}
      disabled={disabled}
      onClick={onClick}
      className={css({ flex: 1 })}
    >
      {children}
    </GlassButton>
  );
}

export function WizardGhostButton({
  children,
  onClick,
}: {
  children: ReactNode;
  onClick: () => void;
}) {
  return (
    <GlassButton variant="secondary" type="button" onClick={onClick}>
      {children}
    </GlassButton>
  );
}
