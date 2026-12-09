// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Joonhoe Kim
// The landing page's text in each language (components/Home.tsx). It follows README.md; when
// that changes, change both languages here.
import type { KernelFacts } from "./facts";
import type { Lang } from "./lang";

export interface HomeText {
  heroTitle: string;
  lead: [string, string];
  statusTitle: string;
  status: string;
  layers: {
    desktop: [string, string];
    helper: [string, string];
    touch: [string, string];
    patches: (n: number) => string;
    origins: (o: NonNullable<KernelFacts["origins"]>) => string;
    originsUnknown: string;
    series: (s: string) => string;
    seriesText: string;
    base: (b: string) => string;
    baseText: string;
  };
  stackCaption: string;
  readDocs: string;
  install: string;
  hardwareStatus: string;
  source: string;
  glance: string;
  kernel: string;
  kernelValue: (k: KernelFacts) => [string, string, string];
  hardware: string;
  /** the text before and after the number of working parts */
  hardwareValue: (total: number, caveat: number) => [string, string];
  tests: string;
  testsValue: (t: { total: number; pass: number; partial: number; fail: number; unverified: number }) => [string, string];
  scope: string;
  scopeText: string;
  hwMeasurements: string;
  hwFrom: [string, string, string];
  legend: string;
  everyRun: string;
  testsText: (total: number) => [string, string, string];
  testsUpdated: (date: string) => string;
  tree: string;
  cards: Record<string, string>;
  packagingCard: string;
  kernelCard: (k: KernelFacts) => string;
  research: string;
  researchText: string;
  gapsTitle: string;
  controlTitle: string;
  takePart: string;
  takePartText: string;
  contribute: string;
  security: string;
  licences: string;
}

export const HOME_TEXT: Record<Lang, HomeText> = {
  en: {
    heroTitle: "Linux on the Surface Pro 9 (Intel)",
    lead: [
      "Kernel patches, packages for Ubuntu, Debian and Arch Linux, a NixOS module, a device helper and a touch and pen daemon, on top of ",
      ".",
    ],
    statusTitle: "Status: maintenance.",
    status:
      "Kept working on the author's device; no schedule for new kernels. Contributions welcome. Keeping Windows installed is recommended: Surface firmware updates come through Windows Update.",
    layers: {
      desktop: [
        "Desktop integration",
        "Ubuntu, Debian and Arch packages · NixOS module · platform files and installer for other distributions",
      ],
      helper: ["Device helper", "sp9-helperd · sp9-ctl · settings app"],
      touch: ["Touch and pen", "sp9-digitizerd · pen tools · iptsd patches"],
      patches: (n) => `${n} kernel patches`,
      origins: (o) =>
        `${o.upstream} upstream backports · ${o.pending} from pending pull requests · ${o.local} written here`,
      originsUnknown: "backports, pending pull requests and patches written here; kernel/PROVENANCE.md lists each",
      series: (s) => `linux-surface ${s} patch series`,
      seriesText: "fetched at a pinned commit when the kernel is built, not copied",
      base: (b) => `Linux v${b}`,
      baseText: "stable",
    },
    stackCaption: "What is built, bottom to top. The highlighted layers are this repository.",
    readDocs: "Read the docs",
    install: "Install",
    hardwareStatus: "Hardware status",
    source: "Source on GitHub",
    glance: "At a glance",
    kernel: "Kernel",
    kernelValue: (k) => [`Linux `, ` + linux-surface ${k.series} + `, " patches"],
    hardware: "Hardware",
    hardwareValue: (total, caveat) => ["", ` of ${total} listed parts work${caveat > 0 ? `, ${caveat} of them with open items` : ""}`],
    tests: "Tests",
    testsValue: (t) => [
      " defined: ",
      `${t.pass} pass, ${t.partial} partial, ${t.fail} fail, ${t.unverified} unverified`,
    ],
    scope: "Scope",
    scopeText: "This SKU only. Not the Surface Pro 9 5G; other Surface devices belong to ",
    hwMeasurements: "Measurements for each part →",
    hwFrom: ["From the ", "README's status table", "."],
    legend: "Legend",
    everyRun: "Every run →",
    testsText: (total) => [`${total} tests in the `, "test plan", ", each at its last recorded run. Unverified means not tested yet, not a failure; most are manual tests."],
    testsUpdated: (date) => ` Results last changed ${date}.`,
    tree: "In the repository",
    kernelCard: (k) =>
      `${k.patches} patches on stable v${k.base} and the linux-surface ${k.series} series, the config fragment, and where each patch comes from.`,
    packagingCard:
      "Packages for Ubuntu, Debian and Arch Linux: the platform files, the helper, the touch and pen daemon, the kernel patches as DKMS modules for linux-surface's kernel, and a patched libcamera.",
    cards: {
      "flake.nix, nix/":
        "The NixOS module (hardware.surface-pro-9.*) and packages for the kernel, the helper, the touch and pen daemon, the pen tools and a patched libcamera.",
      "userspace/platform/":
        "Platform files for any distribution, with an installer: touch preset, speaker and microphone processing, sensor rule, initramfs and kernel command line.",
      "helper/":
        "sp9-helperd, sp9-ctl and the settings app: power limits per profile, smart charging, panel self refresh, Type Cover backlight, touch settings, Slim Pen 2 haptics and coupling, over D-Bus.",
      "helper/crates/sp9-digitizer/":
        "sp9-digitizerd: touch and pen processing for this device's digitizer, in Rust, from raw reports to input events.",
      "userspace/pen/": "Slim Pen 2 tools: connection and reconnection, speed feedback to the digitizer, haptics.",
      "userspace/iptsd/": "Pen patches for iptsd: position, tilt, contact, pressure and button decoding for this digitizer.",
      "userspace/libcamera/":
        "Patches for libcamera's simple pipeline and software ISP: exposure, gain limits, focus, tuning files for both sensors.",
      "tools/": "Collection and measurement tools for Linux and for Windows, where the baseline was read.",
    },
    research: "Research",
    researchText:
      "What Windows does with each part of the device, read from the running system, and what it takes to do the same on Linux. Statements carry their evidence: measured, observed, inferred or unverified.",
    gapsTitle: "Linux against the Windows baseline",
    controlTitle: "How Windows controls it",
    takePart: "Take part",
    takePartText: "A test from the plan run on another Surface Pro 9 is as useful as code. ",
    contribute: "How to contribute",
    security: "Security policy",
    licences: "Licences",
  },
  ko: {
    heroTitle: "Surface Pro 9(Intel)의 리눅스",
    lead: [
      "",
      " 위의 커널 패치, Ubuntu·Debian·Arch Linux 패키지, NixOS 모듈, 기기 도우미, 터치·펜 데몬.",
    ],
    statusTitle: "상태: 유지 관리.",
    status:
      "작성자의 기기에서 동작하도록 유지한다. 새 커널의 일정은 없다. 기여를 환영한다. 윈도우를 지우지 않고 두기를 권한다: Surface 펌웨어 업데이트는 Windows Update로 온다.",
    layers: {
      desktop: [
        "데스크톱 통합",
        "Ubuntu·Debian·Arch 패키지 · NixOS 모듈 · 다른 배포판을 위한 플랫폼 파일과 설치 스크립트",
      ],
      helper: ["기기 도우미", "sp9-helperd · sp9-ctl · 설정 앱"],
      touch: ["터치와 펜", "sp9-digitizerd · 펜 도구 · iptsd 패치"],
      patches: (n) => `커널 패치 ${n}개`,
      origins: (o) => `업스트림 백포트 ${o.upstream}개 · 검토 중인 풀 리퀘스트에서 ${o.pending}개 · 여기서 쓴 것 ${o.local}개`,
      originsUnknown: "백포트, 검토 중인 풀 리퀘스트, 여기서 쓴 패치. kernel/PROVENANCE.md가 하나하나 적는다",
      series: (s) => `linux-surface ${s} 패치 시리즈`,
      seriesText: "복사하지 않고, 커널을 빌드할 때 고정된 커밋에서 받아 온다",
      base: (b) => `Linux v${b}`,
      baseText: "stable",
    },
    stackCaption: "빌드되는 것, 아래에서 위로. 강조한 층이 이 저장소다.",
    readDocs: "문서 읽기",
    install: "설치",
    hardwareStatus: "하드웨어 상태",
    source: "GitHub의 소스",
    glance: "한눈에",
    kernel: "커널",
    kernelValue: (k) => [`Linux `, ` + linux-surface ${k.series} + 패치 `, "개"],
    hardware: "하드웨어",
    hardwareValue: (total, caveat) => [
      `목록의 ${total}개 중 `,
      `개가 동작한다${caveat > 0 ? `. 그중 ${caveat}개는 남은 항목이 있다` : ""}`,
    ],
    tests: "시험",
    testsValue: (t) => [
      "개 정의: ",
      `통과 ${t.pass}, 부분 ${t.partial}, 실패 ${t.fail}, 미확인 ${t.unverified}`,
    ],
    scope: "범위",
    scopeText: "이 SKU만. Surface Pro 9 5G는 아니다. 다른 Surface 기기는 다음 프로젝트의 몫이다: ",
    hwMeasurements: "부품별 측정 →",
    hwFrom: ["", "README의 상태 표", "에서 가져왔다."],
    legend: "범례",
    everyRun: "모든 회차 →",
    testsText: (total) => [
      "",
      "시험 계획",
      `의 시험 ${total}개, 각각 마지막으로 기록된 회차의 결과. 미확인은 실패가 아니라 아직 시험하지 않았다는 뜻이다. 대부분 수동 시험이다.`,
    ],
    testsUpdated: (date) => ` 결과가 마지막으로 바뀐 날: ${date}.`,
    tree: "저장소에 있는 것",
    kernelCard: (k) =>
      `stable v${k.base}와 linux-surface ${k.series} 시리즈 위의 패치 ${k.patches}개, 설정 조각, 각 패치의 출처.`,
    packagingCard:
      "Ubuntu·Debian·Arch Linux 패키지: 플랫폼 파일, 도우미, 터치·펜 데몬, linux-surface 커널용 DKMS 모듈로 만든 커널 패치, 패치한 libcamera.",
    cards: {
      "flake.nix, nix/":
        "NixOS 모듈(hardware.surface-pro-9.*)과 커널, 도우미, 터치·펜 데몬, 펜 도구, 패치한 libcamera의 패키지.",
      "userspace/platform/":
        "어느 배포판에나 쓰는 플랫폼 파일과 설치 스크립트: 터치 프리셋, 스피커·마이크 처리, 센서 규칙, initramfs와 커널 명령줄.",
      "helper/":
        "sp9-helperd, sp9-ctl, 설정 앱: 프로필별 전력 한도, 스마트 충전, PSR(panel self refresh), Type Cover 백라이트, 터치 설정, Slim Pen 2 햅틱과 결합. D-Bus로 동작한다.",
      "helper/crates/sp9-digitizer/":
        "sp9-digitizerd: 이 기기 디지타이저의 터치·펜 처리. Rust로 썼고, 원시 리포트에서 입력 이벤트까지 처리한다.",
      "userspace/pen/": "Slim Pen 2 도구: 연결과 재연결, 디지타이저로 보내는 속도 피드백, 햅틱.",
      "userspace/iptsd/": "iptsd의 펜 패치: 이 디지타이저의 위치, 기울기, 접촉, 압력, 버튼 해석.",
      "userspace/libcamera/":
        "libcamera의 simple 파이프라인과 소프트웨어 ISP 패치: 노출, 게인 한도, 초점, 두 센서의 튜닝 파일.",
      "tools/": "리눅스용 수집·측정 도구와, 기준을 읽은 윈도우용 도구.",
    },
    research: "조사",
    researchText:
      "윈도우가 기기의 각 부분을 어떻게 다루는지 실행 중인 시스템에서 읽은 것과, 리눅스에서 같은 일을 하는 데 필요한 것. 각 서술에는 근거가 붙는다: 측정, 관찰, 추정, 미확인.",
    gapsTitle: "윈도우 기준과 비교한 리눅스",
    controlTitle: "윈도우가 제어하는 방법",
    takePart: "참여하기",
    takePartText: "다른 Surface Pro 9에서 돌린 시험 계획의 시험 하나는 코드만큼 쓸모 있다. ",
    contribute: "기여하는 방법",
    security: "보안 정책",
    licences: "라이선스",
  },
};
