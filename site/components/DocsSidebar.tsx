// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Joonhoe Kim
import Link from "next/link";
import CurrentIntoView from "./CurrentIntoView";
import { getNav, type DocGroup } from "@/lib/docs";
import { LANG_NAME, STRINGS, type Lang } from "@/lib/lang";

const GROUPS: DocGroup[] = ["project", "guide", "status", "gaps", "control", "more", "source"];

function NavList({ lang, current }: { lang: Lang; current: string }) {
  const docs = getNav(lang);
  const words = STRINGS[lang];
  const groups = GROUPS.filter((g) => docs.some((d) => d.group === g));
  return (
    <>
      {groups.map((g) => (
        <div className="nav-group" key={g}>
          <h2 className="nav-group-title">{words.groups[g]}</h2>
          <ul>
            {docs
              .filter((d) => d.group === g)
              .map((d) => (
                <li key={d.route} className={d.parent ? "nav-child" : undefined}>
                  <Link
                    href={d.route}
                    aria-current={d.route === current ? "page" : undefined}
                    title={d.navTitle === d.title ? undefined : d.title}
                    hrefLang={d.lang === lang ? undefined : d.lang}
                  >
                    <span lang={d.lang === lang ? undefined : d.lang}>{d.slug.length === 0 ? STRINGS[d.lang].overview : d.navTitle}</span>
                    {d.lang !== lang && (
                      <span className="nav-lang" lang={d.lang}>
                        {LANG_NAME[d.lang]}
                      </span>
                    )}
                    {d.group === "source" && <span className="nav-path">{d.key.replace(/\/README\.md$/, "/")}</span>}
                  </Link>
                </li>
              ))}
          </ul>
        </div>
      ))}
    </>
  );
}

/** The list of documents in the navigation of `lang`. A document that is in English only is marked with it in the Korean one. */
export default function DocsSidebar({ lang, current }: { lang: Lang; current: string }) {
  const words = STRINGS[lang];
  return (
    <aside className="docs-sidebar">
      {/* wide screens: always open; narrow screens: a disclosure */}
      <nav aria-label={words.documentation} className="docs-nav docs-nav-wide">
        <NavList lang={lang} current={current} />
      </nav>
      <details className="docs-nav-narrow">
        <summary>{words.documentationPages}</summary>
        <nav aria-label={words.documentationMenu} className="docs-nav">
          <NavList lang={lang} current={current} />
        </nav>
      </details>
      <CurrentIntoView />
    </aside>
  );
}
