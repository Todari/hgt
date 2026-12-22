"use client";

/**
 * Last-resort error boundary — replaces the root layout entirely, so
 * globals.css / Panda classes are NOT available here. Inline styles only,
 * mirroring the token values (surface.card, cardSoft, primary.600).
 */
export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="ko">
      <body
        style={{
          margin: 0,
          boxSizing: "border-box",
          minHeight: "100dvh",
          display: "grid",
          placeItems: "center",
          padding:
            "env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)",
          background:
            "radial-gradient(ellipse at top left,#ffccbc,transparent 70%),radial-gradient(ellipse at top right,#fbd9e3,transparent 65%),#fff8f5",
          color: "#0f172a",
          fontFamily: "-apple-system, system-ui, sans-serif",
          wordBreak: "keep-all",
        }}
      >
        <div
          style={{
            width: "calc(100% - 40px)",
            maxWidth: "420px",
            padding: "32px 24px",
            borderRadius: "20px",
            boxSizing: "border-box",
            background: "#ffffff",
            boxShadow: "0 4px 16px rgba(15,23,42,.045)",
            textAlign: "center",
          }}
        >
          <h1 style={{ margin: 0, fontSize: "22px", fontWeight: 700 }}>
            문제가 발생했어요
          </h1>
          <p
            style={{
              margin: "12px 0 20px",
              fontSize: "14px",
              lineHeight: 1.7,
              color: "#56657a",
            }}
          >
            앱을 다시 불러오면 해결될 수 있어요.
          </p>
          <button
            type="button"
            onClick={reset}
            style={{
              width: "100%",
              minHeight: "48px",
              border: "none",
              borderRadius: "12px",
              background: "#d93629",
              color: "white",
              fontFamily: "inherit",
              fontSize: "16px",
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            다시 시도
          </button>
        </div>
      </body>
    </html>
  );
}
