import React from "react";
import type { Metadata, Viewport } from "next";
import "@hgt-client/ui/brand.css";
import "./globals.css";
import { Providers } from "./providers";

export const metadata: Metadata = {
  title: "HGT | 홍익대 인증 키워드 매칭",
  description:
    "홍익대 구성원을 위한 사진 없는 1:1 소개팅. 매주 월요일 저녁 7시, 서로의 취향과 키워드로 만나요.",
};

// viewport-fit=cover makes env(safe-area-inset-*) non-zero on notched devices
// (iOS) so content can clear the notch / status bar / home indicator.
// interactiveWidget=resizes-content shrinks the layout viewport when the
// on-screen keyboard opens, keeping the chat composer visible.
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
  themeColor: "#fff8f5",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ko">
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
