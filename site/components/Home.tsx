// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Joonhoe Kim
import Link from "next/link";
import SiteHeader from "./SiteHeader";
import { REPO_URL, githubUrl } from "@/lib/config";
import { docsRoot, findDocByFile, frontPage, getNav, requireRoute } from "@/lib/docs";
import { HOME_TEXT } from "@/lib/home-text";
import { otherLang, type Lang } from "@/lib/lang";
import { headingLink } from "@/lib/markdown";
import {
  RESULT_LABEL,
  RESULT_ORDER,
  VERDICT_LABEL,
  getHardware,
  getKernel,
  getTests,
  type Verdict,
} from "@/lib/facts";

const VERDICT_ORDER: Verdict[] = ["works", "caveat", "partial", "unverified", "broken"];

/** A card of the "In the repository" section: a rendered document, or a directory on GitHub. */
interface Card {
  name: string;
  text: string;
  /** Markdown file whose page the card opens; the build stops if it is gone */
  file?: string;
  /** directory opened on GitHub when there is no page for it */
  dir?: string;
}

/** The landing page of a language: / in English, /ko/ in Korean. */
export default function Home({ lang }: { lang: Lang }) {
  const t = HOME_TEXT[lang];
  const hardware = getHardware(lang);
  const tests = getTests(lang);
  const kernel = getKernel();
  const docs = getNav(lang);
  const route = (key: string) => requireRoute(key, lang);
  const LINUX_SURFACE = "https://github.com/linux-surface/linux-surface";

  const count = (k: Verdict) => hardware.filter((h) => h.kind === k).length;
  const working = count("works") + count("caveat");
  const research = docs.filter((d) => d.group === "gaps" || d.group === "control");

  const cards: Card[] = [
    { name: "kernel/", file: "kernel/README.md", text: t.kernelCard(kernel) },
    { name: "packaging/, dkms/", file: "packaging/README.md", text: t.packagingCard },
    { name: "flake.nix, nix/", file: "docs/nixos.md", text: t.cards["flake.nix, nix/"] },
    { name: "userspace/platform/", file: "userspace/platform/README.md", text: t.cards["userspace/platform/"] },
    { name: "helper/", file: "docs/helper.md", text: t.cards["helper/"] },
    {
      name: "helper/crates/sp9-digitizer/",
      file: "helper/crates/sp9-digitizer/README.md",
      text: t.cards["helper/crates/sp9-digitizer/"],
    },
    { name: "userspace/pen/", file: "userspace/pen/README.md", text: t.cards["userspace/pen/"] },
    { name: "userspace/iptsd/", file: "userspace/iptsd/README.md", text: t.cards["userspace/iptsd/"] },
    { name: "userspace/libcamera/", file: "userspace/libcamera/README.md", text: t.cards["userspace/libcamera/"] },
    { name: "tools/", file: "tools/README.md", text: t.cards["tools/"] },
  ];

  return (
    <>
    <SiteHeader lang={lang} other={{ route: frontPage(otherLang(lang)) }} />
    <main id="main" className="home">
      <section className="hero" aria-labelledby="hero-title">
        <p className="eyebrow">
          Microsoft Surface Pro 9 · Intel · SKU <code>Surface_Pro_9_2038</code>
        </p>
        <h1 id="hero-title">{t.heroTitle}</h1>
        <p className="lead">
          {t.lead[0]}
          <a href={LINUX_SURFACE}>linux-surface</a>
          {t.lead[1]}
        </p>
        <div className="status-badge" role="note">
          <span className="status-dot" aria-hidden="true" />
          <div>
            <strong>{t.statusTitle}</strong> {t.status}
          </div>
        </div>
        <figure className="stack" aria-labelledby="stack-caption">
          <ol className="stack-layers">
            <li className="layer ours">
              <span className="layer-name">{t.layers.desktop[0]}</span>
              <span className="layer-text">{t.layers.desktop[1]}</span>
            </li>
            <li className="layer-row">
              <div className="layer ours">
                <span className="layer-name">{t.layers.helper[0]}</span>
                <span className="layer-text">{t.layers.helper[1]}</span>
              </div>
              <div className="layer ours">
                <span className="layer-name">{t.layers.touch[0]}</span>
                <span className="layer-text">{t.layers.touch[1]}</span>
              </div>
            </li>
            <li className="layer ours">
              <span className="layer-name">{t.layers.patches(kernel.patches)}</span>
              <span className="layer-text">{kernel.origins ? t.layers.origins(kernel.origins) : t.layers.originsUnknown}</span>
            </li>
            <li className="layer">
              <span className="layer-name">{t.layers.series(kernel.series)}</span>
              <span className="layer-text">{t.layers.seriesText}</span>
            </li>
            <li className="layer">
              <span className="layer-name">{t.layers.base(kernel.base)}</span>
              <span className="layer-text">{t.layers.baseText}</span>
            </li>
          </ol>
          <figcaption id="stack-caption">{t.stackCaption}</figcaption>
        </figure>
        <div className="cta">
          <Link className="button primary" href={docsRoot(lang)}>
            {t.readDocs}
          </Link>
          <Link className="button" href={route("docs/install.md")}>
            {t.install}
          </Link>
          <Link className="button" href={route("docs/hardware-status.md")}>
            {t.hardwareStatus}
          </Link>
          <a className="button" href={REPO_URL}>
            {t.source}
          </a>
        </div>
      </section>

      <section aria-labelledby="facts-title" className="section">
        <h2 id="facts-title" className="section-title">
          {t.glance}
        </h2>
        <dl className="facts">
          <div className="fact">
            <dt>{t.kernel}</dt>
            <dd>
              {t.kernelValue(kernel)[0]}
              <strong>{kernel.base}</strong>
              {t.kernelValue(kernel)[1]}
              <strong>{kernel.patches}</strong>
              {t.kernelValue(kernel)[2]}
            </dd>
          </div>
          <div className="fact">
            <dt>{t.hardware}</dt>
            <dd>
              {t.hardwareValue(hardware.length, count("caveat"))[0]}
              <strong>{working}</strong>
              {t.hardwareValue(hardware.length, count("caveat"))[1]}
            </dd>
          </div>
          <div className="fact">
            <dt>{t.tests}</dt>
            <dd>
              <strong>{tests.total}</strong>
              {t
                .testsValue({
                  total: tests.total,
                  pass: tests.totals.pass,
                  partial: tests.totals.partial,
                  fail: tests.totals.fail,
                  unverified: tests.totals.unverified + tests.totals.norecord,
                })
                .join("")}
            </dd>
          </div>
          <div className="fact">
            <dt>{t.scope}</dt>
            <dd>
              {t.scopeText}
              <a href={LINUX_SURFACE}>linux-surface</a>
            </dd>
          </div>
        </dl>
      </section>

      <section aria-labelledby="hw-title" className="section">
        <div className="section-head">
          <h2 id="hw-title" className="section-title">
            {t.hardware}
          </h2>
          <Link href={route("docs/hardware-status.md")}>{t.hwMeasurements}</Link>
        </div>
        <p className="muted">
          {t.hwFrom[0]}
          <Link href={headingLink("README.md", /^hardware status$/i, lang)}>{t.hwFrom[1]}</Link>
          {t.hwFrom[2]}
        </p>
        <ul className="legend" aria-label={t.legend}>
          {VERDICT_ORDER.filter((k) => count(k) > 0).map((k) => (
            <li key={k}>
              <span className={`swatch v-${k}`} aria-hidden="true" />
              {VERDICT_LABEL[lang][k]} ({count(k)})
            </li>
          ))}
        </ul>
        <ul className="hw-grid">
          {hardware.map((h) => (
            <li key={h.name} className={`hw-item v-${h.kind}-edge`}>
              <span className={`swatch v-${h.kind}`} aria-hidden="true" />
              <span className="hw-name">{h.name}</span>
              <span className="hw-verdict">
                <span className="sr-only">{VERDICT_LABEL[lang][h.kind]}: </span>
                {h.verdict}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="tests-title" className="section">
        <div className="section-head">
          <h2 id="tests-title" className="section-title">
            {t.tests}
          </h2>
          <Link href={route("docs/test-results.md")}>{t.everyRun}</Link>
        </div>
        <p className="muted">
          {t.testsText(tests.total)[0]}
          <Link href={route("docs/test-plan.md")}>{t.testsText(tests.total)[1]}</Link>
          {t.testsText(tests.total)[2]}
          {tests.updated && t.testsUpdated(tests.updated)}
        </p>
        <ul className="legend" aria-label={t.legend}>
          {RESULT_ORDER.filter((k) => tests.totals[k] > 0).map((k) => (
            <li key={k}>
              <span className={`swatch r-${k}`} aria-hidden="true" />
              {RESULT_LABEL[lang][k]} ({tests.totals[k]})
            </li>
          ))}
        </ul>
        <div className="test-areas">
          {tests.areas.map((a) => (
            <div className="test-row" key={a.prefix}>
              <div className="test-row-head">
                <span className="test-name">
                  {a.title} <span className="test-prefix">{a.prefix}</span>
                </span>
                <span className="test-counts">
                  {RESULT_ORDER.filter((k) => a.counts[k] > 0)
                    .map((k) => (lang === "ko" ? `${RESULT_LABEL[lang][k]} ${a.counts[k]}` : `${a.counts[k]} ${RESULT_LABEL[lang][k]}`))
                    .join(" · ")}
                </span>
              </div>
              <div className="bar" aria-hidden="true">
                {RESULT_ORDER.filter((k) => a.counts[k] > 0).map((k) => (
                  <span key={k} className={`seg r-${k}`} style={{ flexGrow: a.counts[k] }} />
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      <section aria-labelledby="tree-title" className="section">
        <h2 id="tree-title" className="section-title">
          {t.tree}
        </h2>
        <ul className="tree">
          {cards.map((c) => {
            const inner = (
              <>
                <code>{c.name}</code>
                <span>{c.text}</span>
              </>
            );
            return (
              <li key={c.name}>
                {c.file ? <Link href={route(c.file)}>{inner}</Link> : <a href={githubUrl(c.dir!, true)}>{inner}</a>}
              </li>
            );
          })}
        </ul>
      </section>

      {research.length > 0 && (
        <section aria-labelledby="research-title" className="section">
          <h2 id="research-title" className="section-title">
            {t.research}
          </h2>
          <p className="muted">{t.researchText}</p>
          <div className="research">
            {(["gaps", "control"] as const).map((g) => {
              const list = research.filter((d) => d.group === g);
              if (list.length === 0) return null;
              return (
                <div key={g}>
                  <h3 className="research-title">
                    {g === "gaps" ? t.gapsTitle : t.controlTitle}
                  </h3>
                  <ul className="research-list">
                    {list.map((d) => (
                      <li key={d.file}>
                        <Link href={d.route} hrefLang={d.lang === lang ? undefined : d.lang}>
                          {d.navTitle}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        </section>
      )}

      <section aria-labelledby="take-part-title" className="section">
        <h2 id="take-part-title" className="section-title">
          {t.takePart}
        </h2>
        <p className="muted">
          {t.takePartText}
          {findDocByFile("CONTRIBUTING.md") && (
            <>
              <Link href={route("CONTRIBUTING.md")}>{t.contribute}</Link>
              {findDocByFile("SECURITY.md") && (
                <>
                  {" "}
                  · <Link href={route("SECURITY.md")}>{t.security}</Link>
                </>
              )}
              {" · "}
            </>
          )}
          <Link href={headingLink("README.md", /^licen[cs]es?$/i, lang)}>{t.licences}</Link>
        </p>
      </section>
    </main>
    </>
  );
}
