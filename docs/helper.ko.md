<!-- source-blob: 4ddd3a1963f2 -->
# 기기 도우미(sp9-helperd)

Surface Pro 9(Intel)에서 데스크톱이 다루지 않는 기기 고유 설정을 맡는 시스템 서비스와 명령줄 도구다. **D-Bus**로
다음을 내보낸다: 프로필별 전력 한도, 배터리와 스마트 충전, PSR 정책과 패널 ICC 프로필, Type Cover 백라이트, 터치와 iptsd 설정, 펜(햅틱, 디지타이저로 보내는 속도 피드백, 커버를 통한 결합), 진단 보고서.
구조는 저자가 다른 기기 TB323FU[^tb323fu]를 위해 만든 Open Device Helper를 따르며, 같은 버스 이름을 쓴다.
코드는 [`helper/`](../helper/)에 있고, 커널 인터페이스, D-Bus API, polkit 동작, 기능별 검증 상태는
[helper-reference.md](helper-reference.ko.md)에 있다.

[^tb323fu]: 그 공개 저장소는 `tb323fu-linux`다.

이 기기의 NixOS에서 돌고 있다. 기능별 상태는 레퍼런스의 상태 열이다.
각 기능의 근거는 `docs/research/control/*.md`에 있고, 기기에서 확인한 것만 상태 열에 "동작"으로 적는다.

| 부분 | 상태 |
|---|---|
| `sp9-helperd`(시스템 D-Bus 서비스), `sp9-ctl`(CLI) | 기기에서 동작: 기동, 프로필별 PL·EPP와 덮어쓰기, 팬 읽기와 팬 요청, 배터리·스마트 충전 읽기, 키보드 백라이트, PSR 정책, iptsd 문턱값, ICC, 진단, 펜 햅틱과 속도 피드백, 세기와 지우개 딸깍(관찰)[^status-pen-observed], 커버 결합 자동·수동(측정)[^status-coupling]. 미확인: 그 뒤에 바뀐 펜 부분[^status-pen-later], iptsd와 함께 도우미를 통한 힘 없는 접촉[^status-zero-force], 도우미를 통한 펜 위치 예측, 표면 온도 보호, 화면이 꺼진 동안 터치 끄기(설정을 켜고 끄는 것만 봤다), 스마트 충전 해제 |
| `sp9-settings`(GTK4/libadwaita 설정 앱) | 기기에서 창이 열린다(관찰). 개별 항목 조작은 미확인 |

[^status-pen-observed]: 그리는 동안의 진동과 펜을 뗄 때의 정지. 30 %는 느껴지지 않고 200 %는 100 %보다 뚜렷이
    세다.
[^status-coupling]: bluetoothd를 다시 시작하지 않고 펜의 HID까지. 본딩되어 있으나 연결되지 않은 펜은
    프로브를 거쳐 본딩을 유지한 채 돌아온다(측정).
[^status-pen-later]: 윈도우가 보내는 그대로의 `8e a5` 프레임, 필기 파형 선택(기본 brush), 300 mm/s의 속도
    배율, 불감대, 그리고 다른 시스템이 펜을 결합한 뒤 죽은 본딩을 자동으로 바꾸는 것(아래 "펜"). 마지막 경우는
    한 번 봤다: 프로브가 죽은 본딩을 알아보지 못해 `pen couple --force`가 필요했다.
[^status-zero-force]: `sp9-digitizerd`에서는 바뀐 값이 재시작 없이 데몬에 닿는다(측정).

하지 않는 것:

- **부팅은 도우미에 기대지 않는다.** 커널 명령줄, initramfs, iptsd 프리셋, 스피커 처리는
  [플랫폼 파일](../userspace/platform/README.ko.md)과 NixOS 모듈이 맡는다.
- 드라이버를 더하지 않는다. 커널이 이미 내는 인터페이스(sysfs, debugfs, efivarfs, hidraw,
  evdev)와 SSAM 문자 장치(`/dev/surface/aggregator`)만 쓴다. 커버 결합만 더 쓴다: 블루투스 관리 소켓, raw HCI 소켓,
  BlueZ의 D-Bus 인터페이스.
- 데스크톱이 가진 것(주사율과 VRR, 밝기, 자동 밝기, 색 관리 적용)은 건드리지 않는다. ICC 파일은 만들기만 하고,
  지정은 데스크톱이 한다.
  터치패드 가장자리 스크롤을 이어 가는 것도 컴포지터의 몫이다: 스크롤 방향 설정을 아는 것은 컴포지터뿐이라,
  그 밖에서 만든 휠 이벤트는 그 설정과 어긋난다[^edge-scroll].
- UEFI 변수는 읽기만 한다(`BatteryLimitEnable`, 패널 보정값).

[^edge-scroll]: 윈도우 측정값은 [research/control/typecover.md](research/control/typecover.ko.md)
    6.1절에 있다.

## 설치

빌드에는 Rust 1.89 이상이 필요하다. 데몬과 CLI는 GTK 없이 빌드된다(`sp9-settings`는 워크스페이스의 기본
멤버가 아니다).

```sh
cd helper
cargo build --release
cargo build --release -p sp9-settings   # settings app (development files of GTK 4.12 and libadwaita 1.5 or later). When built, install.sh installs it too
sudo ./install.sh              # /usr/local + /etc/systemd/system; enables and starts sp9-helperd and sp9-digitizerd, masks iptsd
sudo ./install.sh --keep-iptsd # the same, but iptsd stays the touch and pen daemon (sp9-digitizerd installed, not enabled)
sp9-ctl status
sudo ./install.sh --uninstall  # unmasks iptsd if install.sh masked it; the settings in /etc/sp9, the reports in /var/lib/sp9 and the iptsd drop-in stay
PREFIX=/usr DESTDIR=$pkgdir ./install.sh   # packaging: places files only, does not touch the running system
```

`DESTDIR` 없이는 `install.sh`가 SKU `Surface_Pro_9_2038`에서 root로만 실행되고, 유닛은 다른 기계에서 시작하지
않는다(`ConditionFirmware=`): 전력 한도와 SAM 요청이 이 기기의 것이기 때문이다. `install.sh`는 `surface_aggregator_cdev`를 지금 올리고 부팅 때도 올라오도록 `modules-load.d`에 넣는다.
이 모듈이 없으면 스마트 충전과 팬 요청은 사용할 수 없음으로 보인다. 진단용 `tools/linux/post-install-check.sh`와
ICC 프로필용 `tools/sdc-blob.py`(python3)도 설치한다.

`install.sh`는 터치·펜 데몬 `sp9-digitizerd`([digitizerd.md](digitizerd.ko.md))도 설치한다. NixOS 모듈이
`touch.daemon = "digitizerd"`로 하는 것과 같다: 데몬과 `sp9-digitizer-replay`, 그 유닛, D-Bus
정책, `modules-load.d`의 `uinput`. 터치 데몬은 하나만 돌 수 있으므로 스크립트는 기본으로
`iptsd@.service`를 mask하고[^iptsd-mask], 돌고 있는 iptsd 인스턴스를 멈추고, `sp9-digitizerd.service`를 켠다.
`--keep-iptsd`를 주면 iptsd가 남고 `sp9-digitizerd`의 유닛은 켜지 않는다(NixOS의 `digitizerd.package`).
NixOS가 아닌 배포판에서는 시험하지 않음.

[^iptsd-mask]: 그러면 iptsd의 udev 규칙이 인스턴스를 띄우지 않는다.

NixOS에서는 모듈 옵션 하나다([nixos.md](nixos.ko.md)).

```nix
hardware.surface-pro-9.helper.enable = true;
```

## 사용

```sh
sp9-ctl status                         # the properties of every object
sp9-ctl profile balanced-performance   # platform_profile (SAM thermal profile and fan profile) + that profile's PL and EPP
sp9-ctl limits                         # the table in force (W, s, EPP) and the actual values per RAPL zone
sp9-ctl limits set performance ac 30 50 28 64   # override the table (PL1 5–35 W, PL1 ≤ PL2 ≤ 60 W, tau 1–28 s)
sp9-ctl limits reset performance ac
sp9-ctl follow off                     # do not write RAPL and EPP when the profile changes
sp9-ctl skin-guard on                  # experimental: lower PL1 by the skin temperature (VTS1 = surface_thermal temp9)
sp9-ctl fan                            # surface_fan rpm, SAM temperatures, the fan request and whether the fan follows it (FanRequestState)
sp9-ctl fan allow on && sp9-ctl fan request 3500   # experimental: SAM FAN 0x0b rpm request (1600–7500); release withdraws it
sp9-ctl battery                        # status, health, cycles, adapter rating, smart charging, UEFI battery limit
sp9-ctl battery release                # release smart charging (charge to 100 % this once)
sp9-ctl psr off psr1                   # PSR off on AC, PSR1 on battery (as Windows does)
sp9-ctl icc                            # /var/lib/sp9/display/panel-native.icc
sp9-ctl kbd 6                          # keyboard backlight (`sp9-ctl kbd` shows the levels: hidraw 0 3 6 12, LED 0..3)
sp9-ctl touch-off on                   # block touchscreen input while the screen is off
sp9-ctl iptsd 22 18 on                 # iptsd thresholds on top of the preset; iptsd preset reverts
sp9-ctl pen status                     # the pen settings and, when sp9-digitizerd runs, its live state (range, contact, tool, tip signal, reference) and counters
sp9-ctl pen predict 7.5                # sp9-digitizerd reports the pen where it will be 7.5 ms from now (0–30; off switches it off; digitizerd.md section 13)
sp9-ctl pen zero-force                 # the current zero-force contact values
sp9-ctl pen zero-force off             # switch it off (on switches it on)
sp9-ctl pen zero-force 60 45           # contact begins at 60 %, ends below 45 % (1 ≤ exit < enter ≤ 150); also switches it on
sp9-ctl pen floor 4                    # the pressure reported in contact without force (0–50 % of the range)
sp9-ctl pen zero-force reference learn # the reference signal: learn (the touch daemon learns it) or a number
sp9-ctl pen ink on                     # pen haptics as a whole: inking haptics (start when the tip touches, stop when it lifts) and speed feedback
sp9-ctl pen strength 150               # vibration strength in %. 100 = the Windows default (intensity byte 127), about 2–200 (intensity byte 2–254)
sp9-ctl pen intensity 160 && sp9-ctl pen test   # the same setting as the intensity byte (2–254); one click
sp9-ctl pen waveform pencil            # the waveform while drawing: ink pencil marker chisel-marker brush sparkle (default brush); without an argument, the current one and the list
sp9-ctl pen eraser-click off           # no click when the eraser end touches down
sp9-ctl pen speed off                  # do not send the pen state to the digitizer (no continuous vibration)
sp9-ctl pen full-scale 250             # advanced: the pen speed that gives the largest speed value (mm/s, default 300 = the Windows scale); default reverts
sp9-ctl pen dead-zone 15               # send speeds below this (mm/s) as speed 0 (Windows: about 15); off is the default
sp9-ctl pen auto-couple on             # couple a pen when it is put into the cover's pen slot (administrator authentication)
sp9-ctl pen couple                     # look at the pen in the cover now: couple it if it has no bond, otherwise wake and connect it, and replace only a dead bond (administrator authentication). --force replaces without checking
sp9-ctl diagnostics                    # path of the post-install check report tar.gz (owned by the caller)
sp9-ctl --json status
```

## 기능

| 기능 | 하는 일 | 기본값 |
|---|---|---|
| 성능 프로필 | `platform_profile`이 바뀌면 커널이 SAM 열 프로필과 팬 프로필을 보낸다. 같은 순간 도우미는 그 모드에서 윈도우로 측정한 PL1/PL2/tau를 RAPL에 쓰고(`low-power`: 측정한 값이 없어 RAPL을 그대로 둔다)(MSR `intel-rapl:0`, 그리고 있으면 MMIO `intel-rapl-mmio:0`), 오버레이별 EPP를 `energy_performance_preference`에 쓴다. AC/배터리가 바뀌면 다시 쓴다. EPP를 쓴 뒤 5초 동안 다른 무언가가 그것을 바꾸면 다시 쓴다 | 켬 |
| 전력 한도 덮어쓰기 | 프로필과 전원별로 표를 바꾼다. 범위는 PL1 5–35 W, PL2 60 W까지, tau 1–28 s로 제한된다 | 없음 |
| 표면 온도 보호 | `balanced-performance`와 `performance`에서 VTS1이 윈도우에서 측정한 설정점(47 / 48 °C)을 넘으면 비례·적분 제어로 PL1을 낮춘다. 다른 프로필에는 보호가 없다 | **실험, 끔** |
| 팬 | `surface_fan` rpm을 읽는다. SAM FAN CID 0x0b(`u16` rpm) 요청은 명시적으로 허용한 뒤에만 쓸 수 있다: 1600–7500 rpm, 또는 0(철회). SAM이 직접 팬을 돌리지 않는 동안에만 따른다(아래 "팬 요청") | **실험, 끔** |
| 배터리 | 상태, 용량, 사이클, 설계 용량 대비 상태, 어댑터 정격(커널 패치 0010의 `input_power_limit`, 또는 7.3.5 이후 linux-surface 커널의 `dptf/adapter_rating_mw`), UEFI Battery Limit(읽기만) | — |
| 스마트 충전 | SAM 0x3a(지원), 0x41(걸림 = 비트 0x40, 묶고 있는 동안 0x00C0으로 측정), 0x42(카운트다운)를 읽는다. 0x43이 해제한다. 윈도우에도 다시 켜는 명령은 없다. 펌웨어가 스스로 다시 건다 | — |
| PSR 정책 | 전원별로 `default`(건드리지 않음), `off`, `psr1`. debugfs `i915_edp_psr_debug`에 쓴다. 부팅 매개변수 `i915.enable_psr=1`은 플랫폼 파일이 맡는다 | `default` |
| 패널 ICC | UEFI `Type_1`/`Type_2`의 공장 보정값으로 패널 원래 색역의 ICC 프로필을 만든다. colord(`colormgr`)나 데스크톱 설정에서 지정한다 | — |
| 키보드 백라이트 | 커널이 `*::kbd_backlight` LED를 내면 도우미는 그 `brightness`에 쓴다(UPower와 데스크톱 키도 같은 것을 쓴다). 그렇지 않으면 단계를 hidraw Output 213(`000C:007B`)에 쓰고, 지원하는 단계를 Feature 213에서, 현재 단계를 Feature 214에서 읽는다. 백라이트 키를 누르면(펌웨어가 단계를 바꾼다) 도우미는 LED의 `brightness_hw_changed`나 hidraw Input 213으로 그것을 보고 변경 신호를 보내므로 설정 앱이 따라온다 | — |
| 화면이 꺼진 동안 터치 끄기 | eDP 커넥터가 꺼져 있는 동안 iptsd의 가상 터치스크린에 `inhibited`를 건다 | 끔 |
| iptsd 문턱값 | `/etc/iptsd.d/zz-sp9-helper.conf`(프리셋 다음에 읽힌다)를 쓴다. `sp9-digitizerd`가 돌고 있으면 도우미는 같은 값을 D-Bus로 넘긴다: 바로 적용되고 데몬은 다시 시작하지 않는다([digitizerd.md](digitizerd.ko.md) 6절). 그렇지 않으면 iptsd를 다시 시작한다 | 프리셋 |
| 힘 없는 접촉 | 펜이 압력을 알리지 않더라도 펜 끝 신호가 충분히 세면 닿은 것으로 친다(이 저장소의 iptsd 패치와 `sp9-digitizerd`). 같은 드롭인의 `[DFT]`에 쓴다 | 켬. 접촉은 85 %에서 시작해 75 % 아래에서 끝난다. 압력 하한 3 %. 기준은 학습 |
| 펜 위치 예측 | `sp9-digitizerd`가 몇 밀리초 뒤 펜이 있을 위치를 알린다. 같은 드롭인의 `[Stylus] PredictionMs`에 쓴다. iptsd에는 이 키가 없다 | 끔(0 ms) |
| 펜 햅틱 | 펜의 BLE hidraw에 리포트 65. 필기 햅틱은 iptsd 가상 스타일러스의 `BTN_TOUCH`에 맞춰 시작 리포트 하나와 정지 리포트 하나를 보낸다. 파형을 고를 수 있고(기본 brush), 세기(%)는 시작 리포트의 intensity 바이트다(윈도우의 "tactile signals" 세기와 같다). 펜 햅틱 전체의 스위치다 | 끔 |
| 지우개 딸깍 | 지우개 끝이 화면에 닿으면 딸깍 하나(ordinal 3)를 쓴다. 지우개 끝은 연속 파형을 내지 않는다(윈도우도 같다). 펜 햅틱이 켜져 있을 때만 | 켬 |
| 펜 속도 피드백 | FastHostId(`8e a1`)와 펜 상태(`8e a5`: 호버, 속도를 곁들인 펜 끝 접촉, 지우개 접촉)를 윈도우가 보내는 바이트 그대로 디지타이저(THC)의 Feature 9에 보낸다. 펜은 디지타이저에 속도가 있는 동안에만 연속 파형을 낸다. 펜 햅틱이 켜져 있을 때만 | 켬(펜 햅틱이 꺼져 있으면 아무것도 보내지 않는다) |
| 커버 결합 | 펜을 Type Cover의 펜 자리에 넣으면 커버를 통해 키를 넘기고 LE legacy OOB 페어링으로 본딩한다. 커널 패치 0023이 필요하다 | 끔 |
| 진단 | `post-install-check.sh`(읽기만 한다. MAC 주소, UUID, 시리얼, Wi-Fi 네트워크 이름을 가린다)를 실행하고 `/var/lib/sp9/diagnostics/check-<time>.tar.gz`로 묶는다. root와 호출한 사용자만 읽을 수 있고, 가장 최근 다섯 개를 남긴다 | — |

데스크톱의 전원 모드(power-profiles-daemon)는 세 단계만 쓰므로, `balanced-performance`(AC에서 윈도우의
기본값)는 `sp9-ctl profile`로 고른다.
도우미는 power-profiles-daemon이 `platform_profile`을 바꿀 때도 따르므로, 누가 프로필을 바꾸든 RAPL 한도는
같다(power-profiles-daemon은 RAPL을 쓰지 않는다).
EPP는 둘 다 쓴다. power-profiles-daemon은 자기가 하지 않은 프로필 변경을 보면 1–2초 뒤 자기 EPP 이름
(`performance`, `balance_performance` 등)을 쓰고, 이것이 도우미가 먼저 쓴 값을 바꾼다.
그래서 도우미는 자기가 쓴 뒤 5초 안에 값이 바뀌면 표의 값을 다시 쓴다. `FollowProfile`과 `EppEnabled`가
켜져 있으면 프로필을 어떤 방법으로 바꾸든 표의 EPP가 유지된다:
`sp9-ctl profile`, `powerprofilesctl set`, sysfs. power-profiles-daemon의 EPP를 쓰려면: `sp9-ctl epp off`.

팬 요청. 요청은 SAM이 멈춰 둔 팬만 돌릴 수 있다. SAM이 직접 팬을 돌리는 동안(부하 중)에는 높은 값도 낮은 값도
무시하므로, 부하 중에는 요청으로 냉각을 줄이지도 더하지도 못한다.
절전에서 복귀하면 커널(`surface_platform_profile`)이 요청을 지우고, 도우미는 다시 보내지 않는다.
도우미가 다시 시작하면 기동 때 요청을 철회한다.
SAM은 늘 요청을 받아들였다고 답하므로, 도우미는 보낸 뒤 30초부터 `FanRpm`을 요청과 비교해 결과를
`FanRequestState`로 알린다:
`settling`(기다리는 중), `honoured`(10 % 안), `not-honoured`(SAM이 팬을 돌리고 있거나 요청이 지워졌다),
`unknown`(rpm을 읽을 수 없다), `none`.
1600–7500 rpm 범위는 이 기기에서 측정한 폭이다[^fan-range]. 윈도우의 팬 곡선은 3000–4600 rpm을 쓴다.

[^fan-range]: 1500을 요청하면 1588 rpm, 7500을 요청하면 7407 rpm이 된다. 그 밖은 측정하지 않았다.

애플리케이션이 요청하는 펜 햅틱(계획). 윈도우에서는 애플리케이션이 펜 햅틱 API를 부르면
`dwm.exe`가 펜에 리포트 65를 쓴다[^dwm-trace].
펜이 받는 것은 ordinal, intensity, 반복 횟수, cutoff뿐이므로 리눅스에서도 같은 표현이 가능하다. 없는 것은
애플리케이션이 요청할 통로다. 그래서 도우미의 D-Bus 인터페이스에 애플리케이션이 부르는 효과 메서드
(`PlayEffect(kind)`, 효과 이름에서 쓰기 순서로 가는 표)를 두는 것이 계획이다.
리눅스에서 확인할 것: 6 ms 간격의 쓰기가 BlueZ 연결 간격에 맞춰 나가는지, 그리고 펜이 연결되지 않은 동안의
요청을 어떻게 할지(펜은 유휴 상태면 스스로 연결을 끊는다[^pen-idle]).

[^dwm-trace]: 블루투스 트레이스: 1–3개 쓰기의 단발 묶음과 약 6 ms 간격의 연속 쓰기 묶음. 그 캡처는 값이
    잘려 있다. 나중 캡처에는 값이 있다: 획마다 시작 하나와 정지 하나
    ([pen-vendor-exchange.md](research/gaps/pen-vendor-exchange.ko.md) 5절).
[^pen-idle]: 윈도우 트레이스에서는 약 52 s 뒤, 리눅스에서 측정하면 50–80 s 뒤.

## 펜

근거와 측정값은 [research/gaps/pen-vendor-exchange.md](research/gaps/pen-vendor-exchange.ko.md)에 있다.
필기 햅틱, 속도 피드백, 커버 결합은 기기에서 도우미로 동작했다([helper-reference.md](helper-reference.ko.md)의
상태 열). 세기와 지우개 딸깍도 기기에서 확인했다(관찰). 필기 파형 선택, 300 mm/s의 속도 배율, 불감대는
**기기에서 돌려 보지 않았다**. 다른 모든 부분의 상태는 레퍼런스의 상태 열에 있다.

**세기.** 윈도우의 "tactile signals" 세기는 한 바이트다: 펜에 쓰는 시작 리포트의 intensity(Output 65.
최소 2, 기본 127, 최대 254). 도우미도 같게 한다: `pen strength P`는 intensity 바이트를 `round(127 x P / 100)`으로
정하고 2–254로 자른다(100 % = 127, 약 2–200 %). `pen intensity N`은 같은 값을 바이트로
정한다[^intensity-range]. 속도 배율은 세기와 아무 관계가 없다. 윈도우 설정은 연속 슬라이더이고 그 intensity는
퍼센트 x 2.54다[^windows-intensity]: 같은 대응이다.
기기에서 30 %는 느껴지지 않고 200 %는 100 %보다 뚜렷이 세다(관찰).

[^intensity-range]: 2–254. 그 밖의 값은 거부하고, 설정 파일의 값은 그 범위로 자른다.
[^windows-intensity]: 2, 104, 127, 254를 봤다.

**필기 파형.** 펜 끝이 닿을 때 시작하는 연속 파형은 `pen waveform NAME`으로 고른다:
`ink`, `pencil`, `marker`, `chisel-marker`, `brush`, `sparkle`. 기본은 `brush`다.
윈도우 애플리케이션은 도구마다 파형을 고르며 ink는 거의 쓰지 않는다[^waveform-counts]. 같은 속도와 세기에서
brush가 가장 세게 느껴졌다(관찰: ink, brush, pencil 비교).
ordinal은 펜의 파형 목록(Feature 66, 펜 노드마다 한 번 읽는다)에서 이름으로 찾는다. 목록을 읽을 수 없으면
도우미는 이 펜의 고정 ordinal(9, 10, 11, 12, 13, 15)을 쓴다. 지우개 파형은 고를 수 없다
(지우개 끝은 딸깍만 한다).
`ink_waveform` 키가 없는 설정 파일은 기본 `brush`를 받는다. 예전에는 파형이 늘 ink였으므로 진동 느낌이
다르다. `sp9-ctl pen waveform ink`가 예전 것을 되돌린다.

[^waveform-counts]: 캡처 세 개의 연속 시작 230개 가운데 172개가 brush(OneNote), 50개가 pencil(Journal),
    3개가 ink다.

**속도 피드백.** `pen ink on`이면 도우미는 iptsd 가상 스타일러스의 위치에서 펜의 속도를
계산하고[^speed-estimator], 0–63으로 양자화해 펜 ID 없는 `8e a5` 프레임으로 디지타이저에 보낸다. 속도는
**펜 끝이 닿아 있는 동안에만** 준다: 호버 중과 지우개 끝을 쓰는 동안에는 프레임이 "속도 없음"(`ff`)이라고
하고, 펜 끝을 떼면 속도 없는 프레임이 바로 나가 디지타이저에 옛 속도가 남지 않게 한다.
상태가 바뀔 때(호버, 접촉과 그 속도 값, 지우개 접촉)와 1초에 한 번 보낸다. 윈도우는 프레임마다
보낸다(초당 134번).
`8e a1`(FastHostId)은 디지타이저 노드가 (다시) 보일 때, 절전에서 복귀한 직후와 그 3.8초 뒤에 한 번 더(윈도우가
디스플레이가 돌아온 뒤 하는 것처럼), 그리고 펜이 마지막으로 범위에 들어온 지 30초 이상 지나 다시 범위에 들어올 때
보낸다.
속도 배율(최대 눈금: 가장 큰 값 63을 주는 속도)은 기본 300 mm/s이고, 이것이 윈도우 값을 정확히
준다(측정)[^speed-scale].
`pen full-scale N`은 배율을 바꾸지만 세기 설정은 아니다.
불감대: 윈도우는 약 15 mm/s 아래에서 속도 0을 보낸다. 도우미는 기본으로 그렇게 하지 않는다. `pen dead-zone 15`
(0–100 mm/s)가 이를 켠다: 평균한 속도가 그보다 낮으면 값 0을 (유효한 속도로) 보낸다.
FastHostId는 `/var/lib/sp9/pen-fast-host-id`에 둔다. 그것이 없으면 도우미는 `surface-pen-feedback`이 쓰던
`/var/lib/surface-pen/fast-host-id`를 넘겨받고, 그것도 없으면 무작위로 하나
만든다.

[^speed-estimator]: 14–32 ms 떨어진 두 샘플, 마지막 세 값을 0.5/0.33/0.17로 평균한다.
[^speed-scale]: 윈도우에서 측정: 윈도우 호스트가 보내는 속도 값은 Raw Input의 펜 속도를 따르고
    (상관 0.994, 한 단계 약 4.74 mm/s) 300 mm/s에서 63에 닿으며, 그 Raw Input에 도우미의 추정기를 돌리면
    최대 눈금 300에서 윈도우 값을 정확히 준다.

**지우개 끝.** 지우개 끝으로는 연속 파형이 나지 않는다. 윈도우도 같다[^eraser-tried]. 딸깍 파형만 느껴지므로 도우미는 지우개
끝이 닿을 때 딸깍 하나를 쓴다(`pen eraser-click`, 기본 켬). 문지르는 동안이나 뗄 때는 아무것도 쓰지 않는다.

[^eraser-tried]: 프레임과 파형의 조합 일곱 가지를 시도했다.

**예전 설정 파일.** 예전 `pen strength`는 속도 배율(`speed_full_scale`)을 바꿨다. 그 키는 더 이상 쓰지
않는다: 값이 무엇이든 속도 배율은 300 mm/s가 되고, 도우미는 기동 때 저널에 한 줄을 쓰며, 다음에 설정을 저장할
때 키가 사라진다.
예전 `pen full-scale`로 정한 값도 같은 키를 썼으므로 함께 버려진다(둘을 구별할 수 없다). 필요하면
`pen full-scale N`으로 다시 정한다(새 키 `full_scale_mm_s`). `intensity`는 남는다.

**힘 없는 접촉.** 작고 가벼운 필기에서는 펜이 압력을 전혀 알리지 않은 채 지나가는 획이 있어 그 획이
사라진다. 이 저장소의 iptsd 패치([userspace/iptsd](../userspace/iptsd/README.ko.md))를 쓰면, 펜 끝 신호가 힘을
주어 쓸 때의 신호(기준)의 정해진 비율에 닿으면 압력이 있든 없든 펜이 닿은 것으로 친다.
도우미는 이 설정을 iptsd 문턱값도 담는 드롭인(`/etc/iptsd.d/zz-sp9-helper.conf`)의 `[DFT]`에 쓴다.
돌고 있는 `sp9-digitizerd`는 재시작 없이 D-Bus로 값을 받는다. 그렇지 않으면 iptsd를 다시 시작하되, 파일이
바뀌었을 때만 한다. 명령은 `sp9-ctl pen zero-force …`와 `pen floor`다(설정 앱에서는 펜 페이지의
"힘 없이 쓰기 켜기").

- 접촉은 진입 값(`ZeroForceEnter`)에서 시작하고 이탈 값(`ZeroForceExit`) 아래에서 끝난다. 둘 다 기준에 대한
  퍼센트이며 1 ≤ exit < enter ≤ 150이다.
- 압력 하한(`ContactMinPressure`)은 힘 없이 닿아 있는 동안 알리는 압력이다(범위의 0–50 %).
- 기준(`ZeroForceReference`): `learn`이면 터치 데몬이 시작할 때마다 힘을 주어 쓴 획에서 그것을 익힌다.
  숫자를 주면 고정된다.
- 기본값은 85 / 75 / 3 %와 learn이다[^zf-defaults]. 문턱값을 낮추면 획이 이어 붙는다[^zf-lower]. 하한 3 %는
  윈도우가 알리는 가장 작은 압력(37/1024)과 맞다.
  값이 낮으면 유리에 아주 가까이 움직인 펜이 그릴 수 있다[^zf-hover]. 그때는 값을 올린다.
- 패치가 없는 iptsd는 이 키들을 읽지 않는다[^iptsd-keys]. 드롭인에 있어도 해가 없고 효과도 없다.
- 변경으로 iptsd가 다시 시작하면 터치와 펜이 잠시 멈춘다. 획이 진행 중이었다면 도우미의 펜 스레드가
  스타일러스 노드가 사라지는 것을 보고, 돌고 있는 파형을 멈추고 디지타이저에서 접촉을 거둔다
  (아래 "스타일러스 이벤트 처리"와 같은 경로).
- `sp9-digitizerd`에서는 `sp9-ctl pen zero-force`로 바꾼 값이 재시작 없이 돌고 있는 데몬에
  닿는다(측정)[^touch-1]. iptsd에서는 도우미를 통한 경로를 **기기에서 돌려 보지 않았다**.

[^zf-defaults]: 이 기기에서 Slim Pen 2로 한 캡처에서 펜 끝 신호는 펜이 유리 위에 있을 때 기준의 92 % 이상,
    글자 사이에서 들려 있을 때 65 % 이하였다(측정).
[^zf-lower]: 50/35에서는 작고 흐린 필기 8초가 획 4개로 나왔다. 펜이 힘을 알린 획은 23개였다.
[^zf-hover]: 유리 위 5 mm에서 호버하는 펜의 신호는 기준의 9–30 %로 측정됐다.
[^iptsd-keys]: 그 `config-loader.hpp`는 아는 키를 이름으로 찾는다.
[^touch-1]: [test-results.md](test-results.ko.md) TOUCH-1.

**펜 위치 예측.** `sp9-ctl pen predict MS`(0–30 ms, `off` = 0)는 `sp9-digitizerd`가 펜 위치를 얼마나 앞서
알릴지 정한다([digitizerd.md](digitizerd.ko.md) 13절). 값은 같은 드롭인의
`[Stylus] PredictionMs`에 쓰이고, 돌고 있는 `sp9-digitizerd`에는 재시작 없이 D-Bus로 넘어간다. iptsd에는
그런 키가 없어 무시한다. 기기에서 미확인.

**스타일러스 이벤트 처리.** 도우미는 이벤트 하나하나가 아니라 프레임 끝(SYN_REPORT)에서 판단한다:
iptsd는 도구 키보다 먼저 `BTN_TOUCH`를 내므로, 프레임 전체를 봐야 어느 끝이 닿았는지 안다.
펜 끝이 닿아 있고 60 ms 동안 새 위치가 없으면, 이벤트가 계속 오더라도 속도 0을 보낸다(iptsd는 프레임마다
타임스탬프 이벤트를 낸다). 추정값에는 나이가 있다: 32 ms가 넘는 틈 뒤에 온 샘플은 앞의 추정값을 버린다.
시각은 이벤트 타임스탬프(단조 시계)이고, 최소 간격(7 ms)에 막혀 미뤄진 상태 변화는 그 시간이 지나면
나간다. 커널이 이벤트를 버렸을 때(SYN_DROPPED)와 노드를 열 때는 키 상태를 다시 읽는다(`EVIOCGKEY`).
스타일러스 노드가 사라질 때(iptsd 재시작, 절전), 펜 햅틱을 끌 때, 도우미가 멈출 때(SIGTERM)는 돌고 있는
파형의 정지를 쓰고 디지타이저에서 접촉을 거둔다(속도 없는 프레임).
획 도중에 속도 피드백을 끄면 그 시점에서 접촉을 거두는 프레임 하나를 보낸다. 스타일러스 축에 분해능이
없으면 속도를 보내지 않는다(저널 한 줄).
디지타이저 노드는 쓰기용으로 열어 둔다: hidraw 번호는 다시 쓰이므로(복귀 뒤 hidraw7 → hidraw0) 이름만
기억하면 다른 장치에 쓸 수 있다. 쓰기가 계속 실패하면 간격이 2초에서 60초로 늘고 같은 오류는 한 번만
기록한다.
이 단락이 설명하는 것은 **기기에서 돌려 보지 않았다**(단위 시험과 FIFO 시험만).

**`surface-pen-feedback`과 함께 돌리지 않는다.** 둘 다 같은 Feature 9에 쓰므로 서로의 속도 값을 덮어쓴다.
도우미는 `pen ink off`나 `pen speed off`이면 디지타이저에 쓰지 않는다.
`helper.enable`이면 NixOS 모듈은 부팅 때 `pen.feedbackService`의 유닛을 시작하지 않고 경고를
출력한다.
디지타이저에 쓰는 동안 도우미는 `/run/lock/surface-pen-digitizer.lock`에 배타적 flock을 쥐며, 다른
프로그램이 그것을 쥐고 있으면 쓰지 않는다(저널 한 줄. 10초마다 다시 본다). 필기 햅틱은 그와 상관없이
나간다.
`surface-pen-feedback`은 아직 이 잠금을 잡지 않으므로, 잠금이 그것을 막지는 못한다. 도우미의 두 번째
인스턴스는 버스 이름을 얻지 못하면 어떤 장치에도 쓰기 전에 끝난다.

**커버 결합.** `pen auto-couple on`이면 도우미는 커버의 펜 본딩 노드(`045E:09B0`,
FFF4:0001)를 열어 두고, 노드가 나타날 때, 복귀 뒤, 수동 요청 때 Feature 112와 86(호스트 주소)을 쓴다.
커버가 Input 110으로 펜을 알리면 도우미는 펜의 결합 주소를 얻는다: 펜의 46비트 값 H와 호스트 주소의 XOR.
H는 펜만의 것이므로, 커버 결합으로 만든 본딩 하나가 그것을 준다: 본딩의 주소 XOR 호스트 주소. 도우미는 이
호스트에 BlueZ가 가진 펜 본딩(윈도우가 만들고 `tools/linux/pen-bond-from-windows.py`로 가져온 것, 또는 앞선
결합이 만든 것)에서 그것을 익히고, 펜이 그 주소로 답하면 `/var/lib/sp9/pen-coupling`(root만, 펜 ID별)에
둔다[^pen-hash]. 그것을 주는 본딩이 없으면, 가지고 있는 경우 `/etc/sp9/pen-coupling-prefix`의 16바이트 결합
접두사(16진수 32자리)가 준다. 둘 다 없으면 결과는 `coupling-unavailable`이다: 펜을 페어링 모드(꼬리 버튼을
누르고 있기)로 페어링하거나, 윈도우에서 한 번 결합하고 그 본딩을 가져온다. BlueZ에 결합 주소의 본딩이 없으면
(또는 그 본딩으로 한 암호화가 전에 실패했으면) 바로 결합한다.
본딩되어 있고 연결된 펜은 그대로 둔다. 본딩되어 있으나 연결되지 않은 펜은 **지우지 않고 확인한다**
(아래의 프로브). 결합 절차:
Pairable 켜기 → 16 B 키(TK: 그 펜에 마지막으로 쓰고 아직 페어링에 쓰이지 않은 키, 없으면 무작위 바이트)를
커널에(MGMT Add Remote OOB Data) → 같은 16 B를 커버의 Output 111에 → raw HCI 소켓에서 LE
Extended Create Connection → MGMT Pair Device, 펜의 LTK를 기다림 → TK 지우기, Trusted 설정 → 펜의 HID 노드를
10초까지 기다림. 펜이 연결되지 않으면 시도는 `no-answer`로 끝나고 1분 뒤 커버에 다시 묻는다(실패가
되풀이되면 2, 5, 15분 뒤). 펜의 키는 왔는데 BlueZ가 본딩을 보여 주지 않으면 결과는 `failed`다.

**키를 먼저 넘긴다.** 펜은 연결되지 않은 동안에만 커버에서 키를 받고, 그것은 키를 쓰고 연결하기까지의
간격보다 오래 걸린다(추정)[^handover-evidence]. 그래서 결합은 이렇게 진행된다:

- 키를 커널에 주고 커버(Output 111)에 쓴다. 도우미는 **연결하지 않고** 2.5초
  기다린다.
- 커버에 다시 묻고(Feature 86), 커버가 같은 펜을 알리면 같은 키를 다시 쓰고
  연결한다.
- Pair Device는 연결 0.4초 뒤에 따른다. 키는 Pair Device마다 그 전에 커널에 다시
  준다[^patch-0023-key].
- 거부되면 같은 링크에서 1초 뒤 한 번 더 시도한다. 그것도 실패하면 그 라운드가 끝나고, 20초 뒤 처음부터
  (키 넘기기부터) 라운드를 하나 더 시작한다. 요청당 두 라운드.
- bluetoothd도 새 링크에서 자기 페어링을 시작한다. 누가 페어링했든 펜의 LTK가 도착하면 성공이다. 그 뒤
  Pair Device가 Busy나 Already Paired로 답해도 본딩은 지우지 않는다.
- 도우미는 펜마다(결합 주소별로) 커버에 마지막으로 쓴 키를 페어링이 성공할 때까지 기억하고(메모리에만)
  그 키를 쓴다. 프로브가 쓴 키도 포함한다. 키를 기억하고 있을 때도 넘기기 단계를
  거친다.
- 모두 거부되면: `failed: the pen refused the pairing`. 실패한 펜은 1, 2, 5분 뒤, 그다음엔 15분마다 커버에
  다시 묻는다(펜을 뺐다 다시 넣거나 `pen couple`이면 바로).

[^handover-evidence]: 측정: 키를 쓴 바로 뒤에 연결한 결합은 같은 키를 되풀이해도 거부됐고, 키를 먼저 넘긴
    결합은 3번 중 3번 첫 시도에 성공했다([pen-vendor-exchange.md](research/gaps/pen-vendor-exchange.ko.md) 2.8).
[^patch-0023-key]: 패치 0023의 예전 빌드는 페어링이 키를 쓰자마자 지웠다. 지금 빌드는 그 키로 한 페어링이
    끝난 뒤 지우고, 키를 쓰지 않을 페어링은 거부한다.

이 순서로 도우미는 본딩 없는 펜을 첫 시도에 결합했다. 약 11초 뒤 `coupled`
(측정)[^coupling-12].

[^coupling-12]: 펜이 연결된 동안 본딩을 지운 뒤, 12번 중 12번. 새 키로도, 앞서 쓰고 페어링에 쓰이지 않은
    키로도 됐다. 일부러 실패시킨 페어링 35초 뒤 같은 키로 한 결합도 됐다.

**해석된 주소로 올라온 링크에서는 페어링하지 않는다.** 예전 판이 기기에서 되풀이해 실패한 원인은 키가 아니라
링크였다(측정)[^link-cause].
펜이 아직 컨트롤러의 resolving list에 있으면(본딩된 펜이 어느 시점에 끊겼고 그 뒤 본딩이 지워졌다), 결합
주소로 한 연결이 펜이 RPA로 내는 재연결 광고와 맞물리고, 그 링크에서 커널은 identity 주소로 Confirm 값을
계산해 펜과 어긋난다(Confirm value failed).
도우미는 결합의 Create Connection 동안 컨트롤러의 주소 해석을 끈다(raw HCI 소켓에서 LE Set
Address Resolution Enable. 뒤에 다시 켠다). 그 상태를 재현하고 이렇게 하자 펜이 6번 중 6번 첫 시도에
결합했다(이것 없이는 2번 중 0번).
그래도 링크가 해석된 주소로 올라오면(컨트롤러가 스캔 중이라 해석을 끌 수 없었다), 도우미는 그 링크에서
페어링하지 않고 `connected through the pen's private address…`를 기록한 뒤 다음 라운드로 간다. 그 링크가 떠
있는 동안 키는 커널에 남아 있으므로, 그 링크에서 bluetoothd가 하는 페어링은 키를 쓰거나(그리고 실패하거나)
거부된다. Just Works로 돌 수는 없다. 링크가 떠 있는 채로 실패로 끝난 결합은 그 링크를 끊는다. 모든 라운드가
그렇게 끝나면: `failed: the pen only answers from its private address…`.
이 경로(사설 주소를 통한 링크에서의 거부와 그 링크 끊기)는 아직 기기에서 보지 못했다[^rpa-path]. 가짜로만
시험했다.
도우미로 확인한 것(측정): 본딩된 펜의 프로브 → `connected`(2.2초, 본딩 유지, 펜의
HID), 연결된 펜에 `pen couple` → `already-coupled`, 연결된 펜에 `--force` → 아무것도 건드리지 않음, 그리고
Pairable은 원래대로.

[^link-cause]: [pen-vendor-exchange.md](research/gaps/pen-vendor-exchange.ko.md) 2.9.
[^rpa-path]: `bluetoothctl scan on`을 돌린 채 한 결합 하나는 그런 링크가 생기지 않았고 정상적으로 결합했다(측정).

**프로브: 본딩되어 있으나 연결되지 않은 펜.** 흔한 상태다: 멀쩡한 펜이 커버 안에서 잠들어 있고,
절전에서 복귀한 뒤 스스로 연결하지 않는다(측정: 60초).
그러므로 "연결되지 않음"은 본딩을 버릴 이유가 아니다. 예전 판은 그렇게 해서 기기에서 멀쩡한 본딩을
지웠다(측정)[^probe-history].
지금 도우미는 6초 기다리고(펜이 스스로 연결할 수 있다), 커버에 다시 묻고, 펜이 아직 있으면 새 키를 커버에만
쓰고[^probe-key] 연결한다. 그 키는 커널에 주지 않으며, 아무것도 지우거나 페어링하지 않는다. 키는 펜에 남아
다음 페어링에 쓰이므로, 도우미가 그것을 기억한다
(위 "키를 먼저 넘긴다").
연결되면 bluetoothd가 저장된 키로 스스로 암호화한다(측정)[^probe-encrypt].

[^probe-history]: 6초 뒤에도 연결되지 않은 펜의 본딩을 지우고 결합을 시작했는데, 펜이 연결에 답하지 않아
    본딩 없이 남았다.
[^probe-key]: Output 111. 펜은 키를 받은 뒤에만 연결을 받는다(측정).
[^probe-encrypt]: 연결 0.1초 뒤 LE Start Encryption, 성공, 펜의 HID가 붙는다. 펜은 새 키를 쥔 채로 옛 키를
    받아들인다.

| 프로브 결과 | 뜻 | 일어나는 일 |
|---|---|---|
| 연결됐고, 2초 뒤에도 연결되어 있고, 서비스가 올라왔다(BlueZ의 `ServicesResolved`, 또는 펜의 HID 노드) | 본딩이 멀쩡하다 | `connected`. 잠든 펜이 다시 연결된 것 말고는 바뀐 것이 없다 |
| 연결됐다가 암호화 실패로 끊겼다(Device Disconnected, 이유 authentication failure) | 본딩이 죽었다(그 사이 윈도우가 펜을 결합했다) | `stale-bond`. 커버에 다시 묻고, 그 알림에서 죽은 본딩을 지우고(MGMT Unpair Device) 펜을 결합한다 |
| 연결 없음 | 알 수 없음 | `no-answer`. 본딩은 남는다. 60초 안에는 자동 프로브를 다시 하지 않는다 |

- 죽은 본딩의 경우(암호화 거부)는 아직 기기에서 보지 못했다. 멀쩡한 경우는 도우미로
  측정했다: 요청으로도 자동으로도 결과는 `connected`였고 본딩이 유지됐다. 프로브가 알아보지 못한 죽은 본딩은
  봤다(측정)[^probe-missed] (아래 "다른 운영체제").
- 프로브가 쓴 키는 펜에 남고, 펜은 다음 페어링에서 그것을 쓴다(측정). 해가 없다는 예전 가정은 틀렸다. 그래서
  도우미는 그 키를 기억하고 다음 결합에 쓴다.
- 복귀 직후에는 도우미가 스스로 아무것도 하지 않는다. 그때도 `sp9-ctl pen couple`은 프로브를 하고 펜을
  다시 연결한다. 복귀 직후 한 번은 `no-pen`으로 끝났다(커버가 펜을 알리지 않았다). 다시 실행하면 된다.
- 본딩을 바꿀 때는 시도 전에 옛 본딩을 지운다(커널이 요구한다). 펜 없이도 실패할 수 있는 것(커널이 키를
  받는지, 리포트 조립, raw 소켓)을 먼저 하고, 그 뒤에 본딩을 지운다. 본딩이 죽었다는 유일한 증거는 암호화
  실패로 끊긴 프로브(최근 2분 안)이다: 실패한 페어링은 증거가 아니다.
- bluetoothd가 답하지 않으면(다시 시작하는 중) 본딩이 있는지 알 수 없으므로 도우미는 아무것도 하지 않는다.
  어댑터가 privacy(자기 RPA)를 쓰면 결합을 거부한다. 알려진 커버만 쓴다(`045E:09B0`, 버스 0x19). 두
  라운드가 모두 실패하면 펜은 본딩 없이 남고 결과는 `failed: …`다. 다음 알림에서 같은 키로 결합을 다시
  시도한다.
- `sp9-ctl pen couple`: 연결된 펜에는 `already-coupled`(아무것도 건드리지 않는다), 본딩 없는 펜에는 결합,
  본딩되어 있으나 연결되지 않은 펜에는 프로브. `--force`는 연결되지 않은 펜의 본딩을 프로브 없이 지우고
  결합한다: 펜이 답하지 않으면 본딩 없이 남는다(1분 뒤 커버에 다시 묻고 결합을 시도한다). 프로브가
  `no-answer`만 주는 낡은 본딩을 위한 것이다.

[^pen-hash]: 펜 자신의 페어링 모드 주소와 알려진 다른 펜들의 본딩을 빼고, static random 주소의 펜 본딩이
    정확히 하나 남을 때만 익힌다. 측정: 앞선 결합이 만든 본딩에서 H를 익혔고, 그 뒤 `pen couple --force`가
    그 주소로 펜을 결합했으며, 다시 시작한 도우미가 상태 파일에서 H를 가져왔다.

[^probe-missed]: 펜은 같은 기기의 다른 설치본에서 결합되어 있었고, 여기서 프로브는 링크가 암호화 실패 없이
    다시 끊겼다고 기록하고 `no-answer`로 끝났으므로 죽은 본딩이
    남았다.

결과는 `CoupleResult`다: `coupled`, `coupled-no-hid`(본딩됐으나 BlueZ가 아직 HID를 붙이지 않았다),
`already-coupled`, `connected`, `no-answer`, `stale-bond`(결합이 뒤따른다), `coupling-unavailable`(펜의
결합 주소를 모른다), `no-cover`, `no-pen`,
`unsupported-kernel`(커널에 패치 0023이 없다), `bluetooth-off`, `failed: reason`. 주소는 마지막 바이트만
보이고, 저널에는 주소 전체도 키도 없다. 설계 이유는
[helper-reference.md](helper-reference.ko.md#커버-결합)에 있다.

- 듀얼 부팅: 윈도우가 같은 호스트 주소로 펜을 다시 결합하면, 이 호스트를 위한 펜의 키가 IRK까지 포함해
  바뀐다. 그러면 리눅스는 펜의 광고를 알아보지 못해 연결하지 않으므로 암호화 실패가 저절로 일어나지 않고, 옛
  본딩이 BlueZ에 남는다(측정). 프로브는 그 실패를 일부러 일으켜 구별하려는 것이다. 기기에서 본 한 번의 경우에는
  그러지 못했다(다음 항목). 프로브 밖에서 암호화 실패를 본 본딩도 다음에 펜을 넣을 때 바뀐다.
- **다른 운영체제: 펜을 거기서 쓴 뒤에는 연결되지 않는다.** 펜은 호스트 주소마다 본딩 하나를 갖고, 기기의 모든
  시스템은 같은 블루투스 컨트롤러, 따라서 같은 호스트 주소를 쓴다. 설치된 한 시스템(윈도우, 또는 두 번째
  리눅스 설치본)에서 펜을 결합하면 다른 시스템이 그 펜에 대해 가진 키가 바뀐다. 기기에서 본 것: Ubuntu
  설치본에서 펜을 결합한 뒤 NixOS의 본딩이 죽었고 펜은 연결되지 않은 채로 있었다(측정)[^other-os-ubuntu].
  고치는 법: 펜을 커버의 펜 자리에 넣고 `sp9-ctl pen couple --force`를 실행한다(관리자 인증, 또는 root로).
  프로브 없이 본딩을 지우고 다시 결합한다. SD 카드의 Debian 설치본에서도 다시 봤고, NixOS에서
  `sp9-ctl pen couple --force`가 펜을 다시 결합했다(측정)[^other-os-debian]. 펜의 본딩이 없던 새 Arch
  설치본에서는 그냥 `sp9-ctl pen couple`로 충분했다: `coupled-no-hid`(측정, 한 번). 그 뒤 NixOS는 같은
  방식으로 `--force`가 필요했다. `--force`는 옛 본딩이 죽은 시스템을 위한 것이지, 본딩이 없는 시스템을 위한
  것이 아니다. 펜을 둘 이상의 시스템에서 결합하는 모든 사람에게 해당한다.
- 방금 결합한 펜은 60초 동안 자동으로 건드리지 않고, 결합 뒤 15초 안의 `pen couple`은 거부한다
  (`failed: coupled a moment ago…`): 갓 결합한 펜은 새 연결에 답하지 않는다(측정).
- **도우미는 펜의 연결을 끊지 않으며 `RemoveDevice`를 쓰지 않는다.** 호스트가 링크를 끊으면
  (`bluetoothctl disconnect`) 펜은 움직여도 30초 넘게 광고하지 않는다. 펜이 유휴로 스스로 끊긴 뒤에는
  3.5초 안에 돌아온다(측정).
  죽은 것이 증명된 본딩(그리고 `--force`)만 지우며, 펜이 연결되지 않은 동안에만 지운다.
- 부팅 때 블루투스가 아직 켜지지 않았으면 `CoupleResult`는 잠시 `bluetooth-off`이고, 어댑터가 켜지고
  호스트 주소가 커버에 쓰이면 지워진다. 이미 펜 자리에 있던 펜은 그 시점에 커버가
  알린다.
- 결합이 실패한 펜은 1, 2, 5분 뒤, 그다음엔 15분마다만 스스로 다시 시도한다.
- 결과가 계속 `coupled-no-hid`이면 다음에 펜이 다시 연결될 때 HID가 붙는지 본다. 붙지 않으면:
  `sudo systemctl restart bluetooth`, 또는 `helper.toml`에 `[pen] couple_restart_bluetooth = true`(그러면
  도우미가 그 경우에만 다시 시작한다). 기기에서는 다시 시작하지 않고도 HID가 붙었다. 새 Arch 설치본에서 한 번
  결과가 `coupled-no-hid`였다. HID가 나중에 붙었는지는 기록하지 않았다.

[^other-os-ubuntu]: 프로브는 `the link went down again without an encryption failure`와 `no answer:
    nothing is known, the bond is kept`를 기록했다.
[^other-os-debian]: 거기서 펜을 결합한 뒤(`--force`로, `coupled`) NixOS의 본딩이 죽었다
    (`no-answer`, 펜 연결 끊김).

## 권한

데몬은 root로 돌고 호출마다 polkit에 묻는다. 일상적인 설정(프로필, 전력 한도, 표면 온도
보호, 스마트 충전 해제, ICC, 키보드 백라이트, 터치와 iptsd, 펜 햅틱)은 활성 로컬 세션에서 비밀번호 없이
허용된다. 실험적인 팬 요청, PSR 정책(debugfs에 쓴다), 진단 보고서[^polkit-diagnostics], 펜 결합[^polkit-coupling],
설정 다시 읽기는 관리자 인증을 묻는다(세션 동안 유지).
동작 목록은 `helper/data/io.github.joonhoekim.opendevicehelper.sp9.policy`에 있고
`/etc/polkit-1/rules.d/`에서 바꿀 수 있다.

[^polkit-diagnostics]: root만 읽을 수 있는 커널 로그, debugfs, ACPI 테이블이 들어 있다.
[^polkit-coupling]: 자동 결합 켜기와 `pen couple`: 블루투스 본딩을 만들고 죽은 본딩을
    바꾼다.

## 설정과 상태

- 설정 파일 전체를 읽을 수 없으면(문법 오류, 형이 틀린 값) 도우미는 기본값으로 돌고, 그 뒤 처음 설정을
  바꿀 때 덮어쓰기 전에 원래 파일을 `helper.toml.bad`로 남긴다. 모르는 필기 파형 이름은 그 값만
  기본값(brush)으로 바꾸고, 나머지는 그대로 읽는다.
- 설정은 `/etc/sp9/helper.toml`에 있다(`helper/data/helper.toml.example`이 기본값을 보여 준다). 데몬은
  D-Bus로 설정이 바뀌면 파일을 쓴다. 손으로 고친 뒤에는 `sp9-ctl reload`를 실행한다.
  범위 밖의 값은 버리고 기본값을 쓰며 저널에 기록한다. 이 판이 모르는 테이블과 키는 경고 없이 무시되고,
  다음에 데몬이 파일을 쓸 때 사라진다.
- 상태는 `/var/lib/sp9`에 있다(진단 보고서, ICC 프로필, 펜의 FastHostId). 팬 요청과 키보드 백라이트
  단계는 저장하지 않는다(펌웨어가 쥐고 있다). 도우미는 기동 때 팬 요청을 철회한다(요청이
  허용되어 있을 때).
- 데몬은 1초에 한 번 정책을 돌린다. 원하는 값이 마지막으로 쓴 값과 다를 때만 쓰므로, 프로필 변경 사이에 다른
  도구가 RAPL을 바꾸면 그 값은 다음 프로필이나 전원 변경까지 남는다.
  EPP도 같지만, 쓴 뒤 5초 안의 변경은 되돌린다. 그러므로 손으로 정한 EPP는 프로필이나 전원 변경 5초 뒤부터
  다음 변경까지 남는다.
  10초가 넘는 틈(절전) 뒤에는 모든 것을 다시 쓴다.

## 프런트엔드

모든 프런트엔드는 D-Bus만 쓴다. 각 객체에는 표준 `org.freedesktop.DBus.Properties`(`GetAll`.
`PropertiesChanged`는 값 없이 무효화만 한다)와 메서드가 있고, 모든 쓰기는 메서드다. 실패는 표준 이름
(`org.freedesktop.DBus.Error.AccessDenied`, `InvalidArgs`, `NotSupported`, `Failed`)으로 온다.
루트 객체의 `Device`(`surface-pro-9`)와 `Features`(내보낸 객체의 이름)가 어떤 페이지를 보일지
정한다.

### 설정 앱(sp9-settings)

`sp9-ctl`이 하는 일을 하는 GTK4/libadwaita 앱이다. 독립적이며 어떤 데스크톱의 설정에도 묶이지 않는다.
TB323FU 도우미의 `tb323fu-settings`와 구조가 같다: 객체마다 페이지 하나(`Features`에 없는 객체의 페이지는
숨긴다), 값은 `GetAll`로 읽고, 변경은 interactive-authorization 플래그를 붙여 메서드를 부른다(polkit 대화상자는
앱 밖에 뜬다).
도우미의 `PropertiesChanged`와 버스 이름 소유자 변경 때 바로 다시 읽고, 그 밖에는 10초마다 읽는다. 실패는
토스트로 보인다.

| 페이지 | 내용 |
|---|---|
| 성능 | 프로필 선택, 전원, 프로필의 한도와 EPP 적용 스위치, 현재와 목표 PL1, PL2, tau, EPP, 표의 한 줄 고치기(범위 안에서)와 되돌리기, 표면 온도 보호(켤 때 확인), 온도 목록, 팬 rpm, 팬 요청(허용할 때 경고 확인. 현재 요청 줄에 팬이 따라오는지 보인다) |
| 배터리 | 상태, 충전량, 전력, 배터리 상태, 사이클, 어댑터 정격, 스마트 충전 상태와 한 번 해제, UEFI 배터리 제한(읽기만, UEFI 메뉴에서 바꾸는 법과 함께) |
| 디스플레이 | 전원별 PSR 정책, 부팅 값, 드라이버 상태, ICC 프로필 만들기와 GNOME, KDE, colord에서 지정하는 법 |
| 키보드와 터치 | 키보드 백라이트 단계(키로 바꾼 것을 따라간다), 화면이 꺼져 있을 때 터치 무시, iptsd 감도 프리셋(기기 프리셋 24/20, 20/16, 32/28, iptsd 기본값 40/36), 펜이 가까우면 터치 무시 |
| 펜 | 필기 햅틱, 세기(%), 질감(필기 파형), 지우개 딸깍, 시험, 펜 속도 보내기, 아주 느린 움직임 무시(15 mm/s의 불감대), 힘 없이 쓰기(스위치, 진입·이탈 %, 가장 약한 압력, 기준 신호 표시), 커버를 통한 자동 페어링(켤 때 확인), 마지막 페어링 결과, 지금 페어링 |
| 진단 | 보고서 내보내기, 마지막 보고서의 경로와 그 폴더 열기 |
| 정보 | 기기, 모델, 도우미와 앱 버전, 기능 목록, 설정 파일 다시 읽기 |

- 문자열은 `tr`/`trf`/`n_`로 감싼 영어 메시지 ID이고 언어별 표(`src/i18n/ko.rs`)로 번역된다.
  로캘이 영어(`en*`)가 아니면 앱은 한국어다(`SP9_SETTINGS_LANG=en|ko`로
  덮어쓴다).
  소스의 모든 메시지 ID에 한국어 번역이 있는지 시험이 확인한다.
- `--page NAME`(performance, battery, display, input, pen, diagnostics, about), `--maximized`, `--session`
  (세션 버스의 `sp9-helperd --session --fake`에 붙는다).
- 다른 기기의 도우미가 같은 버스 이름을 쥐고 있으면(그 `Device`가 다르다) 앱이 그렇다고 알린다.
- 앱 ID와 아이콘·desktop 파일의 이름은
  `io.github.joonhoekim.OpenDeviceHelper.SurfacePro9`다(`helper/data/`).

## 시험

```sh
cd helper
cargo test                                                   # unit tests on fake backends + D-Bus round trips (TCP p2p, polkit skipped)
cargo test -p sp9-settings                                   # settings app: property decoding, missing translations (needs the GTK development files)
cargo check --target x86_64-unknown-linux-gnu --workspace    # includes the Linux-only code (ioctl, evdev)
sp9-helperd --session --no-polkit --fake                     # a fake device on the session bus, for front-end work
```

윈도우 호스트에서 zbus는 `stable-x86_64-pc-windows-gnu` 툴체인과 PATH의 MinGW(`dlltool`, `as`)로만
빌드된다.
설정 앱을 위해서는 MSYS2 UCRT64에서 `mingw-w64-ucrt-x86_64-{gtk4,libadwaita,pkgconf,gcc}`를 설치하고,
`C:\msys64\ucrt64\bin`을 PATH 맨 앞에 두고 `PKG_CONFIG_PATH`를 `C:\msys64\ucrt64\lib\pkgconfig`로 정한다. 그러면
`cargo clippy -p sp9-settings`와 `cargo test -p sp9-settings`가 되고 앱이 시작한다(D-Bus가 없으므로
"도우미 서비스가 돌고 있지 않다" 화면을 보인다).
`SP9_SYSFS_ROOT`는 모든 장치 경로를 가짜 트리로, `SP9_CONFIG`는 설정 파일을, `SP9_STATE_DIR`,
`SP9_DATA_DIR`, `SP9_PYTHON`은 상태와 스크립트 위치, Python 인터프리터를 바꾼다.
기기에서 할 점검의 순서는
[helper-reference.md](helper-reference.ko.md#리눅스에서-아직-확인할-것)에 있다.
