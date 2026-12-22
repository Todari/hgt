"use client";

import { useRouter } from "next/navigation";
import { ScreenHeader } from "@/components/ui/ScreenHeader";
import { SUPPORT_EMAIL } from "@hgt-client/ui/brand";
import { getSession } from "@/lib/session";
import { css } from "_panda/css";

function renderLine(line: string, index: number) {
  if (line === `문의 ${SUPPORT_EMAIL}`) {
    return (
      <a
        key={index}
        href={`mailto:${SUPPORT_EMAIL}`}
        className={css({
          display: "flex",
          alignItems: "center",
          minHeight: "44px",
          color: "primary.700",
          fontWeight: "bold",
          fontSize: "sm",
          textDecoration: "underline",
        })}
      >
        {line}
      </a>
    );
  }

  if (line.startsWith("# ")) {
    return (
      <h1
        key={index}
        className={css({
          color: "ink.950",
          fontSize: "2xl",
          fontWeight: "black",
          lineHeight: "1.18",
        })}
      >
        {line.slice(2)}
      </h1>
    );
  }

  if (line.startsWith("## ")) {
    return (
      <h2
        key={index}
        className={css({
          marginTop: "3",
          color: "ink.950",
          fontSize: "lg",
          fontWeight: "black",
          lineHeight: "1.35",
        })}
      >
        {line.slice(3)}
      </h2>
    );
  }

  if (line.startsWith("- ") || /^\d+\.\s/.test(line)) {
    return (
      <p
        key={index}
        className={css({
          color: "ink.700",
          fontSize: "sm",
          lineHeight: "1.7",
          paddingLeft: "3",
        })}
      >
        {line}
      </p>
    );
  }

  if (!line.trim()) {
    return <div key={index} className={css({ height: "2" })} />;
  }

  return (
    <p
      key={index}
      className={css({
        color: "ink.700",
        fontSize: "sm",
        lineHeight: "1.75",
      })}
    >
      {line}
    </p>
  );
}

export function LegalDocument({
  markdown,
  inline = true,
}: {
  markdown: string;
  inline?: boolean;
}) {
  return (
    <div
      className={css({
        display: "flex",
        flexDirection: "column",
        gap: "1",
        maxHeight: inline ? "360px" : undefined,
        overflowY: inline ? "auto" : undefined,
        paddingRight: inline ? "2" : undefined,
      })}
    >
      {markdown.split("\n").map(renderLine)}
    </div>
  );
}

export function PublicLegalDocument({ markdown }: { markdown: string }) {
  const router = useRouter();
  const [title, ...body] = markdown.split("\n");
  return (
    <main
      className={css({
        maxWidth: "720px",
        marginX: "auto",
        paddingX: "4",
        paddingY: "3",
      })}
    >
      <ScreenHeader
        onBack={() =>
          window.history.length > 1
            ? router.back()
            : router.replace(getSession() ? "/" : "/signin")
        }
      >
        {title?.replace(/^# /, "")}
      </ScreenHeader>
      <article
        className={css({
          marginTop: "3",
          background: "surface.card",
          boxShadow: "cardSoft",
          borderRadius: "vessel",
          padding: "4",
        })}
      >
        <LegalDocument markdown={body.join("\n").trim()} inline={false} />
      </article>
    </main>
  );
}
