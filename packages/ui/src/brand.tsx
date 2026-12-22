export const SUPPORT_EMAIL = "hello@todari.dev";

export function BrandMark({ width = 116 }: { width?: number }) {
  return (
    <svg
      aria-hidden
      width={width}
      height={(width * 96) / 116}
      viewBox="0 0 116 96"
      fill="none"
    >
      <g transform="rotate(10 75 58)">
        <path
          fill="white"
          d="M44 57a31 27 0 1 1 52 20l2 10-13-5a31 27 0 0 1-41-25Z"
        />
        <path
          d="M84 60h.1m8 0h.1"
          stroke="#ff7d6c"
          strokeWidth="5"
          strokeLinecap="round"
        />
      </g>
      <g transform="rotate(-9 45 40)">
        <path
          fill="#ff4f3f"
          d="M9 39C9 20 25 7 45 7s36 13 36 32-16 32-36 32c-5 0-9-.8-13-2L16 76l3-14C13 56 9 49 9 39Z"
        />
        <path
          fill="white"
          d="M45 54C38 48 29 42 29 34a9 9 0 0 1 16-5 9 9 0 0 1 16 5c0 8-9 14-16 20Z"
        />
      </g>
      <path fill="#ff7d6c" d="M94 4q1 9 9 10-8 1-9 10-1-9-9-10 8-1 9-10Z" />
    </svg>
  );
}
