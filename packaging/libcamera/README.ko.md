<!-- source-blob: d335494908ea -->
# packaging/libcamera: sp9-libcamera (실험적)

**실험적이고 opt-in이다.** `sp9-libcamera`는 Debian, Ubuntu, Arch용 네이티브 패키지로,
[`userspace/libcamera/`](../../userspace/libcamera/README.ko.md)의 패치된 libcamera를 배포판 자신의 libcamera와 PipeWire
옆에 두고 PipeWire 아래에 넣는다. 이 저장소의 어떤 메타패키지도 이것을 끌어오지 않는다. 원하면 직접 설치한다.
NixOS 밖에서는 기기에서 Ubuntu 26.04로 한 번 써 보았다. 패치가 기기에서 하는 일은 NixOS 빌드로 측정했다
([docs/research/gaps/camera.md](../../docs/research/gaps/camera.ko.md) 6절).

**상태: Ubuntu 26.04, Debian 13, Arch를 기기에서 각각 한 번 확인했다. 나머지 대상은 기기에서 미확인.** 컨테이너에서
빌드하고 설치를 시험했다(거기서 플러그인이 PipeWire 데몬에 올라간다). Ubuntu 26.04를 쓰는 Surface Pro 9에서 이
패키지의 `cam -l`은 두 카메라를 모두 나열하고, 전면 영상에는 보라색 줄이 없고 노출이 적절하며, 후면 영상은 예상대로다
(관찰; [docs/test-results.md](../../docs/test-results.ko.md#ubuntu-2604-패키지-경로)). 후면 영상과 그 자동 초점은
NixOS에서 같은 libcamera와 패치로 동작한다(관찰, [docs/test-results.md](../../docs/test-results.ko.md)의 CAM-1과 CAM-4).
이전의 흐림은 렌즈를 덮은 보호 필름 때문이었다. 필름을 뗀 뒤 이 패키지로 자동 초점을 다시 확인하지는 않았다. 보고:
[docs/install.md](../../docs/install.ko.md#본-것-보고하기).

## 담고 있는 것

| 경로 | 내용 |
|---|---|
| `/usr/lib/sp9-libcamera/lib/` | [`userspace/libcamera`](../../userspace/libcamera/README.ko.md)의 패치를 넣은 libcamera 0.8.0(`libcamera.so.0.8`, `libcamera-base.so.0.8`). IPA 모듈 `libcamera/ipa/ipa_softisp.so`와 그 서명 |
| `/usr/lib/sp9-libcamera/libexec/libcamera/` | IPA proxy(모듈이 격리되어 돌 때 쓴다) |
| `/usr/lib/sp9-libcamera/share/libcamera/ipa/softisp/` | 패치 0010과 0021의 `ov5693.yaml`과 `ov13858.yaml`을 포함한 튜닝 파일 |
| `/usr/lib/sp9-libcamera/bin/cam` | 이 libcamera를 대상으로 빌드한 libcamera의 시험 프로그램 |
| `/usr/lib/sp9-libcamera/spa-0.2/libcamera/libspa-libcamera.so` | PipeWire의 libcamera SPA 플러그인. 배포판이 내놓는 PipeWire 버전의 소스로, 이 libcamera를 대상으로 빌드한다 |
| `/usr/lib/systemd/user/pipewire.service.d/sp9-libcamera.conf`, `.../wireplumber.service.d/sp9-libcamera.conf` | `SPA_PLUGIN_DIR=/usr/lib/sp9-libcamera/spa-0.2:<distribution SPA directory>` |

libcamera는 `-Dpipelines=simple,uvcvideo -Dipas=softisp`와 GPU debayer로 빌드한다. 내장 카메라 두 개는 simple
pipeline을 쓰고, USB 웹캠은 `uvcvideo`로 계속 동작한다. IPA 모듈, proxy, 튜닝 파일 디렉터리는 이 prefix에 맞춰
컴파일되어 있고, `cam`, IPA 모듈, proxy, 플러그인은 `RUNPATH=/usr/lib/sp9-libcamera/lib`를 가지므로 어느 것도
`LD_LIBRARY_PATH`가 필요 없다. `libcamera.so`와 `libcamera-base.so` 자체에는 RUNPATH가 없다. libcamera는 자기 파일의
RUNPATH를 빌드 트리에서 실행된다는 신호로 받아들이고(`src/libcamera/source_paths.cpp`의 `isLibcameraInstalled()`),
그러면 IPA 모듈과 튜닝 파일을 그 기준 상대 경로(`/usr/lib/src/ipa`, `/usr/lib/source`)에서도 찾는다. libcamera의 모든
사용자는 두 라이브러리를 직접 필요로 하므로, 그 사용자의 RUNPATH가 `libcamera.so` 자신의 `libcamera-base.so` 의존성도
해결한다. 개발 파일(헤더, `.pc`, `.so` 링크)과 `libcamera-bug-report`(이것은 `PATH`의 `cam`, 즉 배포판의 것을 실행한다)는
배포하지 않는다.

**대체하는 것:** 없다. 배포판의 어떤 파일도 divert하거나 덮어쓰지 않는다. 배포판의 `libcamera0.7`/`libcamera`,
`libspa-0.2-libcamera`/`pipewire-libcamera` 플러그인, `cam`은 설치된 채 바뀌지 않는다.

**바꾸는 것:** drop-in 두 개. PipeWire는 SPA 플러그인을 `SPA_PLUGIN_DIR`의 각 디렉터리에서 차례로 찾고 처음 열리는
파일을 올린다(`src/pipewire/pipewire.c`의 `load_spa_handle()`과 `open_plugin()`). 그래서 `libcamera/libspa-libcamera`는
`/usr/lib/sp9-libcamera/spa-0.2`에서, 나머지 모든 플러그인은 배포판의 디렉터리(Debian과 Ubuntu에서
`/usr/lib/x86_64-linux-gnu/spa-0.2`, Arch에서 `/usr/lib/spa-0.2`)에서 가져온다. 우리 플러그인이 올라가지 못하면 찾기는
배포판의 것으로 넘어간다.

두 서비스 모두 이것이 필요하다. WirePlumber의 libcamera monitor는 enumerator와 장치 객체를 자기 프로세스에서 만들지만
(`monitors/libcamera/enumerate-device.lua`와 `create-device.lua`의 `SpaDevice`), 카메라 노드는 PipeWire 데몬의
`spa-node-factory`를 통해 만들어지므로(`create-node.lua`의 `Node ("spa-node-factory", …)`), 카메라 스트림과 IPA는
`pipewire` 프로세스에서 돈다. WirePlumber에만 drop-in을 두면 카메라 목록은 패치된 libcamera가 만들고 스트림은
배포판의 것이 내보내게 된다.

## 얻는 것, 그리고 없으면 잃는 것

배포판은 libcamera 0.7.x를 내놓는다. 그것으로는 이 기기에서(0.7.2와 패치하지 않은 0.8.0으로 측정, camera.md 6절과
[패치 표](../../userspace/libcamera/README.ko.md) 참고):

- 처리된 영상에 480픽셀마다 보라/자홍색 줄이 생긴다(GPU debayer, 패치 0002).
- 노출을 보이는 영상이 아니라 센서의 왼쪽 위 모서리에서 재서 영상이 날아가거나 너무 어둡다(0002).
- 노출이 진동하거나 자리 잡는 데 오래 걸린다(잘못된 게인 범위, 컨트롤 지연, 루프 지연, 암흑 프레임 추정, 0003–0005).
- 후면 카메라의 자동 초점이나 초점 제어가 없다(0007–0009).
- 렌즈와 후면 센서는 어떤 프로그램도 카메라를 쓰지 않아도 WirePlumber가 도는 동안 전원이 켜진 채다(0008).

색은 패키지가 있든 없든 보정되지 않은 채다(grey-world 화이트 밸런스, 색 보정 행렬 없음).

## 빌드

각 빌드는 대상의 공식 컨테이너 안에서 root로, 저장소 루트에서 실행한다. 스크립트는 libcamera v0.8.0 태그를 받아 그
커밋을 확인하고(`df8e348d64b4932a0676256ed24f0da3ee9438bc`; Arch PKGBUILD는 트리의 sha256도 확인한다), PipeWire
소스를 받은 뒤 네트워크 없이 빌드한다(meson은 `--wrap-mode=nodownload`로 실행된다).

| 대상 | 컨테이너 | 플러그인을 빌드하는 PipeWire | 명령 |
|---|---|---|---|
| Debian 13 (trixie) | `debian:13` | trixie-backports (1.6.9) | `SP9_VERSION=… DEB_SUFFIX=deb13 DEB_CODENAME=trixie packaging/libcamera/build-deb.sh OUT` |
| Debian testing (forky) | `debian:testing` | forky | `… DEB_SUFFIX=debtesting DEB_CODENAME=forky …` |
| Ubuntu 26.04 (resolute) | `ubuntu:26.04` | resolute (1.6.2) | `… DEB_SUFFIX=ubuntu26.04 DEB_CODENAME=resolute …` |
| Ubuntu 26.10 (stonking) | `ubuntu:26.10` | stonking (1.6.8) | `… DEB_SUFFIX=ubuntu26.10 DEB_CODENAME=stonking …` |
| Arch | `archlinux:latest` | PKGBUILD의 업스트림 태그 `_pwver`(현재 `pipewire`) | `SP9_ARCH_VERSION=$(packaging/version.sh --arch) packaging/libcamera/build-arch.sh OUT` |

Ubuntu 24.04는 대상이 아니다. 그 PipeWire는 software ISP보다 오래됐다.

- **Debian과 Ubuntu**([`build-deb.sh`](build-deb.sh), [`debian/`](debian/)): 패키지 버전은
  `0.8.0+sp9.${SP9_VERSION}-1~${DEB_SUFFIX}`다. 스크립트는 `deb-src`를 켜고(trixie에서는 trixie-backports도),
  `libspa-0.2-modules`를 설치하고, 정확히 그 버전의 PipeWire 소스 패키지를 `apt-get source`로(Debian과 Ubuntu 자신의
  패치 포함) `pipewire-src/`에 받고, 그 패치를 quilt 시리즈 `debian/patches/`로 바꾸고, 빌드 의존성을 설치한 뒤
  `dpkg-buildpackage -b`를 실행하고, 이어서 lintian을 실행한다. 출력: `.deb`, `.buildinfo`, `.changes`.
- **Arch**([`build-arch.sh`](build-arch.sh), [`arch/PKGBUILD`](arch/PKGBUILD)): `pkgver`는
  `0.8.0_sp9.${SP9_ARCH_VERSION}`이다(기본값: `SP9_VERSION`에서 `-`를 `.`으로 바꾼 것, 없으면 `0`).
  Packages 워크플로처럼 `SP9_ARCH_VERSION=$(packaging/version.sh --arch)`를 넘긴다. 이것은 다른 Arch 패키지가 담는
  프로젝트 버전의 pacman 표기(`0.1.0pre.r91.g…`)를 준다. `SP9_VERSION`에서 온 기본값은 Debian 표기
  (`0.1.0~git91.g…`)를 유지하고, 둘 다 없으면 버전은 `0`이다. 설치된 `pipewire`가 `_pwver`가 아니면 스크립트는 빌드를
  거부한다. Arch가 앞으로 나아가면 `_pwver`와 그 체크섬을 올린다(`updpkgsums`). 스크립트는 `_patches`가 정확히
  `userspace/libcamera/*.patch`를 나열하는지도 확인한다. makepkg는 권한 없는 사용자로 실행되고, namcap이 PKGBUILD와
  패키지를 확인한다.

PipeWire 1.6 소스는 libcamera 0.7에 맞춰 쓰였다. [`pipewire-libcamera-0.8.sh`](pipewire-libcamera-0.8.sh)는
`properties::CameraLocation*` 열거자를 `properties::Location*`로 바꾸고 `libcamera::Span`을 `std::span`으로 바꾸며
(업스트림에서는 1.6.9부터 이미 되어 있다), 각각 예전 표기가 있는 곳에서만 바꾸고 하나라도 남으면 실패한다.
[`nix/pipewire-libcamera.nix`](../../nix/pipewire-libcamera.nix)와 같은 변경이다.

### IPA 모듈 서명

libcamera는 `meson install` 때 빌드 중에 만든 키로 IPA 모듈을 서명하고 공개 키 쪽을 `libcamera.so`에 컴파일해 넣는다.
서명이 검증되지 않는 모듈은 거부되지 않고 proxy 프로세스에서 격리되어 돈다. strip은 파일을 바꾸므로, 두 빌드 모두
먼저 strip한 뒤 빌드의 키로 다시 서명하고(`src/ipa/ipa-sign.sh`, 배포판들이 하는 대로), 결과에 libcamera의
`ipa_verify`를 실행한다. Debian은 `override_dh_strip`에서(`-dbgsym` 패키지 없음), Arch는 `options=(!strip !debug)`를
둔 `package()`에서 한다. [`install-test.sh`](install-test.sh)는 설치된 `libcamera.so`에서 꺼낸 키로 설치된 서명을
다시 검증한다.

### PipeWire 의존성

플러그인은 PipeWire 릴리스 하나의 소스로, 그 릴리스의 SPA 헤더를 대상으로 컴파일되어 호스트의 PipeWire와
WirePlumber 안에서 돈다. SPA 인터페이스는 한 릴리스 시리즈 안에서 바뀌지 않으므로, 패키지는 빌드에 쓴 버전과 같은
시리즈의 이후 모든 릴리스를 받아들인다.

- Debian과 Ubuntu: `libspa-0.2-modules (>= X.Y.Z), libspa-0.2-modules (<< X.(Y+1)~)`. X.Y.Z는 PipeWire 소스
  패키지의 업스트림 버전이다(trixie에서는 trixie-backports로만 충족된다). `Recommends: wireplumber (>= 0.5)`.
- Arch: `pipewire>=1:X.Y.Z`, `pipewire<1:X.(Y+1)`.

시리즈의 더 새 릴리스는 받아들이지만, 그때 우리 플러그인에는 그 릴리스의 플러그인 수정이 없다. 다음 시리즈(1.7)로
옮겨 가면 다시 빌드할 때까지 패키지를 설치할 수 없거나 업그레이드가 막힌다.

## 설치, 끄기, 제거

설치(Debian 13: PipeWire 1.6의 `libspa-0.2-modules` 의존성은 trixie-backports로만 충족된다. 그것을 켜고
`apt install -t trixie-backports`로 설치한다. 이렇게 하면 PipeWire는 1.6으로 옮겨 가고 WirePlumber는 trixie의 0.5.8에
남는데, `Recommends: wireplumber (>= 0.5)`에는 충분하다.
[docs/install-debian-ubuntu.md](../../docs/install-debian-ubuntu.ko.md#5-카메라실험적)):

    apt install ./sp9-libcamera_0.8.0+sp9.*.deb          # Debian, Ubuntu
    pacman -U sp9-libcamera-0.8.0_sp9.*.pkg.tar.zst       # Arch
    systemctl --user daemon-reload && systemctl --user restart pipewire wireplumber

제거하지 않고 사용자 한 명에 대해 끄기: drop-in 두 개를 mask하고 서비스를 다시 시작한다.

    mkdir -p ~/.config/systemd/user/pipewire.service.d ~/.config/systemd/user/wireplumber.service.d
    ln -s /dev/null ~/.config/systemd/user/pipewire.service.d/sp9-libcamera.conf
    ln -s /dev/null ~/.config/systemd/user/wireplumber.service.d/sp9-libcamera.conf
    systemctl --user daemon-reload && systemctl --user restart pipewire wireplumber

모든 사용자에 대해서는 같은 심볼릭 링크 두 개를 `/etc/systemd/user/pipewire.service.d/`와
`/etc/systemd/user/wireplumber.service.d/`에 둔다. 심볼릭 링크를 지우면 다시 켜진다.

제거: `apt purge sp9-libcamera` 또는 `pacman -Rns sp9-libcamera`, 그다음 위와 같이 두 서비스를 다시 시작한다.

## 상용 전원 주파수(50 Hz)

튜닝 파일은 60 Hz 상용 전원의 깜빡임 주기(`flickerPeriod: 8333`, 마이크로초)를 담는다. 상용 전원이 50 Hz인
곳에서는 `flickerPeriod: 10000`인 튜닝 파일을 libcamera에 준다. libcamera는 튜닝 파일을 이 순서로 찾는다
(`src/libcamera/ipa_proxy.cpp`의 `ipaConfigurationFile()`, `src/libcamera/global_configuration.cpp`):

1. `LIBCAMERA_SOFTISP_TUNING_FILE`: 모든 카메라에 파일 하나. 서로 다른 두 센서에는 맞지 않는다.
2. `LIBCAMERA_IPA_CONFIG_PATH`(또는 libcamera `configuration.yaml`의 `ipa: config_paths:`)의 각 디렉터리에서
   `<dir>/softisp/<sensor>.yaml`.
3. `/etc/sp9-libcamera/libcamera/ipa/softisp/<sensor>.yaml`(패키지의 sysconfdir, 거기에는 아무것도 설치하지 않는다).
4. `/usr/lib/sp9-libcamera/share/libcamera/ipa/softisp/<sensor>.yaml`(패키지의 파일).

시스템 전체에는 3단계를 쓴다.

    mkdir -p /etc/sp9-libcamera/libcamera/ipa/softisp
    for s in ov5693 ov13858; do
        sed 's/flickerPeriod: 8333/flickerPeriod: 10000/' \
            /usr/lib/sp9-libcamera/share/libcamera/ipa/softisp/$s.yaml \
            > /etc/sp9-libcamera/libcamera/ipa/softisp/$s.yaml
    done

사용자 한 명에게는 두 파일을 자기 디렉터리(예: `~/.config/sp9-libcamera/softisp/`)에 쓰고, `pipewire.service`(스트림을
내보내는 프로세스)의 drop-in에서 `LIBCAMERA_IPA_CONFIG_PATH`가 그 상위 디렉터리를 가리키게 한다.
`systemctl --user edit pipewire`를 실행한 뒤 다음을 넣는다.

    [Service]
    Environment=LIBCAMERA_IPA_CONFIG_PATH=%h/.config/sp9-libcamera

사용자별 `~/.config/libcamera/configuration.yaml`도 동작하지만 배포판의 libcamera도 그것을 읽는다. `/etc`나 홈에 둔
사본은 이후 패키지 튜닝 파일의 변경을 따라가지 않는다. 찾는 순서는 libcamera 소스에서 가져왔다. 50 Hz 파일은 기기에서
써 보지 않았다(미확인).

## 위험과 한계

- **호스트 PipeWire에 고정된다.** 플러그인은 PipeWire 릴리스 하나의 소스로 빌드된다. 시리즈 안의 PipeWire
  업그레이드는 예전 플러그인으로도 계속 동작한다(SPA 인터페이스 안정성에서 가정한 것이고, 시험하지 않음). 다른
  시리즈로의 업그레이드에는 다시 빌드한 패키지가 필요하고, 의존성 범위 때문에 패키지 관리자가 그렇게 알려 준다.
- **PipeWire 클라이언트만 패치된 libcamera를 받는다.** GStreamer의 `libcamerasrc`, 배포판의 `cam`, `qcam`, 그 밖에
  배포판의 libcamera에 링크된 모든 것은 libcamera 0.7.x를 그대로 쓴다. 패치된 것은
  `/usr/lib/sp9-libcamera/bin/cam`으로 쓴다.
- **IPA 서명.** 모듈은 빌드마다 만든 키로 서명된다. 서명이 검증되지 않으면 모듈은 실패하지 않고 격리되어 돌 것이다
  (시작이 느리고, 프로세스가 하나 더 생긴다).
- **시스템에 libcamera 버전 두 개.** soname이 다르고(0.7과 0.8), 우리 플러그인을 올리는 프로세스만 libcamera 0.8을
  올린다. 둘 다 올린 프로세스는 지원하지 않는다.
- **NixOS 밖의 기기에서는 Ubuntu 26.04만.** 빌드, 설치, 컨테이너에서의 로드, 제거는 모든 대상에 대해 시험했다(아래).
  Surface Pro 9에서는 Ubuntu 26.04 패키지만 한 회차 썼다.

## 시험

[`install-test.sh`](install-test.sh)는 대상의 컨테이너에서 root로, 패키지 파일을 인자로 받아 실행한다. 패키지를
설치하고, 모든 ELF 파일의 `RUNPATH`와 `ldd`를 확인하고(libcamera는 `/usr/lib/sp9-libcamera/lib`에서, 나머지는 모두
배포판에서, 빠진 것 없음), 설치된 `libcamera.so`의 키로 IPA 서명을 검증하고, 튜닝 파일, 컴파일된 IPA 모듈 경로,
sysconfdir을 확인하고(시험이 잠깐 거기 두는 깨진 `/etc/sp9-libcamera/libcamera/configuration.yaml`을 libcamera가
지목한다), `cam --list`를 실행하고(컨테이너에는 카메라가 없다) libcamera가 자신을 설치되지 않은 것으로 여기지 않는지
확인하고, `spa-inspect`로 플러그인을 올려 그 factory를 인스턴스화하게 하고, drop-in의 `SPA_PLUGIN_DIR`과 enumerator
객체로 PipeWire 데몬을 시작해 libcamera 플러그인은 `/usr/lib/sp9-libcamera`에서, 그 지원 플러그인은 배포판에서
올리는지 확인한 다음, 패키지를 제거하고 남은 파일이 없는지 확인한다.

`SP9_VERSION=0.2.0`으로 한 마지막 실행 결과: 다섯 대상 모두 빌드되었고(플러그인은 Debian 13에서 PipeWire
1.6.9-2~bpo13+1, Debian testing에서 1.6.9-2, Ubuntu 26.04에서 1.6.2-1ubuntu1.2, Ubuntu 26.10에서 1.6.8-1ubuntu4,
Arch에서 태그 1.6.11), 각각에서 `install-test.sh`가 모든 확인을 통과했다. lintian은 Debian testing과 두 Ubuntu
릴리스에서 아무것도 출력하지 않았다. Debian 13에서는 `I: hardening-no-fortify-functions [usr/lib/sp9-libcamera/bin/cam]`을
출력했다(정보성; `cam`은 `-D_FORTIFY_SOURCE=2`로 컴파일되며 fortify할 호출이 없다). namcap은 `libcamera.so`가
`libcamera-base.so.0.8`을 필요로 한다고(그 사용자가 올린다, 위 참고), 그리고 `pipewire`가 "may not be needed"라고
경고한다(libpipewire에 링크하는 ELF 파일은 없다. 이 의존성은 플러그인을 빌드한 릴리스 시리즈를 고정한다).
