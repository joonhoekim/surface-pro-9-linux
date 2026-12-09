<!-- source-blob: 7f3ec4bd889a -->
# packaging

Debian, Ubuntu, Arch Linux용 이 저장소의 네이티브 패키지와, 그것을 게시하는 서명된 apt·pacman 저장소다. 사용자는
[docs/install.md](../docs/install.ko.md)에 설명된 대로 설치한다. 이 파일은 패키지를 빌드하거나 바꾸는 사람을 위한
것이다. 릴리스 단계는 [docs/releasing.md](../docs/releasing.ko.md)에 있다.

**상태: Ubuntu 26.04와 Debian 13에서 지원(NixOS도 지원하지만 이 패키지를 쓰지 않는다).** 모든 패키지가 배포판의
공식 컨테이너에서 깨끗하게 빌드, 설치, 제거되고, 저장소는 거기서 서명되고 다시 읽힌다.
Surface Pro 9에서는 이 스크립트로 로컬에서 빌드해 서명되지 않은 로컬 소스로 설치한 Ubuntu 26.04 패키지를 Secure
Boot를 끄고 한 번 실행했고, 패키지가 다루는 것은 확인했을 때 동작했다
([docs/test-results.md](../docs/test-results.ko.md#ubuntu-2604-패키지-경로)). 같은 방식으로 확인한 Ubuntu 24.04는
카메라 없이 동작하며 지원 대상이 아니다. Debian 13(지원)과 Arch(동작, 가능한 범위에서 지원)는 각각 같은 방식으로
기기에서 한 번 확인했다([Debian 13](../docs/test-results.ko.md#debian-13-패키지-경로),
[Arch](../docs/test-results.ko.md#arch-linux-패키지-경로)). Debian testing과 Ubuntu 26.10은 가능한 범위에서
지원한다. 컨테이너에서만 빌드하고 설치를 시험했다. 서명된 저장소는 기기에서 시험하지 않았다. 보고:
[docs/install.md](../docs/install.ko.md#본-것-보고하기).

패키지는 linux-surface 위에 얹힌다. 커널, iptsd, Secure Boot 키는 linux-surface 자신의 저장소에서 온다.
이 프로젝트는 플랫폼 파일, 도우미, 터치·펜 데몬, 커널 모듈(`sp9-dkms`, 따로 패키징), 그리고 실험적인 패치된
libcamera를 더한다. 이 패키지들은 실행 중에 아무것도 내려받거나 설치하지 않는다. 갱신은 모두 apt와 pacman이 한다.

## 패키지

| 패키지 | 내용 | Debian, Ubuntu | Arch |
|---|---|---|---|
| `sp9` | 메타패키지 | `sp9-platform`, `sp9-helper`, `sp9-digitizerd`에 의존(iptsd를 쓰려면 `sp9` 없이 부분만 설치), `sp9-settings`, `sp9-dkms`, `sp9-cmdline`을 추천 | `sp9-platform`, `sp9-helper`, `sp9-digitizerd`에 의존(iptsd를 쓰려면 `sp9` 없이 부분만 설치), 나머지는 선택적 의존성 |
| `sp9-helper` | `sp9-helperd`, `sp9-ctl`, 유닛, D-Bus 정책과 활성화 파일, polkit 액션, 부팅 때 `surface_aggregator_cdev`, 진단과 ICC 스크립트 | 유닛을 켜고 시작한다(이 모델에서만 시작한다) | 직접 켠다 |
| `sp9-settings` | GTK 설정 앱, 데스크톱 항목, 아이콘, AppStream 메타데이터 | | |
| `sp9-digitizerd` | 터치·펜 데몬, 그 재생 도구, 유닛, D-Bus 정책, 부팅 때 `uinput` | `iptsd`와 충돌, 켜고 시작한다 | `iptsd`와 충돌, 직접 켠다 |
| `sp9-platform` | `userspace/platform`: iptsd 프리셋, libinput quirk, 가속도계 udev 규칙, debugfs를 통한 PSR1(`sp9-psr1`), initramfs의 `pinctrl_tigerlake`, 스피커와 마이크용 PipeWire·WirePlumber 파일, raw 스피커 볼륨 사용자 유닛, `/usr/share/sp9-platform/optional/` 아래의 opt-in 파일 | `update-initramfs` 트리거가 initramfs를 다시 만든다 | pacman hook(mkinitcpio)이 initramfs를 다시 만든다 |
| `sp9-cmdline` | `userspace/platform/cmdline`의 커널 명령줄(지금은 `pci=hpiosize=0`) | `/etc/default/grub.d/sp9-platform.cfg`, 설치와 purge 때 `update-grub` | `/etc/cmdline.d/sp9-platform.conf`(mkinitcpio UKI), 다른 부트 로더는 직접 |
| `sp9-archive-keyring` / `sp9-keyring` | 저장소의 공개 키 | `/usr/share/keyrings/sp9-archive-keyring.gpg` | `/usr/share/pacman/keyrings/sp9*`, `pacman-key --populate sp9` |
| `sp9-libcamera` | 자체 prefix에 넣은 패치된 libcamera 0.8.0과 그것을 대상으로 빌드한 PipeWire 플러그인. 실험적, opt-in([libcamera/README.md](libcamera/README.ko.md)) | Ubuntu 24.04용은 없음 | |
| `sp9-dkms`, `sp9-dkms-bluetooth` | linux-surface 커널용 DKMS 모듈로 만든 커널 패치([dkms/README.md](../dkms/README.ko.md)) | DKMS 워크플로가 빌드하고 여기서 게시("Hooks" 참고) | |

패키징하지 않은 것: `userspace/pen`의 펜 프로토타입(도우미가 그 일을 한다), iptsd 패치(다시 빌드한 iptsd가 필요하다.
`sp9-digitizerd`가 같은 처리를 담는다), `install.sh`의 `psr-param`(`i915.enable_psr=1`, 커널을 taint한다. debugfs가
잠긴 곳에서는 직접 더한다), 이 저장소의 전체 커널.

`sp9-digitizerd`가 iptsd의 파일을 divert하지 않고 iptsd와 충돌하는 이유: 두 데몬은 같은 hidraw 노드를 읽고 같은
이름의 입력 장치를 만들므로 정확히 하나만 돌아야 한다. iptsd는 자기 udev 규칙으로 장치마다 시작되고, 그 규칙을
divert하면 설치는 되어 있지만 소리 없이 영영 돌지 않는 iptsd가 남는다. 충돌로 두면 apt와 pacman이 무슨 일이 일어나는지
말해 준다. `helper/install.sh`도 기본으로 같은 선택을 한다(iptsd를 mask한다). 대가: iptsd의 도구
(`iptsd-check-device`)도 사라지고, 진단은 그 부분을 건너뛴다.

## 레이아웃

| 경로 | 내용 |
|---|---|
| [`version.sh`](version.sh) | 버전: `helper/Cargo.toml`의 `[workspace.package] version`, 릴리스 태그가 아니면 git 접미사를 붙인다 |
| [`source-tarball.sh`](source-tarball.sh) | 릴리스 소스: `git archive`, `VERSION`, `DESCRIBE`, 그리고 모든 빌드가 오프라인이도록 vendor한 도우미의 crate(`helper/vendor`) |
| [`stage.sh`](stage.sh) | 각 패키지의 파일 목록. `debian/rules`와 PKGBUILD가 함께 쓴다 |
| [`targets.tsv`](targets.tsv) | 빌드하는 Debian·Ubuntu 릴리스, 그 apt suite와 버전 접미사. CI matrix를 여기서 만든다 |
| [`debian/`](debian/) | debhelper 소스 패키지 `sp9-linux`(푼 tarball의 `debian/`에 복사한다) |
| [`arch/`](arch/) | 설치 스크립트와 pacman hook을 포함한 split PKGBUILD `sp9-linux` |
| [`systemd/`](systemd/) | 패키지에만 필요한 유닛 drop-in과 유닛 |
| [`keyring/`](keyring/) | 공개 저장소 키 `sp9-archive-keyring.asc`, 만들어진 뒤에 둔다([tools/repo-key.sh](../tools/repo-key.sh)) |
| [`build-deb.sh`](build-deb.sh), [`build-arch.sh`](build-arch.sh) | 공식 컨테이너 안에서 lintian이나 namcap과 함께 빌드한다 |
| [`test-deb.sh`](test-deb.sh), [`test-arch.sh`](test-arch.sh), [`test-common.sh`](test-common.sh) | systemd로 부팅하는 컨테이너에서 설치 시험 |
| [`publish-apt.sh`](publish-apt.sh), [`publish-pacman.sh`](publish-pacman.sh) | 서명된 저장소(reprepro; `repo-add --sign`) |
| [`docker.sh`](docker.sh) | CI와 같은 방식으로 로컬에서 빌드와 시험을 실행한다 |
| [`libcamera/`](libcamera/README.ko.md) | 실험적인 `sp9-libcamera` |

## 버전

릴리스마다 버전 하나, `helper/Cargo.toml`의 `X.Y.Z`이고, `vX.Y.Z`로 태그한다([docs/releasing.md](../docs/releasing.ko.md)).
패키지는 [`version.sh`](version.sh)에서 버전을 받는다.

| 빌드 | Debian, Ubuntu | Arch |
|---|---|---|
| 태그 `v0.2.0`에서 | `0.2.0-1~deb13` | `0.2.0-1` |
| 그 뒤 5 커밋 | `0.2.0+git5.gabc1234-1~deb13` | `0.2.0.r5.gabc1234-1` |
| `0.2.0`이 아직 태그되지 않음 | `0.2.0~git57.gabc1234-1~deb13`(`0.2.0`보다 앞에 정렬된다) | `0.2.0pre.r57.gabc1234-1` |

같은 버전을 suite마다 한 번씩 빌드한다(`~deb13`, `~deb14`, `~ubuntu24.04`, `~ubuntu26.04`, `~ubuntu26.10`).
바이너리는 각 릴리스의 라이브러리에 링크되고, 공유 pool에는 서로 다른 파일 이름이 필요하기 때문이다. 바이너리의
`--version`은 개발 빌드에서 `git describe`를 보여 준다(tarball의 `DESCRIBE`에서 온 `SP9_GIT_DESCRIBE`).

## 릴리스별 빌드 의존성

| 릴리스 | Rust | GTK 4 / libadwaita | 비고 |
|---|---|---|---|
| Ubuntu 24.04 | `cargo-1.97`(기본 1.75는 너무 오래됐다. `debian/rules`가 `/usr/lib/rust-1.*/bin`을 앞에 둔다) | 4.14 / 1.5 | WirePlumber 0.4: 그 `.conf` drop-in(스피커 raw 싱크 이름, 마이크 이득)이 효과가 없어 스피커 필터가 앰프 싱크에 붙지 않는다. `sp9-libcamera` 없음 |
| Ubuntu 26.04, 26.10 | 1.93, 1.97 | 4.22 / 1.9, 4.24 / 1.10 | |
| Debian 13 | `cargo-web` 1.96(기본 1.85는 너무 오래됐다) | 4.18 / 1.7 | `sp9-libcamera`에는 trixie-backports(PipeWire 1.6)가 필요하다 |
| Debian testing | 1.98 | 4.24 / 1.10 | |
| Arch | 최신 | 최신 | |

`Build-Depends`는 대안을 적고(`cargo (>= 1.89) | cargo-web (>= 1.89) | cargo-1.97`), `apt-get build-dep`이 릴리스마다
그것을 푼다. 도우미에는 Rust 1.89가 필요하다(`helper/Cargo.toml`의 `rust-version`).

## 로컬에서 빌드하기

docker(또는 podman, `DOCKER=podman`)와, tarball에는 git과 cargo가 필요하다.

```sh
packaging/source-tarball.sh out/src                         # needs the network (cargo vendor)
packaging/docker.sh deb debian-13 out/src/sp9-linux-*.tar.xz out/debian-13
packaging/docker.sh deb-test debian-13 out/debian-13
packaging/docker.sh arch out/src/sp9-linux-*.tar.xz out/arch
packaging/docker.sh arch-test out/arch
```

Debian 빌드는 한 컨테이너에서 의존성을 설치하고 `--network none`인 두 번째 컨테이너에서 빌드한다. tarball은 커밋된
파일로만 만든다. `packaging/keyring/sp9-archive-keyring.asc`가 없으면 keyring 패키지는 건너뛴다(빌드 프로필
`nokeyring`, PKGBUILD에서는 `sp9-keyring`이 빠진다).

## CI와 게시

[`.github/workflows/packages.yml`](../.github/workflows/packages.yml)은 `main`으로의 push와 패키징된 소스를 건드리는
풀 리퀘스트, 그리고 태그 `v*`에서 실행된다.

1. 소스 tarball과 `targets.tsv`에서 만든 matrix.
2. 릴리스마다 그 공식 컨테이너(`ubuntu:24.04`, …, `archlinux:latest`)에서 빌드 하나, lintian(오류는 실패)과
   namcap.
3. 설치 시험: 의존성을 설치하고 모든 파일을 나열한 뒤 패키지를 설치하고, 유닛을 검증하고(`systemd-analyze verify`,
   `udevadm verify`), D-Bus, polkit, 데스크톱, AppStream 파일을 확인하고, `sp9-helperd`가 모델 조건으로 건너뛰어지는지,
   `sp9-digitizerd`가 돌며 버스에 있는지, 시스템 버스의 `sp9-helperd --fake`를 권한 없는 `sp9-ctl`이 설치된 정책을
   거쳐 읽는지와 변경이 polkit에 거부되는지 확인한 다음, purge하고 파일 목록을 비교한다.
4. 태그에서만: 시크릿 `SP9_REPO_SIGNING_KEY`의 서브키가 커밋된 공개 키에 속하는지 확인한 뒤 그것으로 저장소를
   서명한다. 모든 패키지, 소스 tarball, 값을 채운 PKGBUILD, `SHA256SUMS`와 그 서명, `pages-packages.tar.gz`를 담은
   GitHub 릴리스를 만든다. Website 워크플로([`pages.yml`](../.github/workflows/pages.yml))는 배포할 때마다 그것을
   사이트의 `/packages/` 아래에 풀고, 이 워크플로의 릴리스 실행이 성공하면 한 번 더 실행된다.

사이트의 저장소 레이아웃:

```
packages/sp9-archive-keyring.asc, sp9-archive-keyring.gpg     the public key
packages/apt/dists/<codename>/InRelease ...                    deb https://joonhoekim.github.io/surface-pro-9-linux/packages/apt <codename> main
packages/apt/pool/main/...
packages/arch/x86_64/sp9.db, sp9.db.sig, *.pkg.tar.zst(.sig)   Server = https://joonhoekim.github.io/surface-pro-9-linux/packages/arch/$arch
```

저장소는 최신 릴리스만 담는다. 예전 패키지는 각 릴리스에 첨부된 채 남는다. GitHub Pages는 사이트당 1 GB를
허용하는데, 이 패키지들은 그 안에 몇 번이고 들어가지만 커널은 그렇지 않다. 이것이 커널을 linux-surface의 것으로
두는 이유 중 하나다.

## Hooks

다른 곳에서 빌드한 패키지의 경우: 작업이 `pkg-deb-<codename>-<name>`(suite 하나의 패키지),
`pkg-deb-all-<name>`(모든 suite용 아키텍처 독립 패키지) 또는 `pkg-arch-<name>`이라는 이름의 artifact를 올리고,
publish 작업의 `needs:`에 나열된다. publish 작업은 모든 `pkg-*` artifact를 저장소와 릴리스에 넣는다. `dkms` 작업이
`sp9-dkms`와 `sp9-dkms-bluetooth`에 대해 이 일을 한다. 릴리스 태그에서 DKMS 워크플로
([`dkms.yml`](../.github/workflows/dkms.yml))를 부르고, 그 artifact는 `pkg-deb-all-sp9-dkms`와 `pkg-arch-sp9-dkms`이며,
같은 `version.sh`로 버전이 매겨진다. 메타패키지는 `sp9-dkms`를 추천하고(Arch: 선택적 의존성),
`sp9-ctl packages`는 이름이 `sp9`로 시작하는 모든 DKMS 소스를 보고한다.

## Arch: 자체 저장소와 AUR

pacman 저장소가 지원하는 경로다. 그 패키지는 태그된 소스로 CI에서 빌드되고 apt 저장소와 같은 키로 서명되므로,
신뢰 결정 한 번이 둘 다에 해당한다. PKGBUILD는 AUR 패키지로도 쓸 수 있다. 릴리스는 `pkgver`와 소스 체크섬을 채운
PKGBUILD를 첨부하고(`sp9-linux.PKGBUILD`, `sp9-linux.SRCINFO`), 릴리스 tarball로 오프라인에서 빌드된다. AUR에
올리는 것은 메인테이너에게 맡긴다. AUR 패키지라면 릴리스마다 갱신해야 한다.
