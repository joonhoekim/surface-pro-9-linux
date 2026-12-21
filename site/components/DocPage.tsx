// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Joonhoe Kim
import Link from "next/link";
import DocsSidebar from "./DocsSidebar";
import SiteHeader, { type OtherLanguage } from "./SiteHeader";
import { TocAside, TocInline } from "./Toc";
import PanelToggles from "./PanelToggles";
import FootnotePopover from "./FootnotePopover";
import { githubUrl } from "@/lib/config";
import { counterpart, DISTRIBUTION_GUIDES, docFor, docsRoot, isStale, neighbours, type DocEntry } from "@/lib/docs";
import { LANG_NAME_IN, STRINGS, otherLang, type Lang } from "@/lib/lang";
import { headingLink, renderDoc } from "@/lib/markdown";

/**
 * Where the header's switch goes from a document: the same document in the other language, and
 * its headings by place (the two documents' headings correspond one to one, in the same order).
 */
async function otherLanguage(entry: DocEntry, headingIds: string[]): Promise<OtherLanguage | undefined> {
  const other = counterpart(entry);
  if (!other) return undefined;
  const theirs = (await renderDoc(other)).headingIds;
  if (theirs.length !== headingIds.length) {
    console.warn(`site: ${entry.file} has ${headingIds.length} headings and ${other.file} has ${theirs.length}; the language switch goes to the top of the page`);
    return { route: other.route };
  }
  return { route: other.route, anchors: Object.fromEntries(headingIds.map((id, i) => [id, theirs[i]])) };
}

type PageLink = Pick<DocEntry, "route" | "lang" | "navTitle">;

// The distribution guides are alternatives. Return to the same checklist from each one.
function pageLinks(entry: DocEntry): { prev?: PageLink; next?: PageLink } {
  const { key, lang } = entry;
  if (key !== "docs/install-prepare.md" && !DISTRIBUTION_GUIDES.includes(key)) return neighbours(entry);
  const guide = docFor("docs/install.md", lang);
  const choose = {
    lang: guide.lang,
    route: headingLink(guide.key, /^Support$/, lang),
    navTitle: STRINGS[guide.lang].chooseDistribution,
  };
  if (key === "docs/install-prepare.md") return { prev: guide, next: choose };
  return {
    prev: choose,
    next: {
      lang: guide.lang,
      route: headingLink(guide.key, /^Check the installation$/, lang),
      navTitle: STRINGS[guide.lang].checkInstallation,
    },
  };
}

function PagerLink({ doc, lang, rel, dir }: { doc: PageLink; lang: Lang; rel: "prev" | "next"; dir: string }) {
  return (
    <Link href={doc.route} className={`pager-${rel}`} rel={rel}>
      <span className="pager-dir">{dir}</span>
      <span className="pager-title" lang={doc.lang === lang ? undefined : doc.lang}>
        {doc.route === docsRoot(doc.lang) ? STRINGS[doc.lang].overview : doc.navTitle}
      </span>
    </Link>
  );
}

/** A document's page. Its frame (header, navigation, buttons) is in the document's language. */
export default async function DocPage({ entry }: { entry: DocEntry }) {
  const lang = entry.lang;
  const words = STRINGS[lang];
  const doc = await renderDoc(entry);
  const other = await otherLanguage(entry, doc.headingIds);
  const { prev, next } = pageLinks(entry);
  // for a reader of the other language, in that language: there is no page to switch to
  const reader = otherLang(lang);
  const stale = isStale(entry) ? counterpart(entry) : undefined;
  return (
    <>
      <SiteHeader lang={lang} other={other} />
      <div className="docs-layout">
        <DocsSidebar lang={lang} current={entry.route} />
        <main id="main" className="doc-main">
          <article className="doc">
            <PanelToggles hasToc={doc.toc.length >= 2} lang={lang} />
            <p className="doc-path">
              <a href={githubUrl(entry.file)}>{entry.file}</a>
            </p>
            <h1>{doc.title}</h1>
            {!other && (
              <p className="doc-only" lang={reader}>
                {STRINGS[reader].onlyForNow(LANG_NAME_IN[reader][lang])}
              </p>
            )}
            {stale && (
              <p className="doc-only doc-stale">
                {words.stale} <Link href={stale.route} hrefLang={stale.lang}>{words.staleLink}</Link>
              </p>
            )}
            <TocInline items={doc.toc} lang={lang} />
            <div className="prose" dangerouslySetInnerHTML={{ __html: doc.html }} />
            <FootnotePopover key={entry.route} route={entry.route} lang={lang} />
            <nav className="pager" aria-label={words.pager}>
              {prev ? <PagerLink doc={prev} lang={lang} rel="prev" dir={words.previous} /> : <span />}
              {next && <PagerLink doc={next} lang={lang} rel="next" dir={words.next} />}
            </nav>
            <p className="doc-source">
              <a href={githubUrl(entry.file)}>{words.viewSource}</a>
            </p>
          </article>
        </main>
        <TocAside items={doc.toc} lang={lang} />
      </div>
    </>
  );
}
