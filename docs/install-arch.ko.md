<!-- source-blob: 18961905480e -->
# Arch Linux

[기기를 준비하고](install-prepare.ko.md) Arch를 평소대로 설치한다.
이어서 1–3절에 따라 linux-surface 커널을 설치하고 이 프로젝트의 서명된 pacman 저장소에서 패키지를 설치한다.

- **처음 설치할 때** DKMS 모듈을 설치했다면 재부팅 전에 [4절](#4-커널-모듈sp9-dkms과-secure-boot)을 읽는다.
  재부팅 후 [점검](#점검)을 실행하고 [설치를 확인한다](#6-확인).
- **선택 사항**인 [카메라](#5-카메라실험적)는 실험 단계다.
- **유지보수**가 필요하면 [업데이트](#업데이트)나 [모두 제거](#모두-제거)를 본다.

**동작; 가능한 범위에서 지원.** 기기에서 한 번 점검했다[^arch-run] ([결과](test-results.ko.md#arch-linux-패키지-경로)).
Arch는 롤링 릴리스이고 `sp9-dkms`는 정확한 linux-surface 커널 릴리스에 맞춰 빌드되므로, 커널 업데이트 뒤에는
커널을 고정하지 않는 한 기기가 이 프로젝트의 커널 패치 없이 돌 수 있다
([4절](#4-커널-모듈sp9-dkms과-secure-boot)).

[^arch-run]: SD 카드에서: linux-surface의 `7.3.4.arch1-2`, mkinitcpio 42.2, systemd-boot, unified kernel
    image, 패키지는 로컬에서 빌드, Secure Boot 끔. `sp9-cmdline`의 매개변수가 커널에 닿았고 DKMS 모듈 12개가
    모두 올라왔다(측정). 부팅, 터치, 펜, 회전, 두 카메라, Type Cover, 소리, 절전, Wi-Fi,
    Bluetooth는 점검했을 때 동작했다(관찰). 패키지는 공식 `archlinux`
    컨테이너에서도 빌드·설치된다([install.md](install.ko.md#확인한-것)).

Arch가 Debian, Ubuntu와 다른 점:

- initramfs 생성기를 설치할 때 고른다.
- 선택적 의존성은 스스로 설치되지 않는다.
- 패키지가 자기 유닛을 활성화하지 않는다.
- `sp9-cmdline`은 unified kernel image에서만 동작한다.

## 1. linux-surface 저장소와 커널

linux-surface 위키의 [Installation and Setup](https://github.com/linux-surface/linux-surface/wiki/Installation-and-Setup)을 따른다.
이 글을 쓰는 시점에는 다음으로 요약된다. 기준은 위키다. linux-surface 키의
지문은 `87DE FA4A B94A 99A4 C8C3 1125 56C4 64BA AC42 1453`이다.

```sh
curl -s https://raw.githubusercontent.com/linux-surface/linux-surface/master/pkg/keys/surface.asc \
    | sudo pacman-key --add -
sudo pacman-key --finger 56C464BAAC421453
sudo pacman-key --lsign-key 56C464BAAC421453
printf '\n[linux-surface]\nServer = https://pkg.surfacelinux.com/arch/\n' | sudo tee -a /etc/pacman.conf
sudo pacman -Syu mkinitcpio linux-surface linux-surface-headers \
    linux-firmware-intel wireless-regdb intel-ucode
```

- 커널 헤더가 필요하다: `sp9-dkms`가 그것에 대해 빌드한다.
- **initramfs 생성기: mkinitcpio.** 커널은 initramfs 제공자가 필요하고, 이미 설치되어 있거나 위처럼 이름을
  적지 않으면 pacman이 어느 것을 쓸지(mkinitcpio, dracut, booster) 묻는다. mkinitcpio를 고른다: `sp9-platform`의
  pacman 훅은 mkinitcpio로만 다시 만들고, `sp9-cmdline`은 mkinitcpio의 unified kernel
  image로만 동작한다(3절).
- mkinitcpio는 커널이 설치될 때 `/etc/mkinitcpio.d/linux-surface.preset`을 쓴다. 기본 상태로는
  일반 initramfs 이미지를 만들고, unified kernel image 줄은 주석 처리되어 있다. 언제 바꾸는지는 3절에 있다.
- **펌웨어.** `linux-firmware`는 열두 개 제조사 패키지의 메타 패키지다. 이 기기가 올리는 것으로 관찰된
  모든 펌웨어 파일은 `linux-firmware-intel` 하나에 들어 있다.[^firmware-files] `wireless-regdb`는 Wi-Fi용
  `regulatory.db`를, `intel-ucode`는 CPU 마이크로코드를 제공한다. `sof-firmware`는 필요 없다: 이 기기의 소리는
  SOF가 아니라 `snd_hda_intel`에 묶인다([userspace/platform/README.md](../userspace/platform/README.ko.md)).
- linux-surface의 Arch 커널은 `iptsd`를 끌어오지 않으므로, `sp9-digitizerd`를 설치할 때 대체되는 것이 없다
  (3절).
- 재부팅하고 `uname -r`에 `surface`가 들어 있는지 확인한다.

[^firmware-files]: Wi-Fi `iwlwifi-so-a0-gf-a0-89`와 그 `.pnvm`, Bluetooth `ibt-0040-0041`, i915 `adlp_dmc`,
    `adlp_guc_70`, `tgl_huc`, 카메라의 `ipu6ep_fw`.

## 2. 이 프로젝트의 저장소

저장소는 [packaging/keyring/](../packaging/keyring/README.ko.md)의 키로 서명되어 있다. 그 지문은
[SECURITY.md](../SECURITY.ko.md#패키지-서명)에 있다. 키를 신뢰하기 전에 아래에서 `gpg --show-keys`가 출력하는
것과 비교한다.

```sh
curl -fsSL https://joonhoekim.github.io/surface-pro-9-linux/packages/sp9-archive-keyring.asc -o /tmp/sp9.asc
gpg --show-keys /tmp/sp9.asc                       # compare the fingerprint with SECURITY.md
sudo pacman-key --add /tmp/sp9.asc
sudo pacman-key --lsign-key FINGERPRINT            # the fingerprint from SECURITY.md
printf '\n[sp9]\nServer = https://joonhoekim.github.io/surface-pro-9-linux/packages/arch/$arch\n' | sudo tee -a /etc/pacman.conf
sudo pacman -Syu sp9-keyring                       # key changes arrive as updates of this package
```

저장소에는 최신 릴리스의 패키지가 있다. 각 릴리스는 또한 이 패키지들을 소스
tarball, 서명된 `SHA256SUMS`와 함께 자기 [GitHub 릴리스](https://github.com/joonhoekim/surface-pro-9-linux/releases)에 첨부한다.

이 저장소 대신 패키지를 직접 빌드하고[^build-locally] 3절과 5절의 패키지 이름 자리에 파일을
설치할 수도 있다: `sudo pacman -U sp9-*.pkg.tar.zst`(pacman이 sync 저장소에서 배포판의
의존성을 해결한다).

[^build-locally]: [packaging/README.md](../packaging/README.ko.md#로컬에서-빌드하기); `sp9-dkms`와
    `sp9-dkms-bluetooth`: [dkms/README.md](../dkms/README.ko.md#ci); `sp9-libcamera`:
    [packaging/libcamera/README.md](../packaging/libcamera/README.ko.md).

## 3. 패키지 설치

`sp9`는 `sp9-platform`, `sp9-helper`, `sp9-digitizerd`에 의존한다. 그 밖의 것은 모두 선택적 의존성이고,
pacman은 이를 스스로 설치하지 않는다. 원하는 것의 이름을 적는다:

```sh
sudo pacman -S sp9 sp9-settings sp9-dkms sp9-dkms-bluetooth sp9-cmdline
sudo systemctl enable --now sp9-helperd sp9-digitizerd    # the packages do not enable them
```

`sp9-dkms-bluetooth`는 `sp9-ctl pen couple`에 필요하다. `sp9-cmdline`은 권장하지만 아래의 unified kernel
image 구성이 필요하고, 그것 없이는 아무것도 하지 않는다. `sp9-libcamera`는 5절이다. 각 패키지가 무엇인지:
[패키지 목록](install-reference.ko.md#패키지).

linux-surface의 iptsd를 터치·펜 데몬으로 유지하려면, `sp9`와 `sp9`가 의존하는 `sp9-digitizerd`를 빼고
패키지를 하나씩 설치한다: `sudo pacman -S iptsd sp9-platform sp9-helper sp9-settings sp9-dkms
sp9-cmdline`. linux-surface의 iptsd에는 [userspace/iptsd](../userspace/iptsd/README.ko.md)의 펜 패치가 하나도 없다.
`sp9-digitizerd`에는 그 처리가 들어 있다.

### 커널 명령줄(sp9-cmdline)

`sp9-cmdline`은 `/etc/cmdline.d/sp9-platform.conf`(`/usr/share/sp9-platform/cmdline`의 매개변수, 지금은
`pci=hpiosize=0`)를 쓴다. mkinitcpio는 unified kernel image(UKI)를 만들 때만 그 디렉터리를 읽는다.
매개변수가 커널에 닿게 하려면:

1. `/etc/mkinitcpio.d/linux-surface.preset`에서 `default_image=`를 주석 처리하고 `default_uki=`의 주석을 푼다
   (preset에 `fallback_` 줄이 있으면 그것도 같게). UKI는 EFI 시스템 파티션의 `EFI/Linux/`에 놓여야 한다:
   기본 경로의 `/efi`를 사용하는 EFI 시스템 파티션이 마운트된 곳으로 맞춘다.
2. 자신의 매개변수, 곧 `root=…`와 지금 부트 로더가 넘기는 그 밖의 것을 `/etc/kernel/cmdline`이나
   `/etc/cmdline.d/`의 다른 파일에 넣는다. mkinitcpio 42는 둘을 합친다. 자신의 `root=`가 없으면 UKI가
   루트 파일 시스템을 찾지 못한다.[^cmdline-fallback]
3. `EFI/Linux/*.efi`의 UKI를 스스로 찾는 부트 로더를 쓴다: systemd-boot가 그렇다.
   `/boot/loader/entries/`에 있던 일반 이미지용 이전 항목은 매개변수를 받지 않는다. 제거하거나 예비로 남겨 둔다.
4. `sp9-cmdline`을 설치하거나 제거한 뒤, 그리고 위 파일을 바꾼 뒤에는 `sudo mkinitcpio -P`를 실행한다.
   `sp9-cmdline`은 스스로 다시 만들기를 일으키지 않으므로,[^no-rebuild] 그렇지 않으면 다음 커널 업데이트에서야
   처음 반영된다.

[^cmdline-fallback]: 둘 다 없을 때만 mkinitcpio가 실행 중인 시스템의 `/proc/cmdline`을 넣는데, 이는
    chroot에서 이미지를 만들 때는 틀린 값(설치 매체의 명령줄)이다. 그리고
    `sp9-cmdline`의 파일이 있으면 그 대체 동작은 더 일어나지 않는다.

[^no-rebuild]: 패키지에서 읽은 것이다: 그 설치 스크립트는 안내만 출력하고, `sp9-platform`의 pacman 훅은
    자기 mkinitcpio drop-in만 지켜본다.

GRUB, 또는 일반 이미지용 systemd-boot 항목에서는 `sp9-cmdline`이 아무것도 하지 않는다. 빼고
`/usr/share/sp9-platform/cmdline`의 매개변수를 직접 더한다: GRUB은 `/etc/default/grub`의 `GRUB_CMDLINE_LINUX_DEFAULT`,
그다음 `sudo grub-mkconfig -o /boot/grub/grub.cfg`. systemd-boot는 `/boot/loader/entries/`에 있는 항목의
`options` 줄. 다른 부트 로더: [userspace/platform/README.md](../userspace/platform/README.ko.md).

### PSR

linux-surface의 커널은 이 패널에서 PSR2를 켜는데, 윈도우는 이를 꺼 둔다. `sp9-platform`은 부팅 때 i915
debugfs로 이를 PSR1로 제한하며(`sp9-psr1.service`), 이를 위해 쓸 수 있는 debugfs가 필요하다. 커널 lockdown은
debugfs를 읽기 전용으로 만든다. 그러면 유닛은 그 사실을 로그에 남기기만 한다. 그럴 때는 커널 명령줄에
`i915.enable_psr=1`을 직접 더한다. 이는 커널을 taint한다(flag 64) ([userspace/platform/README.md](../userspace/platform/README.ko.md)).

### Initramfs

`sp9-platform`은 mkinitcpio drop-in(`/etc/mkinitcpio.conf.d/sp9-platform.conf`, 전원 버튼과 볼륨 버튼을 위한
`pinctrl_tigerlake`)과, drop-in이 바뀌면 `mkinitcpio -P`를 실행하는 pacman 훅을 설치한다. 그래서
첫 설치 때 mkinitcpio가 두 번, dkms의 훅에서 한 번 이 훅에서 한 번 돈다. 이는
해가 없다. linux-surface의 Arch 커널에서는 `pinctrl_tigerlake`가 내장되어 있으므로 drop-in은 거기서 아무것도 바꾸지 않는다.

이미지에는 `surface_aggregator`도 DKMS 모듈도 없으므로,[^image-read] 루트 파일 시스템이 마운트될 때까지
Type Cover 키보드가 동작하지 않는다(추정; 해 보지 않음). 이는 디스크 암호화에서만 중요하다
([install-prepare.md](install-prepare.ko.md#3-디스크-암호화)): linux-surface 위키가 나열한 모듈을
`/etc/mkinitcpio.conf.d/` 아래 파일의 `MODULES=`에 더하고, `sudo mkinitcpio -P`를 실행하고, USB 키보드를 곁에 둔다.
그 목록으로 충분한지는 미확인이다.

[^image-read]: 기기에서 이미지를 읽었다.

DKMS 모듈을 설치했다면 재부팅 전에 [4절](#4-커널-모듈sp9-dkms과-secure-boot)을 읽는다.

## 4. 커널 모듈(sp9-dkms)과 Secure Boot

`sp9-dkms`는 이 프로젝트의 커널 패치를 linux-surface 커널용 DKMS 모듈로 담고,
`sp9-dkms-bluetooth`는 패치 0023과 0024(펜의 커버 결합)를 얹은 Bluetooth 코어를 담는다. 어떤 패치가
들어가고 왜인지는 [dkms/README.md](../dkms/README.ko.md)에 있다. DKMS는 헤더(`linux-surface-headers`)가 있는
설치된 모든 linux-surface 커널에 대해, 지금 그리고 나중에 커널이 들어올 때 이것들을 빌드한다(dkms의 pacman 훅;
[installing](../dkms/README.ko.md#설치)). Arch의 `dkms`는 `gcc`와 `make`에 의존하므로 빌드에 더 필요한 것이
없고, `/usr/bin`에 있으므로(Arch에서 `/usr/sbin`은 그곳으로의 링크다) `dkms status`가 일반 사용자로
동작한다.

- **새 linux-surface 커널 릴리스는 `sp9-dkms`가 그 릴리스에 맞게 업데이트될 때까지 기본 모듈로 돈다.** 각
  `sp9-dkms` 릴리스는 자기가 생성되고 시험된 linux-surface 커널 릴리스를 지원한다
  (`cat /usr/src/sp9-*/kernels`). 그 밖의 릴리스에서는 DKMS가 빌드를 건너뛰고(실패하지 않는다) 커널 자체
  모듈이 올라오며, 이 프로젝트의 카메라, USB-C, Type Cover, 터치, 펜 결합 수정이 빠진다
  ([커널 업데이트](install.ko.md#커널-업데이트)). 새 릴리스를 지원하는 `sp9-dkms` 업데이트가 있으면
  저장소로 들어온다. `sp9-ctl packages`는 이 상태를 "not covered"로 보여 준다.
  pacman은 `linux-surface`를 제자리에서 바꾸므로, 되돌아갈 이전 커널이 남지 않는다. 지원 범위 안의
  커널을 유지하려면 `/etc/pacman.conf`에서 linux-surface의 패키지를 고정하고, `sp9-dkms`가 새 릴리스를 나열하면
  그 줄을 지운다:

  ```ini
  # /etc/pacman.conf, section [options]
  IgnorePkg = linux-surface linux-surface-headers
  ```

  그러면 `pacman -Syu`가 이 패키지들에 대해 "ignoring package upgrade"를 출력한다. Arch는 일반적으로 부분 업그레이드를
  지원하지 않는다. 커널을 헤더와 함께 고정하는 것은 흔한 예외다.
- **Secure Boot.** Arch의 linux-surface 커널은 서명되지 않은 모듈을 올리므로, 이 모듈들을 위해 키를 등록할
  필요가 없다(dkms가 거기서 자기 키로 무엇을 하는지는 [Secure Boot](../dkms/README.ko.md#arch)에 있다).

`sp9-ctl packages`와 `sp9-dkms-status`는 모듈마다 DKMS 빌드, 커널 자체의 사본, 또는 아무것도 아닌 것 중
무엇이 올라왔는지 보여 주고, 실패한 빌드를 로그와 함께 알려 준다.

### 점검

한 번 재부팅해 커널 명령줄, initramfs, PSR, 커널 모듈을 적용한 뒤 다음 명령으로 점검한다.

```sh
sp9-ctl packages                                   # versions, the sp9-dkms modules of the running kernel, the update command
sudo /usr/lib/sp9-helper/post-install-check.sh     # report in ~/sp9-check-<host>-<id>/
```

[보고서를 읽는다](install.ko.md#진단). 실험 단계인 카메라 패키지도 설치하려면 [5절](#5-카메라실험적)을 따른다.
그렇지 않으면 바로 [설치를 확인한다](#6-확인).

## 5. 카메라(실험적)

`sp9-libcamera`는 [userspace/libcamera](../userspace/libcamera/README.ko.md)의 패치를 얹은 libcamera 0.8.0을
자체 prefix에 설치하고, 그것에 대해 빌드한 PipeWire libcamera 플러그인을 함께 설치하며, WirePlumber가 배포판의
플러그인 대신 그 플러그인을 올리게 한다. 배포판의 어떤 것도 대체되지 않는다. 직접 골라 설치하는 것이고, 아무것도 이를 끌어오지 않는다:

```sh
sudo pacman -S sp9-libcamera
systemctl --user restart wireplumber
```

패키지가 없으면 카메라가 Arch의 libcamera(0.7)를 거친다. 0.7.2에서(측정) 처리된 이미지에
480픽셀마다 자홍색 줄이 생기고, 노출과 화이트 밸런스가 프레임의 왼쪽 위 모서리를 따르고, 시작 뒤 노출이
진동하고, 후면 카메라에 자동 초점이 없고, WirePlumber가 도는 동안 후면 렌즈와 센서에 전원이 계속
들어가 있다. 패키지가 무엇을 바꾸는지, 제거하지 않고 끄는 방법, 그리고 위험은
[packaging/libcamera/README.md](../packaging/libcamera/README.ko.md)에 있다.[^libcamera-risk]

[^libcamera-risk]: 빌드 대상이 된 PipeWire 버전에 묶여 있으므로, 다음 시리즈로의 PipeWire 업데이트는
    다시 빌드한 패키지를 기다린다.

<a id="9-확인"></a>

## 6. 확인

```sh
uname -r                                           # contains "surface"
cat /proc/cmdline                                  # contains pci=hpiosize=0 when sp9-cmdline took effect
sp9-ctl packages
systemctl status sp9-helperd sp9-digitizerd sp9-psr1
sudo cat /sys/kernel/debug/dri/0000:00:02.0/i915_edp_psr_status    # PSR mode: PSR1 enabled
```

더 많은 점검과 설치 후 점검: [install.md](install.ko.md#설치-점검). 하드웨어에서 기대할 것은
[hardware-status.md](hardware-status.ko.md)에 있다. 시험 보고를 환영한다([install.md](install.ko.md#본-것-보고하기)).

<a id="8-패키지가-다루지-않는-것"></a>

## 7. 패키지가 다루지 않는 것

- 펌웨어와 마이크로코드: `linux-firmware-intel`, `wireless-regdb`, `intel-ucode`(1절).
- `userspace/platform`의 선택 파일(코덱 핀 패치, 레거시 오디오, 최대 절전 뒤 재부팅):
  `/usr/share/sp9-platform/optional/` 아래에 설치되고 필요할 때 직접 복사한다. 현재 펌웨어에서는 어느 것도 필요 없다.
- debugfs가 잠긴 곳의 `i915.enable_psr=1`(3절), 그리고 UKI 부트 로더가 아닌 부트 로더에서의 커널 명령줄
  (3절).
- 설치 후 점검이 호출하는 도구([install-from-source.md](install-from-source.ko.md#3-nixos-모듈이-하는-설정-중-직접-재현해야-하는-것)의
  `diagnostics.enable` 행; `sp9-helper`의 선택적 의존성이 Arch 패키지 이름을 알려 준다): 원하는 것을 설치한다.
- [userspace/pen](../userspace/pen/README.ko.md)의 펜 프로토타입: 그것들이 하던 일을 도우미가 한다.

## 유지보수

<a id="6-업데이트"></a>

### 업데이트

업데이트는 배포판의 업데이트와 함께 패키지 관리자로 들어온다:

```sh
sudo pacman -Syu
```

- 새 linux-surface 커널은 linux-surface의 저장소에서 들어온다. `sp9-dkms` 업데이트가 그 커널을 지원할 때까지 DKMS는
  그것을 건너뛰고 커널 자체 모듈이 올라온다(4절). `sp9-ctl packages`는 "not covered"라고 한다.
- `sp9-ctl packages`(`sp9-ctl status`에도 포함)는 설치된 버전을 나열하고 업데이트 명령을 출력한다.
  도우미는 패키지 데이터베이스와 DKMS 상태를 읽기만 한다. 아무것도 내려받거나 설치하지 않는다.
- 선택: `sudo systemctl enable --now sp9-update-check.timer`는 하루에 한 번 저장소에 더 새로운 `sp9` 패키지가
  있는지 확인하고, `sp9-ctl packages`가 보여 주는 알림("ReleaseNotice")을 남긴다: root 코드 없음, 부분
  업그레이드 없음, 설치하는 것 없음.[^update-check]
- 저장소 키의 변경(갱신된 서명 서브키)은 `sp9-keyring`의 업데이트로, 이전 키가 만료되기 한참 전에
  들어온다.

[^update-check]: 권한 없는 동적 사용자로 sync 데이터베이스의 개인 사본에 대해 `checkupdates`(패키지
    `pacman-contrib`와 `fakeroot`)를 실행한다.

<a id="7-모두-제거"></a>

### 모두 제거

`pacman -R`은 `/etc`에서 바뀐 파일의 `.pacsave` 사본을 남기고 유닛을 비활성화하지 않는다:

```sh
sudo systemctl disable --now sp9-helperd sp9-digitizerd
sudo pacman -Rns $(pacman -Qq | grep '^sp9')
sudo rm -rf /etc/sp9 /var/lib/sp9 /etc/iptsd.d/zz-sp9-helper.conf \
    /var/lib/private/sp9-update-check /var/cache/private/sp9-update-check   # the last two: the release check
sudo pacman-key --delete FINGERPRINT               # then remove the [sp9] section from /etc/pacman.conf
sudo mkinitcpio -P                                 # if sp9-cmdline was installed: UKIs without its parameters
```

`sp9-dkms`(와 `sp9-dkms-bluetooth`)를 제거하면 모든 커널에서 그 모듈이 제거된다. 다른 부트 로더에 직접 더한
매개변수는 남는다. linux-surface의 커널과 저장소는 linux-surface 위키에 적힌 대로 제거한다. 그 커널을
제거하기 전에 다른 커널을 설치해 두고 그것으로 부팅한다.
