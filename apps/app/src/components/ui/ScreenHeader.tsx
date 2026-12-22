import type { ReactNode } from "react";
import { css, cx } from "_panda/css";

const iconButton = cx(
  "liquid-icon",
  "liquid-interactive",
  css({
    display: "grid",
    placeItems: "center",
    width: "44px",
    height: "44px",
    borderRadius: "50%",
    color: "ink.900",
  }),
);

export function ScreenHeader({
  children,
  onBack,
  onOptions,
}: {
  children: ReactNode;
  onBack?: () => void;
  onOptions?: () => void;
}) {
  return (
    <header
      className={css({
        display: "grid",
        gridTemplateColumns: "44px minmax(0, 1fr) 44px",
        gap: "2",
        alignItems: "center",
        minHeight: "44px",
      })}
    >
      {onBack && (
        <button
          type="button"
          aria-label="뒤로"
          className={iconButton}
          onClick={onBack}
        >
          <svg
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden
          >
            <path d="M15 5l-7 7 7 7" />
          </svg>
        </button>
      )}
      <h1
        className={cx(
          "liquid-glass",
          css({
            gridColumn: "2",
            justifySelf: "center",
            maxWidth: "100%",
            paddingX: "4",
            paddingY: "1.5",
            borderRadius: "capsule",
            color: "ink.900",
            fontSize: "15px",
            fontWeight: "bold",
            textAlign: "center",
            lineHeight: "1.45",
          }),
        )}
      >
        {children}
      </h1>
      {onOptions && (
        <button
          type="button"
          aria-label="대화 옵션"
          className={iconButton}
          onClick={onOptions}
          aria-haspopup="dialog"
        >
          <svg
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="currentColor"
            aria-hidden
          >
            <circle cx="5" cy="12" r="1.7" />
            <circle cx="12" cy="12" r="1.7" />
            <circle cx="19" cy="12" r="1.7" />
          </svg>
        </button>
      )}
    </header>
  );
}
