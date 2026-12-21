<!-- source-blob: 9e0d7ed24c9d -->
# NixOS

**지원하는 구성이다.** 개발 기기에서는 윈도우와 NixOS를 듀얼 부트로 쓴다.
[하드웨어 상태](hardware-status.ko.md)는 이 구성에서 측정했다.

- **처음 설치할 때** [기기를 준비하고](#1-기기-준비) 배포판 커널로 NixOS를 설치한 뒤 이 저장소의 모듈과 커널을 켠다.
  마지막으로 [설치를 확인한다](#5-확인).
- **이미 설치했다면** [되돌리기](#6-되돌리기), [설치 후 관리](#7-설치-후), [모듈 옵션](nixos.ko.md)을 참고한다.

이 페이지는 이 기기에 고유한 것만 다룬다. [NixOS 매뉴얼](https://nixos.org/manual/nixos/stable/#sec-installation)의
설치 장과 flake를 안다고 가정한다. 아래의 동작하는 구성은 설치된 기기에서 읽은 것이다. 이 형태로 실행한 적이 없는 단계는
**시험하지 않음**으로 표시한다([목록](#이-안내에서-시험하지-않은-부분)).[^not-logged]

[^not-logged]: 설치할 때 실행한 개별 명령은 기록하지 않았다.

## 표 하나로 보는 구성

| 항목 | 동작하는 구성 | 이유 |
|---|---|---|
| 윈도우 | 유지, 듀얼 부팅 | 선택. 여기서는 추가 분석의 기준으로 남겼다. Surface 펌웨어 업데이트(UEFI, SAM, 터치, PD 컨트롤러)는 Windows Update로 온다 |
| UEFI Secure Boot와 Secure Core | 둘 다 끔(Secure Boot "None") | NixOS의 systemd-boot와 이 저장소의 커널은 서명되지 않았다 |
| NixOS 루트 | C:를 줄여 만든 빈 공간에 ext4 파티션 하나, 암호화하지 않음 | |
| `/boot` | 윈도우와 함께 쓰는 기존 260 MiB EFI 시스템 파티션 | 따로 만들 것이 없었다. 작다: [부트 파티션](#부트-파티션과-세대-한도) 참고 |
| 부트 로더 | systemd-boot | |
| 스왑 | zram만 | 최대 절전은 쓰지 않으며 디스크 스왑 없이는 동작할 수 없다 |
| 첫 부팅 | 배포판 커널(nixpkgs) | 이 저장소의 커널을 가진 바이너리 캐시가 없다. 첫 부팅 뒤 기기에서 빌드한다 |
| 그 뒤의 커널 | 이 flake의 7.3.4(`uname -r`이 `7.3.4`를 출력) | |
| 커널 매개변수 | 기기용은 없음: `kernelParams.psr`와 `kernelParams.hpiosize`는 끔 | 이 커널에서는 필요 없다고 측정했다([nixos.md](nixos.ko.md), 옵션 표) |
| 기기 도우미 | 동작하는 구성에서는 켬. 선택 사항 | |

## 1. 기기 준비

윈도우, 디스크, UEFI 설정: [install-prepare.md](install-prepare.ko.md). 이 경로에서는 Secure Boot가 "None"이어야
한다. NixOS 파티션에 커널 빌드 트리가 들어갈 자리를 남기고, 충전기를 가까이 둔다. 커널을 기기에서 빌드한다.

## 2. 파티션, 포맷, 마운트

USB에서 NixOS 설치 프로그램[^installer]으로 부팅하고, root가 되어 네트워크에 연결한다(`nmtui`).

아래 명령은 동작하는 구성의 배치를 만든다. **쓰인 그대로는 시험하지 않음**.[^not-logged] 쓰기를 하는 명령을 실행하기 전에
모든 장치 이름을 자신의 `lsblk` 출력과 대조한다.

```sh
lsblk -o NAME,SIZE,FSTYPE,PARTLABEL /dev/nvme0n1
# Expect: p1 vfat "EFI system partition" 260M, p2 16M (MSR), p3 ntfs (C:), p4 ntfs about 1.4G (recovery),
# and free space between p3 and p4. If it looks different, stop.

nix-shell -p gptfdisk                               # provides sgdisk
sgdisk -p /dev/nvme0n1                              # "Total free space" must be the space you made
sgdisk -n 0:0:0 -t 0:8300 -c 0:root /dev/nvme0n1    # one partition over the largest free block
sgdisk -v /dev/nvme0n1 && sgdisk -p /dev/nvme0n1
udevadm settle
lsblk -o NAME,SIZE,FSTYPE,PARTLABEL /dev/nvme0n1   # the new partition: PARTLABEL root, no FSTYPE
readlink -f /dev/disk/by-partlabel/root            # must name that partition; if it names another disk, stop

mkfs.ext4 -L nixos /dev/disk/by-partlabel/root

mount /dev/disk/by-partlabel/root /mnt
mkdir -p /mnt/boot
mount -o fmask=0077,dmask=0077 /dev/nvme0n1p1 /mnt/boot    # the existing EFI system partition. Never format it
ls /mnt/boot/EFI                                           # Microsoft and Boot must be listed
```

[^installer]: 동작하는 구성은 26.05 minimal 이미지로 설치했다.

### 부트 파티션과 세대 한도

이 배치에서 `/boot`는 윈도우도 쓰는 260 MiB EFI 시스템 파티션이다. systemd-boot는 세대마다 커널과 initrd를
거기에 두고, 오래된 것을 지우기 전에 새 세대의 파일을 먼저 쓰므로, 파티션에 한도보다 한 벌 더 들어가야 한다. 넘치면
`nixos-rebuild switch`가 "No space left"로 실패한다. 그래서 동작하는 구성은 부트 메뉴를 두 세대로 제한한다:[^esp-usage]

```nix
boot.loader.systemd-boot.configurationLimit = 2;
```

대가는 부트 메뉴에 두 세대만 있다는 것이다. 커널을 바꾸는 재빌드 전에 현재 세대가 부팅에 성공한 적이 있는 세대인지 확인한다.

[^esp-usage]: 두 세대일 때 시험 기기에서 파티션이 57 % 찼다(146 MiB).

**더 나은 배치, 시험하지 않음**: `/boot`용으로 2 GiB XBOOTLDR 파티션을 따로 두고, EFI 시스템 파티션은
`/efi`에 마운트한다. 그러면 커널과 initrd는 XBOOTLDR 파티션으로 가고, EFI 시스템 파티션에는 systemd-boot 자신만 있으며,
세대 한도가 필요 없다.[^xbootldr-planned]

이것은 2단계의 일부를 대신한다. 루트 파티션보다 먼저 XBOOTLDR 파티션을 만들고, `/mnt/boot`에 EFI 시스템 파티션 대신
그것을 마운트한다.

```sh
sgdisk -n 0:0:+2G -t 0:ea00 -c 0:xboot /dev/nvme0n1     # before the root partition (sgdisk -n 0:0:0 ... root)
udevadm settle && readlink -f /dev/disk/by-partlabel/xboot   # must name the new partition on nvme0n1
mkfs.fat -F 32 -n xboot /dev/disk/by-partlabel/xboot
# then create, format and mount the root partition as above, but without the /mnt/boot mount
mkdir -p /mnt/boot /mnt/efi
mount -o fmask=0077,dmask=0077 /dev/disk/by-partlabel/xboot /mnt/boot
mount -o fmask=0077,dmask=0077 /dev/nvme0n1p1 /mnt/efi
```

```nix
boot.loader.efi.efiSysMountPoint = "/efi";
boot.loader.systemd-boot.xbootldrMountPoint = "/boot";
```

[^xbootldr-planned]: 이 배치는 시험 기기용으로 계획했지만 쓰지 않았다.

**디스크 암호화, 시험하지 않음**: 동작하는 구성은 암호화하지 않았다. LUKS를 쓰면
[install-prepare.md](install-prepare.ko.md#3-디스크-암호화)의 모듈을 `boot.initrd.availableKernelModules`에 넣고
USB 키보드를 연결해 둔다.

## 3. 배포판 커널로 NixOS 설치

먼저 이 저장소 없이 설치한다. 커널은 설치 매체에서 빌드하지 않는다. 첫 부팅은 바이너리 캐시의 nixpkgs 커널을 쓰고,
이미 부팅되는 시스템은 되돌아갈 곳이 된다.

```sh
nixos-generate-config --root /mnt
```

`hardware-configuration.nix`를 확인한다. `/`와 `/boot`의 `fileSystems` 항목이 있고 `swapDevices`가 비어 있어야 한다.

최소 호스트 구성이다. **쓰인 그대로는 시험하지 않음**.[^minimal-config] 자리표시자를 바꾸고, 데스크톱, 사용자 등은
여느 NixOS 기기처럼 추가한다. 두 파일 모두 생성된 `hardware-configuration.nix` 옆인 `/mnt/etc/nixos`에 둔다.

[^minimal-config]: 시험 기기가 쓰는 구성을 줄인 것이다. 그 구성은 더 큰 다중 호스트 flake의 일부다.

`flake.nix`:

```nix
{
  inputs.nixpkgs.url = "github:nixos/nixpkgs/nixos-unstable";

  outputs = { nixpkgs, ... }: {
    nixosConfigurations.sp9 = nixpkgs.lib.nixosSystem {
      system = "x86_64-linux";
      modules = [ ./configuration.nix ];
    };
  };
}
```

`configuration.nix`:

```nix
{ pkgs, ... }:
{
  imports = [ ./hardware-configuration.nix ];

  boot.loader.systemd-boot.enable = true;
  boot.loader.efi.canTouchEfiVariables = true;
  boot.loader.systemd-boot.configurationLimit = 2;   # only when /boot is the 260 MiB EFI system partition

  boot.kernelPackages = pkgs.linuxPackages_latest;   # first boot; the device module replaces it in step 4

  zramSwap.enable = true;                            # no swap partition, no hibernation

  networking.networkmanager.enable = true;
  hardware.bluetooth.enable = true;                  # the pen's button, battery level and haptics
  services.pipewire = {                              # the device module only adds configuration to PipeWire
    enable = true;
    alsa.enable = true;
    pulse.enable = true;
  };

  users.users.YOU = { isNormalUser = true; extraGroups = [ "wheel" "networkmanager" ]; };

  system.stateVersion = "26.05";                     # the release of the installer you used
}
```

```sh
nixos-install --root /mnt --flake /mnt/etc/nixos#sp9
umount -R /mnt
reboot
```

첫 부팅에서:

- systemd-boot에 NixOS 세대와 "Windows Boot Manager"가 보여야 한다. 윈도우 항목은 systemd-boot가 스스로 추가한다.[^windows-entry]
  윈도우용 펌웨어 자체의 부트 항목은 설치로 바뀌지 않는다.
- 배포판 커널에서는 터치, 펜, 카메라를 기대하지 않는다. linux-surface 패치가 없다.[^first-boot]

[^windows-entry]: 동작하는 구성에 이 항목이 있다. 그 메뉴 항목으로 윈도우를 시작하는 것은 [nixos.md](nixos.ko.md)에
    아직 확인되지 않은 것으로 올라 있다.

[^first-boot]: 이 단계에서 무엇이 동작하고 무엇이 동작하지 않는지는 기록하지 않았다.

## 4. 이 저장소의 모듈과 커널 켜기

flake를 입력으로 추가하고 그 모듈을 가져온다. 모듈은 사용자의 `nixpkgs`로 빌드되므로, 입력이 그것을 따르게 한다.

`flake.nix`:

```nix
{
  inputs = {
    nixpkgs.url = "github:nixos/nixpkgs/nixos-unstable";
    surface-pro-9-linux = {
      url = "github:joonhoekim/surface-pro-9-linux";
      inputs.nixpkgs.follows = "nixpkgs";
    };
  };

  outputs = { nixpkgs, surface-pro-9-linux, ... }: {
    nixosConfigurations.sp9 = nixpkgs.lib.nixosSystem {
      system = "x86_64-linux";
      modules = [
        ./configuration.nix
        surface-pro-9-linux.nixosModules.default
      ];
    };
  };
}
```

`configuration.nix`에 추가하는 것. 동작하는 구성이 설정하는 옵션이고, 나머지는 모두 기본값이다:

```nix
  hardware.surface-pro-9.enable = true;

  # Compile the kernel through ccache: a later change to a patch recompiles only the changed objects.
  hardware.surface-pro-9.kernel.ccacheDir = "/var/cache/ccache";

  # Not needed on this repository's kernel (measured). Keep both on with a distribution kernel.
  hardware.surface-pro-9.kernelParams.psr = false;
  hardware.surface-pro-9.kernelParams.hpiosize = false;

  # Optional: the device helper (sp9-helperd, sp9-ctl).
  hardware.surface-pro-9.helper.enable = true;
```

기본값만으로 플랫폼 파일, 터치 데몬, 패치한 카메라 스택, 진단 도구가 이미 켜진다.[^defaults]
`hardware.surface-pro-9.touch.daemon = "digitizerd"`는 iptsd를 이 저장소 자체의 터치·펜 데몬으로 바꾼다
([digitizerd.md](digitizerd.ko.md)). 시험 기기는 이것을 쓴다. 전체 옵션 표는 [nixos.md](nixos.ko.md)에 있다.
nixos-hardware의 `microsoft-surface` 모듈을 이것과 함께 가져오지 않는다. 둘 다 커널을 정의한다.

[^defaults]: 이 저장소의 펜 패치와 기기 프리셋을 넣은 iptsd, 스피커 필터 체인, 마이크 기본 이득, 반향 제거 소스,
    가속도계 규칙을 넣은 iio-sensor-proxy(지원하는 데스크톱에서 자동 회전), 패치한 libcamera로 빌드한 PipeWire와
    WirePlumber, 진단 도구가 켜진다. 펜 도구(`pen.enable`)와 코덱 패치는 꺼져 있다. 첫 빌드는 libcamera, PipeWire,
    WirePlumber도 컴파일한다.

빌드하고 부팅한다:

```sh
# Once, for the first build that uses kernel.ccacheDir: the directory is created by the system
# that is being built, so it does not exist yet.
sudo install -d -m 2770 -o root -g nixbld /var/cache/ccache

sudo nixos-rebuild build --flake .#sp9 --option extra-sandbox-paths /var/cache/ccache
sudo nixos-rebuild boot  --flake .#sp9 --option extra-sandbox-paths /var/cache/ccache
sudo reboot
```

이후의 재빌드에는 `--option`이 필요 없다. 모듈이 디렉터리를 Nix 샌드박스에 추가한다.

- **빌드 시간.** 커널은 로컬에서 빌드한다. 처음에는 약 1.5시간, `kernel.ccacheDir`을 쓰면 패치를 바꾼 뒤 약 20분이다.[^build-time]
  커널 설정을 바꾸면 거의 모든 것을 다시 컴파일한다. 도중에 기기가 절전에 들어가지 않도록 AC 전원에 연결하고 덮개를 연 채로 실행한다.
- **ccache.** 캐시는 최대 10 GiB까지 커진다. 이것을 쓰면 커널 출력이 캐시 내용에 따라 달라지는데, Nix는 이를 검사할 수 없다.
  순수한 빌드를 원하고 바꿀 때마다 전체 빌드 시간을 받아들일 수 있다면 이 옵션을 뺀다.
- **다른 기기에서 빌드, 시험하지 않음**: `nixos-rebuild --build-host <x86_64 NixOS host>`가 동작할 것이다. 실행한 적은 없다.
- **업데이트.** `nix flake update surface-pro-9-linux` 뒤에 재빌드한다. `kernel/` 아래나 `nix/kernel.nix`가 바뀌면
  커널을 다시 빌드한다.

[^build-time]: 이 CPU(i5-1235U)에서.

## 5. 확인

```sh
uname -r                          # 7.3.4
cat /proc/cmdline                 # neither i915.enable_psr nor pci=hpiosize
cat /proc/sys/kernel/tainted      # 0
sudo cat /sys/kernel/debug/dri/0000:00:02.0/i915_edp_psr_status    # "PSR mode: PSR1 enabled"
journalctl -b | grep 'Loading config /etc/iptsd'                   # iptsd.conf, then iptsd.d/surface-pro-9.conf (touch.daemon = "iptsd")
cat /sys/bus/iio/devices/iio:device*/in_accel_hysteresis 2>/dev/null   # 0: the sensor rule applied
cam -l                            # both cameras, from the patched libcamera 0.8.0
bootctl status                    # Secure Boot: disabled, systemd-boot on the EFI system partition
```

그다음 이 저장소의 클론에서 설치 후 점검을 실행하고, 도우미가 있으면 `sp9-ctl status`도 실행한다
([install.md](install.ko.md#설치-점검)):

```sh
git clone https://github.com/joonhoekim/surface-pro-9-linux
sudo surface-pro-9-linux/tools/linux/post-install-check.sh
less ~/sp9-check-*/summary.txt
```

먼저 마주칠 것은 [기능별 동작과 한계](install-reference.ko.md#먼저-마주칠-알려진-한계)에 있다.

## 6. 되돌리기

- **세대가 부팅되지 않는다.** systemd-boot 메뉴에서 이전 세대를 고른다. 메뉴에는 키보드가 필요하다. USB 키보드를 가까이
  둔다.[^cover-boot-menu] 세대 한도가 2이면 이전 세대는 정확히 하나다.
- **배포판 커널로 돌아가기.** `hardware.surface-pro-9.kernel.enable = false;`는 모듈의 나머지를 유지하고 호스트 자신의
  `boot.kernelPackages`로 돌아간다. 이때 `kernelParams.psr`와 `kernelParams.hpiosize`를 기본값(켬)으로 되돌린다.
  비교를 위해 이 커널 옆에 배포판 커널 세대를 두는 방법도 이것이다.
- **모듈 없이.** `hardware.surface-pro-9.enable = false;`.
- **설치 프로그램에서 복구.** 2단계처럼 마운트하고 `nixos-enter --root /mnt`를 쓴다.
- **NixOS를 지우고 윈도우만 남기기, 시험하지 않음.**[^remove-untested] 윈도우에서 관리자로: "Linux Boot Manager"
  펌웨어 항목을 지운다(`bcdedit /enum firmware`, 그다음 `bcdedit /delete {identifier}`). EFI 시스템 파티션을 마운트하고
  (`mountvol S: /s`) `S:\EFI\systemd`, `S:\loader`, `S:\EFI\nixos`를 지운다.[^esp-dirs] `diskpart`로 리눅스 파티션을
  지우고[^diskpart] C:를 빈 공간으로 확장한다(C:와 빈 공간 사이에 아무것도 없을 때만 가능). Secure Boot를 "Microsoft Only"로
  되돌린다.

[^cover-boot-menu]: 부트 메뉴에서 Type Cover는 미확인이다.

[^remove-untested]: 시험 기기에서는 이 중 아무것도 하지 않았다. 윈도우 명령은 일반적인 윈도우 지식이다.

[^esp-dirs]: NixOS 커널과 initrd는 `\EFI\nixos` 아래에 있다. 디렉터리 이름은 동작하는 구성의 것이다. 부트 로더는
    `\EFI\systemd\systemd-bootx64.efi`이고 부팅한 initrd는 `\EFI\nixos` 아래에 있으며, 둘 다 기기에서 읽었다.
    `\loader`는 systemd-boot가 항목을 두는 곳이다.

[^diskpart]: `list partition`으로 보고, `delete partition override` 전에 선택한 것이 리눅스 파티션인지 크기와 유형으로
    확인한다.

## 7. 설치 후

- **펌웨어 업데이트**는 윈도우를 남겼다면 Windows Update로 온다([기능별 동작과 한계](install-reference.ko.md#먼저-마주칠-알려진-한계)).
- **`/boot`의 빈 공간**: `/boot`가 EFI 시스템 파티션이면 가끔 `df -h /boot`로 확인한다.
- **커널 작업.** 드라이버를 바꿀 때마다 커널 전체를 다시 빌드하면 느리다. [nixos.md](nixos.ko.md)는 부팅한 커널에 맞춰
  모듈 하나만 다시 빌드하는 루프를 설명한다([`tools/linux/kmod-dev.sh`](../tools/linux/kmod-dev.sh)).

## 이 안내에서 시험하지 않은 부분

위에서 시험 기기에서 하지 않았거나 기록하지 않은 것을 설명하는 문장들(준비 단계는
[따로 목록](install-prepare.ko.md#이-페이지에서-시험하지-않은-부분)이 있다):

1. 쓰인 그대로의 파티션, 포맷, 마운트 명령.
2. XBOOTLDR 배치와 그 부트 로더 옵션 두 개.
3. 디스크 암호화와 그것을 위한 initrd 모듈 목록.
4. 쓰인 그대로의 최소 `flake.nix`와 `configuration.nix`, 그리고 그것으로 하는 `nixos-install`.[^item-config]
5. 쓰인 그대로의 `nixos-rebuild build` / `boot` 명령.
6. systemd-boot 메뉴 항목으로 윈도우 시작.
7. 부트 메뉴에서 Type Cover 키보드.
8. 다른 기기에서 빌드.
9. NixOS를 다시 지우기.
10. 윈도우 펌웨어 업데이트 뒤의 부트 순서.

[^item-config]: 모듈, 그 옵션, 커널은 실제로 쓰는 것이다. 이를 둘러싼 호스트 구성은 다르다.
