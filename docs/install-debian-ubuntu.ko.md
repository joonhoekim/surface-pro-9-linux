<!-- source-blob: f16b4fbc40bc -->
# Debian과 Ubuntu

[기기를 준비하고](install-prepare.ko.md) Debian이나 Ubuntu를 평소대로 설치한다.
이어서 1–3절에 따라 linux-surface 커널을 설치하고 이 프로젝트의 서명된 apt 저장소에서 패키지를 설치한다.

- **처음 설치할 때** DKMS 모듈을 설치했다면 재부팅 전에 [4절](#4-커널-모듈sp9-dkms과-secure-boot)을 읽는다.
  재부팅 후 [점검](#점검)을 실행하고 [설치를 확인한다](#6-확인).
- **선택 사항**인 [카메라](#5-카메라실험적)는 실험 단계다.
- **유지보수**가 필요하면 [업데이트](#업데이트)나 [모두 제거](#모두-제거)를 본다.

| 릴리스 | 지원 | 시험 |
|---|---|---|
| Ubuntu 26.04 | 지원 | 기기에서 한 번[^run] ([결과](test-results.ko.md#ubuntu-2604-패키지-경로)) |
| Debian 13 | 지원 | 기기에서 한 번[^run]; 카메라는 trixie-backports가 필요하다([결과](test-results.ko.md#debian-13-패키지-경로)) |
| Ubuntu 24.04 | 카메라 없이 동작; 대상 아님 | 기기에서 한 번[^run]; 카메라 없음, 스피커 보호 필터 없음([결과](test-results.ko.md#ubuntu-2404-패키지-경로)) |
| Ubuntu 26.10, Debian testing | 가능한 범위에서 지원 | 컨테이너에서만 |

한 릴리스에만 해당하는 참고에는 **Ubuntu** 또는 **Debian 13**이라고 표시했다.

[^run]: SD 카드에서, Secure Boot 끔, MOK 등록 없음, 패키지는 로컬에서 빌드. DKMS 모듈 12개가 모두 올라왔고
    커널 명령줄, PSR1, initramfs drop-in이 적용되었다(측정). 부팅, 터치, 펜, 회전,
    카메라(24.04 제외), Type Cover, 소리, 절전, 펜 결합, Wi-Fi, Bluetooth는 점검했을 때 동작했다
    (관찰). 모든 릴리스에서 미확인: MokManager로 DKMS 키를 등록한 Secure Boot,
    서명된 저장소, 새 linux-surface 커널 릴리스로의 이동.

## 1. linux-surface 저장소와 커널

linux-surface 위키의 [Installation and Setup](https://github.com/linux-surface/linux-surface/wiki/Installation-and-Setup)을
배포판에 맞게 따른다. 이 글을 쓰는 시점에는 다음으로 요약된다. 기준은 위키다.
linux-surface 키의 지문은 `87DE FA4A B94A 99A4 C8C3 1125 56C4 64BA AC42 1453`이다. 최소 Debian
설치에서는 먼저 `sudo apt install wget gpg`가 필요하다.

```sh
wget -qO - https://raw.githubusercontent.com/linux-surface/linux-surface/master/pkg/keys/surface.asc \
    | gpg --dearmor | sudo dd of=/etc/apt/trusted.gpg.d/linux-surface.gpg
echo "deb [arch=amd64] https://pkg.surfacelinux.com/debian release main" \
    | sudo tee /etc/apt/sources.list.d/linux-surface.list
sudo apt update
sudo apt install linux-surface linux-headers-surface
sudo apt install linux-surface-secureboot-mok      # with Secure Boot: enrol linux-surface's key (password "surface")
sudo update-grub
```

- 커널 헤더가 필요하다: `sp9-dkms`가 그것에 대해 빌드한다.
- **Ubuntu:** recommends가 켜져 있으면(apt의 기본값) `sp9`나 `sp9-dkms`를 설치할 때 배포판
  커널의 헤더도 설치되는데, 여기서는 아무것도 그것이 필요 없다.[^dkms-headers] 이를 피하려면 먼저 dkms만 따로
  `sudo apt install --no-install-recommends dkms`로 설치하고, 그 뒤에 3절의 패키지를 설치한다. 이미 들어왔다면
  linux-surface의 것이 아닌 헤더 패키지를 `dpkg -l 'linux-headers-*' | grep '^ii' | grep -v surface`로 나열하고,[^headers-example]
  이름으로 `sudo apt remove`해 제거한 뒤 `sudo apt autoremove`를 실행한다.
- **Debian 13:** 그 우회법을 쓰지 않는다: dkms를 recommends와 함께 설치한다(`sudo apt install dkms`, 또는 `sp9`가
  끌어오게 둔다).[^debian-dkms] `--no-install-recommends`로 설치하면 컴파일러가 없어 `sp9-dkms` 빌드가 실패한다
  (`gcc: not found`, dkms 종료 상태 10). 복구: `sudo apt install gcc fakeroot && sudo dpkg --configure -a`.
- **Debian**에는 `linux-firmware` 패키지가 없다: Wi-Fi, Bluetooth, i915, 카메라용 펌웨어는
  `non-free-firmware` 컴포넌트에서 온다([7절](#7-패키지가-다루지-않는-것)).
- `linux-image-surface`는 `iptsd`를 권장하므로, recommends가 켜져 있으면 여기서 apt가 그것을 설치한다. `sp9`는
  iptsd와 충돌하는 `sp9-digitizerd`에 의존하므로, `sp9`를 설치하면(3절) 다시 제거된다. 대신 iptsd를
  유지하려면 [3절](#3-패키지-설치)을 본다.
- Ubuntu 26.04나 Debian testing에는 `libwacom-surface`를 설치하지 않는다: 위키가 거기서의 버그를 경고한다
  ([linux-surface#2076](https://github.com/linux-surface/linux-surface/issues/2076)).
- 재부팅하고 `uname -r`에 `surface`가 들어 있는지 확인한다.

[^dkms-headers]: dkms는 `linux-headers-generic | linux-headers-amd64 | linux-headers`를 권장하는데,
    `linux-headers-surface`는 그중 어느 것도 제공하지 않는다. Ubuntu 26.04와 24.04에서 관찰했다.

[^headers-example]: 예를 들어 24.04에서는 `linux-headers-generic`과 `linux-headers-6.8.0-NN-generic`.

[^debian-dkms]: Debian의 dkms는 커널 헤더를 권장하지 않고 컴파일러(`gcc | c-compiler`), `fakeroot`,
    `sudo`만 권장한다.

## 2. 이 프로젝트의 저장소

저장소는 [packaging/keyring/](../packaging/keyring/README.ko.md)의 키로 서명되어 있다. 그 지문은
[SECURITY.md](../SECURITY.ko.md#패키지-서명)에 있다. 키를 신뢰하기 전에 아래에서 `gpg --show-keys`가 출력하는
것과 비교한다. suite는 사용하는 릴리스의 코드명이다: `noble`, `resolute`, `stonking`, `trixie`, `forky`.

```sh
curl -fsSL https://joonhoekim.github.io/surface-pro-9-linux/packages/sp9-archive-keyring.gpg -o /tmp/sp9.gpg
gpg --show-keys /tmp/sp9.gpg                       # compare the fingerprint with SECURITY.md
sudo install -m 644 /tmp/sp9.gpg /usr/share/keyrings/sp9-archive-keyring.gpg
printf '%s\n' 'Types: deb' \
    'URIs: https://joonhoekim.github.io/surface-pro-9-linux/packages/apt' \
    "Suites: $(. /etc/os-release && echo "$VERSION_CODENAME")" \
    'Components: main' 'Architectures: amd64' \
    'Signed-By: /usr/share/keyrings/sp9-archive-keyring.gpg' | sudo tee /etc/apt/sources.list.d/sp9.sources
sudo apt update
sudo apt install sp9-archive-keyring              # from now on key changes arrive as updates of this package
```

저장소에는 최신 릴리스의 패키지가 있다. 각 릴리스는 또한 이 패키지들을 소스
tarball, 서명된 `SHA256SUMS`와 함께 자기 [GitHub 릴리스](https://github.com/joonhoekim/surface-pro-9-linux/releases)에 첨부한다.

이 저장소 대신 패키지를 직접 빌드하고[^build-locally] 3절과 5절의 패키지 이름 자리에 파일을
설치할 수도 있다: `sudo apt install ./sp9_*.deb ./sp9-platform_*.deb …`(apt가 배포판의 의존성을
해결한다). 위의 기기 실행은 저장소가 공개되기 전에 이 방법으로 했다.

[^build-locally]: [packaging/README.md](../packaging/README.ko.md#로컬에서-빌드하기); `sp9-dkms`와
    `sp9-dkms-bluetooth`: [dkms/README.md](../dkms/README.ko.md#ci).

## 3. 패키지 설치

```sh
sudo apt install sp9                               # removes linux-surface's iptsd (section 1)
```

`sp9`는 `sp9-platform`, `sp9-helper`, `sp9-digitizerd`를 끌어오고, recommends가 켜져 있으면 `sp9-settings`,
`sp9-dkms`, `sp9-cmdline`도 끌어온다. `sp9-dkms-bluetooth`(`sp9-ctl pen couple`에 필요)와 `sp9-libcamera`(5절)는
이름을 적어 설치한다. 각 패키지가 무엇인지: [패키지 목록](install-reference.ko.md#패키지). `sp9-helperd`와
`sp9-digitizerd`의 유닛은 패키지가 활성화하고 시작한다.

`sp9-cmdline`은 GRUB으로(`/etc/default/grub.d`, 그다음 `update-grub`) 커널 명령줄에 `pci=hpiosize=0`을
더한다. 다른 부트 로더에서는 직접 넣는다
([userspace/platform/README.md](../userspace/platform/README.ko.md)).

linux-surface의 iptsd를 터치·펜 데몬으로 유지하려면, `sp9`와 `sp9`가 의존하는 `sp9-digitizerd`를 빼고
패키지를 하나씩 설치한다: `sudo apt install iptsd sp9-platform sp9-helper sp9-settings sp9-dkms
sp9-cmdline`. linux-surface의 iptsd에는 [userspace/iptsd](../userspace/iptsd/README.ko.md)의 펜 패치가 하나도 없다.
`sp9-digitizerd`에는 그 처리가 들어 있다.

PSR(panel self refresh): linux-surface의 커널은 이 패널에서 PSR2를 켜는데, 윈도우는 이를 꺼 둔다. `sp9-platform`은
부팅 때 i915 debugfs로 이를 PSR1로 제한하며(`sp9-psr1.service`), 이를 위해 쓸 수 있는 debugfs가 필요하다. 커널
lockdown은 debugfs를 읽기 전용으로 만든다.[^lockdown] 그러면 유닛은 그 사실을 로그에 남기기만 한다. 그럴 때는
커널 명령줄에 `i915.enable_psr=1`을 직접 더한다. 이는 커널을 taint한다(flag 64)
([userspace/platform/README.md](../userspace/platform/README.ko.md)).

Initramfs: Ubuntu 24.04와 Debian 13은 initramfs-tools로, Ubuntu 26.04는 dracut으로 만든다.[^dracut]
`sp9-platform`에는 initramfs-tools, dracut, mkinitcpio용 drop-in이 있고, 설치하면 다시 만들기가 일어난다.
이미지에 무엇이 들어 있었는지는 기기에서 읽었다.[^initramfs-contents] Debian 13에서는 DKMS 모듈이 하나도
이미지에 없다: Debian의 initramfs-tools는 커널 자체 모듈 트리의 디렉터리를 복사하고, 그 모듈들은
루트 파일 시스템이 마운트된 뒤 거기서 올라온다.

이것은 디스크 암호화에서만 중요하다([install-prepare.md](install-prepare.ko.md#3-디스크-암호화)). 여기서는 어느
릴리스에서도 암호화된 설치를 해 보지 않았고, 위의 어느 이미지도 linux-surface 위키의 모듈 목록과
대조하지 않았다: Type Cover가 암호문 입력 화면에서 동작하는지는 미확인이다. Debian 13에서는 거기서 커널 자체의
모듈만 쓸 수 있다. 위키의 모듈을 생성기의 모듈 목록에 더하고 USB 키보드를 곁에 둔다.

[^lockdown]: 많은 배포판 커널이 Secure Boot에서 lockdown을 켠다.

[^dracut]: `ubuntu-minimal`은 initramfs-tools와 충돌한다.

[^initramfs-contents]: Ubuntu 26.04, dracut: `pinctrl_tigerlake`, 그리고 `sp9-dkms`가 설치되어 있으면
    `surface_aggregator_registry`의 DKMS 빌드. Ubuntu 24.04, initramfs-tools: `pinctrl_tigerlake`, 그리고
    `surface_aggregator_registry`, `hid-surface`, `ithc`의 DKMS 빌드. Debian 13, initramfs-tools: `pinctrl_tigerlake`와
    기본 `surface_aggregator`, `updates/dkms`에서는 아무것도 없음(이미지에서 읽었고, 기기에서
    `lsinitramfs`로도 읽었다).

**Secure Boot가 켜져 있고 DKMS 모듈을 설치했다면** 재부팅 전에 [DKMS 키를 등록한다](#4-커널-모듈sp9-dkms과-secure-boot).
키가 없으면 모듈이 로드되지 않아 Type Cover 키나 터치가 동작하지 않을 수 있다.

## 4. 커널 모듈(sp9-dkms)과 Secure Boot

`sp9-dkms`는 이 프로젝트의 커널 패치를 linux-surface 커널용 DKMS 모듈로 담고,
`sp9-dkms-bluetooth`는 패치 0023과 0024(펜의 커버 결합)를 얹은 Bluetooth 코어를 담는다. 어떤 패치가
들어가고 왜인지는 [dkms/README.md](../dkms/README.ko.md)에 있다. DKMS는 헤더(`linux-headers-surface`)가 있는
설치된 모든 linux-surface 커널에 대해, 지금 그리고 나중에 커널이 들어올 때 이것들을 빌드한다
([installing](../dkms/README.ko.md#설치)). 알아 둘 것 두 가지:

- **새 linux-surface 커널 릴리스는 `sp9-dkms`가 그 릴리스에 맞게 업데이트될 때까지 기본 모듈로 돈다.** 각
  `sp9-dkms` 릴리스는 자기가 생성되고 시험된 linux-surface 커널 릴리스를 지원한다
  (`cat /usr/src/sp9-*/kernels`). 그 밖의 릴리스에서는 DKMS가 빌드를 건너뛰고(실패하지 않는다) 커널 자체
  모듈이 올라오며, 이 프로젝트의 카메라, USB-C, Type Cover, 터치, 펜 결합 수정이 빠진다
  ([커널 업데이트](install.ko.md#커널-업데이트)). 새 릴리스를 지원하는 `sp9-dkms` 업데이트가 있으면
  저장소로 들어온다. `sp9-ctl packages`는 이 상태를
  "not covered"로 보여 준다. 지원 범위 안의 커널을 유지하려면 linux-surface의 패키지를 고정하고, `sp9-dkms`가
  새 릴리스를 나열하면 고정을 푼다:

  ```sh
  sudo apt-mark hold linux-surface linux-image-surface linux-headers-surface     # apt upgrade keeps the kernel
  apt-mark showhold
  ```

  목록에 새 릴리스가 추가되면 고정을 푼다.

  ```sh
  sudo apt-mark unhold linux-surface linux-image-surface linux-headers-surface   # after an sp9-dkms update lists it
  ```

  고정하지 않으면 이전 커널이 DKMS 모듈과 함께 새 커널 옆에 설치된 채 남으므로(그 패키지 `linux-image-<release>`는
  릴리스 이름을 딴다), `apt autoremove`가 그것을 제거할 때까지 GRUB의 "Advanced options"에서
  고를 수 있다(시험하지 않음).
- **Secure Boot에서는 DKMS 모듈의 서명 키가 등록되어야만 그 모듈이 올라오고, 기본 모듈이 대신 올라오지도
  않는다.** 그때까지 그 모듈이 구동하는 장치(카메라, Type Cover 키, 터치)는 동작을 멈춘다.
  DKMS는 기기에서 만든 키로 서명한다. 모듈이 있는 커널로 재부팅하기 전에 MokManager로 그 키를 한 번
  등록한다(자세한 것은 [Secure Boot](../dkms/README.ko.md#secure-boot)):

  ```sh
  sudo mokutil --import /var/lib/shim-signed/mok/MOK.der    # Ubuntu; Debian: /var/lib/dkms/mok.pub
  sudo reboot                                               # MokManager: Enroll MOK, the password you chose
  ```

  이 키는 linux-surface의 키(`linux-surface-secureboot-mok`, 1절) 옆의 두 번째 키다: 그쪽은 커널용이고,
  이쪽은 사용자 기기에서 빌드한 모듈용이다.

`sp9-ctl packages`와 `sp9-dkms-status`는 모듈마다 DKMS 빌드, 커널 자체의 사본, 또는 아무것도 아닌 것 중
무엇이 올라왔는지 보여 주고, 실패한 빌드를 로그와 함께 알려 준다. `dkms` 자체는 `/usr/sbin`에 있는데,
**Debian**에서는 일반 사용자의 `PATH`에 이 경로가 없다: 거기서는 `sudo dkms status`를 실행한다.

### 점검

한 번 재부팅해 커널 명령줄, initramfs, PSR, 커널 모듈을 적용한 뒤 다음 명령으로 점검한다.

```sh
sp9-ctl packages                                   # versions, the sp9-dkms modules of the running kernel, the update command
sudo /usr/libexec/sp9-helper/post-install-check.sh # report in ~/sp9-check-<host>-<id>/
```

[보고서를 읽는다](install.ko.md#진단). 실험 단계인 카메라 패키지도 설치하려면 [5절](#5-카메라실험적)을 따른다.
그렇지 않으면 바로 [설치를 확인한다](#6-확인).

## 5. 카메라(실험적)

`sp9-libcamera`는 [userspace/libcamera](../userspace/libcamera/README.ko.md)의 패치를 얹은 libcamera 0.8.0을
자체 prefix에 설치하고, 그것에 대해 빌드한 PipeWire libcamera 플러그인을 함께 설치하며, WirePlumber가 배포판의
플러그인 대신 그 플러그인을 올리게 한다. 배포판의 어떤 것도 대체되지 않는다. 직접 골라 설치하는 것이고, 아무것도 이를 끌어오지 않는다:

```sh
sudo apt install sp9-libcamera                     # Ubuntu 26.04, 26.10, Debian testing
systemctl --user restart wireplumber
```

**Debian 13:** `sp9-libcamera`는 PipeWire 1.6(`libspa-0.2-modules (>= 1.6.9)`)이 필요한데, 이는 trixie-backports에만 있다.
그냥 `apt install sp9-libcamera`를 하면 trixie의 1.4 때문에 그 의존성에서 멈춘다. trixie-backports를 한 번 켜고
거기서 설치한다:

```sh
printf '%s\n' 'Types: deb' 'URIs: http://deb.debian.org/debian' 'Suites: trixie-backports' \
    'Components: main' 'Signed-By: /usr/share/keyrings/debian-archive-keyring.gpg' \
    | sudo tee /etc/apt/sources.list.d/trixie-backports.sources
sudo apt update
sudo apt install -t trixie-backports sp9-libcamera
systemctl --user restart wireplumber
```

이렇게 하면 PipeWire가 1.6으로, 배포판의 libcamera가 trixie-backports의 0.7.1로 올라간다. WirePlumber는
trixie의 0.5.8로 남는다.

**Ubuntu 24.04:** 이 릴리스용 `sp9-libcamera`가 없고,[^no-2404-libcamera] 이 릴리스 자체의 libcamera 0.2는 어느
카메라도 찾지 못한다(측정). 그래서 Ubuntu 24.04에서는 카메라가 동작하지 않는다.

그 밖의 곳에서는 패키지가 없으면 카메라가 배포판의 libcamera를 거친다.[^distro-libcamera] 0.7.2에서
(측정)[^libcamera-072] 처리된 이미지에 480픽셀마다 자홍색 줄이 생기고, 노출과 화이트 밸런스가 프레임의
왼쪽 위 모서리를 따르고, 시작 뒤 노출이 진동하고, 후면 카메라에 자동 초점이 없고, WirePlumber가 도는 동안
후면 렌즈와 센서에 전원이 계속 들어가 있다. 패키지가 무엇을 바꾸는지, 제거하지 않고 끄는 방법, 그리고
위험은 [packaging/libcamera/README.md](../packaging/libcamera/README.ko.md)에 있다.[^libcamera-risk]

[^no-2404-libcamera]: 이 릴리스의 PipeWire 1.0의 libcamera 플러그인은 libcamera 0.8에 대해 빌드되지 않는다.

[^distro-libcamera]: Debian 13: 0.4.0, trixie-backports에서 0.7.1. 그 밖에는 0.7.

[^libcamera-072]: Debian의 0.4.0은 기기에서 해 보지 않았다.

[^libcamera-risk]: 빌드 대상이 된 PipeWire 버전에 묶여 있다.

<a id="9-확인"></a>

## 6. 확인

```sh
uname -r                                           # contains "surface"
sp9-ctl packages
systemctl status sp9-helperd sp9-digitizerd sp9-psr1
sudo cat /sys/kernel/debug/dri/0000:00:02.0/i915_edp_psr_status    # PSR mode: PSR1 enabled
```

더 많은 점검과 설치 후 점검: [install.md](install.ko.md#설치-점검). 하드웨어에서 기대할 것은
[hardware-status.md](hardware-status.ko.md)에 있다. 시험 보고를 환영한다([install.md](install.ko.md#본-것-보고하기)).

<a id="8-패키지가-다루지-않는-것"></a>

## 7. 패키지가 다루지 않는 것

- Wi-Fi, Bluetooth, i915, 카메라용 펌웨어. **Ubuntu:** `linux-firmware`. **Debian**에는
  `linux-firmware` 패키지가 없다. `non-free-firmware` 컴포넌트를 켠 뒤[^non-free-firmware]
  `firmware-iwlwifi`(Wi-Fi와 Bluetooth), `firmware-intel-graphics`(i915, 그리고 카메라에 필요한 IPU6 펌웨어),
  `intel-microcode`를 설치한다.
- `userspace/platform`의 선택 파일(코덱 핀 패치, 레거시 오디오, 최대 절전 뒤 재부팅):
  `/usr/share/sp9-platform/optional/` 아래에 설치되고 필요할 때 직접 복사한다. 현재 펌웨어에서는 어느 것도 필요 없다.
- debugfs가 잠긴 곳의 `i915.enable_psr=1`(3절).
- 설치 후 점검이 호출하는 도구([install-from-source.md](install-from-source.ko.md#3-nixos-모듈이-하는-설정-중-직접-재현해야-하는-것)의
  `diagnostics.enable` 행): 원하는 것을 설치한다.
- [userspace/pen](../userspace/pen/README.ko.md)의 펜 프로토타입: 그것들이 하던 일을 도우미가 한다.

[^non-free-firmware]: Debian 설치 프로그램은 이를 더하고, debootstrap은 더하지 않는다:
    `/etc/apt/sources.list.d/debian.sources`의 `Components:`나 `/etc/apt/sources.list`의 `deb` 줄에 더한다.

## 유지보수

<a id="6-업데이트"></a>

### 업데이트

업데이트는 배포판의 업데이트와 함께 패키지 관리자로 들어온다:

```sh
sudo apt update && sudo apt full-upgrade
```

- 새 linux-surface 커널은 linux-surface의 저장소에서 들어온다. `sp9-dkms` 업데이트가 그 커널을 지원할 때까지 DKMS는
  그것을 건너뛰고 커널 자체 모듈이 올라온다(4절). `sp9-ctl packages`는 "not covered"라고 한다.
- `sp9-ctl packages`(`sp9-ctl status`에도 포함)는 설치된 버전을 나열하고 업데이트 명령을 출력한다.
  도우미는 패키지 데이터베이스와 DKMS 상태를 읽기만 한다. 아무것도 내려받거나 설치하지 않는다. 데스크톱의
  업데이트 알림이 새 패키지를 알려 준다.
- 저장소 키의 변경(갱신된 서명 서브키)은 `sp9-archive-keyring`의 업데이트로, 이전 키가 만료되기 한참 전에
  들어온다.

<a id="7-모두-제거"></a>

### 모두 제거

purge는 `/etc/sp9`의 도우미 설정, `/var/lib/sp9`의 보고서, 도우미가 쓴 iptsd drop-in도 제거한다:

```sh
sudo apt purge 'sp9*'
sudo rm -f /etc/apt/sources.list.d/sp9.sources /usr/share/keyrings/sp9-archive-keyring.gpg
sudo apt update
```

`sp9-dkms`(와 `sp9-dkms-bluetooth`)를 제거하면 모든 커널에서 그 모듈이 제거된다. DKMS 서명 키와 그 MOK 등록은 남는다
(`sudo mokutil --delete /var/lib/dkms/mok.pub`로 철회한다). linux-surface의 커널과 저장소는 linux-surface
위키에 적힌 대로 제거한다. 그 커널을 제거하기 전에 다른 커널을 설치해 두고 그것으로 부팅한다.
