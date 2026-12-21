<!-- source-blob: e55a364cafa9 -->
# 소스에서

이 프로젝트에서 배포판용 패키지를 제공하지 않거나 이 저장소의 전체 커널을 쓰려면 소스에서 설치한다.
[기기를 준비하고](install-prepare.ko.md) 배포판을 설치한다. 커널에 직접 서명하지 않는 한 Secure Boot는 끈다.

1. 1–3절에 따라 커널과 플랫폼 파일을 설치하고 직접 해야 할 설정을 확인한다.
2. 필요하면 [기기 도우미](#4-기기-도우미)나 [펜 도구](#5-펜-도구)를 설치한다.
3. [설치를 확인한다](#6-확인과-되돌리기). 같은 절에 제거 방법도 있다.

각 절의 명령은 저장소 루트에서 시작한다.

**미확인:** 기기에서 한 번도 따라가 보지 않았고, 커널 빌드 스크립트는 끝까지 돌려 보지 않았다. 보고를
환영한다([install.md](install.ko.md#본-것-보고하기)).

## 1. 커널

커널은 안정판 v7.3.4 + linux-surface의 7.3 시리즈 + 이 저장소의 패치다
([kernel/README.md](../kernel/README.ko.md)).

[`tools/linux/build-kernel.sh`](../tools/linux/build-kernel.sh)는 고정된 소스를 받아 두 시리즈를
`git am`으로 적용하고 설정을 합쳐 검증한다. 어느 x86-64 리눅스 호스트에서든 빌드할 수 있다.
목적에 맞는 명령 하나를 고른다.

| 목적 | 명령 |
|---|---|
| Debian이나 Ubuntu용 linux-image와 linux-headers .deb 파일 빌드 | `tools/linux/build-kernel.sh` |
| 그 밖의 배포판용 .tar.zst 파일에 `boot/`와 `lib/modules/` 포함 | `tools/linux/build-kernel.sh --tarball` |
| 빌드 없이 소스 다운로드, 패치 적용, 설정 검증만 진행 | `tools/linux/build-kernel.sh --prepare-only` |

결과는 `SHA256SUMS`와 함께 `out/kernel/dist/`에 놓인다. 릴리스 문자열은 `7.3.4-sp9`다.

- **확인함**: 패치가 이 순서로 깨끗하게 적용된다.[^apply-order]
- **시험하지 않음**: 빌드 자체, 패키지, 그리고 그 커널로의 부팅. 설정은 드라이버 선택에서
  확인한 커널의 설정과 다르다.[^config-base]
- **Secure Boot**: 스크립트에 키를 주지 않으면 결과는 서명되지 않는다. Secure Boot를 끄거나,
  자신의 MOK를 등록하고 서명한다(`--make-key`, `--sign-key`, `--sign-cert`). 절차는
  [kernel/README.md](../kernel/README.ko.md)에 있다.
- **설치**: `sudo apt install ./linux-image-7.3.4-sp9_*.deb ./linux-headers-7.3.4-sp9_*.deb`, 또는
  tarball이면 `sudo tar -xf … -C /`, `sudo depmod 7.3.4-sp9`, 그리고 배포판의 도구로 initramfs와 부팅 항목을
  만든다. [kernel/README.md](../kernel/README.ko.md)는 다른 커널을 기본으로 둔 채 새 커널로 한 번만
  부팅하는 방법도 설명한다.

이 커널 없이도(배포판 커널, 또는 linux-surface가 패키지로 내는 커널) 아래의 플랫폼 파일은
그대로 적용되지만, 이 저장소의 커널 패치는 빠진다(IR 카메라도 그중 하나다). 각 패치가 무엇을 바꾸는지는
[kernel/PROVENANCE.md](../kernel/PROVENANCE.ko.md)를 본다. 그런 조합은 시험하지 않았다.

[^apply-order]: v7.3.4, linux-surface의 커밋 47개, 그다음 0001–0017을 `git am`으로. 이후 패치는 부팅한
    커널의 트리에 있는 커밋에서 내보냈고, 거기서 0023, 0025, 0026, 0029를 처음 모듈로 빌드해 올렸다.
    0001–0026, 그리고 0001–0028을 넣은 NixOS 빌드 커널로 부팅해 보았다.

[^config-base]: 설정은 확인한 커널이 빌드된 nixpkgs 설정이 아니라, linux-surface가 Debian 패키지에 쓰는
    Ubuntu mainline 설정에서 시작한다: 설정 조각이 요구하는 옵션은 같고, 나머지 드라이버 선택(내장 또는
    모듈)은 다르다.

## 2. 플랫폼 파일

[`userspace/platform/install.sh`](../userspace/platform/install.sh)는 배포판이나 데스크톱에 의존하지 않는
설정 파일을 설치한다. 각 파일이 무엇을 고치는지는
[userspace/platform/README.md](../userspace/platform/README.ko.md)에 있다.

스크립트는 다른 SKU에서는 실행을 거부하고, 패키지 관리자를 호출하지 않으며, 빠진 의존성의 이름을 알려 준다.
`iptsd`(linux-surface 패키지 저장소에서), PipeWire 1.0 이상, WirePlumber 0.5 이상,
swh-plugins(Debian과 Arch에서는 `swh-plugins`, Fedora에서는 `ladspa-swh-plugins`)이 필요하다.

```sh
cd userspace/platform
./install.sh --dry-run                    # print what would change
sudo ./install.sh --without cmdline       # default components, without the kernel parameters
```

- 기본 구성 요소: `iptsd`(터치 프리셋), `initramfs`(전원 버튼과 볼륨 버튼을 위한 `pinctrl_tigerlake`),
  `cmdline`(`pci=hpiosize=0`), `speakers`(PipeWire 필터 체인), `sensors`(가속도계의
  udev 규칙), `psr`(커널 매개변수 없이 i915 debugfs로 패널에서 PSR1만). 선택,
  `--with`로: `psr-param`, `hda-pins`, `audio-legacy`, `hibernate-reboot`. 현재 펌웨어에서는 이
  기기에 어느 것도 필요 없다.
- 이 저장소의 커널에서는 `cmdline`을 뺀다: 그 커널에서는 매개변수가 필요 없다고 측정했다. `psr`도
  거기서는 아무것도 하지 않는다(패치 0014가 이미 PSR1을 준다).
- **다른 커널에서의 PSR.** 패치 0014가 없는 커널은 이 패널에서 PSR2를 켜는데, 윈도우는 이를 꺼 둔다.
  `i915.enable_psr=1`은 이를 PSR1로 제한하지만 안전하지 않은 i915 옵션이다: 설정하면 커널이 taint된다(flag 64).
  `psr` 구성 요소는 taint 없이 같은 제한을 건다: i915 카드가 나타날 때 udev 규칙이 시작하는
  `sp9-psr1.service`가 `/sys/kernel/debug/dri/*/i915_edp_psr_debug`에 3(`FORCE_PSR1`)을 쓴다. 이를 위해
  debugfs가 필요한데, 커널 lockdown은 debugfs를 읽기 전용으로 만든다. 대부분의 배포판은 Secure Boot가 켜져 있으면
  lockdown을 켠다. lockdown에서는 유닛이 그 사실을 로그에 남기기만 하고,
  `--with psr-param`이 대신 `i915.enable_psr=1`을 taint와 함께 더한다. 둘 다 기기에서 미확인이다.
  `sudo cat /sys/kernel/debug/dri/0000:00:02.0/i915_edp_psr_status`(`PSR mode: PSR1 enabled`)와
  `cat /proc/sys/kernel/tainted`로 점검한다.

## 3. NixOS 모듈이 하는 설정 중 직접 재현해야 하는 것

`install.sh`가 NixOS 모듈이 하는 일을 모두 다루지는 않는다.

| NixOS 모듈 | 직접 |
|---|---|
| 커널(`kernel.enable`) | 1절 |
| 펌웨어(`hardware.enableRedistributableFirmware`) | Wi-Fi와 Bluetooth(AX211), i915, IPU6용 배포판 펌웨어 패키지: `linux-firmware`; Debian: `non-free-firmware`의 `firmware-iwlwifi`와 `firmware-intel-graphics`([install-debian-ubuntu.md](install-debian-ubuntu.ko.md#7-패키지가-다루지-않는-것)); Arch: `linux-firmware-intel`과 `wireless-regdb`([install-arch.md](install-arch.ko.md#1-linux-surface-저장소와-커널)) |
| initrd의 `pinctrl_tigerlake` | `install.sh` 구성 요소 `initramfs` |
| `kernelParams.enable`, `kernelParams.hpiosize` | `install.sh` 구성 요소 `cmdline`; 이 커널에서는 하지 않음 |
| `display.psr1` | `install.sh` 구성 요소 `psr`; 이 커널에서는 필요 없음 |
| `kernelParams.psr` | `install.sh` 구성 요소 `psr-param`(커널을 taint한다); `psr`이 debugfs에 쓸 수 없는 곳에서만 |
| `audio.codecPatch = "pins"`, `audio.legacy`, `hibernateReboot` | `install.sh --with hda-pins`, `audio-legacy`, `hibernate-reboot` |
| `touch.enable`, `touch.daemon = "iptsd"` | `iptsd` 패키지와 서비스, 그리고 `install.sh` 구성 요소 `iptsd`(프리셋과 펜 팁 임계값을 위한 libinput quirk). 프리셋의 펜 키는 [`userspace/iptsd`](../userspace/iptsd/README.ko.md)의 패치(`patch -p1`, 번호 순서대로)를 얹어 빌드한 iptsd 3.1.0이 필요하다. 기본 iptsd는 그 키를 무시하고 터치 임계값만 읽는다 |
| `touch.daemon = "digitizerd"` | [`helper/install.sh`](../helper/install.sh)(4절)가 `sp9-digitizerd`를 설치·활성화하고 iptsd를 mask한다. `--keep-iptsd`는 활성화하지 않고 설치만 한다(`digitizerd.package`). 두 데몬 중 하나만 돌 수 있다([digitizerd.md](digitizerd.ko.md)). NixOS 밖에서는 시험하지 않음 |
| `sensors.enable` | `install.sh` 구성 요소 `sensors`(가속도계의 udev 규칙)와 배포판의 `iio-sensor-proxy` 패키지 |
| `camera.libcamera` | [`userspace/libcamera`](../userspace/libcamera/README.ko.md)의 패치를 얹어 libcamera 0.8.0을 빌드하고, 그것에 대해 PipeWire의 libcamera 플러그인을 빌드한다(PipeWire 1.6에는 [`nix/pipewire-libcamera.nix`](../nix/pipewire-libcamera.nix)가 하는 작은 소스 조정 두 가지가 필요하다). NixOS 밖에서는 시험하지 않음 |
| `camera.mainsFrequency = 50` | libcamera 패치 0010이 더하는 튜닝 파일에서, 빌드하기 전에 `flickerPeriod: 8333`을 `flickerPeriod: 10000`으로 바꾼다 |
| `camera.pipewire = false` | WirePlumber의 libcamera 모니터를 끈다(WirePlumber drop-in에 `monitor.libcamera = disabled`) |
| `speakers.enable`: 필터 체인과 원시 싱크 이름 | `install.sh` 구성 요소 `speakers` |
| `speakers.enable`: 원시 싱크 100 % | `install.sh`가 설치하지 않는다. WirePlumber가 시작할 때마다 [`pipewire/sp9-speaker-raw-volume`](../userspace/platform/pipewire/sp9-speaker-raw-volume)을 실행하거나,[^raw-volume] 싱크 `sp9_speaker_raw`에 대해 `wpctl set-volume`을 한 번 실행한다. 이것이 없으면 원시 싱크가 40 %로 시작해, 볼륨 조절이 무엇을 보여 주든 출력이 −23.9 dB로 묶인다 |
| `microphone.enable` | [`60-sp9-mic.conf`](../userspace/platform/wireplumber/wireplumber.conf.d/60-sp9-mic.conf)를 `/usr/share/wireplumber/wireplumber.conf.d/`에 복사한다. 이것이 없으면 첫 사용 이득이 +60 dB여서 클리핑된다 |
| `audio.echoCancel` | [`61-sp9-echo-cancel.conf`](../userspace/platform/pipewire/pipewire.conf.d/61-sp9-echo-cancel.conf)를 `/usr/share/pipewire/pipewire.conf.d/`에 복사한다 |
| `diagnostics.enable` | 수집기가 호출하는 도구를 설치한다.[^diag-tools] 수집기는 빠진 것을 건너뛴다 |
| `helper.enable` | 4절 |
| `pen.enable`, `pen.connectService`, `pen.feedbackService` | 5절 |

[^raw-volume]: `oneshot` 유형의 systemd 사용자 유닛으로, `After=`와 `WantedBy=wireplumber.service`. 스크립트는
    "Speakers" 필터 싱크, 곧 스피커 보호가 없으면 원시 싱크를 건드리지 않는다.

[^diag-tools]: libcamera 도구(`cam`), v4l-utils, alsa-utils, alsa-tools, pulseaudio-utils(`pactl`), libinput
    도구, hid-tools, evtest, drm_info, i2c-tools, intel-gpu-tools, acpica-tools, lm-sensors, pciutils, usbutils.

카메라에는 simple 파이프라인과 그 소프트웨어 ISP를 갖춘 libcamera, 그리고 PipeWire 애플리케이션을 위한
WirePlumber의 libcamera 모니터(WirePlumber에서 기본으로 켜짐)가 필요하다. 패치하지 않은 libcamera에서는(측정)[^unpatched]
프레임은 오지만, 처리된 이미지에 일정한 간격으로 보라색 줄이 생기고, 노출이 어긋나거나 흔들리며,
후면 카메라에 초점 조절이 없다. `userspace/libcamera`의 패치가 이를 고친다.

[^unpatched]: 0.7.2와 0.8.0을 측정했다. 패치하지 않은 0.8.0은 이 기기에서 프레임을 전혀 내지 않는다. 여기서
    실패하는 packed CSI-2 형식을 고르기 때문이다([research/gaps/camera.md](research/gaps/camera.ko.md) 6절).

## 4. 기기 도우미

선택 사항. Rust 1.89 이상, systemd, D-Bus, polkit이 필요하다. 설정 앱에는 추가로 GTK
4.12와 libadwaita 1.5 개발 파일이 필요하다.

```sh
cd helper
cargo build --release
```

설정 앱도 쓰려면 `cargo build --release -p sp9-settings`를 추가로 실행한다.
터치와 펜에 계속 iptsd를 쓰려면 아래의 `sudo ./install.sh`를 `sudo ./install.sh --keep-iptsd`로 바꾼다.

```sh
sudo ./install.sh                         # /usr/local, enables and starts sp9-helperd and sp9-digitizerd, masks iptsd
sp9-ctl status
```

기본으로 `install.sh`는 iptsd 대신 `sp9-digitizerd`도 설치한다([helper.md](helper.ko.md#설치)).
지금 그리고 부팅 때 `surface_aggregator_cdev`를 올린다. 그 모듈이 없으면 스마트 충전과 팬
요청이 쓸 수 없음으로 표시된다. 사용법: [helper.md](helper.ko.md). 도우미의 기능은 기기에서
NixOS로 점검했다([helper-reference.md](helper-reference.ko.md)). 이 설치 프로그램은 점검하지 않았다.

## 5. 펜 도구

선택 프로토타입: `pen-haptic`, `surface-pen-connect`, `surface-pen-feedback`
([userspace/pen/README.md](../userspace/pen/README.ko.md)).
Python 3.10 이상. `surface-pen-connect`는 `dbus-next`가 필요하다. 디렉터리의 사본에서 root로 실행한다.
복사와 유닛 명령은 README에 있다. 기기 도우미를 설치했다면(4절) 일상 사용에는 이 도구들이 필요
없다: 도우미가 연속 파형에 필요한 속도 피드백과 함께 필기 햅틱을 주고
(`sp9-ctl pen ink on`), 커버의 펜 슬롯에 넣은 펜을 본딩하며(`sp9-ctl pen auto-couple on`, 커널
패치 0023 필요), 그렇게 본딩한 펜은 유휴 끊김 뒤에 재연결된다([helper.md](helper.ko.md)의
펜 절). `surface-pen-feedback`은 도우미가 없는 시스템을 위한 독립 대안으로 남는다. 도우미의 펜 햅틱과
함께 돌리지 않는다. 페어링 모드에서 직접 페어링한 펜은 유휴 끊김 뒤에 재연결되지 않으므로,
`surface-pen-connect`는 그런 펜에는 효과가 거의 없다.

## 6. 확인과 되돌리기

새 커널로 부팅한 뒤 저장소 루트에서 확인한다.

```sh
uname -r                                            # 7.3.4-sp9
sudo tools/linux/post-install-check.sh              # report in ~/sp9-check-<host>-<id>/, summary.txt first
```

수집기는 읽기만 하며 어느 배포판에서든 동작한다. 그것이 보고하는 것과 먼저 예상할 것:
[install.md](install.ko.md#설치-점검). 하드웨어에서 기대할 것은
[hardware-status.md](hardware-status.ko.md)에 있다.

**되돌리려면** 부트 로더 메뉴에서 이전 커널로 부팅한다. .deb 패키지로 설치했다면
`sudo apt remove linux-image-7.3.4-sp9 linux-headers-7.3.4-sp9`로 제거한다.
저장소 루트에서 설치에 사용한 스크립트에 해당하는 제거 명령을 실행한다.

```sh
(cd helper && sudo ./install.sh --uninstall)               # only if installed, also unmasks iptsd if the installer masked it
(cd userspace/platform && sudo ./install.sh --uninstall)   # remove the platform files
```
