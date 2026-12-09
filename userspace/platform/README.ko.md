<!-- source-blob: 481bc8c6a2b8 -->
# 플랫폼 파일

배포판과 데스크톱에 상관없이 이 기기에 리눅스를 설치할 때 필요한 설정 파일들과 [`install.sh`](install.sh)다.
구조는 저자의 `tb323fu-linux` 저장소의 `userspace/platform/`을 따르며, `docs/research/gaps/`나 linux-surface 위키에 근거가 있는 것만 넣었다.
상태 열은 NixOS 모듈([docs/nixos.md](../../docs/nixos.ko.md))이 같은 파일을 이 기기에 설치한 결과다.
`install.sh`를 통한 설치는 실행해 보지 않았다.

## 설치

```sh
sudo ./install.sh                         # default components
sudo ./install.sh --with hda-pins         # add optional components (several, separated by commas)
sudo ./install.sh --without cmdline       # leave out a default component
./install.sh --dry-run                    # only print what would change
sudo ./install.sh --uninstall             # remove everything this script installed
DESTDIR=/mnt/root ./install.sh            # install only the files into a mounted root
```

- DMI `product_sku`가 `Surface_Pro_9_2038`이 아니면 멈춘다. `DESTDIR`이 있으면(`/`는 `DESTDIR`이 없는 것으로 친다) 실행 중인 시스템을 건드리지 않으므로(initramfs 재생성, 부트 로더 갱신, 커널 명령줄 변경을 하지 않는다) 이 검사를 건너뛴다.
- 내용이 같은 파일은 다시 쓰지 않고, initramfs와 grub.cfg는 무언가 바뀌었을 때만 다시 만든다. 여러 번 실행해도 결과가 같다.
- 패키지 관리자를 부르지 않는다. 빠진 의존성은 배포판 계열(Debian/Ubuntu, Fedora, Arch, `/etc/os-release`로 판단)의 패키지 이름으로 알려 준다.
- 정적 파일은 `/usr`(`PREFIX`) 아래에 둔다. `/etc`에는 커널 명령줄과 mkinitcpio drop-in만 쓴다.

## 기본 구성 요소

| 구성 요소 | 파일 → 설치 위치 | 고치는 것 | 근거 | 상태 |
|---|---|---|---|---|
| `iptsd` | `iptsd/surface-pro-9.conf` → `/usr/share/iptsd/` | iptsd에는 SP9(`045E:0C52`)용 프리셋이 없어 코드 기본 임계값 40/36/15가 쓰이고, 약한 터치와 스와이프가 버려진다. 이것은 24/20/5로 설정하고 펜이 가까이 있는 동안 터치를 버린다(손바닥 입력에 대한 첫 대책). 크기와 반전은 메타데이터에서 오므로 설정하지 않는다 | [pen-touch.md](../../docs/research/gaps/pen-touch.ko.md) 3절 1·5항, 위키 "Erratic touchscreen behaviour" | 프리셋이 읽히고, 접촉 없이 150초 동안 유령 터치가 0건이었다(측정). 약한 터치·스와이프가 버려지는 것과 손바닥 무시는 미확인(TOUCH-1, TOUCH-2) |
| `iptsd`(함께) | `libinput/sp9-stylus.quirks` → `/usr/share/libinput/60-sp9-stylus.quirks`(NixOS: `/etc/libinput/local-overrides.quirks`) | libinput은 펜 끝을 압력 범위의 5 % 위에서만 닿음으로, 1 % 아래에서 뗌으로 받는다. Slim Pen 2의 깃털처럼 가벼운 획은 압력이 3–25 %(중앙값 11 %)라서 가장 가벼운 획은 통째로 사라지고 획의 양 끝이 잘린다. 이 quirk는 임계값을 장치 단위로 2(닿음)와 1(뗌)로 낮춘다. 컴포지터를 다시 시작하면(다시 로그인) 적용된다 | libinput의 태블릿 압력 임계값 | 측정: 녹화한 입력을 libinput에 재생하니 기본 임계값에서는 7획 중 6획, 2/1에서는 7획 중 7획이 펜 끝 접촉으로 나왔다 |
| `initramfs` | `initramfs/initramfs-tools/sp9-platform` → `/usr/share/initramfs-tools/modules.d/`, `initramfs/dracut/90-sp9-platform.conf` → `/usr/lib/dracut/dracut.conf.d/`, `initramfs/mkinitcpio/sp9-platform.conf` → `/etc/mkinitcpio.conf.d/` | `soc_button_array`가 `pinctrl_tigerlake`보다 먼저 probe되면 전원 버튼과 볼륨 버튼이 먹지 않는다. 이것은 `pinctrl_tigerlake`를 initramfs에 넣는다. 대상 루트에 있는 생성기용 파일만 설치한다 | 위키 "Hardware power and volume buttons", [hardware.md](../../docs/hardware.ko.md)의 linux-surface 위키에 나온 Surface Pro 9 상태 절 | NixOS initrd에서 `pinctrl_tigerlake`가 로드되고 버튼 입력 장치가 나타난다(측정). 버튼을 눌러 본 시험은 없다(SAM-3) |
| `cmdline` | `cmdline/sp9-platform.cmdline` → `/usr/share/sp9-platform/cmdline`, 그리고 아래에 적은 방식으로 적용 | `pci=hpiosize=0`: 핫플러그 브리지의 I/O 예약을 없애 덮개를 닫을 때와 TBT 핫플러그 때의 GPE 폭주를 막는다. `psr-param`과 함께면 `i915.enable_psr=1`도 | [display-power.md](../../docs/research/gaps/display-power.ko.md) 3절 7항, 위키 "ACPI interrupt storm" | 이 저장소의 커널에서는 필요 없다(측정): 0x1800 범위가 펌웨어 자원으로 예약되어, 매개변수 없이도 덮개를 열고 닫을 때 GPE 오류가 없다([nixos.md](../../docs/nixos.ko.md)의 옵션 표). 배포판 커널에서의 효과는 미확인 |
| `psr` | `psr/sp9-psr1` → `/usr/lib/sp9-platform/`, `psr/sp9-psr1.service` → `/usr/lib/systemd/system/`, `udev/rules.d/61-sp9-psr1.rules` → `/usr/lib/udev/rules.d/` | 패치 0014가 없는 커널에서, 윈도우처럼 PSR2만 끄고 PSR1의 전력 절감은 유지한다(위키의 `i915.enable_psr=0` 대신). i915 카드가 나타나면 udev 규칙이 유닛을 시작하고, 유닛은 debugfs `i915_edp_psr_debug`에 3(`FORCE_PSR1`)을 쓴다. 0이 아닌 값은 그대로 둔다(도우미의 PSR 정책). `i915.enable_psr=1`도 같은 일을 하지만 안전하지 않은 i915 옵션이라 커널을 taint한다(플래그 64). debugfs 쓰기는 그렇지 않다. 커널 lockdown 아래에서는(배포판 커널에 Secure Boot를 켜면 보통 그렇다) debugfs가 읽기 전용이라 유닛은 로그만 남기고, 남은 방법은 `psr-param`이다 | [display-power.md](../../docs/research/gaps/display-power.ko.md) 3절 1항, 위키 "Screen flickering" | 기기에서는 미확인(기기는 PSR1이 이미 기본인 패치 0014 커널을 쓴다). 제한의 출처(`I915_PSR_DEBUG_FORCE_PSR1`, 그 경로에는 taint 없음)는 i915 7.3.4에서 읽었다. PSR2가 깜빡임의 원인이라는 것은 추정 |
| `speakers` | `pipewire/pipewire.conf.d/60-sp9-speakers.conf` → `/usr/share/pipewire/pipewire.conf.d/`, `wireplumber/wireplumber.conf.d/60-sp9-speaker-raw.conf` → `/usr/share/wireplumber/wireplumber.conf.d/` | 스마트 앰프가 없어서 윈도우는 스피커를 소프트웨어로 보정하고 보호한다(Surface Render EFX). 이것은 비슷한 보정·보호 체인을 가진 "Speakers" 싱크를 만들고 기본 출력으로 삼는다. WirePlumber 규칙은 필터가 붙을 수 있도록 PCH HDA 스피커 싱크의 이름을 `sp9_speaker_raw`로 고정하고(SOF 경로와 legacy 경로에서 이름이 다르다) 우선순위를 낮춘다 | [audio.md](../../docs/research/gaps/audio.ko.md) 1.5, 3절 G4 | 필터 싱크가 기본 출력으로 올라오고 40 Hz와 3.7 kHz 대역이 줄어든다. 100 Hz–1 kHz의 최대 크기 입력은 바뀌지 않는다(측정). 어떻게 들리는지는 미확인(AUD-2) |
| `sensors` | `udev/rules.d/61-sp9-sensors.rules` → `/usr/lib/udev/rules.d/` | SAM 센서 허브의 가속도계는 읽은 값이 변화 감도(0.05 g)보다 많이 움직였을 때만 보고하고, SAM HID에는 입력 리포트 요청이 없다. 가만히 있는 기기에서는 버퍼가 비어 있고 `in_accel_*_raw`는 5초 뒤 0을 돌려준다. iio-sensor-proxy는 빈 버퍼를 고장으로 보고 바로 그 읽기로 물러난다. 규칙은 감도를 0으로 쓰고, 그러면 허브는 센서가 켜져 있는 동안 8 Hz로 보고한다. iio-sensor-proxy 자체는 배포판 패키지에서 온다 | [sam-platform.md](../../docs/research/gaps/sam-platform.ko.md) 시험 12 | NixOS 모듈로: 부팅 뒤 감도가 0이고(측정), iio-sensor-proxy를 읽는 컴포지터에서 기기를 돌리면 화면이 따라간다(관찰, SAM-7). 규칙을 손으로 넣었을 때 proxy가 방향을 보고했다(측정). 절전 뒤: 미확인 |

### 커널 명령줄을 적용하는 방법

사용자 설정은 덮어쓰지 않는다. 이미 있는 매개변수는 추가하지 않고, 값이 다른 것(`psr-param`과 함께인 `i915.enable_psr`)이 있으면 경고를 출력한다.

| 부팅 방식 | 하는 일 | 제거 |
|---|---|---|
| `grubby`가 있음(Fedora) | 빠진 매개변수만으로 `grubby --update-kernel=ALL --args=…` | 추가한 것만으로 `--remove-args`(기록: `/var/lib/sp9-platform/`) |
| `grub-mkconfig`가 `/etc/default/grub.d/*.cfg`를 읽음(Debian/Ubuntu) | `/etc/default/grub.d/sp9-platform.cfg`에 `GRUB_CMDLINE_LINUX_DEFAULT`에 덧붙이는 줄을 쓰고 `update-grub` | 파일을 지우고 `update-grub` |
| `/etc/kernel/cmdline`이 있거나 systemd-boot가 설치됨(kernel-install, UKI) | 빠진 매개변수만 덧붙인다. 파일이 없으면 현재 `/proc/cmdline`(`BOOT_IMAGE=`와 `initrd=` 제외)으로 만든다. 항목 재생성(`kernel-install add …`)은 안내만 한다 | 덧붙인 것만 제거한다(기록: `/var/lib/sp9-platform/`). 만든 파일은 지운다. 첫 변경 전의 파일은 `/var/lib/sp9-platform/kernel-cmdline.orig`로 보관한다 |
| 그 밖(grub.d 없는 GRUB, rEFInd, Limine 등) | 추가할 값을 출력만 한다 | — |

### 스피커 처리

PipeWire filter-chain이 스피커를 보호한다. 각 단계는 내장 마이크로 잰 이 기기의 측정에 근거한다([audio.md](../../docs/research/gaps/audio.ko.md) G4). 왼쪽과 오른쪽은 값이 같다.

| 단계 | 여기서 | 측정 근거 | 플러그인 |
|---|---|---|---|
| 하이패스 | 50 Hz, Q 0.707의 2차 HPF 2단(4차, 50 Hz에서 −6 dB) | 약 60 Hz 아래에서 스피커는 기본파를 400 Hz 수준보다 41–55 dB 낮게 내고, THD는 8–60 %다 | 내장 `bq_highpass` |
| 깎기 | 피크 −6 dB @ 3700 Hz, Q 2.5 | 스피커 하나씩만 켜면 3.4–4.2 kHz에서 2.7 kHz 수준보다 7–8 dB 솟고(왼쪽 3.6 kHz, 오른쪽 4.0 kHz), 그곳의 THD는 2.7 kHz의 1–2 %에 비해 3.5–9 %다 | 내장 `bq_peaking` |
| 출력 리미터 | −1 dBFS, release 10 ms(샘플 사이 피크를 위한 1 dB 여유) | — | LADSPA `fastLookaheadLimiter`(swh-plugins) |
| 엔드포인트 볼륨 | 첫 단계가 스트림의 소프트웨어 볼륨 대신 싱크 볼륨을 받아 s^1.7의 이득을 건다(s = 볼륨 컨트롤이 보여 주는 퍼센트 볼륨, 채널 볼륨의 세제곱근) | 윈도우 스피커 엔드포인트의 슬라이더 눈금, 20–100 %에서 0.1 dB 안. 0 %는 무음([audio.md](../../docs/research/gaps/audio.ko.md) G9) | filter-chain `capture.volumes`, 내장 `log`/`exp`/`linear` |

이 설정으로 측정한 결과: 디지털 전달 40 Hz −10.7, 50 Hz −5.9, 100 Hz −0.5, 1 kHz −0.1, 3.6–3.8 kHz −5.9, 10 kHz −0.1 dB. 3.7 kHz 부근에서 각 스피커의 녹음된 THD가 대략 절반이 된다. 100 Hz–1 kHz 범위는 누르지 않으며, 어떻게 들리는지는 아직 귀로 확인하지 않았다.

볼륨 조절은 "Speakers" 필터 싱크(기본 싱크)가 받는다. 그 뒤의 `sp9_speaker_raw`는 앰프의 ALSA `Master`이고 100 %여야 한다.
WirePlumber는 저장된 값이 없는 싱크를 40 %(`Master` −23.25 dB)로 시작하며, 그러면 필터 싱크가 100 %여도 출력이 −23.9 dB에 묶인다.
[`pipewire/sp9-speaker-raw-volume`](pipewire/sp9-speaker-raw-volume)은 WirePlumber가 시작할 때마다 `wpctl`로 이것을 100 %로 올리는데, "Speakers" 필터 싱크가 있을 때만 그렇게 한다. swh 플러그인이 없으면 필터는 건너뛰어지고 raw 싱크가 보호되지 않은 스피커 출력이 되며, 그 볼륨은 그대로 둔다. NixOS 모듈은 이것을 사용자 유닛
`sp9-speaker-raw-volume.service`(`wireplumber.service`가 want)로 실행한다. `install.sh`는 이것을 설치하지 않으므로, 다른 배포판에서는 같은 유닛을 직접 만들거나 `wpctl set-volume`을 한 번 실행한다.

[`pipewire/pipewire.conf.d/61-sp9-echo-cancel.conf`](pipewire/pipewire.conf.d/61-sp9-echo-cancel.conf)는 통화용 소스 "Microphone (echo cancelled)"(`sp9_echo_cancel`)를 만든다.
`sp9_speaker_raw`의 모니터를 기준 신호로 쓰는 WebRTC AEC이며, 기본 소스와 기본 싱크를 바꾸지 않으므로 애플리케이션에서 고른다. 쓰지 않을 때는 마이크와 코덱을 깨우지 않는다(측정: 모든 노드가 suspended).
NixOS 모듈(`audio.echoCancel`)은 이것을 설치하고 `install.sh`는 설치하지 않는다(같은 파일을 `/usr/share/pipewire/pipewire.conf.d/`에 넣는다). 통화 품질은 미확인이다.

swh-plugins가 없으면 모듈은 `nofail`로 빠지고 원래 스피커 싱크가 그대로 남는다.

## 선택 구성 요소(`--with`)

| 구성 요소 | 파일 → 설치 위치 | 고치는 것 | 근거 | 선택인 이유 |
|---|---|---|---|---|
| `hda-pins` | `optional/firmware/sp9-alc274-pins.fw` → `/usr/lib/firmware/`, `optional/modprobe.d/sp9-alc274-pins.conf` → `/usr/lib/modprobe.d/sp9-alc274.conf` | ALC274(`10ec:0274`, 코덱 SSID `10ec:1284`)에는 fixup이 없어서 핀 설정이 BIOS 값에 달려 있다. 이것은 기기에서 읽은 핀 설정(0x12 DMIC, 0x1b 스피커, 나머지 N/A)을 `snd_hda_intel patch=`로 쓴다 | audio.md 1.2, G2, G6 | 이 기기의 BIOS 값이 이미 이것이라 필요 없다(`/sys/class/sound/hwC0D0/init_pin_configs`). 펌웨어가 바뀌어 값이 달라지면 쓴다 |
| `psr-param` | `cmdline` 메커니즘(함께 켜진다)으로 커널 명령줄에 `i915.enable_psr=1`을 추가 | `psr` 구성 요소가 debugfs에 쓸 수 없는(lockdown) 커널에서 PSR1만 쓴다 | display-power.md 3절 1항 | 부팅할 때마다 커널을 taint한다(플래그 64, "Setting dangerous option enable_psr"). `psr`이 taint 없이 같은 일을 하며, 이 저장소의 커널은 둘 다 필요 없다 |
| `audio-legacy` | `optional/modprobe.d/sp9-audio-legacy.conf` → `/usr/lib/modprobe.d/` | `snd_intel_dspcfg dsp_driver=1`이 SOF 대신 legacy HDA를 고른다. NHLT에 DMIC가 없으므로 잃는 기능은 없다 | audio.md 2.1, G1 | 이 기기는 이 설정 없이도 legacy `snd_hda_intel`로 올라온다. SOF가 코덱을 잡는 펌웨어에서만 필요하다 |
| `hibernate-reboot` | `optional/sleep.conf.d/sp9-hibernate-reboot.conf` → `/usr/lib/systemd/sleep.conf.d/` | 최대 절전 이미지를 저장한 뒤 전원을 끄는 대신 재부팅한다 | 위키 "Machine Power State", display-power.md 3절 9항 | 위키도 "필요할 수 있다"고만 하며, Secure Boot lockdown에서는 최대 절전 자체가 막힌다 |

코덱 패치 파일에는 윈도우 Realtek 드라이버 패키지(`ehdxsstmd3a4.inf`)가 코덱 SSID `10ec1284`, vendor `10ec0274`에 대해 정의한 핀 기본값이 들어 있다. 커널에는 `CONFIG_SND_HDA_PATCH_LOADER=y`가 필요하다(linux-surface의 Arch·Debian 설정에서 켜져 있다).

## 의존성

| 구성 요소 | 필요한 것 |
|---|---|
| `iptsd` | iptsd(linux-surface 저장소의 `iptsd` 패키지). 프리셋의 펜 키는 [`userspace/iptsd`](../iptsd/README.ko.md)의 패치로 빌드한 iptsd에서만 적용되고, 기본 iptsd는 무시한다. quirk 파일에는 libinput |
| `sensors` | udev. 자동 회전과 밝기에는 iio-sensor-proxy |
| `speakers` | PipeWire 1.0 이상(내장 `bq_allpass`, `mixer`), WirePlumber 0.5 이상(`wireplumber.conf.d` SPA-JSON 규칙), swh-plugins(Debian/Arch `swh-plugins`, Fedora `ladspa-swh-plugins`) |
| `initramfs` | initramfs-tools, dracut, mkinitcpio(36 이상, `conf.d`) 중 하나 |
| `cmdline` | grubby, Debian식 GRUB, kernel-install 중 하나. 그 밖에는 손으로 |
| `hda-*` | `CONFIG_SND_HDA_PATCH_LOADER`, legacy HDA 경로(이 기기의 기본 경로) |

## 넣지 않은 것

- **iptsd `ButtonMinMag`, `TiltDistance`**: 설정하지 않는다. `userspace/iptsd`의 패치가 있으면 Slim Pen 2는 대신 프리셋의 MPP v2 키(`Mpp2TiltDistance`, `ButtonToneRatio`, `Mpp2ButtonPurity`; pen-touch.md 5절)를 거친다.
- **libinput/hwdb 규칙**: 커널 쪽의 중복된 0C52 입력 장치(pen-touch.md 3절 12항)는 설치된 시스템에서 확인할 일이고, 가속도계용 hwdb 항목은 추가하지 않는다. 윈도우 시험 SAM-7에서 축은 HID 센서 표준 좌표로 나왔고(X는 오른쪽, Y는 화면 위쪽, Z는 화면 밖; 세운 가로 방향에서 Y≈−0.9 g, 시계 방향 90°에서 X≈+0.6 g, 눕히면 Z가 음수), iio-sensor-proxy는 이 좌표를 그대로 받으므로 단위 행렬이 맞을 것이다(추정). 리눅스에서 `monitor-sensor`의 방향이 틀리면 그때 `ACCEL_MOUNT_MATRIX`를 정한다.
- **AC 연결 시 PSR 끄기**(display-power.md 3절 2항): 필요성은 추정이고, 디버그 인터페이스가 필요하다.
- **`bt_link_mask=0`**(audio.md G7): 오류 로그가 확인되면 추가한다.
- **마이크 처리**(audio.md G5): 위상 반전은 없다(측정). 빔포밍과 잡음 억제는 넣지 않았다. 기본 이득만 +30 dB(`Capture` +30 dB, `Mic Boost` 0 dB)로 설정하며,
  [`wireplumber/wireplumber.conf.d/60-sp9-mic.conf`](wireplumber/wireplumber.conf.d/60-sp9-mic.conf)가 한다. WirePlumber 기본값 100 %는 +60 dB라서 클리핑된다.
  저장된 값이 없는 계정에만 적용된다. NixOS 모듈(`microphone.enable`)은 이것을 설치하고 `install.sh`는 설치하지 않는다(같은 파일을 `/usr/share/wireplumber/wireplumber.conf.d/`에 넣는다).
