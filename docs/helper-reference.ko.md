<!-- source-blob: 251549bee2e6 -->
# 기기 도우미: 참조

처음 쓸 때는 [기기 도우미 사용법](helper.ko.md#사용)부터 본다. 코드는 [`helper/`](../helper/)에 있다
(`sp9-helper-core`, `sp9-helperd`, `sp9-ctl`, `sp9-settings`).

- 설정을 바꾸려면 [명령 예시](#명령-예시)와 [권한](helper.ko.md#권한)을 본다.
- 지원 범위는 [기능별 근거와 검증 상태](#기능), [리눅스에서 아직 확인할 것](#리눅스에서-아직-확인할-것)에 있다.
- 클라이언트나 패키지를 만들 때는 [D-Bus API](#d-bus-api), [정책 세부](#정책-세부),
  [패키징](#패키징), [시험](#시험)을 본다.

## 명령 예시

각 예시는 별개다. 현재 값은 `sp9-ctl status`로 확인한다.

| 명령 | 동작과 범위 |
|---|---|
| `sp9-ctl limits set performance ac 30 50 28 64` | AC 전원에서 쓸 [프로필](#프로필-표) 하나의 PL1, PL2, tau, EPP를 바꾼다. 배터리는 `dc`로 지정한다. PL1 5–35 W, PL1 ≤ PL2 ≤ 60 W, tau 1–28 s, EPP 0–255 |
| `sp9-ctl limits reset performance ac` | 해당 행을 기본값으로 되돌린다 |
| `sp9-ctl follow off` | 프로필이나 전원이 바뀌어도 RAPL과 EPP를 적용하지 않는다. EPP만 다른 프로그램에 맡기려면 `sp9-ctl epp off`를 쓴다 |
| `sp9-ctl skin-guard on` | 기본으로 꺼진 실험 기능이다. 표면 온도(VTS1)가 `balanced-performance`에서 47 °C, `performance`에서 48 °C에 이르면 PL1을 낮춘다. 기기에서 미확인 |
| `sp9-ctl fan allow on` | 기본으로 꺼진 실험 기능인 팬 요청을 허용한다(관리자 인증). 그 뒤 `sp9-ctl fan request 3500`으로 3500 rpm을 요청한다(1600–7500). `sp9-ctl fan release`로 철회한다 |
| `sp9-ctl psr off psr1` | 윈도우처럼 AC에서 PSR을 끄고 배터리에서 PSR1을 쓴다. `sp9-ctl psr default default`로 드라이버 기본값을 복원한다. 관리자 인증 필요 |
| `sp9-ctl iptsd 22 18 on` | 터치 활성화·비활성화 임계값을 바꾸고 펜이 가까우면 터치를 무시한다. `sp9-ctl iptsd preset`으로 프리셋을 복원한다 |

[팬 요청](#팬-요청실험)은 SAM이 멈춘 팬만 돌릴 수 있다. 부하가 걸려 SAM이 팬을 돌릴 때는 냉각을 조절할 수 없다.
30초 뒤 `sp9-ctl fan`으로 `FanRequestState`를 확인한다. 절전에 들어가거나 도우미를 다시 시작하면 요청이 취소된다.

### 펜 설정

햅틱을 켜거나 본딩을 바꾸기 전에 [펜 사용법](helper.ko.md#펜)을 읽는다. iptsd를 쓰면
[드롭인](#iptsd-드롭인)이 바뀔 때 터치와 펜이 잠시 멈춘다. `sp9-digitizerd`는 실행 중에 값을 바로 적용한다.

| 명령 | 동작과 범위 |
|---|---|
| `sp9-ctl pen zero-force off` | 힘 없이 쓰기를 끈다(`on`으로 켠다) |
| `sp9-ctl pen zero-force 60 45` | 힘 없이 쓰기를 켜고 접촉 시작·종료 임계값을 기준 신호의 백분율로 정한다(1 ≤ 종료 < 시작 ≤ 150). 너무 낮으면 획이 이어지거나 펜을 띄워도 그려질 수 있다 |
| `sp9-ctl pen floor 4` | 힘 없이 닿았을 때 압력 범위의 4 %를 보고한다(0–50 %, 기본값 3 %) |
| `sp9-ctl pen zero-force reference learn` | 데몬이 시작할 때마다 힘을 주어 쓴 획에서 기준 신호를 학습한다. 숫자를 주면 고정된다 |
| `sp9-ctl pen predict 7.5` | 7.5 ms 뒤의 위치를 보고한다(0–30 ms, 기본값 `off` = 0). [sp9-digitizerd](digitizerd-internals.ko.md#13-위치-예측)만 지원한다(13절). 도우미를 통한 동작은 미확인 |
| `sp9-ctl pen intensity 160` | 세기를 바이트 값으로 지정한다(2–254). `sp9-ctl pen test`로 한 번 진동시킨다 |
| `sp9-ctl pen waveform pencil` | [필기 파형](#잉킹-파형)을 고른다. 이름을 생략하면 현재 파형과 목록이 나온다 |
| `sp9-ctl pen eraser-click off` | 지우개 끝이 닿을 때 한 번 울리는 진동을 끈다 |
| `sp9-ctl pen speed off` | 디지타이저에 펜 상태를 보내지 않는다. 연속 진동이 멈춘다 |
| `sp9-ctl pen full-scale 250` | 최댓값 63에 해당하는 속도를 정한다(50–2000 mm/s). `default`로 윈도우와 같은 300 mm/s로 되돌린다. 진동 세기와는 별개다 |
| `sp9-ctl pen dead-zone 15` | 윈도우처럼 15 mm/s 미만의 속도는 유효한 값 0으로 보낸다(0–100 mm/s, 기본값 `off`) |

## 기능

표에는 기능별 커널 인터페이스, D-Bus 속성과 메서드, polkit 동작, 근거, 리눅스 검증 상태를 정리했다.

- 근거 등급은 조사 기록의 것을 따른다. **확인됨** = 윈도우에서의 측정, 윈도우의 설정 또는 코드로 확인함,
  **추정** = 정황 근거.
- 상태는 리눅스 기준이다. **동작** = 이 기기에서 도우미가 알리는 값이 커널의 값과 맞거나, 도우미가 쓴 값을 커널에서 다시
  읽을 수 있거나, 기기에서 관찰함.
  **미확인** = 기기에서 돌려 보지 않음. **시험됨(가짜)** = 같은 코드가 가짜 백엔드나 가짜 sysfs 트리에서 단위 시험을
  통과함.
- D-Bus 객체는 `/io/github/joonhoekim/OpenDeviceHelper1/<object>`이고 인터페이스는
  `io.github.joonhoekim.OpenDeviceHelper1.<object>`다.
  polkit 동작 이름 앞에는 `io.github.joonhoekim.opendevicehelper.sp9.`가 붙는다.
- `power-thermal.md`, `battery-charging.md`, `display.md`, `input.md`, `typecover.md`는
  `docs/research/control/`에, `sam-platform.md`, `display-power.md`, `pen-touch.md`는 `docs/research/gaps/`에 있다.

| 기능 | 커널 인터페이스 | D-Bus | polkit (활성 로컬 사용자의 기본값) | 근거 | 상태 |
|---|---|---|---|---|---|
| 성능 프로필 | `/sys/firmware/acpi/platform_profile`, `platform_profile_choices` (surface_platform_profile: SAM TMP 0x03, FAN 0x0e) | `Performance.Profile`, `ProfileChoices`; `SetProfile(s)` | `performance` (yes) | [power-thermal.md](research/control/power-thermal.ko.md) 1.2, 4.3. 윈도우의 매핑과 같음: 확인됨 | 동작: `sp9-ctl profile`로 네 프로필을 차례로 바꾸면 그 프로필의 PL과 EPP를 커널에서 읽을 수 있다 |
| 프로필별 PL1/PL2/tau | `/sys/class/powercap/intel-rapl:0`와 `intel-rapl-mmio:0`(있을 때)의 `constraint_N_{power_limit_uw,time_window_us}`. `constraint_N_name`이 `long_term`/`short_term`인 제약을 쓴다. 패키지 영역만 다루고 PSys와 PL4는 건드리지 않는다 | `Pl1W`, `Pl2W`, `TauS` (영역 중 가장 낮은 값), `RaplZones`, `Target*`, `LimitTable`, `FollowProfile`; `SetFollowProfile(b)` | `performance` (yes) | 표의 값: 윈도우에서 모드별로, AC와 배터리에서 측정한 한도. `low-power`는 값이 없어 그때는 RAPL을 쓰지 않는다[^pl-evidence] | 동작: 기동할 때와 프로필이 바뀔 때 표의 값을 `intel-rapl:0`에서 읽을 수 있고, `follow off`이면 그대로 남는다[^pl-status]. 쓴 한도가 부하에서 실제로 적용되는지(PkgWatt)는 미확인 |
| 전력 한도 덮어쓰기 | 위와 같음 | `SetLimits(ssdddy)`, `ResetLimits(ss)` | `performance-limits` (yes) | 범위: PL1 5–35 W, PL2 60 W까지, tau 1–28 s(상한은 윈도우에서 측정한 가장 높은 값이고, 하한은 도우미가 정한 것이다) | 동작: `limits set`이 20/30 W, 10 s, EPP 128을 쓰고 `reset`이 표의 값으로 되돌린다. PL1 50 W는 범위 밖이라 거절된다 |
| EPP | `/sys/devices/system/cpu/cpufreq/policy*/energy_performance_preference` (intel_pstate active, 숫자 0–255) | `Epp`, `TargetEpp`, `EppEnabled`; `SetEppEnabled(b)` | `performance` (yes) | 오버레이별 EPP: 레지스트리에서 확인됨(power-thermal.md 1.5). EPP가 슬라이더 1의 클럭 제한을 대신할 수 있는지는 열린 질문이다(power-thermal.md 3) | 동작: 프로필을 바꾼 뒤 표의 값(64, 153 등)이 읽히고, power-profiles-daemon이 그 위에 쓴 값은 다음 주기에 다시 써서 세 경로(sysfs, `sp9-ctl`, `powerprofilesctl`) 모두에서 표의 값이 남는다 |
| 표면 온도 보호 | `surface_thermal`(또는 `surface_temp`) hwmon의 `temp9_input` (`skin_sensor = "temp9"`; 채널 번호 = SAM TMP 인스턴스 번호)[^skin-label]. 결과는 위와 같이 RAPL로 간다 | `SkinGuard`, `SkinGuardActive`, `SkinSensor`, `SkinTempC`, `Temperatures`; `SetSkinGuard(b)` | `skin-guard` (yes) | 설정점과 첫 값: 윈도우에서 Better Performance(47 °C → 23 W)와 Best Performance(48 °C → 25.5 W)에 대해서만 측정(power-thermal.md 2). 다른 프로필에는 보호가 없다. 비례 상수와 적분 상수는 윈도우 값이 아니다. VTS1 = SAM TMP 인스턴스 9 = `temp9`: 윈도우 쪽의 세 항목과 `surface_temp.c`로 맞춤[^vts1-match]. 같은 시점에 읽은 윈도우 값과 비교하지는 않았다 | **실험(기본 끔)**, 미확인, 시험됨(가짜). 센서 선택(`SkinSensor` temp9)과 온도 읽기는 동작 |
| 팬 rpm 읽기 | `surface_fan` hwmon의 `fan1_input` | `FanRpm` | — | [sam-platform.md](research/gaps/sam-platform.ko.md) 2.1 (`surface_fan` 노드) | 동작: `FanRpm`이 hwmon 값과 같다 |
| 팬 rpm 요청 | `/dev/surface/aggregator` `SSAM_CDEV_REQUEST`: FAN TC 0x05 TID 1 IID 1 CID 0x0b, `u16` LE rpm, 응답 없음. 0 = 철회(팬을 SAM에 돌려준다). 팬이 따르는지는 `surface_fan` `fan1_input`으로 판단한다 | `FanControlAllowed`, `FanRpmRequest`, `FanRequestState`; `SetFanControlAllowed(b)`, `RequestFanRpm(d)` (1600–7500 또는 0) | `fan-control` (auth_admin_keep) | 리눅스 측정([power-thermal.md](research/control/power-thermal.ko.md) 1.4의 리눅스 측정): `u16`을 담은 0x0b가 팬 속도를 정하고, 0x0c는 `float32`로도 `u16`으로도 아무 일도 하지 않는다. SAM 자신의 팬 목표가 0인 동안에만 따른다 | **실험(허용한 뒤에만 동작)**, 동작: 멈춘 팬에 보낸 요청을 팬이 따라 `honoured`에 이르고, 바꾼 요청도 따르며, 철회하면 팬이 선다[^fan-runs]. `not-honoured` 판정(부하 중, 절전 뒤)과 다시 시작할 때의 철회는 미확인, 시험됨(가짜) |
| 배터리 상태 | `/sys/class/power_supply/<type=Battery>`: `status`, `capacity`, `cycle_count`, `energy_full`, `energy_full_design`, `energy_now`, `power_now`, `voltage_now` | `Battery.Present`, `Status`, `Capacity`, `CycleCount`, `HealthPercent`, `EnergyFullWh`, `EnergyFullDesignWh`, `PowerW`, `VoltageV` | — | surface_battery 속성(코드) | 동작: 용량, 사이클 수, 배터리 상태가 sysfs와 같다 |
| 어댑터 | `<type=Mains>/online`, `input_power_limit` (µW, 커널 패치 0010) 또는 `dptf/adapter_rating_mw` (mW, 7.3.5부터의 linux-surface 커널) | `AcOnline`, `AdapterW` | — | [battery-charging.md](research/control/battery-charging.ko.md) 2의 어댑터 감지와 정격 부분 | 동작: `AdapterW`가 sysfs와 같다 |
| 스마트 충전 상태 | cdev: SAM TC 0x01 TID 1 IID 0 CID 0x3a (u8 정책), 0x41 (u16, engaged = 비트 0x40; 79 %에서 유지하는 동안 0x00C0이 읽힘), 0x42 (u32 초). 5초 동안 캐시 | `SmartChargingAvailable`, `SmartChargingSupported`, `SmartChargingEngaged`, `SmartChargingStatus`, `SmartChargingCountdownS` | — | 명령과 engaged 판정: 윈도우와 같음(battery-charging.md 1.1). 비트 0x40과 0x400 각각의 뜻은 풀리지 않았다 | 동작, 값의 뜻은 미확인[^smart-reading] |
| 스마트 충전 해제 | cdev: SAM CID 0x43 → u32 (0 해제됨, 1 카운트다운 중, 2 engaged 아님) | `ReleaseSmartCharging() → s` | `smart-charging` (yes) | 확인됨. 해제가 얼마나 유지되는지, 리눅스만 부팅했을 때 engaged가 되는지는 미확인 | 미확인, 시험됨(가짜) |
| UEFI Battery Limit | efivarfs `BatteryLimitEnable-41d9f172-a9e9-4f9f-81a9-133e2d5902d4` (처음 4바이트는 속성, 그다음 u64). 읽기만 | `UefiBatteryLimit` (on/off/unknown) | — | 변수와 값 확인됨(윈도우) | 읽기 동작(`off`). 켜진 상태의 값은 미확인 |
| PSR 정책 | debugfs `/sys/kernel/debug/dri/*/i915_edp_psr_debug` (0x00 기본, 0x01 끔, 0x03 PSR1 강제); 상태는 `i915_edp_psr_status`; 부팅 값은 `/sys/module/i915/parameters/enable_psr` | `Display.EnablePsr`, `PsrStatus`, `PsrAc`, `PsrDc`, `PsrWritten`; `SetPsrPolicy(ss)` | `display-psr` (auth_admin_keep) | 윈도우 `PsrDisableInAc=1`과 `PSR2Disable=1` 확인됨. AC에서 꺼야 한다는 것은 추정([display-power.md](research/gaps/display-power.ko.md) 3절 2번 항목) | 동작: 관리자 인증 뒤 `psr off psr1`이면 AC에서 다음 주기에 `PSR mode: disabled`가 되고, `default default`로 되돌리면 `PSR1 enabled`가 된다. 배터리에서의 전환은 미확인 |
| 패널 ICC | efivarfs `Type_1-0c3b397f-…` (측정), `Type_2-…` (설정) → `python3 -I sdc-blob.py … --icc` | `CalibrationAvailable`, `IccPath`; `GenerateIcc() → s` | `display-icc` (yes) | [display.md](research/control/display.ko.md) 4절, `tools/sdc-blob.py` | 동작: `panel-native.icc`(2168 B)가 만들어진다. 프로필을 지정했을 때의 색은 미확인 |
| 패널 켜짐 | `/sys/class/drm/*-eDP-*/dpms` | `PanelOn` | — | DRM sysfs | 미확인, 시험됨(가짜 트리) |
| 키보드 백라이트 | LED 클래스 장치 `/sys/class/leds/*::kbd_backlight`가 있으면 그것(`brightness`, `max_brightness`; 키로 인한 변화는 `brightness_hw_changed`를 폴링해 본다). 없으면 hidraw: 디스크립터에 Output `000C:007B`가 있는 노드(Type Cover 키보드 Col05)[^kbd-hidraw] | `Input.KeyboardBacklightAvailable`, `KeyboardBacklightBackend`, `KeyboardBacklight`, `KeyboardBacklightLevels`; `SetKeyboardBacklight(u)`. 키가 단계를 바꾸면 `PropertiesChanged` | `keyboard-backlight` (yes) | 리포트와 값 확인됨[^kbd-evidence]. LED는 커널 패치 0017에서 온다(`hid-surface`의 `surface::kbd_backlight`, 최대 3) | 동작(LED 백엔드 `led:surface::kbd_backlight`): 0/1/2/3을 쓰면 LED `brightness`가 같은 값이 되고, 0에서 꺼지고 3에서 켜진다(관찰). 백라이트 키를 눌렀을 때 따라오는지와 hidraw 백엔드는 미확인, 시험됨(가짜) |
| 화면이 꺼진 동안 터치 끄기 | `/sys/class/input/input*/inhibited` (이름 `IPTSD Virtual Touchscreen …`); 조건은 eDP `dpms` = Off | `TouchOffWhenDisplayOff`, `TouchInhibited`; `SetTouchOffWhenDisplayOff(b)` | `touch` (yes) | 윈도우 `SystemInputSuppressionEnabled=1` 확인됨. 리눅스에는 그런 정책이 없다(input.md 4의 화면이 꺼진 동안의 터치 부분). 전력은 줄지 않는다(Feature 9를 쓰지 않는다) | 부분 동작: 설정이 켜지고 꺼진다. 화면이 꺼질 때 `inhibited`가 설정되는지는 미확인, 시험됨(가짜) |
| iptsd 문턱값 | `/etc/iptsd.d/zz-sp9-helper.conf` (`[Device] 045E:0C52`, `[Contacts] Activation/DeactivationThreshold`, `[Touchscreen] DisableOnStylus`). iptsd는 설정 디렉터리를 이름순으로 읽으므로 이 파일은 프리셋 `surface-pro-9.conf` 뒤에 온다. 바뀌면: 돌고 있는 sp9-digitizerd는 D-Bus로 값을 받고(`Touch.SetParams`) 다시 시작하지 않는다. 그렇지 않으면 `systemctl try-restart 'iptsd@*.service'` | `IptsdActivationThreshold`, `IptsdDeactivationThreshold`, `IptsdDisableOnStylus`; `SetIptsd(ddi)` | `touch` (yes) | iptsd `config-loader.hpp`(코드). 알맞은 값은 측정하지 않았다([pen-touch.md](research/gaps/pen-touch.ko.md) 3절) | 동작(iptsd와): `iptsd 22 18 on`이 드롭인을 쓰고, iptsd가 다시 시작해 그 파일을 읽는다. `iptsd preset`은 프리셋으로 돌아가고 iptsd를 다시 시작했다[^preset-version]. sp9-digitizerd에 값을 넘기는 것은 미확인 |
| 힘 없이 쓰기(zero-force contact) | 같은 드롭인 `/etc/iptsd.d/zz-sp9-helper.conf`의 `[DFT]`: `ZeroForceContact` (bool), `ZeroForceEnter`와 `ZeroForceExit` (기준에 대한 비율), `ContactMinPressure` (압력 범위에 대한 비율), `ZeroForceReference` (0 = 학습). 이 저장소의 패치를 넣은 iptsd와 sp9-digitizerd가 읽는다. 바뀌면: 돌고 있는 sp9-digitizerd는 D-Bus로 값을 받는다(`Pen.SetParams`). 그렇지 않으면 `systemctl try-restart 'iptsd@*.service'` | `Input.ZeroForceContact`, `ZeroForceEnter`, `ZeroForceExit`, `ContactMinPressure`, `ZeroForceReference`; `SetZeroForce(bdddd)` | `touch` (yes) | 이 기기에서 Slim Pen 2로 잡은 캡처(측정)[^zf-captures] | sp9-digitizerd와: 동작, `sp9-ctl pen zero-force`가 프로세스는 그대로인 채 데몬의 값을 바꾼다(측정)[^zf-touch-1]. iptsd와: 도우미를 통해서는 미확인. 시험됨(가짜: 범위, 드롭인의 글, D-Bus 왕복) |
| 펜 위치 예측 | 같은 드롭인의 `[Stylus] PredictionMs` (ms, 0 = 끔). sp9-digitizerd만 읽는다(iptsd에는 이 키가 없다). 데몬이 버스에 있으면 값은 `Pen.SetParams {PredictionMs}`로 데몬에 가고 데몬은 다시 시작하지 않는다 | `Input.PenPredictionMs`; `SetPenPrediction(d)` | `touch` (yes) | 캡처를 재생해 측정한 값([digitizerd-internals.md 13절](digitizerd-internals.ko.md#13-위치-예측)) | 미확인(기기에서), 시험됨(가짜: 범위, 드롭인의 글, D-Bus 왕복, `helper.toml`) |
| 펜 햅틱 | 펜의 BLE hidraw (`045E:0C0F`, Stylus 애플리케이션 안 Simple Haptic Controller의 Manual Trigger 출력). 시작 = 고른 파형의 서수(`InkWaveform`)[^haptics-ordinals], 정지 = 세기 0xFE의 서수 2, 시험과 지우개 클릭 = 서수 3(click). 세기 바이트는 `Intensity`다(`Strength`의 % = 세기 x 100 / 127). 지우개 끝(`BTN_TOOL_RUBBER`)은 닿을 때 클릭 한 번을 받고 시작이나 정지는 받지 않는다. 잉킹: `/dev/input/event*`(이름 `IPTSD Virtual Stylus`)의 `BTN_TOUCH` 경계마다 한 번 | `Pen.Available`, `InkFeedback`, `Intensity`, `Strength`, `InkWaveform`, `InkWaveforms`, `EraserClick`; `SetInkFeedback(b)`, `SetIntensity(u)`, `SetStrength(d)`, `SetInkWaveform(s)`, `SetEraserClick(b)`, `TestPulse()` | `pen` (yes) | 리포트: linux-surface #1066에 올라온 캡처와 바이트 단위로 같음(시험). 잉킹 시점과 값: 윈도우 캡처로 확인됨([pen-vendor-exchange.md](research/gaps/pen-vendor-exchange.ko.md) 5절). 세기 = Output 65의 세기 바이트이고, 지우개 끝에서는 연속 파형이 없고 클릭만 느껴진다: 윈도우와 리눅스에서 측정[^haptics-measured]. 앱이 쓰는 파형: 윈도우 캡처[^haptics-waveforms] | 동작: `pen ink on`이면 긋는 동안 펜이 진동하고 떼면 멈춘다(관찰). 세기: 30 %는 느껴지지 않고 200 %는 100 %보다 뚜렷이 세다(관찰). 지우개 클릭: 뜻한 대로 닿을 때 한 번(관찰). 미확인, 시험됨(가짜): 파형 고르기(기본값이 ink에서 brush로 바뀌었다. 목록에서 서수 찾기), `pen test` |
| 펜 속도 피드백 | 디지타이저 hidraw(`045E:0C52`)의 Feature 9 (63 B, FF00:C9): `8e a1` (화면 상태, 10비트 FastHostId), `8e a5` (펜 피드백)[^a5-fields]. 속도는 스타일러스 evdev의 `ABS_X`와 `ABS_Y`에서(`EVIOCGABS` 해상도로 mm 단위), 범위 상태는 `BTN_TOOL_PEN`과 `BTN_TOOL_RUBBER`에서 얻는다. FastHostId는 `/var/lib/sp9/pen-fast-host-id`에 있다 | `SpeedFeedback`, `SpeedFullScale`, `DigitizerAvailable`; `SetSpeedFeedback(b)`, `SetSpeedFullScale(d)` (50–2000 mm/s, 0 = 기본값 300), `SpeedDeadZone`; `SetSpeedDeadZone(d)` (0–100 mm/s) | `pen` (yes) | 프레임 바이트: pen-vendor-exchange.md 1.8의 프레임 형식. 속도 배율 63 = 300 mm/s(윈도우 값에 맞춘 측정: 한 단계 약 4.74 mm/s, 상관 0.994), 선택적 불감대(약 15 mm/s). 속도 필드가 연속 파형을 켠다는 것: 리눅스에서 측정 + 관찰(그 문서 1절) | 동작(이전 프레임으로): 도우미만으로 연속 파형이 났다(관찰). 복귀 뒤 도우미가 디지타이저의 새 노드를 찾아 다시 보낸다(측정)[^speed-resume]. 미확인, 시험됨(가짜): 고친 프레임(접촉 비트, 호버와 지우개에는 속도 없음, 바이트 42와 44, 플래그)과 300 mm/s 배율로 연속 파형이 나는지, 불감대, iptsd만 다시 시작한 경우. 복귀 직후의 `8e a1`은 동작(측정)[^a1-resume] |
| 커버 결합 | 커버 hidraw (`045E:09B0`, 컬렉션 FFF4:0001): Feature 112 (비트 0010), Feature 86 (호스트 주소), Input 110 (펜 ID, 펜 주소, 플래그), Output 111 (펜 ID, 펜 주소, 비트 0008, 16 B TK). 블루투스 관리 소켓(`HCI_CHANNEL_CONTROL`)과 raw HCI 소켓[^coupling-sockets]. BlueZ D-Bus: `Adapter1.Pairable`, `Device1.Paired`, `Bonded`, `Connected`, `Trusted`. 파일: `/var/lib/bluetooth/<host>/*/info`의 펜 본딩(읽기), `/var/lib/sp9/pen-coupling` (펜 ID마다 H), `/etc/sp9/pen-coupling-prefix` (읽기, 선택) | `AutoCouple`, `CoverAvailable`, `CoupleState`, `CoupleResult`, `CoupledAddress`; `SetAutoCouple(b)`, `Couple()`, `CoupleForce()` | `pen-couple` (auth_admin_keep) | 절차: 리눅스에서 측정(pen-vendor-exchange.md 2.5절). 결합 주소: 펜의 H XOR 호스트 주소(그 문서 2.4절)이고, H는 이 호스트의 본딩에서 학습한다(측정: 앞선 결합의 본딩에서 학습한 뒤 `pen couple --force` → `coupled`, 다시 시작한 도우미는 상태 파일에서 H를 가져왔다). 커널 패치 0023. 프로브(키는 커버에만, 연결, 저장된 키로 암호화): 건강한 본딩에 대해 리눅스에서 측정. 본딩을 먼저 지우면 안 되는 이유: 기기에서의 실패(아래 "커버 결합") | 동작(도우미로 측정): 본딩이 없는 펜에 `pen couple` → 첫 시도에 `coupled`[^couple-counts]. 본딩됐고 커버 안에서 연결이 끊긴 펜에 `pen couple` → 프로브 → `connected` (2.2 s). 본딩은 그대로이고 펜의 HID가 붙는다. 자동으로도 같다. 연결된 펜에 `pen couple` → `already-coupled`, `--force`도 건드리지 않는다. 결합 뒤 Pairable은 원래대로다. 본딩을 지운 펜을 자동 결합을 켠 채 커버에 넣으면 → `coupled` (2번)[^auto-couple-runs]. 호스트에 본딩이 없는 펜에 `CoupleForce()` → `coupled` (한 번)[^couple-force-run]. 미확인, 시험됨(가짜)[^couple-unverified]: 펜의 사설 주소를 거친 링크에서의 가드, 죽은 본딩 바꾸기와 프로브의 `stale-bond`, `no-answer`, 주소 해석을 끌 수 없을 때의 경로, bluetoothd 무응답, 프라이버시 설정에서의 거절, 실패 뒤 늘어나는 간격, `unsupported-kernel`, `coupling-unavailable`, 프리픽스 파일에서 얻은 H |
| 진단 | `post-install-check.sh OUTDIR` (읽기 전용, 가림), `tar -czf` | `Diagnostics.LastReport`; `Run() → s` | `diagnostics` (auth_admin_keep) | `tools/linux/post-install-check.sh` | 동작: `check-*.tar.gz`(180 kB)가 만들어지고 소유자는 호출한 사용자다 |
| 설정 다시 읽기 | `/etc/sp9/helper.toml` | 루트의 `Reload() → as` (문제 목록) | `reload` (auth_admin_keep) | — | 시험됨(가짜 트리: 읽기와 검증) |

[^pl-evidence]: 윈도우에서 AC와 배터리로 측정(power-thermal.md 3, 3.2).
    리눅스에서 MSR만으로 적용되는지는 미확인(power-thermal.md 1.3, 리눅스에 관한 메모).
[^pl-status]: 프로필은 sysfs, `sp9-ctl`, `powerprofilesctl`로 바꿨다. 이 기기에는
    `intel-rapl-mmio`가 없다.
[^skin-label]: 라벨로는 고를 수 없다: 펌웨어가 채널 9–11에 채널 1–3과 같은 라벨
    `I_RTS1`–`I_RTS3`을 준다.
[^vts1-match]: 윈도우 쪽: `_UID` 9와 `_STR` "VTS1"을 가진 ACPI `TZ09`, 전력 추적기 이벤트 이름
    `I_VTS_SAM_9`, 그리고 인스턴스 9를 가리키는 VTS offset 설정에 관한 이벤트 로그 메시지.
    `surface_temp.c`에서 채널 n은 인스턴스 n이다.
[^fan-runs]: 멈춘 팬에 4000을 요청하면 10 / 20 / 35 s에 3244 / 3894 / 3992 rpm이 되고 상태는
    `settling` → `honoured`로 간다. 2500으로 바꾸면 25 s 뒤 2512 rpm, 철회하면 12 s 안에 0 rpm이 된다.
    SAM이 스스로 팬을 돌리는 동안(약 3850 rpm) 보낸 4000 요청도 `honoured`로 나왔다.
[^smart-reading]: AC에 연결되고 77 %에서 `Not charging`일 때 Supported, Available, Engaged가 true이고 Status는 192다.
[^kbd-hidraw]: 단계는 Output 213으로 간다. Feature 213 (`000C:0517` x4) = 지원하는 단계, Feature 214 =
    현재 단계, Input 213의 `000C:0515` = 백라이트 키(받으면 Feature 214를 다시 읽는다). 리포트 배치는
    디스크립터에서 계산한다.
[^kbd-evidence]: HID caps, Feature 값 `00 03 06 0C`, `06`. 키를 누르면 펌웨어가 스스로 단계를 바꾸고
    In 213으로 알린다(typecover.md 6.1).
[^preset-version]: 파일을 지우던 판으로 한 결과다. 지금은 파일이 늘 있다(아래 "iptsd 드롭인").
[^zf-captures]: 펜 끝 신호는 유리 위에서 기준의 92 % 이상, 글자 사이에서 들었을 때 65 % 이하,
    유리 5 mm 위에서 호버하는 펜에서는 9–30 %다.
[^zf-touch-1]: [test-results.md](test-results.ko.md) TOUCH-1.
[^haptics-ordinals]: ink 9, pencil 10, marker 11, chisel-marker 12, brush 13, sparkle 15. 펜의 파형 목록(Feature 66)에서
    파형 usage 0x100B–0x1011로 찾고, 목록을 읽을 수 없으면 이 고정 서수를 쓴다.
[^haptics-measured]: 최소 2, 기본 127, 최대 254.
    [pen-vendor-exchange.md](research/gaps/pen-vendor-exchange.ko.md) 1.7과 1.8.
[^haptics-waveforms]: 캡처 세 개에서 연속 파형 시작 230번 중 brush 172번(OneNote), pencil 50번(Journal), ink 3번이었다.
[^a5-fields]: 순번, 속성 `4c`/`4e` (접촉 = 비트 1), FastHostId, 모드 바이트, 2와 4를 번갈아 갖는 바이트,
    속도 0–63 또는 `ff`, 플래그. 윈도우 호스트가 보내는 값이다(측정).
[^speed-resume]: 복귀 뒤 디지타이저는 FastHostId를 잃었고(Feature 115 `fe ff`) hidraw 노드도 새것이다.
    펜이 다가온 지 4 s 안에 도우미가 새 노드를 찾아 다시 보냈다.
[^a1-resume]: 펜 없이 복귀한 지 3 s 안에 Feature 115가 FastHostId로 돌아왔다.
[^coupling-sockets]: 관리 소켓: Read Controller Index List, Read Controller Information, Add Remote OOB
    Data, Pair Device, Unpair Device, Cancel Pair Device, User Confirmation Negative Reply, 그리고 이벤트 Device
    Disconnected, Authentication Failed, New Long Term Key, User Confirmation Request. raw HCI 소켓: LE
    Extended Create Connection (0x2043), 그 취소(0x200E), LE Set Address Resolution Enable (0x202D).
[^couple-counts]: 펜이 연결된 채 본딩을 지운 뒤 12번 중 12번(약 11 s), 펜이 컨트롤러의 resolving list에
    남은 상태(연결이 끊긴 뒤 본딩을 지움)에서 6번 중 6번. 주소 해석을 끄지 않던 판은 그 상태에서
    2번 중 0번이었다(Resolved Random 링크, Confirm value failed).
[^auto-couple-runs]: 한 번은 `bluetoothctl scan on`을 켠 채였다. 양쪽 모두 OOB 플래그, 지금 판의 0023.
[^couple-force-run]: Debian 13 설치본에서, 새로 설치한 시스템이었다. 펜의 마지막 결합은
    다른 설치본과 한 것이었다.
[^couple-unverified]: 가짜 시험은 `coupling::couple`의 순서와 판정을 덮는다. 가드는 `coupling::Guard`의
    거절과 실패 뒤 링크를 내리는 것을 말한다. 스캔을 켠 채 한 기기 시험에서는 그런 링크가 생기지 않았다.
    스캔이 진행 중인 동안에는 주소 해석을 끌 수 없다.

넣지 않은 것:

- MCHBAR 0x59A0/0x59A4 직접 쓰기(`/dev/mem`): `intel-rapl-mmio`가 없으면 그것은 커널 쪽 작업이다
  (power-thermal.md 1.3). 도우미는 MSR을 통해 한도를 **낮추기**만 한다.
- PL4와 PSys: 펌웨어 값 그대로 둔다(power-thermal.md 4.2).
- FAN CID 0x0e와 0x0f: 커널이 보낸다(`surface_platform_profile`, 패치 0013). 같은 드라이버가 probe 때와 복귀 때
  0x0b = 0도 보내므로, 도우미의 팬 요청은 절전을 넘기지 못한다.
- 팬 요청 다시 보내기: 팬이 따르지 않는 요청은 `FanRequestState`로 알리기만 한다.
  SAM이 팬을 돌리는 동안에는 다시 보내도 달라지는 것이 없고, 복귀 뒤에 다시 보내면 커널이 방금 SAM에 돌려준
  팬을 도로 가져오게 된다.
- UEFI 쓰기, 배터리 차단(BAT 0x46), BPM 끄기(BAT 0x19): 근거가 모자라거나 되돌리기
  어렵다.
- 디지타이저 Feature 9의 다른 메시지와 펜 피드백의 펜 ID 필드, id 슬롯 필드: 윈도우
  호스트는 디지타이저가 식별한 펜에 대해 이 값들을 채우며, 이 값들은 꾸며 넣지 않는다.
- 펜의 CFU 교환(Output 45)과 커버의 Output 85 (8 B, usage 0004): 앞의 것은 펌웨어
  오퍼이고, 뒤의 것은 쓰이는 것을 본 적이 없다(pen-vendor-exchange.md).
- 주사율, VRR, 밝기 곡선, 색 적용: 데스크톱의 몫이다.

터치패드 스크롤 방향은 컴포지터만 안다. 가장자리 스크롤을 외부에서 만든 휠 이벤트로 이어 가면 방향이
달라질 수 있다([Type Cover 측정](research/control/typecover.ko.md) 6.1절).
도우미는 기존 커널 인터페이스(sysfs, debugfs, efivarfs, hidraw, evdev, SSAM 문자 장치)를 쓴다.
커버 결합에만 블루투스 관리 소켓, raw HCI 소켓, BlueZ의 D-Bus 인터페이스를 추가로 쓴다.

## D-Bus API

시스템 버스 이름은 **`io.github.joonhoekim.OpenDeviceHelper1`**이다. TB323FU 도우미(공개 저장소 `tb323fu-linux`)와
같은 이름이며, 한 기기에는 둘 중 하나만 설치된다. 루트 객체의 `Device`로 기기를
구분한다.
속성은 읽기 전용이다(쓰기는 메서드로 한다). 값이 바뀌면 2초 안에 무효화된 속성 목록과 함께 `PropertiesChanged`가
온다. 메서드는 대화형 인증을 허용한다.

| 객체 | 속성(형식) | 메서드 |
|---|---|---|
| `/io/github/joonhoekim/OpenDeviceHelper1` (`…OpenDeviceHelper1`) | `Device` s, `Model` s (DMI SKU), `Version` s, `Features` as | `Reload() → as` |
| `…/Performance` | `Profile` s, `ProfileChoices` as, `OnAc` b, `FollowProfile` b, `EppEnabled` b, `Pl1W` d, `Pl2W` d, `TauS` d (−1 모름), `RaplZones` as, `TargetPl1W` d, `TargetPl2W` d, `TargetTauS` d, `TargetEpp` i, `Epp` as, `LimitTable` a(ssdddy), `SkinGuard` b, `SkinGuardActive` b, `SkinSensor` s, `SkinTempC` d (NaN 모름), `Temperatures` a(sd), `FanRpm` i (−1), `FanControlAllowed` b, `FanRpmRequest` d (이 데몬이 마지막으로 보낸 요청, 0 없음), `FanRequestState` s (`none`, `settling`, `honoured`, `not-honoured`, `unknown`) | `SetProfile(s)`, `SetFollowProfile(b)`, `SetEppEnabled(b)`, `SetLimits(s profile, s "ac"\|"dc", d pl1, d pl2, d tau, y epp)`, `ResetLimits(s, s)`, `SetSkinGuard(b)`, `SetFanControlAllowed(b)`, `RequestFanRpm(d)` (0 또는 1600–7500, 정수로 반올림) |
| `…/Battery` | `Present` b, `Status` s, `Capacity` i, `CycleCount` i, `HealthPercent` d, `EnergyFullWh` d, `EnergyFullDesignWh` d, `PowerW` d, `VoltageV` d, `AcOnline` b, `AdapterW` d, `SmartChargingAvailable` b, `SmartChargingSupported` b, `SmartChargingEngaged` b, `SmartChargingStatus` q, `SmartChargingCountdownS` u, `UefiBatteryLimit` s | `ReleaseSmartCharging() → s` ("released", "counting-down", "not-engaged", "other:N") |
| `…/Display` | `EnablePsr` i (−2 모름), `PsrStatus` s, `PsrAc` s, `PsrDc` s, `PsrWritten` i (−1 없음), `PanelOn` b, `CalibrationAvailable` b, `IccPath` s | `SetPsrPolicy(s ac, s dc)` ("default", "off", "psr1"), `GenerateIcc() → s` |
| `…/Input` | `KeyboardBacklightAvailable` b, `KeyboardBacklightBackend` s (`led:<name>`, `hidraw:<node>`, 없으면 ""), `KeyboardBacklight` i (−1), `KeyboardBacklightLevels` au (`SetKeyboardBacklight`가 받는 값: LED면 0..`max_brightness`, hidraw면 0 3 6 12), `TouchOffWhenDisplayOff` b, `TouchInhibited` b, `IptsdActivationThreshold` d, `IptsdDeactivationThreshold` d (−1 = 프리셋), `IptsdDisableOnStylus` i (−1 프리셋, 0, 1), `ZeroForceContact` b, `ZeroForceEnter` d (%), `ZeroForceExit` d (%), `ContactMinPressure` d (%), `ZeroForceReference` d (0 = 터치 데몬이 학습), `PenPredictionMs` d (0 = 끔) | `SetKeyboardBacklight(u)`, `SetTouchOffWhenDisplayOff(b)`, `SetIptsd(d act, d deact, i disable_on_stylus)` (음수 = 프리셋), `SetZeroForce(b on, d enter, d exit, d floor, d reference)` (퍼센트; 1 ≤ exit < enter ≤ 150, floor 0–50, reference ≥ 0; 그 밖이면 `InvalidArgs`), `SetPenPrediction(d ms)` (0–30) |
| `…/Pen` | `Available` b, `InkFeedback` b (펜 햅틱 전체), `Intensity` u, `Strength` d (% = 세기 x 100 / 127), `InkWaveform` s, `InkWaveforms` as (`ink`, `pencil`, `marker`, `chisel-marker`, `brush`, `sparkle`), `EraserClick` b, `SpeedFeedback` b, `SpeedFullScale` d (mm/s, 쓰고 있는 값), `SpeedDeadZone` d (mm/s, 0 = 없음), `DigitizerAvailable` b, `AutoCouple` b, `CoverAvailable` b, `CoupleState` s (`idle`, `waiting-for-pen`, `coupling`), `CoupleResult` s (`coupled`, `coupled-no-hid`, `already-coupled`, `connected`, `no-answer`, `stale-bond`, `coupling-unavailable`, `no-cover`, `no-pen`, `unsupported-kernel`, `bluetooth-off`, `failed: …`, 없으면 ""), `CoupledAddress` s (커버가 마지막으로 알린 펜의 결합 주소, 끝 바이트만 보임) | `SetInkFeedback(b)`, `SetIntensity(u)` (2–254), `SetStrength(d)` (%; 세기 = `round(127 x % / 100)`을 2–254로 자른 값; 음수는 `InvalidArgs`), `SetInkWaveform(s)` (목록 밖의 이름은 `InvalidArgs`), `SetEraserClick(b)`, `TestPulse()`, `SetSpeedFeedback(b)`, `SetSpeedFullScale(d)` (50–2000, 0 = 기본값), `SetSpeedDeadZone(d)` (0–100), `SetAutoCouple(b)`, `Couple()`[^couple-method], `CoupleForce()` (연결돼 있지 않은 펜의 본딩을 프로브 없이 바꾼다) |
| `…/Diagnostics` | `LastReport` s | `Run() → s` |

[^couple-method]: 바로 돌아온다. 경과는 `CoupleState`와 `CoupleResult`에 나온다. 본딩이 없는 펜은 결합하고,
    연결된 펜에는 `already-coupled`를 알리고, 본딩됐지만 연결돼 있지 않은 펜은 프로브한다. 세션 버스와
    `--fake`에서는 `NotSupported`.

객체는 기기에 그 뒤의 인터페이스가 있을 때만 내보낸다: `Performance`(platform_profile 또는 RAPL),
`Battery`(배터리 또는 cdev), `Display`(i915 매개변수, eDP 커넥터, 보정값 중 하나).
`Input`, `Pen`, `Diagnostics`는 늘 있다(커버와 펜은 나중에 붙는다).

D-Bus 오류 이름은 `org.freedesktop.DBus.Error.`로 시작한다(예시 `org.freedesktop.DBus.Error.AccessDenied`).

| 오류 | 의미 |
|---|---|
| `AccessDenied` | 권한 없음 |
| `InvalidArgs` | 알 수 없거나 범위를 벗어난 값 |
| `NotSupported` | 장치가 없거나 동작이 허용되지 않음 |
| `Failed` | 쓰기 실패 |

### 설정 앱

같은 개발자의 `tb323fu-settings`처럼 `Features`에 있는 객체마다 페이지 하나를 보인다. `Device`
(`surface-pro-9`)를 확인해 다른 기기의 도우미가 버스 이름을 쓰고 있으면 알린다. 모든 클라이언트는 D-Bus만 쓴다.
앱은 `PropertiesChanged`를 받거나 버스 이름 소유자가 바뀌면 즉시, 그 밖에는 10초마다
`org.freedesktop.DBus.Properties.GetAll`을 호출한다. 값을 바꿀 때는 대화형 인증을 허용한다
(별도 polkit 대화상자). `org.freedesktop.DBus.Error` 오류는 토스트로 표시한다.

| 페이지 | 내용 |
|---|---|
| 성능 | 프로필 선택, 전원, 프로필의 한도와 EPP 적용 스위치, 현재와 목표 PL1, PL2, tau, EPP, 표의 한 행 고치기(범위 안에서)와 되돌리기, 표면 온도 보호(켤 때 확인), 온도 목록, 팬 rpm, 팬 요청(허용할 때 경고 확인. 현재 요청 행에 팬이 따라오는지 보인다) |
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
- 앱 ID와 아이콘·desktop 파일의 이름은
  `io.github.joonhoekim.OpenDeviceHelper.SurfacePro9`다(`helper/data/`).

## 정책 세부

### 프로필 표

[power-thermal.md](research/control/power-thermal.ko.md) 4.3의 표 그대로다: PL1/PL2/tau는 윈도우에서 모드별로 측정한 값이고
(전력 추적기), EPP는 오버레이별 전원 설정에서 왔다. 배터리 절약 모드의 한도는 측정하지 않았으므로 `low-power`에는
PL 행이 없다: 도우미는 그 EPP만 쓰고 RAPL은 그대로 둔다(많아야 펌웨어의 35 / 60 W).

| `platform_profile` | AC PL1 / PL2 / tau | 배터리 PL1 / PL2 / tau | EPP AC / 배터리 |
|---|---|---|---|
| `low-power` | 쓰지 않음 | 쓰지 않음 | 184 |
| `balanced` | 28 / 35 W / 28 s | 13 / 35 W / 8 s | 153 / 191 |
| `balanced-performance` | 28 / 45 W / 28 s | 28 / 35 W / 28 s | 115 / 153 |
| `performance` | 35 / 60 W / 28 s | 30 / 45 W / 28 s | 64 / 84 |

정책 단계(1초마다)는 `(profile, power source, wanted values)`가 마지막으로 쓴 것과 다를 때만 RAPL을 쓰고,
`(profile, power source)`가 바뀔 때 EPP를 쓴다.
EPP를 쓴 뒤 5초 동안(`engine::EPP_HOLD_S`) 단계마다 다시 읽어, 쓴 직후 읽힌 값과 다르면 표의 값을
다시 쓴다(단계당 한 번. 창이 끝나면 그만둔다).
5초는 값이 바뀔 수 있는 시간이지 도우미가 들여다보는 시간이 아니다. 창 안에서 시작한 단계는 먼저 비교하고
그다음에 자기 `dt`를 센다. 그래서 창을 끝내는 단계도 한 번은 본다.
먼저 세면 단계 간격이 1초보다 길 때마다 비교 없이 창이 닳는다: 2–3초짜리 단계 둘이면 5초가 다 쓰이고,
그 첫 단계는 power-profiles-daemon이 쓰기 전에 온다[^slow-steps].
창 안에서 쓰기가 실패하면 다음 단계에서 다시 쓴다.
이렇게 하는 까닭은 power-profiles-daemon이 `platform_profile`과 전원을 함께 지켜보다가 자기 EPP 이름을 쓰기
때문이다. 측정[^epp-sampling]: sysfs나 `sp9-ctl profile`로 바꾸면 도우미의 숫자가 0.8–1.2초 보인 뒤
power-profiles-daemon의 이름으로 바뀐다. `powerprofilesctl set`으로 바꾸면 power-profiles-daemon이 먼저 쓰고
도우미의 값이 남는다.
비교 대상이 표의 숫자가 아니라 "쓴 직후 읽힌 값"인 이유: 커널은 이름이 있는 값을 그 이름으로 보이고
(0은 `performance`), `balance_performance`가 뜻하는 숫자는 CPU 모델마다 다르다.
RAPL 쓰기는 모든 패키지 영역(MSR, MMIO)에 같은 값을 넣는다. 실효 값은 둘 중 낮은 쪽이다.

[^slow-steps]: 단계는 SAM 센서와 전원 장치를 읽는다. 기기에서 2초 늦은 단계를
    보았다.
[^epp-sampling]: cpu0 EPP, 0.4초 간격으로 표본을 얻었다.

`FollowProfile`과 `EppEnabled`가 켜져 있을 때 프로필이나 전원이 바뀌고 5초가 지나서 직접 지정한 EPP는
다음 변경까지 유지된다. power-profiles-daemon은 RAPL을 쓰지 않는다. 절전 등으로 10초 넘게 정책 실행이
중단되면 도우미가 모든 값을 다시 쓴다.

### iptsd 드롭인

파일 하나 `/etc/iptsd.d/zz-sp9-helper.conf`에 iptsd 문턱값(`SetIptsd`), 힘 없이 쓰기
(`SetZeroForce`), 펜 예측(`SetPenPrediction`)을 함께 담는다(`input::Iptsd::render`). iptsd는
설정 디렉터리를 이름순으로 읽으므로 이 파일은 프리셋 뒤에 온다.

- `[Device]` (045E:0C52) 다음에, 프리셋과 다른 문턱값이 있을 때만 `[Touchscreen]`과 `[Contacts]`가 오고,
  그다음 늘 `[Stylus] PredictionMs`와 `[DFT]`의 다섯 키가 온다. 힘 없이 쓰기가 꺼져 있어도 파일에는
  `ZeroForceContact = false`와 나머지 값이 있다: 프리셋에 무엇이 있든 이 파일이 지금 값을 말한다.
  그래서 파일은 늘 있다(앞선 판은 프리셋과 다른 것이 없으면 파일을 지웠다).
- 퍼센트는 비율로 쓴다(85 % → `0.85`). `ZeroForceExp`와 `ZeroForceMinSamples`는 쓰지
  않는다.
- 파일은 글이 바뀔 때만 쓴다. 그러면 도우미는 시스템 버스에서 sp9-digitizerd
  (`io.github.joonhoekim.Sp9Digitizer1`의 소유자)를 찾는다: 있으면 그 `Pen` 인터페이스(힘 없이 쓰기 값과
  `PredictionMs`)와 `Touch` 인터페이스(문턱값과 `DisableOnStylus`, 도우미가 정하지 않은 것은 내장 값)에
  `SetParams`를 부르고, 아무것도 다시 시작하지 않는다: 다시 시작하면 데몬의 입력 장치가 바뀐다
  ([digitizerd-internals.md 6절](digitizerd-internals.ko.md#6-d-bus-서비스)). 없으면 iptsd를 다시 시작하는데, 파일이 바뀐 경우에만 그렇게 한다.
  기동할 때도 도우미는 파일을 설정에 맞춘다: 파일에 키를 더하는 판이 처음 시작하면 iptsd가 한 번
  다시 시작한다.
- 패치가 없는 iptsd는 모르는 키를 읽지 않는다: 그 `config-loader.hpp`는 아는 키를 이름으로
  `INIReader`에서 꺼낸다(`this->get(ini, "DFT", …)`).
- iptsd가 다시 시작하면 스타일러스 evdev가 사라졌다가 다시 생긴다. 펜 스레드는 읽기 오류로 안쪽 루프를 떠나면서
  돌던 파형에 정지를 쓰고, 디지타이저에서 접촉을 거두고, 그다음 새 노드를 찾는다(데몬 시험
  `leaving_a_stroke_cleans_up`).

예(기본값에 문턱값 22/18을 더한 경우):

```ini
# Written by sp9-helperd (sp9-ctl iptsd, sp9-ctl pen zero-force, sp9-ctl pen predict). Loaded after the platform preset.
[Device]
Vendor = 0x045E
Product = 0x0C52

[Contacts]
ActivationThreshold = 22
DeactivationThreshold = 18

[Stylus]
PredictionMs = 0

[DFT]
ZeroForceContact = true
ZeroForceEnter = 0.85
ZeroForceExit = 0.75
ContactMinPressure = 0.03
ZeroForceReference = 0
```

기본 최소 압력 3 %는 윈도우의 최저 보고값(37/1024)에 가깝다. 시작·종료 임계값을 50/35로 낮추자
8초 동안 작고 가볍게 쓴 글씨가 4획으로 이어졌다. Slim Pen 2가 압력을 보고한 획은 23개였다.

### 잉킹 파형

- `pen.ink_waveform` (기본 `brush`). 이름 → 파형 usage (페이지 0x0E): ink 0x100B, pencil 0x100C, marker
  0x100D, chisel-marker 0x100E, brush 0x100F, sparkle 0x1011. 지우개 파형(0x1010)은 고를 수 없다.
- 서수는 펜의 파형 목록에서 찾는다: Feature 리포트(이 펜에서는 66) 안의 Waveform List 컬렉션(000E:0010)이
  서수 자리 3–22마다 파형 usage를 하나씩 담고 있다. 목록은 펜 노드의 이름이 바뀔 때 한 번 읽는다
  (획마다 읽지 않는다).
  읽을 수 없거나 그 파형이 목록에 없으면, 도우미는 윈도우가 이 펜에서 읽은 목록의 서수
  (9, 10, 11, 12, 13, 15)를 쓴다.
- 키가 없는 설정 파일은 `brush`가 된다(전에는 파형이 늘 ink였다). 파일에 목록 밖의 이름이 있으면 그 값만
  `brush`로 바꾸고 경고를 남긴다(나머지 설정은 그대로 읽는다).

윈도우의 연속 슬라이더에서는 백분율에 2.54를 곱한 값이 intensity다(2, 104, 127, 254 관찰).
도우미는 `pen strength P`를 `round(127 × P / 100)`으로 계산한 뒤 2–254 범위로 제한한다.
`pen intensity N`으로 바이트 값을 직접 줄 수도 있다. CLI는 2–254 밖의 값을 거부하고 도우미는 설정 파일에서
읽은 값을 이 범위로 제한한다.

같은 속도와 세기에서 ink, brush, pencil을 비교하니 brush가 가장 강하게 느껴졌다. 지우개 끝은 프레임과 파형 조합 일곱 가지를 시험했는데
딸깍하는 진동만 느껴졌다. 문지르거나 뗄 때는 펜에 아무것도 보내지 않는다.

**앱이 요청하는 효과(계획).** 윈도우에서는 앱이 햅틱을 요청하면 `dwm.exe`가 리포트 65를 쓴다.
펜은 파형 순번, 세기, 반복 횟수, cutoff를 받는다. 효과 이름별로 쓸 순서를 정해 D-Bus 메서드
`PlayEffect(kind)`로 제공할 계획이다. 블루투스 트레이스에서 1–3회씩 쓰는 경우와 약 6 ms 간격으로 연속해서
쓰는 경우를 봤다. 이때는 값이 잘렸지만 [이후 캡처](research/gaps/pen-vendor-exchange.ko.md) 5절에서는
획마다 시작과 정지를 한 번씩 확인했다. 리눅스에서 6 ms 간격의 쓰기가 BlueZ 연결 간격에 맞춰 나가는지와
펜이 끊겼을 때 요청 처리 방식은 아직 확인해야 한다. 펜은 유휴 상태가 윈도우에서 약 52초, 리눅스에서
50–80초 이어지면 스스로 연결을 끊는다.

### 펜 속도 피드백

스레드 하나(`penwatch.rs`)가 스타일러스 evdev를 읽어 잉킹 햅틱과 속도 피드백을 함께 한다.
`pen.ink_feedback`이 꺼져 있으면 evdev도 열지 않는다. 버스 이름을 얻은 뒤에 시작한다.
무엇을 보낼지는 `stylus::Tracker`(코어, I/O 없음)가 정하고, 스레드는 읽고 쓰기만 한다. "스레드" 아래의
항목은 단위 시험과 FIFO 시험만 통과했다(기기에서 미확인).

스레드:

- **프레임 끝에서 판정.** 키(`BTN_TOUCH`, `BTN_TOOL_PEN`, `BTN_TOOL_RUBBER`)와 위치를 프레임 안에서
  모으고, 잉킹 햅틱과 피드백 프레임은 `SYN_REPORT`에서 정한다. iptsd는 `BTN_TOUCH`를 도구 키보다 먼저
  낸다(iptsd의 `stylus.hpp`): 낱낱의 이벤트로 판정하면 범위에 들어오면서 닿은 지우개 끝을 펜 끝으로
  처리하게 된다.
- **시각.** `EVIOCSCLOCKID`로 이벤트 타임스탬프를 `CLOCK_MONOTONIC`으로 바꿔 그 값을 쓴다(실패하면 읽은
  시각). 한 번의 `read()`에 든 여러 프레임이 같은 시각을 받지 않는다.
- **미뤄진 프레임.** 최소 간격 7 ms 안에 든 상태 변화는 버리지 않는다: 스레드는 `Feeder::wait_s`만큼만
  기다렸다가(poll 타임아웃을 그만큼 줄인다) 보낸다. 닿은 직후의 뗌이 다음 이벤트를 기다리지
  않는다.
- **멈춤과 추정의 나이.** 펜 끝이 닿은 채 새 위치가 60 ms 동안 없으면 `frame()`이 추정을 버리고 0을
  보낸다(타임아웃이 아니라 프레임마다 본다: iptsd는 프레임마다 `ABS_MISC`를 내므로 범위 안에서는
  타임아웃이 생기지 않는다). 32 ms가 넘는 공백 뒤의 표본은 앞선 추정을 버린다(빠른 호버 뒤에 멈췄다가
  닿을 때 옛 속도를 보내지 않는다).
- **설정과 무관한 추적.** 범위, 접촉, 위치는 `speed_feedback`이 꺼져 있어도 추적한다. 설정은 보낼지만
  정한다. 접촉 중에 끄면 속도 없는 프레임을 한 번
  보낸다.
- **다시 맞추기.** 노드를 연 직후와 `SYN_DROPPED` 뒤에 `EVIOCGKEY`로 키 상태를 읽어 그대로 받아들인다
  (놓친 `BTN_TOUCH` 0 때문에 정지가 빠지거나 호버 중에 속도가 남지 않는다).
  펜의 파형 목록은 획 밖에서, 펜 노드가 보일 때 읽는다(획 도중에는 BLE 읽기를 하지 않는다: 그때 목록이
  없으면 고정 서수를 쓴다).
- **떠날 때.** 스타일러스 노드가 사라질 때, 펜 햅틱을 끌 때, SIGTERM을 받을 때 스레드는 돌던 파형에
  정지를 쓰고, 마지막으로 보낸 프레임이 접촉이었으면(또는 전달이 불확실하면) 호버 프레임을 쓴다.
  SIGTERM은 주 루프가 받아 스레드에 알리고 2초까지
  기다린다.
- **디지타이저 노드.** 찾은 노드는 쓰기용으로 열어 둔다(핸들은 그 장치에 묶인다.
  hidraw 이름은 다시 쓰이므로 이름으로 쓰면 복귀 뒤 Feature 9가 다른 장치로 갈 수 있다). 복귀 뒤에는
  핸들을 버리고 노드를 다시 찾는다. Feature 115를 읽을 수 없을 때도 같다.
  쓰기나 읽기가 실패하면 2초에서 60초까지 두 배씩 늘어나는 간격으로 노드를 다시 찾고, 같은 오류는 한 번만
  기록한다. 쓰기가 실패한 뒤의 상태는 "전달 여부 모름"이어서, 그사이 펜이 범위를 벗어났어도 호버 프레임을
  한 번 보낸다.
- **펜 노드.** 찾은 펜을 기억하고, 쓰기 전에 그 이름이 아직 그 펜의 것인지(`HID_ID`) 확인한다. 아니면
  다시 찾는다. 획마다 sysfs를 훑지 않는다.
- **해상도 없음.** 스타일러스 축의 해상도를 읽을 수 없으면 속도를 보내지 않는다(접촉 프레임에
  속도 `ff`, valid `0x0352`). 저널에 한 줄 남긴다.
- **한 프로그램만.** 디지타이저에 쓰는 동안 스레드는 `/run/lock/surface-pen-digitizer.lock`에 배타 flock을
  잡는다(`/run/lock`은 유닛의 `ReadWritePaths`에 있다). 다른 프로그램이 잡고 있으면 스레드는 쓰지 않고
  10초마다 다시 본다. 파일을 만들 수 없으면 잠금 없이 쓴다. `surface-pen-feedback`은 아직 이 잠금을 잡지 않는다.
- hidraw 노드 목록은 1.5초 동안 캐시한다(`hid::Cached`): `Pen`의 `Available`, `DigitizerAvailable`,
  `CoverAvailable`과 2초마다의 상태 비교가 매번 모든 노드의 uevent와 디스크립터를 읽지 않고 한 번만
  읽는다.

메시지:

- 메시지는 리포트 ID를 포함해 64 B다. `8e a1`: 화면 상태 1, 힌지 0x190, FastHostId(오프셋 41).
- `8e a5`는 윈도우 호스트가 ID가 없는 펜에 대해 보내는 프레임이다(측정,
  [pen-vendor-exchange.md](research/gaps/pen-vendor-exchange.ko.md) 1.8). 오프셋은 리포트 ID부터 센다.
  필드 이름은 본 것을 말한다:

  | 오프셋 | 필드 | 호버 | 펜 끝 접촉 | 지우개 접촉 |
  |---|---|---|---|---|
  | 3 | 순번 | 메시지마다 +1 | | |
  | 4–8 | | `02 01 00 90 01` | 같음 | 같음 |
  | 9–36 | 펜 ID 등 | 0 | 0 | 0 |
  | 37 | id 슬롯 하나 | `ff` | `ff` | `ff` |
  | 38 | 속성(접촉 = 비트 1; 비트 0은 쓰지 않는다) | `4c` | `4e` | `4e` |
  | 40–41 | FastHostId | | | |
  | 42 | 모름 | 1 | 1 | 1 |
  | 43 | 모드 | 3 | 1 | 3 |
  | 44 | 번갈아 바뀜 | 프레임마다 2와 4를 번갈아(순번의 홀짝) | | |
  | 45 | 속도 | `ff` | 0–63 | `ff` |
  | 47–48 | 플래그(`0x0400` = 속도 유효) | `0x0352` | `0x0752` | `0x0352` |

  단위 시험은 호버 프레임과 속도 0의 접촉 프레임을 바이트 단위로 비교한다.
- 속도: 14–32 ms 떨어진 표본 쌍, 마지막 세 추정값을 0.5/0.33/0.17로 평균,
  `round(min(v / full_scale, 1) x 63)`. full scale의 기본값은 300 mm/s다. `pen.speed_dead_zone_mm_s`가
  0보다 크면 평균한 속도가 그 아래일 때 값을 0으로 한다(속도 유효 비트는 선 채로 둔다).
  펜 끝이 닿은 채 새 위치가 60 ms 동안 없으면 펜이 멈춘 것으로 보고 0을 보낸다.
- 보내는 때: 상태(호버, 접촉과 그 속도 값, 지우개 접촉)가 바뀔 때, 그리고 바뀌지 않아도 범위 안에서 1초마다.
  7 ms 안에는 다시 보내지 않는다.
  펜 끝을 떼면 속도 없는 호버 프레임이 나가고, 접촉한 채 범위를 벗어나면 호버 프레임을 한 번
  더 보낸다: 디지타이저에 옛 속도가 남지 않는다.
- `8e a1`: 디지타이저 노드를 (다시) 찾았을 때, 복귀 뒤(`CLOCK_BOOTTIME` − `CLOCK_MONOTONIC`이 1초 넘게
  늘었을 때) 펜을 기다리지 않고 보내고 3.8초 뒤 같은 내용으로 한 번 더 보낼 때,
  그리고 마지막으로 보낸 지 30초 이상 지나 펜이 범위에 들어올 때.
  쓰기가 실패하면 노드를 다시 찾고(2초 뒤, 60초까지 두 배씩), 찾으면 도우미는 `8e a1`부터 다시
  시작한다.
  보낸 뒤 도우미는 디지타이저의 Feature 115(펌웨어가 받은 FastHostId)를 읽고, 다르면 저널에 한 줄
  남긴다.
- FastHostId: `/var/lib/sp9/pen-fast-host-id` → 없으면 `/var/lib/surface-pen/fast-host-id`
  (`surface-pen-feedback`의 것)를 가져와 저장 → 그것도 없으면 1–0x3FF의 난수.
- `surface-pen-feedback`과 함께 돌리면 두 쓰기 주체가 번갈아 서로의 속도 값을 덮어쓴다.
  하나만 돌린다.
- 설정: `pen.full_scale_mm_s` (없으면 300), `pen.speed_dead_zone_mm_s` (기본 0). 예전 키 `pen.speed_full_scale`은 읽지만 쓰지 않는다:
  예전 `pen strength`가 그 키에 썼으므로 그 값을 옮기지 않는다. 도우미는 기동할 때 저널에
  `pen.speed_full_scale = N is no longer used …`를 남기고, 다음에 파일을 저장할 때 그 키를
  뺀다.

두 번째 도우미는 버스 이름을 얻지 못하면 장치에 쓰기 전에 종료한다. 다른 프로그램이 디지타이저를 잠갔으면
저널에 한 번 기록한다. 이때도 필기 햅틱은 동작한다.

윈도우는 매 프레임(초당 134회) 보낸다. 윈도우 Raw Input에 도우미의 추정 방식을 적용하면 300 mm/s에서
윈도우 값과 정확히 일치한다. 예전 `pen full-scale`과 `pen strength`는 폐기한 키를 함께 썼다.
필요하면 `pen full-scale N`을 다시 지정한다. `intensity`는 그대로 남는다.

### 커버 결합

펜을 연결하려면 [펜 사용법](helper.ko.md#펜)을 따른다. `CoupleResult` 값의 의미와 조치는
[결합 결과](#결합-결과)에서 확인한다.

#### 도우미가 펜을 연결하는 과정

스레드 하나(`couple.rs`)가 맡는다. `pen.auto_couple`이 꺼져 있고 수동 요청이 없으면 커버
노드도 소켓도 열지 않는다. 시스템 버스의 실제 기기에서만 돈다.

1. 커버 노드를 찾으면(알려진 커버 `cover::KNOWN_COVERS`: 버스 0x19, `045E:09B0`, 그리고 디스크립터에
   FFF4:0001, Feature 86과 112, Input 110, Output 111이 있음. 디스크립터만 맞는 다른 HID 장치는 호스트 주소도
   키도 받지 않는다) 도우미는 관리 소켓에서 Read Controller Index List로 어댑터 번호를(가장 낮은 것),
   Read Controller Information으로 호스트 주소를 읽고,
   Feature 112 = 비트 0010과 Feature 86 = 호스트 주소(LSB 먼저, 비트 0009 = 0)를 쓴다. 복귀 뒤와 수동
   요청 때 다시 쓴다(86을 쓸 때마다 커버는 자기 슬롯에 있는 펜을
   알린다).
2. Input 110이 오면 결합 주소를 얻는다: 펜의 H XOR 호스트 주소이고, 맨 위 두 비트를 세운다
   (비트 0012가 서 있을 때. 아니면 NOT H). H(46비트, 펜 ID마다 하나, `cover::PenHash`)는 다음 순서로 얻는다:
   `/var/lib/sp9/pen-coupling`(root만 읽을 수 있음. 커버에서 키를 받은 펜이 그 아래에서 연결을 받아들인
   뒤에 한 번 쓴다: 암호화된 프로브나 결합); `/var/lib/bluetooth/<host>/`의 펜 본딩(정적 랜덤
   주소, long-term key, 펜의 이름, appearance 0x03C7 또는 장치 ID 045E:0C0F)의 주소 XOR 호스트
   주소. 펜의 페어링 모드 주소와 다른 알려진 펜들의 H를 빼고 정확히 하나가 남을 때만 쓴다
   (`cover::learn_hash`); `/etc/sp9/pen-coupling-prefix`의 16바이트 결합 프리픽스.
   어느 것도 없으면 결과는 `coupling-unavailable`이고 커버에는 아무것도 쓰지 않는다.
3. 무엇을 할지는 `cover::on_seated`가 정한다(단위 시험):

   | 펜의 상태 | 자동 | 요청(`Couple()`) |
   |---|---|---|
   | 본딩됨, 연결됨 | `already-coupled` | `already-coupled` (`CoupleForce()`도) |
   | bluetoothd가 답하지 않음 | 아무것도 하지 않음 | `failed: bluetoothd does not answer` |
   | 본딩 없음 | 결합. 실패 뒤의 간격 안이면 건너뜀 | 결합 |
   | 본딩됨, 최근 2분 안에 암호화 실패로 끊김 | 본딩을 지우고 결합. 실패 뒤의 간격 안이면 건너뜀 | 본딩을 지우고 결합 |
   | 본딩됨, 연결돼 있지 않음 | 프로브. 최근 60초 안에 결합하거나 프로브한 펜이면, 또는 복귀 직후면 건너뜀 | 프로브. `CoupleForce()`는 본딩을 지우고 결합 |

   자동 프로브는 곧바로 하지 않는다: 6초 뒤 도우미는 `Device1.Connected`를 다시 보고(펜이 스스로
   연결했으면 `already-coupled`), 아니면 Feature 86을 다시 써서 커버가 3초 안에 같은 펜을 알리면
   프로브한다(알리지 않으면 펜을 꺼낸 것이다).
   그 펜을 최근 15초 안에 결합했으면 요청은 `failed: coupled a moment ago…`로
   거절된다.
4. 프로브: `/dev/urandom`에서 얻은 16 B를 Output 111로 커버에만 쓰고(커널에는 주지 않는다),
   이어서 LE Extended Create Connection을 건다. 연결되지 않으면 `no-answer`. 연결되면 도우미는
   관리 소켓을 지켜본다: 그 주소에 대해 이유가 authentication failure인 Device Disconnected나 Authentication
   Failed가 오면 `stale-bond`(주소를 기억하고 Feature 86을 다시 쓴다: 다음 알림은 표의 넷째 줄을
   탄다), 다른 이유로 끊기면 `no-answer`, 2초 뒤에도 `Device1.Connected`이고 `ServicesResolved`이거나
   펜의 hidraw가 있으면 `connected`, 10초 안에 서비스가 올라오지 않으면 `no-answer`. 도우미는 암호화를
   스스로 시작하지 않는다(아래 "본딩된 펜").
   본딩이 죽었다는 증거는 프로브 뒤 2분 동안만 쓴다(`DEAD_FRESH`). 그 뒤에 넣은 펜은
   다시 프로브한다.
5. 결합(`coupling::couple`. 순서는 코어에 있고 가짜를 상대로 단위 시험하며, 도우미는 그것이 쓰는
   동작을 제공한다):
   1. TK: 그 펜에 마지막으로 Output 111로 쓰고 페어링에 쓰이지 않은 키
      (`cover::PendingKeys`: 프로브가 쓴 것, 실패한 시도가 쓴 것), 없으면 `getrandom`에서 얻은 16 B.
      `Adapter1.Pairable`이 꺼져 있으면 켜고 끝에 되돌린다(꺼져 있는 동안에는 페어링
      요청이 "No bonding"으로 나가 키가 오지 않는다).
   2. Add Remote OOB Data (LE random, hash192 = TK, 나머지 0). Invalid Parameters면 `unsupported-kernel`.
      이어서 Output 111 리포트를 조립하고 raw HCI 소켓을 연다. **여기까지 실패하면
      본딩은 그대로다.**
   3. 본딩을 바꾸는 경우에만: Unpair Device (disconnect = 0). 펜이 연결돼 있지 않으므로
      bluetoothd가 키와 장치 객체를 지운다.
   4. 키를 먼저 넘긴다: Output 111을 쓰고(펜 ID와 주소는 받은 대로, 비트 0008은
      입력대로, TK), **연결하지 않은 채** 2.5초 기다린 뒤 Feature 86을 다시 쓰고, 커버가 같은 펜을
      알리면(3초 안. 아니면 실패) 같은 TK로 Output 111을 다시 쓴다. 그다음 LE Set Address Resolution
      Enable = 0(받아들여지면)과 LE Extended Create Connection
      (랜덤 주소, 스캔 간격 22.5 ms와 창 11.25 ms, 연결 간격 15 ms, 감시 타임아웃
      1 s). 연결 시도가 끝나면 주소 해석을 다시 켠다. 링크가 해석된 주소
      (peer address type 2 또는 3)로 올라오면 그 링크에서는 페어링하지 않는다: TK를 커널에서
      지우고 다음 바퀴로 간다. 링크가 이미 있으면 먼저 넘기기와 연결 시도 없이 키를 한 번만
      쓴다.
      3초 안에 연결되지 않으면 시도를 취소하고, 취소의 결과를 0.5초까지 읽는다(마지막 순간에
      이루어진 연결도 연결로 친다). 그래도 없으면 `no-answer`.
      Command Disallowed (0x0C: 커널이 마침 다른 연결을 만들고 있다)면 0.2초 뒤 한 번 더 하고,
      Connection Already Exists (0x0B)는 연결된 것으로 친다.
   5. 0.4초 기다린다. 그다음: 펜의 New Long Term Key가 이미 왔으면 성공이다
      (bluetoothd의 페어링) → Add Remote OOB Data를 다시 → Pair Device (LE random, NoInputNoOutput, 35초까지.
      답이 없으면 Cancel Pair Device).
      - Success: New Long Term Key를 2초 기다린다. 오면 끝. 안 오면 다시 한다(연결 직후, 커널이
        보안 관리자 채널을 만들기 전에는 Pair Device가 페어링 없이 성공을
        돌려준다).
      - Already Paired: 키 이벤트가 오면(2초) 성공. 키 이벤트를 한 번도 보지 못했으면, BlueZ가 보이지
        않는 옛 키가 커널에 남은 것이다: Unpair Device를 한 번 하고 다시 한다. 두 번째면
        실패.
      - Busy: 다른 페어링(bluetoothd의 것)이 돌고 있다. 그 키를 5초 기다리고, 오지 않으면 그 바퀴를
        끝낸다.
      - authentication failed: 펜이 거절했다. 1초 뒤 같은 링크에서 한 번 더 하고, 두 번째로 거절되면
        그 바퀴를 끝낸다. 펜이 OOB 플래그 없이 답해 커널이 User Confirmation Request나 User Passkey
        Request를 내면, 도우미는 곧바로 Negative Reply를 보내고 그 시도는
        authentication failed로 끝난다. 이것은 도우미가 결합했거나 프로브한 결합 주소와의 모든
        페어링에 해당하며(`coupling::Guard`), bluetoothd 자신의 페어링도, 어느 링크든 마찬가지다.
      - not connected: 링크가 내려갔다. 다음 바퀴로 간다.
   6. 바퀴가 실패로 끝나면: 20초 뒤 Feature 86을 다시 쓰고, 커버가 같은 펜을 알리면
      4단계(키 넘기기)부터 같은 키로 한 바퀴를 더 돈다(요청 하나에 두 바퀴). 알림도 링크도 없으면
      실패. 둘 다 거절되면 `failed: the pen refused the pairing`.
      펜과의 링크가 살아 있고 펜에게서 키가 오지 않은 채 실패한 결합은 TK를 거두기 전에 링크를 내린다
      (MGMT Disconnect). 그래서 그 링크에서 뒤이어 키 없는 페어링이 돌 수 없다.
   7. 어떻게 끝나든 TK를 커널에서 지운다(0으로 채운 Add Remote OOB Data). 기억한 키는
      페어링이 성공했을 때만 버린다.
6. BlueZ가 5초 안에 본딩(`Paired`, `Bonded`)을 보이지 않으면:
   `failed: … BlueZ does not show the bond`. 보이면 `Trusted`를 켜고 펜의 HoG hidraw를
   10초까지 기다린다: `coupled` 또는 `coupled-no-hid`.
7. 실패한 펜에 대해서는 1, 2, 5분 뒤, 그 뒤로는 15분마다 Feature 86을 다시 쓰고
   (`cover::retry_after`) 결합을 다시 시도한다. 그 간격 안의 자동 알림은
   건너뛰고, 요청은 바로 처리한다.

#### 인터페이스를 선택한 근거

커널 v7.3.4의 `net/bluetooth`와 BlueZ 5.87을 기준으로 분석했다.

- **연결은 raw HCI 소켓의 Create Connection으로 만든다.** 커널이 연결하게 하는 길은 모두 스캔이 그 기기의
  광고를 먼저 보고하기를 기다린다: `mgmt.c`의 `pair_device()`와 `l2cap_core.c`의
  `l2cap_chan_connect()`는 `hci_connect_le_scan()`을 부르고(대기 목록과 passive 스캔), BlueZ의
  `Device1.Connect`와 `Adapter1.ConnectDevice`는 L2CAP 연결이라 마찬가지다. 그런데 Output 111 뒤 펜의
  광고(호스트를 향한 지향 광고, 약 1초)는 이 컨트롤러의 스캔에 한 번도 보고되지 않았다(측정)[^scan-zero]. 같은 순간 Create
  Connection은 0.1초 안에 연결됐다(측정). 게다가 `ConnectDevice`는 실험 API다
  (`bluetoothd --experimental`).
  커널은 자기가 시작하지 않은 연결의 완료 이벤트로 `hci_conn`을 만들고
  (`hci_event.c`의 `le_conn_complete_evt()`) Device Connected를 낸다.
  대가: 커널이 그 시도를 모르므로, 그 순간 커널이 다른 LE 연결을 만들고 있으면
  명령이 Command Disallowed (0x0C)로 실패한다. 도우미는 한 번 더 시도한다(아래 "raw HCI
  명령의 대가").
- **페어링은 도우미의 관리 소켓으로 한다(Pair Device). bluetoothd는 그대로 둔다.**
  bluetoothd는 건드리지 않아도 따라온다: 그 리스너가 ATT 채널을 받고(`src/gatt-database.c`의
  `connect_cb()` → `device_attach_att()`. `l2cap_core.c`는 새 연결마다 리슨 중인 고정 채널에 알린다),
  키를 관리 이벤트로 받아 저장하고 기기를 본딩됨으로 표시한다
  (`src/adapter.c`의 `new_long_term_key_callback()` → `device_set_bonded()`). 서비스 탐색이 끝나면
  HoG를 받아들이고(`profiles/input/hog.c`의 `hog_accept()` → `bt_hog_attach()`) HoG 프로필의
  `auto_connect`가 자동 연결을 건다.
  결합 시험의 `btmon` 기록이 바로 그것을 보여 준다: 연결 1.2초 뒤 bluetoothd가 Add
  Device(자동 연결)를 보내고, CCCD를 쓰고, Report Map을 읽었다(측정). 대신 `Device1.Pair()`를 써도
  얻는 것이 없다: bluetoothd가 같은 Pair Device를 보내고(`adapter_create_bonding()`), 기본 에이전트의 IO
  capability가 섞이며, 기존 본딩은 `AlreadyExists`로 거절된다. TK가 저장돼 있으면 패치 0023은
  IO capability와 무관하게 OOB를 고르고, 펜이 OOB 플래그로 답하지 않으면 페어링을 거절한다.
- **HoG가 붙지 않을 때.** 앞선 시험에서 본딩 직후 HoG가 붙지 않은 적이 한 번 있다[^hog-early]. 연결된 LE
  기기에 `Device1.Connect()`는 아무 일도 하지 않으므로(`src/device.c`의 `dev_connect()`), 붙이기를 요청할
  D-Bus 호출이 없다.
  도우미는 hidraw를 10초 기다리고, 없으면 `coupled-no-hid`를 알린다. 기기에서는
  본딩 3 s 안에 hidraw가 생겼다(측정). 한 번은 새 Arch 설치본에서 10초 안에 생기지 않았다:
  `coupled-no-hid`(측정)[^arch-no-hid].
  bluetoothd는 `pen.couple_restart_bluetooth`가 켜져 있을 때만 다시 시작한다(다른 블루투스 기기가
  잠깐 끊긴다).
- **본딩된 펜: 지우지 않고 확인한다.** 앞선 판은 "본딩됐는데 6초 뒤에도 연결돼 있지 않음"을 낡은
  본딩으로 보고 `RemoveDevice` 뒤에 결합했다. 기기에서 멀쩡한 본딩을 그렇게 잃었다
  (측정)[^bond-lost].
  "연결돼 있지 않음"은 정상 상태다: 커버 안에서 잠든 건강한 펜, 그리고 절전에서 복귀한 뒤의 모든 펜
  (60초 동안 스스로 연결하지 않는다: 측정). Input 110의 플래그도 본딩된 펜과 본딩되지 않은 펜이
  같다(`07`: 측정).
  키 없이 연결하는 것으로도 본딩을 확인할 수 없다: Output 111이 없으면 펜이 연결을 받아들이지 않는다
  (측정: 4초).
  그래서 키는 커버에만 주고 도우미가 연결한다. 나머지는 bluetoothd가 한다: 그 ATT 리스너가
  새 링크를 받고(`src/gatt-database.c`의 `connect_cb()`), 본딩된 기기면 보안 수준을 올린다
  (`src/device.c`의 `device_attach_att()`: "Elevating security level since LTK is available"). 그러면
  커널이 저장된 LTK로 암호화를 시작한다. 측정: 연결 0.1초 뒤 LE Start Encryption,
  Encryption Change 성공, BlueZ에서 Connected, 펜의 HID. 펜은 새 키를 쥔 채로 옛 LTK를
  받아들인다.
  죽은 본딩이면 컨트롤러가 PIN or Key Missing을 알리고, 커널이 링크를 내리며 이유 authentication
  failure (4)로 Device Disconnected를 낸다(`hci_event.c`의 `hci_encrypt_change_evt()`가
  `HCI_CONN_AUTH_FAILURE`를 세우고 연결을 끊는다). 이 경우는 아직 보지 못했다.
  BlueZ는 그 이유로 자동 연결을 미룰 뿐 본딩은 그대로 둔다(`src/device.c`의 `auth_failures`).
- **새 키가 올 때까지 옛 본딩을 둘 수는 없다.** 세 가지가 막는다. 커널에 키가 있으면
  Pair Device가 Already Paired로 거절된다(`mgmt.c` `pair_device()`의 `hci_bdaddr_is_paired()`).
  키가 있으면 bluetoothd는 위에서 말한 대로 연결 때 옛 키로 암호화를 시작하고, 실패하면 커널이
  그 링크를 내린다.
  그리고 연결된 기기에 Unpair Device를 하면 bluetoothd가 Device Unpaired를 받아 그 기기의 연결을 끊는다
  (`src/adapter.c`의 `unpaired_callback()` → `src/device.c`의 `device_set_unpaired()`:
  연결돼 있으면 `device_request_disconnect()`, 아니면 `btd_adapter_remove_device()`).
  그래서 순서는 이렇다: 죽었다고 증명된 본딩을 펜이 연결돼 있지 않을 때 Unpair Device로 지우고,
  그다음 펜을 결합한다. 증거 없이 지우는 것은 `CoupleForce()`뿐이다. `RemoveDevice`는 쓰지 않는다(Unpair Device가
  bluetoothd의 장치 객체도 지운다).
  지운 뒤 펜이 답하지 않으면 그 펜은 본딩이 없는 펜이 되고, 1분 뒤의 알림에서
  (거듭 실패하면 2, 5, 15분 뒤) 결합을 다시 시도한다. 지우기 전에 도우미는 펜 없이도 실패할 수 있는 것
  (커널이 TK를 받는지, 리포트 조립, raw 소켓)을 먼저 한다.
  Pair Device 뒤 Already Paired의 처리(연결된 채 Unpair Device)는 "BlueZ에는 본딩이 없고, 커널에는
  키가 남았으며, 이 결합 동안 키 이벤트가 없었던" 경우에만 해당한다: 그때 bluetoothd의 기기는
  paired가 아니어서 `device_set_unpaired()`가 아무것도 하지 않는다.
- **펜의 연결은 절대 끊지 않는다.** 호스트가 링크를 끊은 뒤(`bluetoothctl disconnect`) 펜은 움직여도
  30초 넘게 광고하지 않는다. 펜이 유휴로 스스로 연결을 끊은 뒤에는 3.5초 안에 다시 붙는다(측정).
  도우미는 링크를 끊는 호출을 하지 않는다(Unpair Device는 disconnect = 0으로, 연결돼 있지 않을 때만 한다).
  방금 결합한 펜은 새 Create Connection에 답하지 않으므로(측정), 갓 결합한 펜은 건드리지 않는다
  (자동이면 60초, 요청이면 15초).
- **키를 먼저 넘긴다.** 키를 쓰고 곧바로 연결한 결합은 기기에서 거절됐다: 펜이
  키 없이 답하거나(OOB 플래그 없음) 앞선 키로 Confirm을 만들었고, 같은 링크에서 같은 키를 되풀이해도,
  3.5초 간격으로 커버에 다시 물어도 마찬가지였다(측정).
  연결 없이 키를 쓰고, 2.5초 뒤 커버에 다시 묻고, 같은 키를 다시 쓴 다음 연결한 절차는
  3번 중 3번 첫 시도에 결합됐다(측정). 펜은 연결돼 있지 않은 동안에만, 그리고 느리게 커버에서 키를
  받아들이는 것으로 본다(추정).
  연결 뒤의 기다림은 0.4초다: 1초면 bluetoothd의 페어링이 먼저 시작해 일회용 TK를 써 버린다
  (측정)[^smp-no-oob]. 거절 뒤에는 한 번만 되풀이하고, 다음 바퀴는
  20초 뒤에 온다[^round-interval].
  페어링 없이 쓴 키(프로브, 실패한 시도)는 펜에 남는다. 그래서 쓴 키를 펜마다 기억하고
  (메모리에만) 페어링이 성공할 때까지 같은 키를 쓴다. 실패한 페어링은 링크를 살려 둘 수 있다
  (`smp_failure()`는 연결을 끊지 않는다): 링크가 있으면 새 연결을 만들지 않는다.
- **bluetoothd의 페어링.** 새 링크에서 bluetoothd도 1초쯤 뒤 페어링을 시작한다(측정).
  커널에 TK가 있으면 그 페어링도 legacy OOB가 되어 먼저 끝날 수 있다. New Long Term Key는 Pair Device의
  응답보다 먼저 모든 관리 소켓에 오므로, 누가 페어링했든 그 이벤트가 성공의 증거다.
  뒤따르는 Already Paired에 Unpair Device를 하면 방금 만든 본딩이 지워지고 bluetoothd가 링크를
  내린다(`device_set_unpaired()` → `device_request_disconnect()`: 호스트가 끊은 링크라 그 뒤
  펜이 30초 동안 침묵한다). 그래서 Unpair Device는 키 이벤트를 한 번도 보지 못했을 때만 쓴다.
  패치 0023의 앞선 빌드는 페어링이 TK를 쓰면 지웠으므로, Pair Device마다 TK를 다시 넣는다. 지금 패치는
  그 TK로 한 페어링이 끝나면 지우고 실패하면 남긴다. TK가 저장돼 있는 동안 그것을 쓰지 않을 페어링
  (펜이 OOB 플래그 없이 답한 것)은 Just Works로 넘어가지 않고 OOB Not Available로
  거절된다.
- **죽은 본딩의 증거.** 이유 4의 Device Disconnected뿐이다(`hci_encrypt_change_evt()`는 PIN or
  Key Missing에서만 `HCI_CONN_AUTH_FAILURE`를 세운다). LE의 Authentication Failed 이벤트는 실패한
  **페어링**이고(`smp_failure()` → `mgmt_auth_failed()`), bluetoothd가 시작한 페어링의 것도
  도우미의 소켓에 온다: 증거로 쓰지 않는다(프로브 중 그 주소에 대한 것만 본다).
  증거에는 시각이 있어 2분 뒤에는 쓰지 않는다. 그 펜의 새 LTK가 오거나 펜이 연결된 것이 보이면
  지운다.
- **bluetoothd가 답하지 않을 때.** 읽을 수 없는 `Device1.Paired`를 "본딩 없음"으로 치면, 커널에 남은 키
  때문에 Pair Device가 Already Paired로 답하고 Unpair가 멀쩡한 본딩을 지우게 된다(`couple_restart_bluetooth`가
  여는 틈). 그래서 `Adapter1.Powered`도 읽을 수 없으면 상태는 "모름"이고
  아무것도 하지 않는다. BlueZ 호출은 3초 뒤 포기한다.
- **프라이버시.** 어댑터가 자기 RPA를 쓰면(`Privacy`) 커널은 그 주소로 Confirm을 계산하고,
  펜은 커버가 준 공개 주소로 계산한다. 그 설정에서는 결합하지 않는다:
  `failed: the adapter uses private addresses…`.
- **해석된 주소를 거친 링크.** 펜이 컨트롤러의 resolving list에 있는 동안(커널은 본딩된 펜이
  연결이 끊겨 있는 동안 그 목록에 넣고, 본딩을 지워도 다음 스캔 전에는 빼지 않는다),
  결합 주소로 건 Create Connection이 펜의 RPA 광고에 맞아 링크가
  peer address type 3 (Resolved Random)으로 올라온다.
  그 링크에서 커널은 신원 주소와 종류 3으로 c1을 계산한다[^c1-addr]. 펜은 RPA와 종류 1로 계산하므로
  Confirm value failed가 된다.
  그래서 결합이 연결하는 동안에는 주소 해석을 끈다: 꺼져 있으면 정적 결합 주소에서 오는 지향 광고만
  맞는다. 프로브는 끄지 않는다(본딩된 펜은 어느 링크에서든 저장된 키로 암호화된다).
  커널은 이 변경을 모르므로 커널의 플래그(`HCI_LL_RPA_RESOLUTION`)는 그대로다. 도우미는
  연결 뒤 해석을 다시 켜고, 커널도 목록을 다시 쓸 때마다 스스로 껐다 켠다.
  컨트롤러가 스캔하거나 연결하는 중이면 명령이 거절되고(0x0C), 그때 도우미는 해석이 켜진 채 연결한다.
- **raw HCI 명령의 대가.** 커널이 모르는 Create Connection의 Command Status가 커널이 기다리는
  요청을 끝낼 수 있고(몇 ms의 틈), 그 순간 커널이 다른 LE 연결을 만들면 둘 중 하나가 0x0C로
  실패한다. 도우미는 0x0C에 한 번 더 시도한다. 스캔 없이 연결하는 관리 명령이 생기면 이것을
  바꿀 자리다.
- **블루투스가 꺼져 있을 때.** 어댑터가 꺼져 있으면 결과는 `bluetooth-off`이고, 도우미는 3초마다 다시
  본다(저널에는 한 줄). 스레드가 도는 동안 꺼지거나(New Settings) 어댑터가 사라지면
  (Index Removed) 세션을 끝내고 다시 찾는다. 어댑터가 없다는 오류는 같은 내용인 동안
  한 번만 기록한다. 어댑터가 켜지고 호스트 주소를 커버에 쓰면 `bluetooth-off`가
  지워진다. 그 쓰기에 커버는 자기 슬롯의 펜을 알리므로, 부팅 때 이미 있던 펜도
  3단계를 탄다.
- **커널 요구 사항.** 패치 0023이 없는 커널은 LE 주소에 대한 Add Remote OOB Data에서 192비트 값이 0이
  아니면 Invalid Parameters로 답한다(`mgmt.c`의 `add_remote_oob_data()`: "Enforce zero-valued
  192-bit parameters as long as legacy SMP OOB isn't implemented").
  도우미는 이를 `unsupported-kernel`로 알리고 커버에는 키를 쓰지 않는다. 기동할 때 미리 알아보지는 않는다
  (알아보려면 관리 명령이 필요하다).

[^scan-zero]: 결합 주소에 대한 보고 0건, 지향 광고 0건.
[^hog-early]: 원인은 가려내지 못했다. 그 시험들은 곧바로 bluetoothd를 다시 시작했다.
[^arch-no-hid]: BlueZ 5.88, `sp9-dkms-bluetooth`를 넣은 linux-surface 커널. hidraw가 나중에 생겼는지는
    기록하지 않았다.
[^bond-lost]: 펜은 건강했고 그저 연결돼 있지 않았을 뿐인데, 본딩을 지운 뒤 만든 연결에 답하지 않아
    (`the pen did not answer the connection`) 본딩 없이 남았다. 16초 뒤의 수동 결합이
    되살렸다.
[^smp-no-oob]: 둘째 SMP 교환의 Request에 OOB 플래그가 없었다.
[^round-interval]: 몇 초 간격의 되풀이는 모두 실패했고, 25초 뒤의 시도는 성공했다.
[^c1-addr]: `hci_event.c`의 `le_conn_update_addr()`는 이벤트의 주소와 종류를 그대로 `resp_addr`에 넣고
    `peer_rpa`는 쓰지 않는다. 측정: 실패한 트레이스의 Confirm은 그 값으로만 맞는다.

주소와 키: D-Bus와 저널에는 주소의 끝 바이트만 나간다(`cover::mask_addr`). 프로세스 밖으로
TK는 커널과 커버에만 간다.

### 결합 결과

[펜을 결합](helper.ko.md#펜)한 뒤 `CoupleResult`를 본다. 저널에는 키와 전체 주소를 남기지 않는다.

| 결과 | 확인할 것 |
|---|---|
| `no-cover`, `no-pen`, `bluetooth-off` | 커버를 연결하고 펜을 끼운다. 부팅 때는 어댑터가 켜지고 도우미가 호스트 주소를 쓰면 `bluetooth-off`가 사라진다. 그때 커버가 꽂혀 있는 펜을 알린다. 절전 복귀 직후 `no-pen`이면 다시 요청한다(한 번 관찰) |
| `unsupported-kernel` | 커널에 패치 0023이 없다 |
| `coupling-unavailable` | 결합 주소를 모른다. 펜 뒷버튼을 길게 눌러 페어링하거나 윈도우에서 한 번 결합하고 `tools/linux/pen-bond-from-windows.py`로 본딩을 가져온다. 선택 사항인 접두사 파일에는 16진수 32자리를 쓴다 |
| `coupled-no-hid` | 다음 연결 때 HID가 붙는지 본다. 그래도 안 붙으면 `sudo systemctl restart bluetooth`를 실행한다. 다른 블루투스 기기도 잠시 끊긴다. 이 경우에만 자동으로 다시 시작하려면 `helper.toml`의 `[pen]` 아래에 `couple_restart_bluetooth = true`를 쓴다 |
| `no-answer`, `stale-bond` | 프로브에 답이 없으면 본딩을 유지한다. 암호화 실패를 확인하면 다음에 커버가 펜을 알릴 때 본딩을 교체한다. 페어링 실패만으로는 판단할 수 없다 |
| `failed: …` | 실패 이유를 본다. 결합 뒤 15초 동안 새 요청을 거부하고 60초 동안 자동 시도를 건너뛴다. 기존 본딩을 지운 뒤 두 차례 모두 실패하면 본딩이 남지 않는다 |

펜이 계속 거부하면 `failed: the pen refused the pairing`이 나온다. 매번 해석된 주소로 연결되면
`failed: the pen only answers from its private address…`가 나온다(가짜 백엔드에서만 시험).

**여러 운영체제를 쓸 때.** 펜은 호스트 주소마다 본딩 하나를 저장한다. 다른 설치본에서 결합하면 IRK를 포함한
키가 바뀐다. 그러면 리눅스가 펜의 광고를 알아보지 못해 암호화 실패도 확인할 수 없다.
Ubuntu에서 결합한 뒤 NixOS의 프로브는 `the link went down again without an encryption failure`와
`no answer: nothing is known, the bond is kept`를 기록했다. 자동 교체는 아직 미확인이다. SD 카드의 Debian에서
결합한 뒤(`--force`, `coupled`) NixOS는 `no-answer`가 나왔고 `--force`로 복구했다. 새 Arch 설치본에는 본딩이
없어 `pen couple`만으로 `coupled-no-hid`가 나왔다. 그 뒤 NixOS에서 다시 `--force`가 필요했다.

[키 전달과 주소 측정 기록](research/gaps/pen-vendor-exchange.ko.md)은 2.8절과 2.9절에 있다.
새 키와 전에 썼지만 페어링에 쓰이지 않은 키 모두 동작했다. 일부러 페어링을 실패시킨 뒤 35초 후 같은 키로
재시도해도 성공했다.

### 표면 온도 보호(실험)

- 윈도우에서 측정한 설정점과 처음 떨어뜨리는 PL1: `balanced-performance` 47 °C / 23 W, `performance`
  48 / 25.5. `low-power`와 `balanced`에는 보호가 없다(측정하지 않음).
- VTS1 ≥ 설정점이면 걸린다. PL1 = 첫 값 + 1.5 W/°C x (설정점 − T) + 0.1 W/(°C·s) x
  ∫(설정점 − T)dt를 5 W와 표의 PL1 사이로 자르고, 적분도 같은 범위 안에서 멈춘다.
  T < 설정점 − 1 °C이고 PL1이 표의 값으로 돌아오면 풀린다.
- PL2는 표의 값 그대로 둔다.
- 값은 0.1 W 단위로 반올림해 작은 흔들림이 쓰기를 일으키지 않게 한다. 센서가 없으면 표의 값을
  쓰고 저널에 한 번 남긴다.

### 팬 요청(실험)

- **명령.** FAN CID 0x0b에 `u16` rpm. 이 기기에서 1500 / 3000 / 4600 / 5000 / 6000 / 7500을 요청하면
  1588 / 2977 / 4569 / 4988 / 5958 / 7407 rpm이 됐다(유휴, 각 요청 뒤 22–25초). 0은 몇 초 안에 팬을 세우고
  SAM에 돌려준다.
- **범위 1600–7500.** 측정한 구간 그대로다. 아래쪽에서는 팬이 약 1600 밑으로 내려가지 않고(1500 → 1588),
  위쪽은 7500 넘는 값을 측정하지 않았다. 윈도우 곡선의 3000–4600으로 좁히지 않은 이유:
  요청은 SAM이 팬을 돌리지 않는 동안에만 따르므로 낮은 값이 냉각을 막을 수 없고,
  미리 조용히 팬을 돌려 두려면 3000 아래의 값이 필요하다.
- **따르는 때.** SAM이 스스로 팬을 돌리는 동안(`stress-ng` 중 약 5950 rpm)에는 7000도 2000도
  모두 무시된다. 하한도 상한도 아니다.
- **지워지는 때.** 커널의 `surface_platform_profile`(패치 0013)이 probe 때와 복귀 때 0x0b = 0을
  보낸다. 도우미는 요청을 다시 보내지 않는다. 기동할 때 `allow_rpm_request`가 켜져 있으면 도우미는
  0을 보내 앞선 인스턴스가 SAM에 남긴 요청을 철회한다(요청은 SAM이 갖고 있으므로, 이것이 없으면
  `FanRpmRequest`는 0인데 팬은 옛 속도로 돈다). 허용을 끌 때도 철회한다.
- **상태 판정**(`thermal::fan_request_state`, 정책 단계마다). SAM은 무시하는 요청에도
  status 0을 돌려주므로 도우미는 `FanRpm`을 본다. 보낸 지 30초 안(`FAN_SETTLE_S`)[^fan-settle]의 상태는
  `settling`이다. 그 뒤 `FanRpm`이 요청의 10 % 안이면 `honoured`
  (`FAN_TOLERANCE`)[^fan-tolerance], 아니면 `not-honoured`, `surface_fan`이 없으면
  `unknown`이다.
  SAM이 마침 요청한 속도로 팬을 돌리는 경우는 `honoured`와 구별되지 않는다.
  복귀로 지워진 요청은 팬이 서므로 `not-honoured`로 보인다(`FanRpmRequest`는 보낸 값을
  그대로 갖는다).

[^fan-settle]: 멈춘 팬이 4000 요청에 3992 rpm에 이르기까지 약 30초 걸린다.
[^fan-tolerance]: 자리 잡은 값은 2 % 안이고, 무시된 요청은 15 % 이상 벗어난다.

### PSR

`default`는 아무것도 쓰지 않는다. 도우미가 한 번이라도 쓴 뒤 정책이 `default`로 돌아가면
0x00(드라이버 기본값)을 한 번 쓴다.
`i915_edp_psr_debug`에 쓰면 PSR을 다시 설정하므로, 도우미는 전원이 바뀔 때만 쓴다.

### 화면이 꺼진 동안의 터치

정책이 켜져 있고 eDP `dpms`가 `Off`이면, 도우미는 `inhibited`가 0인 iptsd 가상 터치스크린마다 그 값을
1로 하고 어느 것인지 기억한다. 화면이 켜지거나 정책이 꺼지면 기억한 것만 0으로 되돌린다.
iptsd가 다시 시작해 새 장치를 만들면 다음 단계에서 새 장치를 잡는다.

## 패키징

`helper/`에서 `PREFIX=/usr DESTDIR=$pkgdir ./install.sh`를 실행하면 동작 중인 시스템을 바꾸지 않고 파일만 배치한다.
직접 설치할 때는 `surface_aggregator_cdev`를 즉시 로드하고 부팅 때도 로드하도록 설정한다. `sp9-digitizerd`,
`sp9-digitizer-replay`, 유닛, D-Bus 정책도 설치하고 `modules-load.d`에 `uinput`을 등록한다(NixOS에서는
`touch.daemon = "digitizerd"`, 설치만 할 때는 `digitizerd.package`).
진단에는 `tools/linux/post-install-check.sh`, ICC 생성에는 `tools/sdc-blob.py`(python3)를 쓴다.

| 파일 | `install.sh` (PREFIX=/usr/local) | PREFIX=/usr | NixOS (`nix/helper.nix`) |
|---|---|---|---|
| `sp9-helperd` | `/usr/local/libexec/` | `/usr/libexec/` | `$out/libexec/` |
| `sp9-ctl` | `/usr/local/bin/` | `/usr/bin/` | `$out/bin/` |
| `post-install-check.sh`, `sdc-blob.py` | `…/libexec/sp9-helper/` | 같음 | `$out/libexec/sp9-helper/` |
| `sp9-helperd.service` | `/etc/systemd/system/` | `/usr/lib/systemd/system/` | `systemd.packages` |
| D-Bus 정책과 활성화 | `/etc/dbus-1/system.d/`, `/usr/share/dbus-1/system-services/` | `/usr/share/dbus-1/…` | `services.dbus.packages` |
| polkit 동작 | `/usr/share/polkit-1/actions/` | 같음 | 패키지의 `share/polkit-1/actions` |
| `sp9-settings` (빌드했을 때) | `/usr/local/bin/` | `/usr/bin/` | `$out/bin/` (`wrapGApp`) |
| 앱의 데스크톱 파일, 아이콘, metainfo (`io.github.joonhoekim.OpenDeviceHelper.SurfacePro9`) | `/usr/local/share/{applications,icons/hicolor/scalable/apps,metainfo}/` | `/usr/share/…` | `$out/share/…` |
| `surface_aggregator_cdev` 올리기 | `/etc/modules-load.d/sp9-helper.conf` | `/usr/lib/modules-load.d/` | `boot.kernelModules` |

데몬은 스크립트를 자기 실행 파일 옆의 `sp9-helper/`에서 찾는다(`SP9_DATA_DIR`로 바꿀 수 있다). 유닛은
`ProtectSystem=strict`이고 `/sys`, `/etc/sp9` (ConfigurationDirectory), `/var/lib/sp9`
(StateDirectory), `/etc/iptsd.d`, `/run/lock`(있을 때)에만 쓴다. 주소 계열과 장치 접근은 제한하지 않는다
(hidraw, evdev, 블루투스 소켓). `install.sh`는 `/etc/iptsd.d`를 만든다.
`/etc`를 읽기 전용 오버레이로 쓰는 NixOS에서는 iptsd 드롭인을 쓸 수 없다.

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

| 시험 | 덮는 것 | 돌리는 곳 |
|---|---|---|
| `sp9-helper-core` 단위 시험 | 키보드 백라이트 LED 우선과 키 리포트, 표와 범위, iptsd 드롭인의 글과 힘 없이 쓰기의 범위, sysfs 백엔드(가짜 트리), HID 디스크립터 파싱과 리포트 조립(커버와 펜, #1066 캡처와 바이트 비교), 펜 피드백 버퍼(`8e a1`; `8e a5`는 기대 프레임과 바이트 단위 비교), 속도 추정(멈춤, 추정의 나이), 보내는 때(속도는 펜 끝 접촉에만, 미뤄진 프레임, 실패한 쓰기 뒤, 해상도 없음), FastHostId 이어받기, 스타일러스 추적(`stylus::Tracker`: 프레임 끝 판정, 설정 전환, 다시 맞추기, 떠날 때), 이름을 따라가지 않는 hidraw 핸들과 노드 목록 캐시, 읽을 수 없는 설정 파일 보존, 세기 % ↔ 세기 바이트, 잉킹 파형(이름과 고정 서수, 실제 펜 디스크립터와 윈도우가 읽은 목록에서 서수 찾기), 불감대, 지우개 클릭 판정, 결합의 순서(`coupling::couple`, 가짜를 상대로: 연결 전에 키 넘기기와 2.5초, 연결 0.4초 뒤 Pair Device, 같은 링크에서 한 번의 되풀이, 20초 뒤의 둘째 바퀴, Pair Device마다 TK, Already Paired와 Busy와 키 이벤트, Unpair 전의 점검, 링크가 있을 때 연결 시도 안 함, 해석된 주소를 거친 링크에서 페어링 안 함), 관리 이벤트의 분류(죽은 본딩의 증거는 이유 4뿐), 기억한 키 고르기(`PendingKeys`), 알려진 커버만, bluetoothd 무응답, 실패 뒤의 간격, Index List, Cancel Pair Device, New Settings, New Long Term Key, User Confirmation의 바이트, 놓인 펜에 대한 판정(`on_seated`: 연결됨, 본딩 없음, 죽은 본딩, 프로브, 요청과 강제)과 프로브 결과의 뜻(`after_probe`), 예전 `speed_full_scale` 설정, 커버 리포트(실제 디스크립터로 Feature 86과 112, Input 110, Output 111), 결합 주소(Python 시험의 벡터)와 SHA-1, 관리 명령과 HCI 명령·이벤트의 바이트, SSAM 요청과 판정(측정된 0x00C0으로 본 0x41의 비트 0x40, 0x3a 비트, 팬 요청의 CID, 바이트, 범위), 팬 요청 상태 판정(자리 잡는 시간, 허용 오차), cdev 구조체 크기와 ioctl 번호(40 B, `0xC028A501`), 표면 온도 보호 제어, 정책 단계(프로필 추종, 다른 것이 바꾼 EPP를 창 안에서 다시 쓰기, 느린 단계와 실패한 쓰기, PSR, 터치), 설정 읽기와 검증, 예시 파일, 모르는 표가 있는 설정 파일 | 윈도우, 리눅스 |
| `sp9-helperd` D-Bus 시험 | 객체, 속성, 메서드 왕복, 오류 이름, 설정 저장, 팬 요청의 허용 순서, 범위, `FanRequestState`, 기동할 때 팬 요청 철회, 키보드(hidraw, LED)와 펜 리포트, 힘 없이 쓰기(`SetZeroForce`의 범위, 드롭인의 `[DFT]`), 펜 예측(범위, 드롭인, `helper.toml`), 펜 설정(세기 %, 잉킹 파형, 불감대, 지우개 클릭, 속도 피드백, full scale의 범위와 기본값, 자동 결합)과 `Couple()`의 거절(세션 버스에서, 그리고 결합이 도는 동안의 요청), 스타일러스 이벤트(FIFO: 펜 끝과 지우개 끝, 한 번의 읽기에 든 두 프레임, 접촉 중 속도 피드백 끄기, 정지 요청과 노드 사라짐, 디지타이저 잠금) → 디지타이저 Feature 9와 펜 Output 65(리눅스), 읽을 수 없는 설정 파일의 `.bad`, 세기 범위, iptsd 드롭인 | 윈도우, 리눅스(TCP p2p) |
| `sp9-settings` 단위 시험 | 속성 해석(`a(ssdddy)`, `a(sd)`, `q`, `au`), 언어 고르기, 소스의 모든 메시지 ID에 한국어 번역이 있는지 | 윈도우(MSYS2 GTK), 리눅스 |
| `cargo check --target x86_64-unknown-linux-gnu` | ioctl (cdev, `HIDIOCGFEATURE`), evdev, hidraw, LED 감시 스레드 | 어디서나 |

`powercap` 영역 이름과 LED 이름의 `:`는 윈도우 파일 이름에 쓸 수 없으므로, RAPL과 LED 가짜 트리
시험은 윈도우에서 건너뛴다.

### 리눅스에서 아직 확인할 것

위 표에서 미확인으로 남은 것이다. 확인된 것: 객체 여섯 개, 프로필별 PL과 EPP, 덮어쓰기, 팬
요청, 배터리 읽기, 키보드 백라이트 쓰기, PSR 정책(AC), iptsd 문턱값, ICC, 진단,
펜 잉킹 햅틱과 속도 피드백(이전 프레임으로), 펜 세기와 지우개 클릭, 커버
결합(본딩이 없는 펜, 본딩된 펜의 프로브).

1. 프로필을 바꾸며 같은 부하에서 `turbostat` PkgWatt: 쓴 PL이 실제 전력에 적용되는지.
2. `sp9-ctl battery`: 80 % 근처에서 `Engaged`와 `SmartChargingStatus` 값, 그리고 `release`의 결과.
3. 백라이트 키를 누르면 설정 앱의 단계가 따라오는지.
4. `sp9-ctl touch-off on` 뒤 화면을 끈다(`DPMS`): 터치가 막히는지, 화면이 켜지면 터치가
   돌아오는지.
5. `sp9-ctl pen test`(클릭). `pen waveform`의 여섯 파형이 서로 다르게 느껴지는지, 기본값(brush),
   펜이 다시 연결된 뒤에도 고른 파형이 나는지. 지우개 끝의 연속 진동은 확인할 대상이
   아니다: 윈도우에서도 나지 않는다
   ([pen-vendor-exchange.md](research/gaps/pen-vendor-exchange.ko.md) 1.7).
6. `sp9-ctl psr off psr1` 뒤 배터리로 바꿨을 때의 `PsrStatus`.
7. `sp9-ctl skin-guard on` + `stress-ng --cpu 12 -t 300`: `SkinTempC`, `Pl1W`, 표면 온도를
   윈도우 표(power-thermal.md 3)와 비교한다. 상수는 그 결과에 따라 정한다.
8. 요청을 둔 채 `stress-ng --cpu 12` 중과 절전 뒤에 `FanRequestState` = `not-honoured`가 되는지.
   요청을 둔 채 `systemctl restart sp9-helperd` 뒤 팬이 서는지.
9. `sp9-settings`에서 모든 페이지의 항목을 바꾸고 `sp9-ctl status`와 맞는지 확인한다.
10. 펜 속도 피드백: 300 mm/s 배율로 긋는 동안의 진동이 윈도우와 비슷한지,
    `pen dead-zone 15`에서 아주 느린 획의 진동이 사라지고 `off`로 돌아오는지, 펜 끝을 뗀 뒤
    호버 중에 연속 파형을 시작하면 진동이 없는지
    (`pen-haptic`; "속도 없음" 프레임이 나갔다), 그리고
    `systemctl restart 'iptsd@*'` 뒤에도 나는지. 스레드의 이벤트 처리("펜 속도 피드백" 참고): 빠른 획을
    펜 끝을 누른 채 멈추면 진동이 곧 그치는지, 범위 밖에서 곧장 내려 댄 지우개 끝이 클릭만
    내는지, 획 도중 `systemctl restart sp9-helperd`나
    `systemctl restart 'iptsd@*'`로 진동이 남지 않는지, `EVIOCGABS` 해상도가 읽히는지(저널에
    `no resolution`이 없음), 복귀 뒤 `digitizer hidrawN`이 새 이름으로 한 번
    나오는지.
11. 커버 결합: 윈도우가 펜을 다시 결합한 뒤: 프로브가 `stale-bond` →
    `dropped the old bond` → `coupled`를 내는지(프로브가 `no-answer`를 내면: `pen couple --force`). 결합 중의
    둘째 `pen couple`이 `a coupling is in progress`로 거절되는지. `systemctl restart bluetooth` 도중 펜을
    넣어도 본딩이 살아남는지. 다른 BLE 기기를 찾는 스캔이 도는 동안의 결합
    (주소 해석을 끌 수 없음): 링크가 펜의 사설 주소를 거쳐 올라올 때,
    도우미가 `connected through the pen's private address`, 거절, `dropping the link`를 기록하는지.
    스캔을 켠 채 한 한 번의 실행은 자동 결합이 먼저 펜을 정상적으로 페어링해 그 경로에 닿지 않았다:
    `auto-couple off`로 두고(사용자로 하면 polkit 대화 상자를 기다리므로 `sudo`를 쓴다) 그런
    링크가 생길 때까지 되풀이한다([pen-vendor-exchange.md](research/gaps/pen-vendor-exchange.ko.md) 2.5절 6단계). 0023이 없는 커널에서 `unsupported-kernel`.
12. 힘 없이 쓰기: 패치한 iptsd에서 `sp9-ctl pen zero-force`의 값이
    `/etc/iptsd.d/zz-sp9-helper.conf`의 `[DFT]`와 맞는지, `pen zero-force 60 45`, `off`,
    `pen floor 8` 뒤 iptsd가 다시 시작하는지(같은 값을 다시 주면 다시 시작하지 않는지)와 필기가 그에 따라 달라지는지,
    획 도중에 바꿔도 진동이 남지 않는지, 설정 앱의 항목이 따라오는지. sp9-digitizerd에서: `pen predict`와
    `iptsd`가 데몬을 다시 시작하지 않고 적용되는지(`pen zero-force`는 측정했다:
    [test-results.md](test-results.ko.md) TOUCH-1).
