// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Joonhoe Kim
// The registry of Markdown files the site renders, and their routes.
//
// A document is a pair of files: `X.md` in English and `X.ko.md` in Korean. English is the site's
// default: the English file has the route below, the Korean file the same route under /ko/:
//
//   README.md                          -> /docs/                 (README.ko.md -> /ko/docs/)
//   docs/<path>.md                     -> /docs/<path>/          (every file, picked up automatically)
//   docs/<dir>/README.md               -> /docs/<dir>/
//   <dir>/README.md outside docs/      -> /docs/repo/<dir>/      (every one, picked up automatically)
//   <dir>/<NAME>.md outside docs/      -> /docs/repo/<dir>/<name>/
//   CONTRIBUTING.md, SECURITY.md, ...  -> /docs/repo/<name>/     (ROOT_PAGES below)
//
// The landing page is / in English and /ko/ in Korean (app/(en)/page.tsx, app/(ko)/ko/page.tsx).
// A document without its Korean file is rendered once, in English; the Korean navigation lists
// it with its language marked. scripts/check-export.mjs reports such a document, and a Korean
// file whose English file changed after it was translated (the source stamp, see
// scripts/translations.mjs).
//
// Which files exist is asked of git (tracked files and new files that are not ignored), so a
// local checkout never publishes what the repository does not hold. Navigation groups and
// their order are the tables below; a new file needs no change here unless its place matters.
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { REPO_ROOT } from "./config";
import { STRINGS, otherLang, type GroupId, type Lang } from "./lang";

export type DocGroup = GroupId;

export interface DocEntry {
  /** repository-relative POSIX path, e.g. "docs/hardware-status.ko.md" */
  file: string;
  /** language of the document's text, and of the frame of its page */
  lang: Lang;
  /** the pair's name: the path of its English file, e.g. "docs/hardware-status.md" */
  key: string;
  /** route segments under the language's /docs */
  slug: string[];
  /** site route without base path, always with a trailing slash */
  route: string;
  title: string;
  /** shorter label for the navigation, when the title is long */
  navTitle: string;
  group: DocGroup;
  /** pair name of the doc this one is shown indented under */
  parent?: string;
}

/** Files that are not rendered and not in the navigation; links to them go to GitHub. */
const HIDDEN = new Set<string>(["site/README.md"]);

/** Root-level pages besides README.md, in navigation order. */
const ROOT_PAGES = ["CHANGELOG.md", "CONTRIBUTING.md", "SECURITY.md", "TRADEMARKS.md"];

/** First route segment of every Korean page. */
const KO_PREFIX = "ko";

/** Group of a file under docs/: first matching rule; anything else lands in "more". */
const DOCS_GROUPS: [RegExp, DocGroup][] = [
  [/^docs\/(repository|releasing)\.md$/, "project"],
  [/^docs\/research\/gaps\//, "gaps"],
  [/^docs\/research\/control\//, "control"],
  [/^docs\/hardware-status\.md$/, "start"],
  [/^docs\/install(-[^/]+)?\.md$/, "install"],
  [/^docs\/(troubleshooting|nixos|helper|helper-[^/]+|digitizerd|digitizerd-internals)\.md$/, "guide"],
  [/^docs\/(hardware|hardware-[^/]+|test-[^/]+)\.md$/, "status"],
  [/^docs\/reference\//, "status"],
];

const GROUP_ORDER: DocGroup[] = ["start", "install", "guide", "status", "project", "source", "gaps", "control", "more"];

/** Pick one of these guides after preparing the device. */
export const DISTRIBUTION_GUIDES = [
  "docs/install-debian-ubuntu.md",
  "docs/install-arch.md",
  "docs/install-nixos.md",
  "docs/install-from-source.md",
];

/** Preferred order inside the groups; files not listed follow, sorted by path. */
const ORDER = [
  "README.md",
  "docs/hardware-status.md",
  "docs/install.md",
  "docs/install-prepare.md",
  ...DISTRIBUTION_GUIDES,
  "docs/install-reference.md",
  "docs/troubleshooting.md",
  "docs/helper.md",
  "docs/helper-reference.md",
  "docs/digitizerd.md",
  "docs/digitizerd-internals.md",
  "docs/nixos.md",
  "docs/test-results.md",
  "docs/test-plan.md",
  "docs/hardware.md",
  "docs/reference/README.md",
  "docs/repository.md",
  ...ROOT_PAGES,
  "docs/releasing.md",
  "docs/research/gaps/README.md",
  "docs/research/gaps/pen-touch.md",
  "docs/research/gaps/pen-vendor-exchange.md",
  "docs/research/gaps/pen-ble-trace.md",
  "docs/research/gaps/camera.md",
  "docs/research/gaps/audio.md",
  "docs/research/gaps/display-power.md",
  "docs/research/gaps/sam-platform.md",
  "docs/research/control/power-thermal.md",
  "docs/research/control/standby.md",
  "docs/research/control/display.md",
  "docs/research/control/battery-charging.md",
  "docs/research/control/input.md",
  "docs/research/control/typecover.md",
  "docs/research/control/camera.md",
  "kernel/README.md",
  "kernel/PROVENANCE.md",
  "userspace/platform/README.md",
  "helper/crates/sp9-digitizer/README.md",
  "userspace/pen/README.md",
  "userspace/iptsd/README.md",
  "userspace/libcamera/README.md",
  "tools/README.md",
];

/** Shown indented under another doc although the directory layout does not say so. */
const PARENTS: Record<string, string> = {
  "docs/digitizerd-internals.md": "docs/digitizerd.md",
  "docs/install-reference.md": "docs/install.md",
  "docs/reference/README.md": "docs/hardware.md",
  "docs/helper-reference.md": "docs/helper.md",
  "docs/install-prepare.md": "docs/install.md",
  ...Object.fromEntries(DISTRIBUTION_GUIDES.map((key) => [key, "docs/install.md"])),
};

/** Directories never searched for Markdown when git cannot be asked. */
const WALK_SKIP = new Set(["node_modules", "site", "target", "out", "external", "private", "hw", "LICENSES"]);

const KO_FILE = /\.ko\.md$/i;

export function langOf(file: string): Lang {
  return KO_FILE.test(file) ? "ko" : "en";
}

/** The English file's path of the pair a file belongs to. */
export function keyOf(file: string): string {
  return file.replace(KO_FILE, ".md");
}

/** The path of a pair's file in a language. */
export function fileOf(key: string, lang: Lang): string {
  return lang === "ko" ? key.replace(/\.md$/i, ".ko.md") : key;
}

function listMarkdown(): string[] {
  try {
    const out = execFileSync("git", ["ls-files", "-z", "--cached", "--others", "--exclude-standard", "--", "*.md"], {
      cwd: REPO_ROOT,
      encoding: "utf8",
      maxBuffer: 16 * 1024 * 1024,
      stdio: ["ignore", "pipe", "ignore"],
    });
    const files = out.split("\0").filter((f) => f && fs.existsSync(path.join(REPO_ROOT, f)));
    if (files.length) return files;
  } catch {
    /* not a git checkout: walk the tree */
  }
  const found: string[] = [];
  const walk = (dir: string, depth: number) => {
    if (depth > 8) return;
    for (const e of fs.readdirSync(path.join(REPO_ROOT, dir), { withFileTypes: true })) {
      if (e.name.startsWith(".") || WALK_SKIP.has(e.name) || e.name.startsWith("result")) continue;
      const rel = dir ? `${dir}/${e.name}` : e.name;
      if (e.isDirectory()) walk(rel, depth + 1);
      else if (e.name.toLowerCase().endsWith(".md")) found.push(rel);
    }
  };
  walk("", 0);
  return found;
}

function readTitle(file: string, fallback: string): string {
  const text = fs.readFileSync(path.join(REPO_ROOT, file), "utf8");
  const m = /^#[ \t]+(.+?)[ \t#]*$/m.exec(text);
  return m ? m[1].replace(/[`*_]/g, "").trim() : fallback;
}

/** A long "Subject: what the page says about it" title is shortened to its subject. */
function navTitle(key: string, lang: Lang, title: string): string {
  const named = STRINGS[lang].navTitles[key];
  if (named) return named;
  // a Korean title says as much in fewer characters
  const max = lang === "ko" ? 16 : 40;
  if (title.length <= max) return title;
  const head = new RegExp(`^(.{3,${max}}?)(?::\\s| — | - )`).exec(title);
  return head ? head[1] : title;
}

function routeOf(slug: string[], lang: Lang): string {
  const docs = lang === "ko" ? `/${KO_PREFIX}/docs/` : "/docs/";
  return slug.length ? `${docs}${slug.join("/")}/` : docs;
}

/** Route segments under /docs and the group of a pair's English file; null for a file that is not rendered. */
function place(key: string): { slug: string[]; group: DocGroup } | null {
  if (HIDDEN.has(key) || key.startsWith("site/") || key.startsWith(".")) return null;
  const dir = path.posix.dirname(key);
  const base = path.posix.basename(key, path.posix.extname(key));
  const tail = base.toLowerCase() === "readme" ? [] : [base.toLowerCase()];
  if (dir === ".") {
    if (key === "README.md") return { slug: [], group: "start" };
    return ROOT_PAGES.includes(key) ? { slug: ["repo", ...tail], group: "project" } : null;
  }
  if (key.startsWith("docs/")) {
    const sub = dir === "docs" ? [] : dir.slice("docs/".length).split("/");
    const slug = [...sub, ...tail];
    // docs/README.md would be "/docs/", which is the repository README; "repo" is the source tree's prefix
    if (slug.length === 0 || slug[0] === "repo") {
      throw new Error(`site: ${key} has no route of its own (/docs/ and /docs/repo/ are taken); rename it or hide it in site/lib/docs.ts`);
    }
    return { slug, group: DOCS_GROUPS.find(([re]) => re.test(key))?.[1] ?? "more" };
  }
  return { slug: ["repo", ...dir.split("/"), ...tail], group: "source" };
}

interface Registry {
  docs: DocEntry[];
  byFile: Map<string, DocEntry>;
  /** pair names in navigation order */
  keys: string[];
}

let cache: Registry | null = null;

function load(): Registry {
  if (cache && process.env.NODE_ENV === "production") return cache;
  const docs: DocEntry[] = [];
  for (const file of listMarkdown()) {
    const key = keyOf(file);
    const p = place(key);
    if (!p) continue;
    const lang = langOf(file);
    const dir = path.posix.dirname(key);
    const fallback = path.posix.basename(key) === "README.md" ? dir : path.posix.basename(key, ".md");
    const title = readTitle(file, fallback);
    docs.push({
      file,
      lang,
      key,
      slug: p.slug,
      route: routeOf(p.slug, lang),
      title,
      navTitle: navTitle(key, lang, title),
      group: p.group,
    });
  }
  if (!docs.some((e) => e.file === "README.md")) {
    throw new Error(`site: no README.md in ${REPO_ROOT} (REPO_ROOT must be the repository checkout)`);
  }
  for (const d of docs) {
    if (d.lang === "ko" && !docs.some((e) => e.file === d.key)) {
      throw new Error(`site: ${d.file} has no English file ${d.key}; English is the source of every document`);
    }
  }

  const routes = new Map<string, string>();
  for (const e of docs) {
    const other = routes.get(e.route);
    if (other) throw new Error(`site: ${other} and ${e.file} both map to ${e.route}`);
    routes.set(e.route, e.file);
  }

  // Indent a file under the README of its directory, or of the nearest directory above that has
  // one in the same group. The top README of a group is nobody's parent by this rule, except
  // where the group is its directory (the research groups). Decided on the English files.
  const english = docs.filter((d) => d.lang === "en");
  const byKey = new Map(english.map((e) => [e.key, e]));
  const parents = new Map<string, string>();
  for (const e of english) {
    if (PARENTS[e.key] && byKey.has(PARENTS[e.key])) {
      parents.set(e.key, PARENTS[e.key]);
      continue;
    }
    if (e.group === "project") continue;
    let dir = path.posix.dirname(e.key);
    if (path.posix.basename(e.key) === "README.md") dir = path.posix.dirname(dir);
    for (; dir !== "." && dir !== "docs" && dir !== "docs/research"; dir = path.posix.dirname(dir)) {
      const readme = byKey.get(`${dir}/README.md`);
      if (readme && readme.group === e.group && readme !== e) {
        parents.set(e.key, parents.get(readme.key) ?? readme.key);
        break;
      }
    }
  }
  for (const d of docs) d.parent = parents.get(d.key);

  const rank = (f: string) => {
    const i = ORDER.indexOf(f);
    return i === -1 ? ORDER.length : i;
  };
  // a child sorts right after its parent
  const sortKey = (e: DocEntry): [number, number, string, number, number, string] => {
    const top = e.parent ? byKey.get(e.parent)! : e;
    return [GROUP_ORDER.indexOf(e.group), rank(top.key), top.key, e.parent ? 1 : 0, rank(e.key), e.key];
  };
  english.sort((a, b) => {
    const ka = sortKey(a);
    const kb = sortKey(b);
    for (let i = 0; i < ka.length; i++) {
      if (ka[i] < kb[i]) return -1;
      if (ka[i] > kb[i]) return 1;
    }
    return 0;
  });

  cache = { docs, byFile: new Map(docs.map((d) => [d.file, d])), keys: english.map((e) => e.key) };
  return cache;
}

/** All rendered documents, both languages. Re-read on every call in development. */
export function getDocs(): DocEntry[] {
  return load().docs;
}

/**
 * The navigation of a language, in order: every pair once, as its document in `lang`, or in
 * English while the Korean file is missing.
 */
export function getNav(lang: Lang): DocEntry[] {
  const reg = load();
  return reg.keys.map((k) => reg.byFile.get(fileOf(k, lang)) ?? reg.byFile.get(k)!);
}

export function findDocBySlug(slug: string[], lang: Lang): DocEntry | undefined {
  const route = routeOf(slug, lang);
  return getDocs().find((d) => d.route === route);
}

export function findDocByFile(file: string): DocEntry | undefined {
  return load().byFile.get(file);
}

/** The same document in the other language, when it is there. */
export function counterpart(entry: DocEntry): DocEntry | undefined {
  return findDocByFile(fileOf(entry.key, otherLang(entry.lang)));
}

/** A Markdown file that is not rendered, whose pair has a document in the other language: that document. */
export function otherSideOf(file: string): DocEntry | undefined {
  if (!/\.md$/i.test(file) || findDocByFile(file)) return undefined;
  return findDocByFile(fileOf(keyOf(file), otherLang(langOf(file))));
}

/**
 * The document of a pair for a reader of `lang`: the one in that language, or else the English
 * one. The site's own pages link with this; the build stops when the pair is gone.
 */
export function docFor(key: string, lang: Lang): DocEntry {
  const d = findDocByFile(fileOf(key, lang)) ?? findDocByFile(key);
  if (!d) throw new Error(`site: ${key} is linked from the site's own pages but is not in the repository (moved or renamed?)`);
  return d;
}

/** The route of a pair for a reader of `lang`; the build stops when the file is gone. */
export function requireRoute(key: string, lang: Lang = "en"): string {
  return docFor(key, lang).route;
}

/** The landing page of a language. */
export function frontPage(lang: Lang): string {
  return lang === "ko" ? `/${KO_PREFIX}/` : "/";
}

/** The docs root of a language: the README's page. */
export function docsRoot(lang: Lang): string {
  return routeOf([], lang);
}

export function readDocSource(entry: DocEntry): string {
  return fs.readFileSync(path.join(REPO_ROOT, entry.file), "utf8");
}

// ---------------------------------------------------------------- translation stamps

/** The first line of a translation: `<!-- source-blob: <the first 12 hex digits of the English file's git blob id> -->`. */
export const STAMP = /^<!--\s*source-blob:\s*([0-9a-f]{7,40})\s*-->/;

/** The git blob id of a file's content, as `git hash-object` prints it. */
function blobId(content: Buffer): string {
  return createHash("sha1").update(`blob ${content.length}\0`).update(content).digest("hex");
}

/**
 * Whether a translation was made from an older version of its English file: its stamp names
 * another blob than the English file's, or it has no stamp. False for an English document.
 */
export function isStale(entry: DocEntry): boolean {
  if (entry.lang === "en") return false;
  const stamp = STAMP.exec(readDocSource(entry))?.[1];
  if (!stamp) return true;
  return !blobId(fs.readFileSync(path.join(REPO_ROOT, entry.key))).startsWith(stamp);
}

/** The documents before and after this one in the navigation of its language. */
export function neighbours(entry: DocEntry): { prev?: DocEntry; next?: DocEntry } {
  const docs = getNav(entry.lang);
  const i = docs.findIndex((d) => d.file === entry.file);
  return { prev: i > 0 ? docs[i - 1] : undefined, next: i >= 0 && i < docs.length - 1 ? docs[i + 1] : undefined };
}
