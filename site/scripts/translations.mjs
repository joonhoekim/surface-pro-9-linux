// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Joonhoe Kim
// The Korean translations (`X.ko.md` beside `X.md`) and the English files they were made from.
//
// The first line of a translation is its source stamp, the start of the git blob id of the
// English file it was translated from (what `git hash-object X.md` prints):
//
//   <!-- source-blob: 1a2b3c4d5e6f -->
//
// When the English file changes, its blob id changes, and the translation is stale until it is
// brought up to date and stamped again. scripts/check-export.mjs lists the stale ones, and their
// pages say so.
//
//   node scripts/translations.mjs [status]        list translations that are stale or have no stamp
//   node scripts/translations.mjs stamp FILE...   stamp X.ko.md (or X.md) with its English file's blob id
//   node scripts/translations.mjs relink FILE...  in X.ko.md, point links to X.md files that have a
//                                                 Korean file at that file, and their #fragments at
//                                                 the heading in the same place there
//
// FILE is relative to the repository root. REPO_ROOT as for the build.
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const site = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const repo = process.env.REPO_ROOT ? path.resolve(process.env.REPO_ROOT) : path.resolve(site, "..");

export const STAMP = /^<!--\s*source-blob:\s*([0-9a-f]{7,40})\s*-->/;
const STAMP_LEN = 12;
const KO_FILE = /\.ko\.md$/i;

export const englishOf = (file) => file.replace(KO_FILE, ".md");
export const koreanOf = (file) => file.replace(KO_FILE, ".md").replace(/\.md$/i, ".ko.md");

/** The git blob id of a file's content, as `git hash-object` prints it. */
export function blobId(file) {
  const content = fs.readFileSync(path.join(repo, file));
  return createHash("sha1").update(`blob ${content.length}\0`).update(content).digest("hex");
}

/** "stale", "unstamped" or "current" for a translation (repository-relative path of X.ko.md). */
export function translationState(koFile) {
  const stamp = STAMP.exec(fs.readFileSync(path.join(repo, koFile), "utf8"))?.[1];
  if (!stamp) return "unstamped";
  return blobId(englishOf(koFile)).startsWith(stamp) ? "current" : "stale";
}

function koreanFiles() {
  const out = execFileSync("git", ["ls-files", "-z", "--cached", "--others", "--exclude-standard", "--", "*.ko.md"], {
    cwd: repo,
    encoding: "utf8",
  });
  return out.split("\0").filter((f) => f && fs.existsSync(path.join(repo, f)));
}

function stamp(file) {
  const ko = koreanOf(file);
  const en = englishOf(file);
  if (!fs.existsSync(path.join(repo, ko))) throw new Error(`${ko}: no such file`);
  if (!fs.existsSync(path.join(repo, en))) throw new Error(`${en}: no such file`);
  const text = fs.readFileSync(path.join(repo, ko), "utf8");
  const line = `<!-- source-blob: ${blobId(en).slice(0, STAMP_LEN)} -->`;
  const next = STAMP.test(text) ? text.replace(STAMP, line) : `${line}\n${text}`;
  fs.writeFileSync(path.join(repo, ko), next);
  console.log(`${ko}: ${line}`);
}

// ---------------------------------------------------------------- relink

/** Heading ids of a Markdown file, the leading title left out, as the site computes them (GitHub slugs). */
async function headingIds(file) {
  const [{ unified }, { default: remarkParse }, { default: remarkGfm }, { visit }, { toString }, { default: Slugger }] =
    await Promise.all([
      import("unified"),
      import("remark-parse"),
      import("remark-gfm"),
      import("unist-util-visit"),
      import("mdast-util-to-string"),
      import("github-slugger"),
    ]);
  const tree = unified().use(remarkParse).use(remarkGfm).parse(fs.readFileSync(path.join(repo, file), "utf8"));
  const first = tree.children.findIndex((n) => n.type !== "html" && n.type !== "yaml");
  const slugger = new Slugger();
  const ids = [];
  visit(tree, "heading", (h, index, parent) => {
    if (parent === tree && index === first && h.depth === 1) return;
    ids.push(slugger.slug(toString(h).trim()));
  });
  return ids;
}

const idCache = new Map();
async function ids(file) {
  if (!idCache.has(file)) idCache.set(file, await headingIds(file));
  return idCache.get(file);
}

/** The fragment of the Korean file for a fragment of the English one, by heading position; null when there is none. */
async function mapFragment(en, ko, frag) {
  let id;
  try {
    id = decodeURIComponent(frag);
  } catch {
    id = frag;
  }
  const [a, b] = [await ids(en), await ids(ko)];
  const i = a.indexOf(id);
  if (i < 0 || a.length !== b.length) return null;
  return b[i];
}

async function relink(file) {
  const ko = koreanOf(file);
  const en = englishOf(file);
  const dir = path.posix.dirname(ko);
  const lines = fs.readFileSync(path.join(repo, ko), "utf8").split("\n");
  let fence = null;
  let changed = 0;
  const problems = [];

  const rewrite = async (target) => {
    const m = /^([^#?]*)(\?[^#]*)?(#.*)?$/.exec(target);
    if (!m || /^[a-z][a-z0-9+.-]*:|^\/\//i.test(target)) return target;
    const [, p, query = "", hash = ""] = m;
    let file = en;
    let kofile = ko;
    let out = p;
    if (p) {
      if (!/\.md$/i.test(p) || KO_FILE.test(p)) return target;
      const resolved = path.posix.normalize(p.startsWith("/") ? p.slice(1) : path.posix.join(dir, p));
      const candidate = koreanOf(resolved);
      if (!fs.existsSync(path.join(repo, candidate))) return target;
      file = resolved;
      kofile = candidate;
      out = p.replace(/\.md$/i, ".ko.md");
    }
    let frag = hash;
    if (hash.length > 1) {
      const mapped = await mapFragment(file, kofile, hash.slice(1));
      if (mapped === null) {
        if (!(await ids(kofile)).includes(hash.slice(1))) problems.push(`${target}: no heading for ${hash} in ${kofile}`);
      } else frag = `#${mapped}`;
    }
    return out + query + frag;
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const f = /^\s*(```+|~~~+)/.exec(line);
    if (fence) {
      if (f && f[1][0] === fence[0] && f[1].length >= fence.length) fence = null;
      continue;
    }
    if (f) {
      fence = f[1];
      continue;
    }
    // inline code is left alone: split the line into code spans and the rest
    const parts = line.split(/(`+[^`]*`+)/);
    for (let j = 0; j < parts.length; j++) {
      if (parts[j].startsWith("`")) continue;
      let s = parts[j];
      const subs = [];
      for (const re of [/(\]\(\s*<?)([^)\s>]+)/g, /^(\s*\[[^\]^]+\]:\s*<?)(\S+?)(?=>?(?:\s|$))/g, /(\bhref=")([^"]+)/g]) {
        for (const mm of s.matchAll(re)) subs.push({ at: mm.index + mm[1].length, from: mm[2] });
      }
      subs.sort((x, y) => y.at - x.at);
      for (const { at, from } of subs) {
        const to = await rewrite(from);
        if (to !== from) {
          s = s.slice(0, at) + to + s.slice(at + from.length);
          changed++;
        }
      }
      parts[j] = s;
    }
    lines[i] = parts.join("");
  }
  fs.writeFileSync(path.join(repo, ko), lines.join("\n"));
  console.log(`${ko}: ${changed} link(s) changed`);
  for (const p of problems) console.log(`  ${p}`);
}

// ---------------------------------------------------------------- command line

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [cmd = "status", ...files] = process.argv.slice(2);
  if (cmd === "status") {
    let n = 0;
    for (const ko of koreanFiles()) {
      const state = translationState(ko);
      if (state !== "current") {
        console.log(`${state}\t${ko}\t(English: ${englishOf(ko)})`);
        n++;
      }
    }
    console.log(n ? `translations: ${n} not up to date` : "translations: all up to date");
  } else if (cmd === "stamp" && files.length) {
    for (const f of files) stamp(f);
  } else if (cmd === "relink" && files.length) {
    for (const f of files) await relink(f);
  } else {
    console.error("usage: translations.mjs [status] | stamp FILE... | relink FILE...");
    process.exit(2);
  }
}
