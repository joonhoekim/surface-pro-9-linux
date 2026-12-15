// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Joonhoe Kim
import Link from "next/link";
import type { ReactNode } from "react";
import { REPO_URL, githubUrl, withBase } from "@/lib/config";
import { docFor, findDocByFile } from "@/lib/docs";
import { STRINGS, type Lang } from "@/lib/lang";

/** A footer sentence with its {name} marks replaced by the elements of `parts`. */
function fill(text: string, parts: Record<string, ReactNode>): ReactNode[] {
  return text.split(/\{(\w+)\}/).map((piece, i) => (i % 2 ? <span key={i}>{parts[piece]}</span> : piece));
}

export default function SiteFooter({ lang }: { lang: Lang }) {
  const words = STRINGS[lang].footer;
  const names = findDocByFile("TRADEMARKS.md") ? docFor("TRADEMARKS.md", lang) : undefined;
  return (
    <footer className="site-footer">
      <p>
        {fill(words.licence, {
          cc: <a href={githubUrl("LICENSES/CC-BY-SA-4.0.txt")}>CC BY-SA 4.0</a>,
          helper: <code>helper/</code>,
          license: <a href={githubUrl("LICENSE")}>LICENSE</a>,
          notice: <a href={githubUrl("NOTICE")}>NOTICE</a>,
          github: <a href={REPO_URL}>GitHub</a>,
          thirdParty: <a href={withBase("/third-party-licenses.txt")}>{words.thirdParty}</a>,
        })}
      </p>
      <p>
        {words.independent}
        {names ? fill(words.namesTail, { names: <Link href={names.route}>{words.namePolicy}</Link> }) : words.noNames}
      </p>
    </footer>
  );
}
