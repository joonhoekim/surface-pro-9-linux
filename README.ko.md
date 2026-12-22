<!-- source-blob: a74695da308f -->
# surface-pro-9-linux

**Intel Surface Pro 9**(SKU `Surface_Pro_9_2038`, 이하 SP9)에서 리눅스를 쓰기 위한 커널 패치, 패키지,
NixOS 모듈을 제공한다. [linux-surface](https://github.com/linux-surface/linux-surface)를 기반으로 하며
Surface Pro 9 5G(ARM)는 지원하지 않는다.

[English](README.md) · [설치 안내](docs/install.ko.md) · [하드웨어 상태](#하드웨어-상태) · [문제 해결](docs/troubleshooting.ko.md) · [웹사이트](https://joonhoekim.github.io/surface-pro-9-linux/ko/)

배터리로 절전 상태를 유지할 때 **전력 소모가 윈도우의 2–4배**였다.
높은 부하가 계속되면 뒷면도 윈도우보다 뜨거워졌다. 카메라 지원 범위는 배포판과 커널에 따라 다르다.

## 설치

1. [기기를 준비한다](docs/install-prepare.ko.md). 데이터를 백업하고 Windows Update에서 펌웨어를 업데이트한다.
   이후 윈도우는 지워도 된다. 두 시스템을 비교할 계획이면 남겨 둔다.
2. 아래에서 배포판을 고른다. 기기에서 시험한 버전은 [지원 범위](docs/install.ko.md#지원)에서 확인할 수 있다.
3. [설치 상태를 점검](docs/install.ko.md#설치-점검)한 뒤 [기기 도우미를 설정](docs/helper.ko.md)한다.

| 설치 안내 | 지원 범위 |
|---|---|
| [NixOS](docs/install-nixos.ko.md) | 지원한다. 이 저장소의 커널을 쓴다. |
| [Ubuntu와 Debian](docs/install-debian-ubuntu.ko.md) | Ubuntu 26.04와 Debian 13을 지원한다. Ubuntu 24.04에서는 카메라를 쓸 수 없다. Ubuntu 26.10과 Debian testing은 컨테이너에서만 시험했다. |
| [Arch Linux](docs/install-arch.ko.md) | 동작한다. 가능한 범위에서 지원한다. |
| [그 밖의 배포판](docs/install-from-source.ko.md) | 소스에서 빌드한다. 동작은 미확인이다. |

패키지로 설치하면 새 linux-surface 커널에 이 저장소의 패치가 한동안 적용되지 않을 수 있다.
[업데이트 전에 DKMS 지원 여부를 확인한다](docs/install-reference.ko.md#커널-업데이트).

## 하드웨어 상태

SP9 한 대에서 이 저장소의 커널로 NixOS를 실행한 결과다. 항목을 누르면 측정값과 시험 ID, 알려진 제약을 볼 수 있다.
[다른 배포판의 시험 결과](docs/test-results.ko.md)는 따로 기록했다.

| 하드웨어 | 판정 | 사용 시 참고할 점 |
|---|---|---|
| [디스플레이](docs/hardware-status.ko.md#디스플레이) | 동작 | 60 Hz와 120 Hz 사이를 전환하면 화면이 약 1초간 꺼진다. |
| [터치](docs/hardware-status.ko.md#터치) | 동작 | `sp9-digitizerd`에서 탭과 제스처가 동작한다. 터치로 절전에서 깨울 수는 없다. |
| [Slim Pen 2](docs/hardware-status.ko.md#펜-slim-pen-2) | 동작 | 필기, 기울기, 지우개가 동작한다. 도우미가 햅틱과 재연결을 지원한다. 펜을 화면 가까이 띄운 채 손가락으로 탭하면 펜 입력이 잘못 감지될 수 있다. |
| [전면 카메라](docs/hardware-status.ko.md#전면-ov5693) | 동작 | 1080p까지 시험했다. 오류가 나는 1296×972 센서 모드는 꺼 두었다. |
| [후면 카메라](docs/hardware-status.ko.md#후면-ov13858) | 동작 | 4K까지 지원하고 자동 초점이 동작한다. 두 카메라 모두 색상 보정 전이다. |
| [IR 카메라](docs/hardware-status.ko.md#ir-vd55g0) | 이 저장소의 커널에서만 동작 | `sp9-dkms`에는 없다. 얼굴 로그인은 제공하지 않는다. |
| [스피커](docs/hardware-status.ko.md#스피커) | 동작하나 필터가 100 Hz–1 kHz 대역을 제한하지 않음 | 스테레오로 재생된다. 큰 저음은 왜곡될 수 있다. |
| [마이크](docs/hardware-status.ko.md#마이크) | 동작하나 반향 제거 시 목소리가 끊길 수 있음 | 기본 입력에서는 반향 제거를 쓰지 않는다. |
| [Type Cover](docs/hardware-status.ko.md#type-cover) | 동작 | 키보드, 터치패드, 백라이트가 동작한다. |
| [버튼과 태블릿 모드](docs/hardware-status.ko.md#버튼-태블릿-모드-덮개) | 동작 | 커버를 떼거나 뒤로 접으면 태블릿 모드로 바뀐다. |
| [덮개](docs/hardware-status.ko.md#버튼-태블릿-모드-덮개) | 동작 | 외부 모니터를 연결하면 logind가 덮개 동작을 무시한다. |
| [조도 센서와 방향 센서](docs/hardware-status.ko.md#조도-센서와-방향-센서) | 동작 | 화면이 회전한다. 패치 0038이 없는 커널에서는 절전 뒤 회전이 멈출 수 있다. 자동 밝기 조절은 미확인이다. |
| [배터리와 충전기](docs/hardware-status.ko.md#배터리와-충전) | 동작 | 두 USB-C 포트로 충전할 수 있다. 80 % 충전 제한은 UEFI에서 설정한다. |
| [USB-C](docs/hardware-status.ko.md#usb-c) | 동작 | 두 포트 모두 외부 화면을 지원한다. USB 주변기기는 미확인이다. |
| [팬과 온도](docs/hardware-status.ko.md#팬과-온도) | 동작(읽기) | 팬 회전수와 온도 채널 11개의 값을 읽을 수 있다. |
| [성능 프로필](docs/hardware-status.ko.md#성능-프로필과-발열) | 동작하나 뒷면이 윈도우보다 뜨거움 | 높은 부하가 계속될 때 표면 온도 센서가 51 °C를 기록했다. |
| [절전(s2idle)](docs/hardware-status.ko.md#절전) | 동작하나 대기 전력이 윈도우의 2–4배 | 배터리에서 약 190 mW를 쓴다. 최대 절전은 미확인이다. |
| [Wi-Fi](docs/hardware-status.ko.md#wi-fi) | 동작 | 절전에서 깨어나면 다시 연결된다. |
| [블루투스](docs/hardware-status.ko.md#bluetooth) | 동작 | 펜, 마우스, 헤드셋을 시험했다. 마우스로 절전에서 깨울 수는 없다. |
| [기기 도우미](docs/hardware-status.ko.md#기기-도우미) | 동작 | 설정 앱이 열린다. 개별 조작은 미확인이다. |

<a id="저장소-구성"></a>

## 자세한 내용이 있는 곳

- **기기 설정** — [설정 앱과 명령어](docs/helper.ko.md) · [터치와 펜](docs/digitizerd.ko.md) · [NixOS 옵션](docs/nixos.ko.md#모듈-옵션)
- **동작 확인** — [하드웨어 측정값](docs/hardware-status.ko.md) · [시험 계획](docs/test-plan.ko.md) · [시험 결과](docs/test-results.ko.md)
- **개발과 기여** — [저장소 구성](docs/repository.ko.md) · [윈도우와 비교](docs/research/gaps/README.ko.md) · [변경 이력](CHANGELOG.ko.md) · [기여 방법](CONTRIBUTING.ko.md)

## 라이선스

[구성 요소별 라이선스](LICENSE) · [REUSE 설정](REUSE.toml) · [라이선스 본문](LICENSES/) · [저작자 표시와 상표](NOTICE)

각 파일의 라이선스는 SPDX 헤더와 REUSE 설정을 따른다. 문서에는 CC BY-SA 4.0을 적용한다.
문서에 인용된 코드와 명령은 MIT로도 쓸 수 있다.

이 프로젝트는 linux-surface, Microsoft, Intel, Realtek과 독립적으로 운영되며 이들의 보증을 받지 않았다.

코드와 문서는 작성자의 지시에 따라 LLM의 도움을 받아 작성했다.
