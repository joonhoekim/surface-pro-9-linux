<!-- source-blob: 56d62e0931e8 -->
# kernel/

고정된 base 위에 얹는 패치 시리즈다. 커널 포크는 없다. base를 받아 linux-surface 시리즈와
`patches/`를 차례로 `git am`으로 적용하고 빌드한다.
각 패치의 출처, 저자, 상태, 근거는 [PROVENANCE.md](PROVENANCE.ko.md)에 있다.

## 기반

| 층 | 값 |
|---|---|
| 업스트림 | stable `v7.3.4` (`7595a62d45ee1a2297eafa5f2ef5d0a45142d84d`) |
| linux-surface | `ea852b4eff5ed641571e13766bda5bd9cf121983` 시점 [linux-surface/linux-surface](https://github.com/linux-surface/linux-surface)의 `patches/7.3/0001`–`0015` (47 커밋, `patches/7.3/BASE` = `v7.3.4`) |
| 이 저장소 | [`patches/`](patches/), 파일 이름 순서 |

linux-surface 시리즈는 복사하지 않고 커밋으로 고정한다. 공개 git 저장소이므로 커밋 해시만으로 정확히 재현되고,
파일 15개를 복사하면 출처 추적과 갱신 작업만 늘어난다.

## 트리 만들기

```sh
git clone --depth 1 -b v7.3.4 https://git.kernel.org/pub/scm/linux/kernel/git/stable/linux.git linux-sp9
git clone https://github.com/linux-surface/linux-surface.git
git -C linux-surface checkout ea852b4eff5ed641571e13766bda5bd9cf121983
cd linux-sp9
git am ../linux-surface/patches/7.3/*.patch                    # 15 files, 47 commits (whitespace warnings only)
git am /path/to/surface-pro-9-linux/kernel/patches/*.patch     # in order
```

정확히 이 순서(v7.3.4 → linux-surface 47 커밋 → 0001–0017)로 3-way 병합 없이 모두 깨끗하게 적용되는 것을
확인했다. 0018–0022는 부팅한 커널과 같은 트리의 커밋에서 내보냈다(`tools/linux/kmod-dev.sh patch`). 0023은 같은
모듈 개발 트리에서 나왔고, 거기서 `bluetooth.ko`로 빌드해 부팅한 커널에 올렸다. 0025와 0026은 거기서 `ov5693.ko`와
`ov13858.ko`로 빌드해 같은 방식으로 올렸고, 0029는 `vd55g0.ko`로, 0032는 `intel_pmc_core.ko`로 0001–0031
커널에 올렸다. 0033은 거기서 `ithc.ko`로 빌드해 0001–0032 커널에 올렸다.

빌드와 부팅은 Nix 경로로 확인했다. Surface Pro 9은 [`nix/kernel.nix`](../nix/kernel.nix)가 같은 tarball에
linux-surface 파일 15개와 0001–0022(모두 37개)를 `patch -p1`로 적용해 빌드한 커널(`uname -r` = `7.3.4`)로 부팅한다.
패치별 기기 측정은 PROVENANCE.md에 있다. 0022는 후면 렌즈 장치가 만들어지는 것을 한 번의 부팅에서만 확인했다(여러 번의
부팅에 걸친 확인은 없다). 0023은 처음에 그 커널에 올린 모듈로 시험했고, 그 뒤 기기는 0001–0023 전부(38개 파일)로
빌드한 커널로 부팅했으며, 그 위에서 펜의 커버 결합과 재연결을 다시 확인했다.
그 뒤 0001–0024, 0001–0026(41개 파일), 0001–0028, 0001–0029, 0001–0031로 빌드한 커널로 부팅했다. 0029는
처음에 0001–0028 커널에 모듈로 올렸다. 시험 결과의 각 행에는 그 결과를 얻은 커널의 패치 범위가 적혀 있다. 기능별
기기 결과는 [docs/research/gaps](../docs/research/gaps/README.ko.md)와
[docs/test-results.md](../docs/test-results.ko.md)에 있다.
아래에 설명하는 `git am` 트리나 `build-kernel.sh`(.deb) 경로로는 끝까지 빌드해 본 적이 없다.

## 설정

`config/sp9.config`는 linux-surface의 `configs/surface-7.3.config` 다음에 병합한다. 시리즈가 쓰지만
linux-surface 설정 조각에 없는 옵션만 담았다(IPU6, OV13858, 0028의 VD55G0 드라이버, Type-C UCSI와
`UCSI_SURFACE_HID`, LED 클래스와 `LEDS_BRIGHTNESS_HW_CHANGED`).
배포판 설정에서 시작한다(`x86_64_defconfig`에는 노트북 장치 대부분이 빠져 있다).
Nix 빌드의 실행 중인 커널에는 linux-surface 설정 조각의 옵션 41개와 `sp9.config`의 옵션 9개가 모두
적용되어 있다(`/proc/config.gz`와 비교).

```sh
cp /boot/config-"$(uname -r)" .config        # or the kernel configuration of the distribution to install on
scripts/kconfig/merge_config.sh -m .config \
    ../linux-surface/configs/surface-7.3.config \
    /path/to/surface-pro-9-linux/kernel/config/sp9.config
scripts/config --set-str LOCALVERSION -sp9 \
    --set-str SYSTEM_TRUSTED_KEYS "" --set-str SYSTEM_REVOCATION_KEYS ""   # for a Debian/Ubuntu configuration
make olddefconfig
make -j"$(nproc)" bzImage modules
sudo make modules_install install
```

## 빌드

[`tools/linux/build-kernel.sh`](../tools/linux/build-kernel.sh)는 위 두 절에서 설명한 것을 그대로 한다.
x86-64 리눅스 호스트에서 실행한다. 결과는 `out/kernel/dist/`에 들어간다(SHA256SUMS 포함).

```sh
tools/linux/build-kernel.sh                  # linux-image, linux-headers .deb (make bindeb-pkg)
tools/linux/build-kernel.sh --tarball        # .tar.zst of boot/ + lib/modules/ for other distributions (make dir-pkg)
tools/linux/build-kernel.sh --prepare-only   # fetch, apply the patches, verify the configuration, then stop
```

- 고정값(`v7.3.4` 해시, linux-surface 커밋)은 스크립트 안에 있고, 이 문서와 다르면 스크립트가 멈춘다. `git am`이
  하나라도 실패하거나, 적용된 커밋 수가 패치 파일의 커밋 수와 다르면 멈춘다. 소스 트리는 패치가 바뀔 때만 다시
  만든다. `--clean`은 빌드 트리와 결과만 지운다.
- 시작 설정은 linux-surface가 Debian 패키지에 쓰는 Ubuntu mainline 설정(`pkg/debian/kernel/config.amd64`)이다.
  그 위에 `ubuntu.config`(디버그 정보와 모듈 압축 끔, 신뢰 키 목록 비움), `surface-7.3.config`, `sp9.config`,
  빌드 설정(LOCALVERSION, Rust 끔)을 `merge_config.sh`로 병합한다. 설정 조각이 요구한 옵션 중 하나라도
  `olddefconfig` 뒤에 값이 다르면 스크립트가 목록을 출력하고 멈춘다. `--base-config /boot/config-…`를 주면 대신
  설치할 배포판의 설정에서 시작한다.
- 릴리스는 `7.3.4-sp9`, 패키지 버전은 `7.3.4-<--revision>`이다. `linux-libc-dev`는 배포판의 것을 대체하지
  않도록 버린다. ccache가 있으면 쓴다.

### 서명

Secure Boot가 켜져 있으면 shim과 GRUB은 서명되지 않은 커널을 거부한다. linux-surface MOK의 개인 키는
linux-surface만 갖고 있으므로, 자기 MOK를 하나 더 등록한다. 키는 저장소에 두지 않는다. 스크립트는 저장소
디렉터리 안의 키 경로를 `--make-key`, `--sign-key`, `KBUILD_SIGN_KEY` 모두에서 거부한다. 유일한 예외는 작업
사본의 git-ignore된 `private/` 디렉터리다.

```sh
tools/linux/build-kernel.sh --make-key        # ~/.local/share/sp9-kernel/mok/MOK.key (0600), MOK.crt, MOK.der
sudo mokutil --import ~/.local/share/sp9-kernel/mok/MOK.der   # one-time password → reboot → MokManager: Enroll MOK → Continue → Yes → password
KBUILD_SIGN_KEY=~/.local/share/sp9-kernel/mok/MOK.key KBUILD_SIGN_CERT=~/.local/share/sp9-kernel/mok/MOK.crt \
    tools/linux/build-kernel.sh               # or --sign-key, --sign-cert
```

키를 주면 vmlinuz를 `sbsign`으로 서명해 .deb에 다시 넣고(또는 tarball 안의 것을 서명하고), 모듈도 같은 키로
서명한다(`MODULE_SIG_KEY`, 인증서는 커널에 내장된다).
키가 없으면 모듈은 빌드마다 만드는 임시 키로 서명된다. 그 키도 커널에 내장되므로 모듈은 lockdown에서도 올라간다.
서명 없이 빌드한 .deb는 설치 뒤
`sudo sbsign --key MOK.key --cert MOK.crt --output /boot/vmlinuz-7.3.4-sp9 /boot/vmlinuz-7.3.4-sp9`로 서명한다
(패키지를 다시 설치할 때마다).
linux-surface Debian 패키지가 담는 machine-keyring revert 패치
(`pkg/debian/kernel/0001-Partially-revert-integrity-…`)는 넣지 않았으므로, MOK로 서명한 DKMS 모듈은 Secure Boot에서
올라가지 않을 수 있다. 이 커널에는 DKMS 모듈이 필요 없다. [dkms/](../dkms/README.ko.md)는 이 커널의 대안이다.

### Surface Pro 9에 설치하기, 되돌리기

이 경로는 실행해 본 적이 없다. linux-surface 커널이 이미 설치된 Ubuntu에서 다음을 실행한다.

```sh
sudo apt install ./linux-image-7.3.4-sp9_*.deb ./linux-headers-7.3.4-sp9_*.deb   # the package hooks create the initramfs and the GRUB entry
```

GRUB은 버전이 가장 높은 커널을 기본으로 고르므로 `7.3.4-sp9`가 `7.3.x-N-surface`보다 앞선다. 처음에는
linux-surface 커널을 기본으로 고정하고 sp9은 한 번만 부팅한다.
GRUB 메뉴에서 Type Cover 키보드가 동작하는지는 확인되지 않았으므로, 이 방법은 메뉴 조작에 기대지 않는다.

```sh
sudo sed -i 's/^GRUB_DEFAULT=.*/GRUB_DEFAULT=saved/' /etc/default/grub && sudo update-grub
grep -o "menuentry '[^']*'" /boot/grub/grub.cfg                                 # check the entry names
sudo grub-set-default "Advanced options for Ubuntu>Ubuntu, with Linux <linux-surface release>"
sudo grub-reboot "Advanced options for Ubuntu>Ubuntu, with Linux 7.3.4-sp9"     # for the next boot only
sudo reboot
```

sp9 커널이 멈추면 전원 버튼을 10초 눌러 기기를 끈다. 다시 켜면 linux-surface 커널로 부팅한다. 제거:
`sudo apt remove linux-image-7.3.4-sp9 linux-headers-7.3.4-sp9`.
다른 배포판에서는 `--tarball` 결과를 `sudo tar -xf … -C /`로 풀고 `sudo depmod 7.3.4-sp9`를 실행한 뒤,
배포판 도구로 initramfs와 부트 로더 항목을 만든다
(`kernel-install add 7.3.4-sp9 /boot/vmlinuz-7.3.4-sp9` 또는 비슷한 것).

## 영역별 패치

| 영역 | 패치 | 내용 |
|---|---|---|
| 카메라: 전면 OV5693 | 0001–0006 | 업스트림(v7.4) 백포트. ipu-bridge가 IPU6(TGL, ADL-P, ADL-N)의 OV5693 endpoint에 `clock-noncontinuous`를 더하고, ov5693은 그러면 stream-on 전에 `MIPI_CTRL00`(0x4800)의 bit 5를 켠다. 0004는 linux-surface에서의 `OVTI5693` 항목 위치에 맞춰 고쳤다 |
| 카메라: 후면 자동 초점 | 0011 | SSDB VCM type 0x11을 `dw9800k`에 대응시킨다. 표는 SSDB 값으로 바로 색인하고 빈 칸은 알 수 없는 type으로 다룬다 |
| 카메라: 센서 클럭 | 0015 | INT3472 클럭 `_DSM`의 주파수 선택 인자를 SSDB mclk에서 정한다(24 MHz → 0, 그 밖 → 1). IR 센서(24 MHz)를 위한 것이고, 전면과 후면은 바뀌지 않는다 |
| USB-C, 충전기 | 0007–0010 | linux-surface/kernel#184: SAM HID 위의 UCSI 드라이버(`ucsi_surface_hid`), `surface_charger`의 반환값 수정과 어댑터 정격(`input_power_limit`) |
| SAM: RTC | 0012 | `ssam_node_group_sp9`에 `ssam:01:01:01:00:00`(rtc-surface)을 더한다. 이 그룹을 쓰는 SP10, SP11, SP12(Intel)에도 적용된다 |
| SAM: 팬 | 0013 | `surface_platform_profile`의 probe와 복귀 때 최소 팬 RPM(FAN 0x0b)을 0으로 둔다 |
| 디스플레이 | 0014 | `46a8:1414:0063`에 i915 `quirk_disable_psr2`. PSR1은 남는다 |
| Type Cover 키 | 0016 | linux-surface `hid-surface`에서 Fn, Fn lock, lock 표시등(0001:0097–0099)을 대응시키지 않고(`BTN_1`, `BTN_2`가 새지 않도록), Call Mute Toggle(0001:00E1)을 `KEY_MICMUTE`에 대응시킨다 |
| 터치: ithc | 0018 | Feature 응답은 첫 바이트가 요청한 리포트 ID일 때만 기다리는 요청에 넘긴다. 맞지 않는 응답이나 대기 중인 요청이 없을 때 온 응답은 버린다(그렇지 않으면 `hid_input_report`로 가서 `-22`가 기록되거나, 다음 GET이 엉뚱한 데이터를 받는다) |
| USB-C: PDO | 0019 | `ucsi_surface_hid`가 SAM이 GET_PDOS 응답 앞에 붙이는 길이 바이트를 떼고 길이를 바로잡는다. 상대 PDO는 3개로 자른다 |
| 카메라: 전면 binning | 0020 | `clock-noncontinuous` endpoint에서 ov5693은 binning된 1296x972 모드를 내놓지 않는다. 720p 이하 요청은 전체 모드로 간다 |
| 카메라: 후면 렌즈 전원 | 0021 | dw9719는 open이 아니라 첫 `focus_absolute` 쓰기에서 전원을 켠다. 렌즈 노드를 열어 두기만 해서는 더 이상 후면 센서가 깨어 있지 않다 |
| 카메라: 센서 게인 범위 | 0025, 0026 | `analogue_gain`을 센서가 따르는 범위로 제한한다: ov5693 16–992(1x–62x), ov13858 0x80–0x7c0(1x–15.5x). 그 밖에서는 영상이 다시 어두워지거나 바뀌지 않고, 더 넓은 범위를 전달받은 자동 노출 루프는 진동한다 |
| 카메라: IR (VD55G0) | 0027–0031 | `SMO55F0`의 ipu-bridge 항목(CSI-2 포트 3, 레인 하나), linux-surface/kernel#164에서 손본 ST의 VD55G0 드라이버에 Surface Pro 9의 전원 레일과 reset 변경을 더한 것, 그리고 Surface Pro 9에서 IR 조명(센서 GPIO 1을 strobe로, 노출은 프레임의 60 % 아래로 유지)과 기본 10비트 출력. 0030은 모든 IPU6 센서에 대해 IPU6 입력 시스템을 바꾸고(packed와 8비트 형식을 SoC raw 핀으로 보내 이 기기에서 잘리던 것을 없앤다), 0031은 8비트 형식을 다시 내놓는다. 0027은 0028과 함께만 들어간다 |
| 카메라: 전면 방향 | 0034 | 리스트의 패치(Jakob Berg Jespersen). ov5693 `HFLIP` 컨트롤의 극성을 바로잡고, 좌우 반전일 때 출력 창을 한 열 옮겨 베이어 위상이 맞게 한다. 이 패치 전에는 libcamera가 180° 회전을 보정하면 전면 영상이 좌우로 뒤집혀 나왔다 |
| 카메라: 렌즈 소음 | 0035 | ipu-bridge가 SSDB VCM type 0x11의 VCM 노드에 `dongwoon,vcm-prescale = 0x60`(윈도우 값)을 준다. dw9719 기본값 0x10에서는 움직일 때마다 렌즈가 울린다 |
| 카메라: 카메라를 끌 때 렌즈가 부딪히는 소리 | 0036 | dw9719가 절전으로 갈 때와 깨어날 때 렌즈를 10 ms 간격으로 움직인다. 1 ms 간격이면 렌즈가 쉼 위치에 닿을 때 부딪혀 내장 마이크에서 실내 잡음보다 40 dB 크다 |
| 카메라: 카메라를 켤 때 렌즈가 부딪히는 소리 | 0037 | 전원이 켜진 직후 dw9800k 전류 레지스터는 512다. dw9719는 0 근처에서부터 올렸으므로 첫 쓰기에서 렌즈가 한 번에 500 걸음을 움직였다(45 dB). 이제 레지스터 값에서부터 걸어간다 |
| 카메라: 후면 VCM 생성 | 0022 | ov13858 probe가 subdev를 등록하기 전에 runtime PM을 켠다. VCM 생성 작업이 센서를 깨우다 -EACCES로 실패해 렌즈 장치 없이 부팅되는 일을 막는다 |
| Bluetooth: LE legacy OOB 페어링 | 0023 | 대역 외로 받은 Temporary Key를 쓰는 LE legacy 페어링: Add Remote OOB Data의 확장 형식에서 `hash192`로 준 16 B를 TK로 쓴다(Type Cover 펜 슬롯을 통한 Slim Pen 2의 결합). 이 페어링에서 호스트는 자기 identity key도 내놓는다. 그것을 받지 못한 펜은 재연결을 위한 광고를 하지 않는다. 상대에 대해 TK가 저장되어 있는 동안 그것을 쓰지 않을 페어링은 Just Works로 물러나지 않고 거부한다(OOB Not Available). 그 TK로 페어링이 끝나면 TK를 버린다. 기기에서 확인했다. 처음에는 올린 모듈로, 그다음 이 패치로 빌드해 부팅한 커널에서: LTK와 IRK가 저장된 커버 결합, 펜의 유휴 끊김 뒤 재연결. 거부는 부팅한 커널에서 `btmon`으로 확인했다. responder 경로와 Secure Connections OOB 데이터가 있는 경로는 컴파일 시험만 했다 |
| Bluetooth: 다시 페어링한 장치의 재연결 | 0024 | 장치를 다시 페어링해 IRK가 바뀌면 컨트롤러 resolving list의 항목을 바꾼다. 이것이 없으면 같은 부팅에서 다시 본딩한 장치(Slim Pen 2)는 컨트롤러가 풀 수 없는 주소로 광고하고, 어댑터 전원을 껐다 켤 때까지 재연결되지 않는다. 이 패치로 빌드한 커널에서 확인했다 |
| PMC: 저전력 모드 요구 조건 | 0032 | Alder Lake-L이 쓰는 `tgl_l_pmc_dev`와 `tgl_pmc_dev`는 `sub_req_show`를 두지 않아서 `pmc_core/substate_requirements`가 비어 읽혔다. 이 패치로 그 파일은 S0i2.0/S0i3.0 요구 조건을 latch된 상태와 현재 상태와 함께 나열한다([standby.md](../docs/research/control/standby.ko.md) 12절). 디버깅 전용이고 전력 동작은 바뀌지 않는다 |
| 센서: 절전 뒤 자동 회전 | 0038 | 마지막 사용자가 가속도계 사용을 중단한 뒤 3초 안에 시스템이 잠들면 센서 전원이 꺼져도 runtime PM 상태는 active일 수 있다. 복귀할 때 runtime PM 참조를 유지한 채 센서를 다시 켠다 |
| 터치: ithc | 0033 | RX 인터럽트 하나를 놓치면 상태 비트가 남아 있고, THC는 더 이상 인터럽트를 내지 않으며, 링 버퍼가 차면 입력이 멈춘다. 이제 드라이버는 처리 뒤 상태를 다시 확인해 남은 것이 있는 동안 되풀이하고, deferrable 500 ms 타이머가 데이터가 남아 있는데 직전 확인 이후 스레드가 돌지 않았으면 인터럽트 스레드를 깨운다([입력 멈춤 진단](../docs/digitizerd-internals.ko.md#14-터치와-펜이-같이-멈출-때)) |
| Type Cover 백라이트 | 0017 | `hid-surface`의 `surface::kbd_backlight` LED. Feature 213(0x517)의 단계 0/3/6/12를 0–3에 대응시키고, 쓰기는 Output 213, 읽기는 Feature 214로 한다. 백라이트 키(0x515)가 오면 Feature 214를 다시 읽어 `brightness_hw_changed`로 알린다 |

## linux-surface 커널 위의 DKMS 모듈로

이 커널을 빌드하는 대신 Debian, Ubuntu, Arch에서는 linux-surface의 패키지 커널을 그대로 두고
`sp9-dkms`([dkms/](../dkms/README.ko.md))를 설치할 수 있다. 이 패키지는 이 패치들이 바꾸는 모듈을 다시 빌드해
`updates/dkms`에 설치한다. 각 모듈은 지원하는 linux-surface 릴리스마다 그 릴리스의 정확한 소스에서 만들어지므로,
패치는 위의 고정된 base가 아니라 그 릴리스의 파일에 적용된다.

| 패치 | 배포 형태 | 비고 |
|---|---|---|
| 0001–0006, 0011 | `sp9-dkms`: `ipu-bridge`, `ov5693` | 0001–0006은 v7.4 이상에서 건너뛴다(업스트림). `ipu-bridge.h`는 기본 헤더의 MODVERSIONS CRC를 유지한 채 함께 넣는다 |
| 0007 | 배포하지 않음 | 필요 없다. `ucsi_surface_hid`가 generic HID 그룹에서 장치를 맞춘다(`dkms/patches/ucsi-surface-hid-generic.patch`). 이 패치는 HID core에 있고, Arch는 HID core를 커널에 내장한다 |
| 0008–0010, 0012, 0013, 0015–0022, 0025, 0026, 0033 | `sp9-dkms` | `ucsi_surface_hid`(새 모듈), `surface_charger`, `surface_aggregator_registry`, `surface_platform_profile`, `intel_skl_int3472_discrete`, `hid-surface`, `ithc`, `dw9719`, `ov13858` |
| 0014 | 배포하지 않음 | i915를 다시 빌드해야 한다. NixOS 밖에서는 대신 플랫폼 구성 요소 `psr`이 taint 없이 debugfs로 PSR1을 강제한다([userspace/platform](../userspace/platform/README.ko.md)) |
| 0027–0031 | 배포하지 않음 | IR 카메라에는 이 저장소의 커널이 필요하다. 0030이 없으면 packed와 8비트 형식이 잘린 채 남지만 libcamera는 그 형식을 쓰지 않는다. 배포하려면 새 `vd55g0` 모듈과 `ipu-bridge` 모듈 안의 0027이 필요한데, 이것은 드라이버 없이 나가면 안 된다 |
| 0032 | 배포하지 않음 | debugfs 파일 하나뿐이다. 패키지 커널 사용자에게 얻을 것이 없다 |
| 0034–0037 | 아직 배포하지 않음 | `ov5693`, `ipu-bridge`, `dw9719` 모듈에 들어갈 것이다 |
| 0038 | 배포하지 않음 | HID 센서 드라이버들이 공유하는 `struct hid_sensor_common`의 레이아웃이 바뀐다. 커널과 모듈을 함께 빌드한다 |
| 0023, 0024 | `sp9-dkms-bluetooth` | 별도 패키지: `bluetooth.ko` 전체를, 실행 중인 커널 릴리스와 정확히 같은 `net/bluetooth`에서만 빌드한다 |

## 넣지 않은 것

- INT3472 GPIO type 0x08을 `OVTID858`로 한정하는 것: linux-surface의 OV13858 패치가 비표준 이름 `pwr1`을
  요청하므로, 맵만 바꾸면 그 패치도 고쳐야 한다. 기기에서 이 레일은 `pwr1`로 등록되고 후면 센서는 프레임을 낸다.
  급하지 않아 미뤘다.
- 업스트림의 Surface Pro 9 회전 quirk(`db44b1792898`)와 OV13858 센서 설정(`2ee01a094aba`): linux-surface
  `0013-cameras.patch`가 이미 같은 일을 한다.
- OV5693 binning 모드: 링크 주파수 358.4 MHz는 도출했지만 창 위치, flip, 베이어 위상을 기기에서 정해야 하므로
  보류했다([camera.md](../docs/research/gaps/camera.ko.md)의 binning 모드 링크 주파수 절). flip을 켜면 이 모드는
  프레임을 내지 않으며(`Frame sync error`), 그래서 패치 0020이 이 모드를 내놓지 않는다.
- rtc-surface 깨우기 알람, `MSHW0299`용 알림 드라이버, AC 전원에서 PSR 끄기: 근거(payload, 레지스터 값)가
  부족하거나 커널 패치가 할 일이 아니다. 각각은 [docs/research/gaps](../docs/research/gaps/README.ko.md)에서 다룬다.
