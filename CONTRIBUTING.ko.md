<!-- source-blob: f0f58d6856a7 -->
# 기여

기여를 환영한다. 새 커널을 따라가는 일정이 없으므로, DKMS 오버레이를 새 linux-surface 릴리스로 옮기거나 새 릴리스에서
시험하는 일이 프로젝트를 앞으로 나아가게 한다.

| 무엇 | 어디에 |
|---|---|
| Intel CPU를 쓰는 Surface Pro 9(SKU `Surface_Pro_9_2038`)에서 재현할 수 있는 문제 | 이슈 |
| 자신의 기기에서 실행한 [docs/test-plan.md](docs/test-plan.ko.md)의 시험 | "Test result" 이슈 양식([docs/test-results.md](docs/test-results.ko.md)의 열: ID, 결과, 근거, 커널, 설정, 값) |
| 더 넓은 "내 기기에서 무엇이 되는가" 보고 | [Device reports](https://github.com/joonhoekim/surface-pro-9-linux/discussions/categories/device-reports) |
| 질문과 아이디어 | [Discussions](https://github.com/joonhoekim/surface-pro-9-linux/discussions) |
| 다른 Surface 모델, linux-surface 자체의 패치와 패키지 | [linux-surface](https://github.com/linux-surface/linux-surface) |

여기의 모든 결과는 기기 한 대에서 나왔으므로, 다른 기기에서 실행한 시험은 코드만큼 쓸모가 있다. 어느 커밋을 실행했는지,
무엇을 측정했거나 보았는지 적는다.

무엇이든 올리기 전에 시리얼 번호, MAC 주소와 블루투스 주소, 디스크 UUID, 네트워크 이름, 호스트 이름과 사용자 이름을
지운다. 설치 뒤 확인(`tools/linux/post-install-check.sh`)은 주소, UUID, 시리얼 줄을 패턴으로 가린다; 그래도 출력을 직접
훑어본다.

## 풀 리퀘스트

- 풀 리퀘스트 하나에 변경 하나; 무엇을 위한 것인지, 기기에서 어떻게 시험했는지 또는 시험하지 않았는지 적는다.
- **"동작"에는 근거가 필요하다.** 문서는 측정(로그, 수치, 카운터)이나 관찰(기기에서 보거나 듣거나 느낌)이 있은 뒤에만 부품이
  동작한다고 적는다. probe된 드라이버나 존재하는 장치 노드는 근거가 아니다. 기존 문서처럼 진술에 측정, 관찰, 추정, 미확인을
  표시한다.
- **커널 패치**는 [kernel/PROVENANCE.md](kernel/PROVENANCE.ko.md)의 base 위에서 만든 `git format-patch` 출력으로
  `kernel/patches/`에 넣고, 그 파일에 행(출처, 상태, 근거)을 하나 더한다. 다른 사람에게서 가져온 패치는 `From:`과 모든
  `Signed-off-by:`를 유지한다. 업스트림 리눅스에 보낼 패치는 커널의
  [submitting-patches](https://docs.kernel.org/process/submitting-patches.html) 규칙을 따른다; linux-surface에 속하는
  수정은 그쪽에 보내는 편이 낫다.
- **펌웨어나 윈도우 드라이버에서 가져온 것은 넣지 않는다.** 펌웨어 파일, 드라이버 바이너리, 거기서 복사한 텍스트는 안 된다.
  실행 중인 윈도우 시스템에서 읽은 사실(레지스트리 값, 장치 속성, 측정한 동작)은 자신의 말로 적으면 괜찮다.
- **기기 고유 데이터는 넣지 않는다**: 시리얼, 주소, UUID, ACPI `MSDM` 테이블(윈도우 제품 키를 담고 있다). 모든 기기에서 같은
  모델 단위 데이터는 괜찮다.
- 푸시하기 전에 실행한다: `nix run nixpkgs#reuse -- lint`(모든 파일에 라이선스가 있는지), `tools/public-scan.sh`(홈 경로,
  주소, 그 밖의 개인 데이터가 없는지), 도우미의 경우 `helper/`에서 `cargo test`. 웹사이트(`site/`)는 CI가 빌드하고
  확인한다; 로컬에서 빌드하는 방법은 [site/README.md](site/README.md)에 있다.
- **패키지**(`packaging/`): 패키지 소스를 건드리는 풀 리퀘스트에 대해 CI가 배포판 컨테이너에서 모든 패키지를 빌드하고 설치
  시험한다. 같은 것을 로컬에서 돌리려면 [packaging/README.md](packaging/README.ko.md)를 본다(`packaging/docker.sh`). 새로
  설치되는 파일은 Debian과 Arch 패키지가 함께 쓰는 [`packaging/stage.sh`](packaging/stage.sh)에 넣는다.

## 기여의 라이선스(inbound = outbound)

기여는 그 기여가 바꾸는 파일의 라이선스를 따르며, 그 라이선스는 파일의 SPDX 헤더(헤더가 없는 파일은
[REUSE.toml](REUSE.toml))가 정한다; 개요는 [LICENSE](LICENSE)와 [NOTICE](NOTICE)에 있다. 새 파일은
그 파일이 속한 구성 요소의 라이선스를 따르며 SPDX 헤더로 시작한다:

| 경로 | 라이선스 |
|---|---|
| `kernel/patches/`, `kernel/config/` | 리눅스 커널과 같은 GPL-2.0-only |
| `helper/`(기기 도우미, 터치·펜 데몬, 설정 앱) | GPL-3.0-or-later |
| `userspace/`, `tools/`, `nix/`, `packaging/`, `site/`, `flake.nix` | MIT. 다만 다른 프로젝트에 대한 패치(`userspace/iptsd/`, `userspace/libcamera/`)는 REUSE.toml이 기록한 대로 그 프로젝트의 라이선스를 따른다 |
| 문서(`*.md`, `docs/`) | CC-BY-SA-4.0; 문서에 인용된 코드와 명령은 MIT로도 쓸 수 있다 |

헤더는 파일의 주석 문법으로 쓴 두 줄이다:

    SPDX-License-Identifier: MIT
    Copyright (C) 2026 Your Name

기여자 라이선스 계약(CLA)은 없다.

## Developer Certificate of Origin

이슈, 토론, 시험 보고에는 이것이 필요 없다; 커밋에만 해당한다.

여기의 커널 패치 일부는 업스트림 리눅스 커널에도 가므로, 이 저장소는 sign-off 규칙을 커널의
[submitting-patches](https://docs.kernel.org/process/submitting-patches.html#sign-your-work-the-developer-s-certificate-of-origin)에서
가져온다. 풀 리퀘스트의 모든 커밋에 커밋 작성자와 같은 이름과 이메일로 `Signed-off-by:` 줄을 더한다.
이 줄은 [Developer Certificate of Origin 1.1](https://developercertificate.org/)에 적힌 대로 그 변경을 파일의 라이선스로
기여할 수 있다는 진술이다:

    Signed-off-by: Your Name <you@example.org>

GitHub 프로필의 이름처럼 사람들이 아는 이름을 쓴다; 법적 이름일 필요는 없다.
`git commit -s`가 이 줄을 더한다.

풀 리퀘스트의 DCO 확인이 실패해도 새 풀 리퀘스트를 열 필요는 없다. 이미 만든 커밋에 줄을 더하고 같은 브랜치에 푸시한다:

    git rebase --signoff BASE        # BASE: the branch your pull request targets, for example origin/main
    git push --force-with-lease

Dependabot이 연 의존성 업데이트는 예외다: 버전 번호만 바꾼다.

## 이름

포크와 수정한 빌드는 자기 이름, 아이콘, D-Bus·polkit·애플리케이션 ID를 쓴다; [TRADEMARKS.md](TRADEMARKS.ko.md)를
본다.
