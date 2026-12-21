// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Joonhoe Kim
// The two languages of the site, and the words of the site's own frame (header, footer,
// navigation, buttons) in each. A page's frame is in the language of its document. Nothing
// here reads the file system, so client components import it too. The landing page's text is
// in lib/home-text.ts.

export type Lang = "en" | "ko";

export const LANGS: Lang[] = ["en", "ko"];

export function otherLang(lang: Lang): Lang {
  return lang === "en" ? "ko" : "en";
}

/** A language's own name, as the switch to it and the mark on a document in it show it. */
export const LANG_NAME: Record<Lang, string> = { en: "English", ko: "한국어" };

/** A language's name inside a sentence of the other language. */
export const LANG_NAME_IN: Record<Lang, Record<Lang, string>> = {
  en: { en: "English", ko: "Korean" },
  ko: { en: "영어", ko: "한국어" },
};

/** Column names of the README's hardware table in README.ko.md (lib/facts.ts reads it for the Korean landing page). */
export const KO_HARDWARE_COLUMNS = ["하드웨어", "판정"];

export type GroupId = "start" | "install" | "guide" | "status" | "project" | "source" | "gaps" | "control" | "more";

export interface Strings {
  tagline: string;
  description: string;
  skip: string;
  mainNav: string;
  docs: string;
  install: string;
  hardware: string;
  research: string;
  /** label of the link to the same page in this language, read by a screen reader */
  switchTo: string;
  overview: string;
  documentation: string;
  documentationMenu: string;
  documentationPages: string;
  onThisPage: string;
  onThisPageInline: string;
  pageLayout: string;
  pages: string;
  show: (panel: string) => string;
  hide: (panel: string) => string;
  pager: string;
  chooseDistribution: string;
  checkInstallation: string;
  previous: string;
  next: string;
  viewSource: string;
  footnotes: string;
  note: (n: string) => string;
  permalink: (heading: string) => string;
  table: string;
  /** shown, in this language, on a document that has no page in this language yet */
  onlyForNow: (language: string) => string;
  /** shown on a translation whose English document changed after it was translated */
  stale: string;
  staleLink: string;
  theme: { system: string; light: string; dark: string };
  themeTitle: (current: string) => string;
  themeLabel: (current: string, next: string) => string;
  groups: Record<GroupId, string>;
  /**
   * The footer's paragraphs. {name} marks a link or code the footer puts there: {cc}, {helper},
   * {license}, {notice}, {github}, {thirdParty} (its text is `thirdParty`), and {names} (the link to
   * the name policy, its text `namePolicy`), which only `namesTail` holds.
   */
  footer: { licence: string; thirdParty: string; independent: string; namesTail: string; noNames: string; namePolicy: string };
  /** navigation labels for documents whose title says too little, by the pair's name */
  navTitles: Record<string, string>;
  verdicts: Record<"works" | "caveat" | "partial" | "unverified" | "broken", string>;
  results: Record<"pass" | "partial" | "fail" | "unverified" | "norecord", string>;
}

export const STRINGS: Record<Lang, Strings> = {
  en: {
    tagline: "Linux on the Surface Pro 9 (Intel)",
    description:
      "Linux on the Microsoft Surface Pro 9 with an Intel CPU: kernel patches on top of linux-surface, packages for " +
      "Ubuntu, Debian and Arch Linux, a NixOS module, " +
      "platform files, a device helper, a touch and pen daemon, research notes and test results.",
    skip: "Skip to content",
    mainNav: "Main",
    docs: "Docs",
    install: "Install",
    hardware: "Hardware",
    research: "Research",
    switchTo: "This page in English",
    overview: "Overview",
    documentation: "Documentation",
    documentationMenu: "Documentation (menu)",
    documentationPages: "Documentation pages",
    onThisPage: "On this page",
    onThisPageInline: "On this page (inline)",
    pageLayout: "Page layout",
    pages: "Pages",
    show: (panel) => `Show ${panel.toLowerCase()}`,
    hide: (panel) => `Hide ${panel.toLowerCase()}`,
    pager: "Previous and next page",
    chooseDistribution: "Choose a distribution",
    checkInstallation: "Check the installation",
    previous: "Previous",
    next: "Next",
    viewSource: "View this page's Markdown on GitHub",
    footnotes: "Notes",
    note: (n) => `Note ${n}`,
    permalink: (heading) => `Permalink to “${heading}”`,
    table: "Table (scrolls sideways)",
    onlyForNow: (language) => `This document is in ${language} only for now.`,
    stale: "The English document changed after this translation was made.",
    staleLink: "Read the English",
    theme: { system: "System", light: "Light", dark: "Dark" },
    themeTitle: (current) => `Theme: ${current}`,
    themeLabel: (current, next) => `Color theme: ${current}. Switch to ${next}.`,
    groups: {
      start: "Start here",
      install: "Install Linux",
      guide: "Using the device",
      status: "Tests and hardware data",
      project: "Project and contributions",
      gaps: "Linux vs Windows",
      control: "Windows device controls",
      more: "More documentation",
      source: "Source code",
    },
    footer: {
      licence:
        "Documentation text is {cc}; code and commands quoted in it may also be used under MIT. Code is licensed per " +
        "file: kernel patches GPL-2.0-only, the device helper and the touch and pen daemon ({helper}) " +
        "GPL-3.0-or-later, the rest MIT unless a file says otherwise; see {license} and {notice}. Source on {github}. " +
        "This site is built with open-source packages: {thirdParty}.",
      thirdParty: "third-party licenses",
      independent:
        "An independent project, not affiliated with, sponsored by or endorsed by Microsoft, Intel, Realtek or the " +
        "linux-surface project. Product names are trademarks of their owners and are used only to identify the " +
        "hardware and software this work is for",
      namesTail: "; see the {names}.",
      noNames: ".",
      namePolicy: "name policy",
    },
    navTitles: {
      "docs/install.md": "Installation guide",
      "docs/install-from-source.md": "Build from source",
      "docs/helper.md": "Device settings",
      "docs/helper-reference.md": "Commands and D-Bus API",
      "docs/digitizerd.md": "Touch and pen",
      "docs/digitizerd-internals.md": "Implementation and tests",
      "docs/research/gaps/pen-vendor-exchange.md": "Slim Pen 2: haptics, coupling, reconnection",
      "docs/nixos.md": "NixOS module",
    },
    verdicts: {
      works: "works",
      caveat: "works, with open items",
      partial: "partial",
      unverified: "unverified",
      broken: "does not work",
    },
    results: { pass: "pass", partial: "partial", fail: "fail", unverified: "unverified", norecord: "no record" },
  },
  ko: {
    tagline: "Surface Pro 9(Intel)의 리눅스",
    description:
      "Intel CPU의 Microsoft Surface Pro 9에서 도는 리눅스: linux-surface 위의 커널 패치, Ubuntu·Debian·Arch Linux " +
      "패키지, NixOS 모듈, 플랫폼 파일, 기기 도우미, 터치·펜 데몬, 조사 기록과 시험 결과.",
    skip: "본문으로 건너뛰기",
    mainNav: "주 메뉴",
    docs: "문서",
    install: "설치",
    hardware: "하드웨어",
    research: "조사",
    switchTo: "이 페이지를 한국어로",
    overview: "개요",
    documentation: "문서",
    documentationMenu: "문서(메뉴)",
    documentationPages: "문서 목록",
    onThisPage: "이 페이지에서",
    onThisPageInline: "이 페이지에서(본문 안)",
    pageLayout: "페이지 배치",
    pages: "목록",
    show: (panel) => `${panel} 보이기`,
    hide: (panel) => `${panel} 숨기기`,
    pager: "이전 페이지와 다음 페이지",
    chooseDistribution: "배포판 선택",
    checkInstallation: "설치 점검",
    previous: "이전",
    next: "다음",
    viewSource: "이 페이지의 Markdown을 GitHub에서 보기",
    footnotes: "주",
    note: (n) => `주 ${n}`,
    permalink: (heading) => `“${heading}”의 링크`,
    table: "표(옆으로 스크롤된다)",
    onlyForNow: (language) => `이 문서는 아직 ${language}로만 있다.`,
    stale: "이 번역을 만든 뒤 영어 문서가 바뀌었다.",
    staleLink: "영어로 읽기",
    theme: { system: "시스템", light: "밝게", dark: "어둡게" },
    themeTitle: (current) => `테마: ${current}`,
    themeLabel: (current, next) => `색 테마: ${current}. 누르면 ${next}.`,
    groups: {
      start: "시작하기",
      install: "리눅스 설치",
      guide: "기기 사용과 설정",
      status: "시험과 하드웨어 자료",
      project: "프로젝트와 기여",
      gaps: "리눅스와 윈도우 비교",
      control: "윈도우의 기기 제어 방식",
      more: "그 밖의 문서",
      source: "소스 코드",
    },
    footer: {
      licence:
        "문서 글은 {cc}이다. 문서에 인용된 코드와 명령은 MIT로도 쓸 수 있다. 코드의 라이선스는 파일마다 정해진다: 커널 " +
        "패치는 GPL-2.0-only, 기기 도우미와 터치·펜 데몬({helper})은 GPL-3.0-or-later, 나머지는 파일에 달리 적혀 있지 " +
        "않으면 MIT다. {license}와 {notice}를 본다. 소스는 {github}에 있다. 이 사이트는 오픈 소스 패키지로 만든다: " +
        "{thirdParty}.",
      thirdParty: "서드파티 라이선스",
      independent:
        "독립 프로젝트이며 Microsoft, Intel, Realtek, linux-surface 프로젝트와 관계가 없고 그들의 후원이나 보증을 받지 " +
        "않는다. 제품 이름은 각 소유자의 상표이며, 이 작업이 대상으로 하는 하드웨어와 소프트웨어를 가리키는 데만 쓴다",
      namesTail: ". {names}을 본다.",
      noNames: ".",
      namePolicy: "이름 사용 방침",
    },
    navTitles: {
      "docs/install.md": "설치 안내",
      "docs/install-from-source.md": "소스에서 빌드",
      "docs/helper.md": "기기 설정",
      "docs/helper-reference.md": "명령어와 D-Bus API",
      "docs/digitizerd.md": "터치와 펜",
      "docs/digitizerd-internals.md": "구현과 시험 기록",
      "docs/research/gaps/pen-vendor-exchange.md": "Slim Pen 2: 햅틱, 결합, 재연결",
      "docs/nixos.md": "NixOS 모듈",
    },
    verdicts: {
      works: "동작",
      caveat: "동작, 남은 항목 있음",
      partial: "부분 동작",
      unverified: "미확인",
      broken: "동작하지 않음",
    },
    results: { pass: "통과", partial: "부분", fail: "실패", unverified: "미확인", norecord: "기록 없음" },
  },
};
