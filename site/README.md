# Project website

The website for this repository: a [Next.js](https://nextjs.org/) (App Router, TypeScript) site exported as static files
for GitHub Pages. The site code is MIT-licensed; the page text is CC BY-SA 4.0 like the Markdown it comes from (see
`NOTICE`).

**The Markdown in the repository is the only source.** Pages are rendered at build time; nothing is copied into `site/`.

A document is a pair of files, `X.md` in English and `X.ko.md` in Korean, its translation. English is the site's
default and the source of every document: the English file has the route below, and the Korean file has the same route
under `/ko/`.

| Source | English | Korean |
|---|---|---|
| `README.md`, `README.ko.md` | `/docs/` (overview) | `/ko/docs/` |
| `docs/<path>.md` and `.ko.md`, every file, picked up automatically | `/docs/<path>/` | `/ko/docs/<path>/` |
| `<dir>/README.md` and `<dir>/<NAME>.md` outside `docs/`, and their `.ko.md` | `/docs/repo/<dir>/`, `/docs/repo/<dir>/<name>/` | `/ko/docs/repo/...` |
| `CHANGELOG.md`, `CONTRIBUTING.md`, `SECURITY.md`, `TRADEMARKS.md`, and their `.ko.md` | `/docs/repo/<name>/` | `/ko/docs/repo/<name>/` |
| README hardware table, `docs/test-plan.md`, `docs/test-results.md`, `kernel/PROVENANCE.md`, `kernel/patches/` | facts on the landing page `/` | facts on the landing page `/ko/` |

The landing page is written in [`components/Home.tsx`](components/Home.tsx), its text in both languages in
[`lib/home-text.ts`](lib/home-text.ts); its text follows `README.md`, so when that changes, change both languages
there. The Korean landing page reads the hardware names and verdict words from the same table of `README.ko.md` and the
test area names from `docs/test-plan.ko.md`, row by row; the numbers always come from the English files.

Which files exist is asked of git (tracked files and new files that are not ignored). [`lib/docs.ts`](lib/docs.ts) holds
the navigation groups, page order and hidden files. The sidebar expands the introductory, installation and
device guides plus the current page's group. Add distribution guides to `DISTRIBUTION_GUIDES` there so each one
returns to the shared installation checklist instead of sending readers to a different distribution.

Relative links between rendered files become site routes
(anchors kept, GitHub-style heading ids): a link to `X.md` goes to the English route, a link to `X.ko.md` to the route
under `/ko/`; links to any other repository file go to its GitHub page. Images that
Markdown references by relative path are copied to `public/_repo/` by `scripts/copy-doc-assets.mjs` before each build.
`scripts/third-party-licenses.mjs` writes `public/third-party-licenses.txt` (the license files of the site's
production dependencies, linked from the footer) before each build.

The landing page readers in [`lib/facts.ts`](lib/facts.ts) stop the build with a message naming the file and the row
when a table they read changes shape (a new verdict word, a test result for an ID the plan does not define, a
missing column). Adapt the reader or the document; a page with wrong numbers is not published.

## Languages

- A page says its language: `lang="ko"` under `/ko/`, `lang="en"` elsewhere. Each language has a root layout of its
  own (`app/(en)/`, `app/(ko)/ko/`); the page for an address that is not there is `app/global-not-found.tsx`.
- The site's own frame (header, footer, navigation, buttons) is in the language of the page. Its words are in
  [`lib/lang.ts`](lib/lang.ts).
- The switch in the header goes to the same page in the other language. With a heading's anchor in the address it goes
  to the heading at the same place there: the headings of a pair correspond one to one, in the same order. From a
  document that has no Korean file yet it goes to the Korean landing page.
- A document without its Korean file is rendered in English only. The Korean navigation lists it, marked "English",
  and its page says so. `check` warns, naming it.
- The headings, tables, lists and code blocks of a translation correspond to those of its English file; links in it
  point at the `.ko.md` files, and fragments at the Korean headings.

### Keeping translations in step

The first line of a translation records which version of the English file it was made from, the start of that file's
git blob id (what `git hash-object X.md` prints):

```md
<!-- source-blob: 1a2b3c4d5e6f -->
```

When the English file changes, the translation is behind. The page then says so above its text, with a link to the
English, and `check` lists it (a warning, not a failure: an English change need not wait for its translation).
[`scripts/translations.mjs`](scripts/translations.mjs) does the bookkeeping:

```sh
cd site
node scripts/translations.mjs                          # list the translations that are behind
node scripts/translations.mjs relink docs/x.ko.md      # point links copied from the English at the Korean files and headings
node scripts/translations.mjs stamp docs/x.ko.md       # after bringing the translation up to date
```

## Develop

Node.js 20.9 or newer (the workflow uses the current LTS).

```sh
cd site
corepack enable    # once: provides the pnpm version pinned in package.json
pnpm install
pnpm run dev        # http://localhost:3000; edits to the Markdown show on reload
pnpm run typecheck
```

## Build and check

```sh
PAGES_BASE_PATH=/surface-pro-9-linux pnpm run build    # static site in site/out/
PAGES_BASE_PATH=/surface-pro-9-linux pnpm run check    # every document has a page; links, anchors, images resolve
```

`check` also verifies that links to repository files on GitHub name paths that exist, that every page says its
language, and that every document has its Korean translation with as many headings, and lists the translations that
are behind their English file. Other build-time variables:
`REPO_URL` (default `https://github.com/joonhoekim/surface-pro-9-linux`) and `REPO_BRANCH` (default `main`) for links
to files, `REPO_ROOT` (default: the parent of `site/`).

## Deploy

[`.github/workflows/pages.yml`](../.github/workflows/pages.yml) builds and checks `site/` on every push to `main` and on
pull requests that touch the documentation or the site, and publishes `site/out` with the official Pages actions
(`configure-pages` supplies the base path) from `main` or by hand (Actions, "Website", Run workflow). It needs
Settings, Pages, Source: **GitHub Actions**; until Pages is enabled the workflow only builds and checks the site.
