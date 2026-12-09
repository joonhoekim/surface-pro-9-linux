<!-- source-blob: 976dcb2c564d -->
# 전원·열 제어: 윈도우가 하는 일과 리눅스에서 같은 제어를 내는 법

윈도우가 어떤 한도를 어떤 값으로 언제 바꾸는지(CPU 전력 한도, SAM 열 프로필, 팬), 그리고 리눅스에서 같은 제어를 어떻게
얻는지 적는다. 전원 모드별 부하 측정은 제어가 실제로 먹혔다는 근거다. 요약하면 윈도우는 전원 모드마다 PL1/PL2를 MMIO로
설정하고 표면 온도에 따라 깎는다. 리눅스에는 MSR 경로만 있고 기기 도우미가 프로필마다 그 값을 쓰는데, 도우미의 실험적인
표면 온도 보호가 없으면 지속 부하에서 뒷면이 윈도우보다 뜨거워진다.

표기:

- **확인됨** = 이 기기에서 측정했거나, 이 기기의 이벤트 로그, 레지스트리, 전력 추적 이벤트 또는 ACPI 테이블에서 읽었다.
  **추정** = 근거는 있지만 직접 확인하지 않았다. **측정하지 않음** = 윈도우가 그 모드에서 쓰는 값이지만 여기서 한 어떤 회차에도
  나오지 않았다.
- "SMF" = 윈도우 드라이버 스택의 Surface 전원 관리 프레임워크([sam-platform.md](../gaps/sam-platform.ko.md) 1.1의
  "Surface System Management Framework" 장치). 윈도우에서 전력 한도와 팬 요청을 적용한다.
- `ETW` = `Microsoft-Surface-SurfacePowerTrackerCore` 공급자 `{23AC50B3-680E-7AD3-A2B3-D5DBEF945870}`의 이벤트 1(노드 id,
  분류, 이름, 값). SMF의 입력과 출력을 약 1초마다 보고한다. `I_SLIDER`, `O_CPU_AVG` 같은 이름은 이 이벤트가 담고 있는 이름이다.
  [`tools/windows/perf-modes.ps1`](../../../tools/windows/perf-modes.ps1)이 기록한다.
- 이 이벤트의 값은 SMF 자체 단위다: 전력 mW, 시간 ms, 온도 0.1 K(3181 = 45.0 °C), 팬 rpm.
- VTS1은 표면 온도 센서다: SAM TMP 인스턴스 9, ACPI `\_SB.TZ09`(`_STR` "VTS1"), ETW의 `I_VTS_SAM_9`, 리눅스
  `surface_thermal` hwmon의 `temp9`. `#1726`은 linux-surface/linux-surface 이슈 1726이다.
- 윈도우 수치(26.7 W, 13.1 W)와 함께 쓴 "PWR-9"와 "SAM-5"는 [test-plan.md](../../test-plan.ko.md)의 그 시험을 윈도우에서 돌린
  회차이고, 윈도우 기준 결과는 이 저장소에 없다. 같은 ID의 리눅스 결과는 [test-results.md](../../test-results.ko.md)에 있다.

## 요약

- **윈도우 전원 모드는 Surface 전용 전원 설정 하나("슬라이더 상태", 1–7)이고, 이 값이 세 가지 효과를 낸다.** (1) SAM TMP
  프로필(TC 0x03 CID 0x03)이 설정된다. (2) SMF가 슬라이더를 입력으로 받아 그 모드의 PL1/PL2/tau와 팬 프로필을 적용한다.
  (3) 윈도우 PPM이 오버레이별 EPP와 코어 파킹 값을 적용한다.
- **PL1/PL2는 MSR 0x610이 아니라 MCHBAR MMIO(0xFEDC0000 + 0x59A0/0x59A4)로 들어간다.** MSR 0x610은 펌웨어 값 35/60 W,
  tau 28 s로 남아 있고 CPU는 둘 중 낮은 쪽을 따른다. 더 나은 성능 모드의 지속 전력이 MSR PL1(35 W)이 아니라 SMF PL1(28 W)에
  붙어 28.1 W라는 것이 근거다.
- **"계속 바뀌는 PL"의 정체**: 모드별 값 위에 표면 온도(VTS1) 제어, 배터리 방전 능력, 화면 꺼짐/대기 상태가 각각 한도를
  낮춘다. AC에서 화면이 켜져 있으면 표면 온도 제어만 움직인다. VTS1이 설정점(47–48 °C)에 이르면 PL1을 21–25.5 W로
  깎는다(측정).
- **팬은 윈도우가 SAM FAN에 프로필(CID 0x0e)과 상태(0x0f)를 설정하고, rpm 요청을 계산한다.** rpm 요청은 CPU 온도에 따라
  선형으로 오른다(60 °C 3000 rpm → 85 °C 4600 rpm, ETW). 이 요청을 선로에서 어떤 SAM 명령이 나르는지는 밝히지 못했다.
  리눅스에서는 CID 0x0b가 팬 속도를 정하고 CID 0x0c는 아무것도 하지 않는다(측정, 1.4절). linux-surface#1726의 "재부팅 뒤
  ~3800 rpm에서 고정"은 이 rpm 요청이 남은 것일 수 있다(추정).
- PWR-9(26.7 W)와 SAM-5(13.1 W)의 윈도우 회차 사이의 차이는 전력 한도가 아니라 **부하 프로세스가 EcoQoS로 E코어와 기본
  클럭에 묶인 것**으로 보인다(3.1절).

## 1. 제어별 경로

### 1.1 전원 모드 → 슬라이더 상태

| 항목 | 내용 | 근거 | 확신도 |
|---|---|---|---|
| 전원 설정 | 하위 그룹 `bfeba2e4-fdcc-41d9-93f4-3f6991c1f730` "Surface Overlay Power Settings Subgroup", 설정 `a4a0ab02-11f1-4584-bc52-cbb98eabdb0b`. 값: 1 Balanced AC, 2 Balanced DC, 3 High Performance AC, 4 High Performance DC, 5 Max Performance AC, 6 Max Performance DC | `HKLM\SYSTEM\CurrentControlSet\Control\Power\PowerSettings\bfeba2e4…\a4a0ab02…` | 확인됨 |
| 오버레이별 기본값 | 기본 Balanced 체계 1/2, `3af9b8d9`(더 나은 성능) 3/4, `ded574b5`(최고 성능) 5/6. `961cc777`(최고 전력 효율)은 값이 없어 기본 체계의 값(1/2)을 따른다 | 같은 키 아래의 `DefaultPowerSchemeValues` | 확인됨(레지스트리. 측정에서 효율 모드의 `I_SLIDER` = 1) |
| AC 기본 모드 | 이 기기의 AC 오버레이는 `3af9b8d9`(더 나은 성능)다. DC 오버레이는 비어 있다(= 균형) | `PowerGetEffectiveOverlayScheme`, `ActiveOverlayAcPowerScheme` | 확인됨 |
| 배터리 절약 모드 | 슬라이더 상태 7 | — | 측정하지 않음 |
| SMF 입력 | 실효 슬라이더 상태가 SMF의 입력이다. ETW `I_SLIDER` | ETW | 확인됨(모드 전환에 따라 값이 바뀐다, 3절) |

### 1.2 SAM 열 프로필(TMP)

| 항목 | 내용 | 근거 | 확신도 |
|---|---|---|---|
| SAM 요청 | TMP(0x03) TID 1 IID 0 CID 0x03, 페이로드 `__le32` 프로필 1–4 | 리눅스 `surface_platform_profile.c` | 확인됨 |
| 대응 | 슬라이더 상태 → TMP 프로필: 1, 2 → 1; 3, 4 → 3; 5, 6 → 4; 7 → 2 | — | 선로에서 트레이스하지 않음 |
| 갱신 시점 | 전원 모드 변경, AC/DC 전환(슬라이더 상태가 바뀔 때마다) | — | 추정(시점) |
| 리눅스 | `surface_platform_profile`가 같은 요청을 보낸다. `platform_profile` low-power → 2, balanced → 1, balanced-performance → 3, performance → 4. 윈도우 대응과 같다 | `drivers/platform/surface/surface_platform_profile.c`(Linux v7.3.4) | 확인됨 |

SAM 펌웨어가 TMP 프로필에 따라 무엇을 바꾸는지는 윈도우에서 볼 수 없다. 윈도우는 같은 순간 SMF로 PL과 팬을 직접 바꾸므로,
리눅스에서 TMP만 바꾸면 PL과 팬 쪽 효과가 빠진다(1.3, 1.4).

### 1.3 CPU 전력 한도

윈도우 이벤트 로그 항목 "Cpu control update"가 SMF가 적용하는 한도를 하나씩 기록한다: Channel Index가 한도이고 값은 mW다.
레지스터는 Intel의 것이다: MCHBAR의 패키지 전력 한도(0xFEDC0000 + 0x59A0/0x59A4, 리눅스 `intel-rapl-mmio`가 쓰는 것과 같은
레지스터)와 RAPL MSR.

| ch | ETW 이름 | 레지스터 | 뜻 | 이 기기에서 본 값 | 리눅스에서 같은 제어 |
|---|---|---|---|---|---|
| 0 | `O_CPU_AVG` | MCHBAR+0x59A0 | PL1 | AC 28 W(최고 성능 35), DC 13 W, 대기 6 W. 부하 중 표면 온도 제어로 18.6–25.5 W | `intel-rapl-mmio:0/constraint_0_power_limit_uw`(아래 주의 참고) |
| 1 | `O_CPU_MAX` | MCHBAR+0x59A4 | PL2 | AC 45 W, DC 35 W, 대기 6 W | `intel-rapl-mmio:0/constraint_1_power_limit_uw` |
| 9 | `O_CPU_AVG_TIME` | MCHBAR+0x59A0 | PL1 tau | AC에서 28 s | `intel-rapl-mmio:0/constraint_0_time_window_us` |
| 2 | `O_CPU_PEAK` | MSR 0x601 | PL4(전류 한계) | AC 130 W, DC 95–130 W(배터리 상태에 따라 바뀐다) | `intel-rapl:0/constraint_2_power_limit_uw`(peak_power) |
| 3, 4 | `O_SYS_AVG`, `O_SYS_MAX` | MSR 0x65C | PSys PL1/PL2 | AC 55/118 W, DC 100/80–87 W | `intel-rapl:1`(psys) `constraint_0/1` |
| 7 | `O_SYS_PEAK` | MSR 0x615 | PSys 최대(PL3 계열로 추정) | AC 130 W, DC 70–85 W | 커널 인터페이스 없음(msr 직접) |
| 17 | `O_BATT_MODE` | — | 배터리 모드 표시 | AC 0, DC 1 | — |

확인 상태:

- **확인됨(측정)**: MSR 0x610 = `0x004281E000DD8118` → PL1 35 W(enable, clamp), PL2 60 W, tau 28 s, 잠기지 않음. 모드가 바뀌어도
  그대로다(3절). 윈도우는 이것을 쓰지 않는다. 같은 때 SMF는 PL1 28 W를 내고 지속 부하 전력은 28 W 근처에 머문다. MSR이
  아닌 다른 경로(MMIO)가 실효 한도라는 뜻이다.
- MSR 0x1A2(TCC 오프셋)는 10(TjMax 100 → 90 °C)이고 갱신 이벤트가 없다.
- **읽지 못함**: MCHBAR 값 자체, MSR 0x601/0x65C/0x615/0x64F/0x774(HWP_REQUEST). 읽기 경로인 LibreHardwareMonitor + PawnIO는
  이 MSR들에 0을 돌려준다(추정: 모듈의 허용 목록 밖). HVCI가 켜져 있어 다른 링 0 도구는 쓰지 않았다.

리눅스 주의:

- `intel-rapl-mmio`는 프로세서 열 장치 PCI `00:04.0`(8086:461D)에 붙는 `processor_thermal_device_pci`가 만든다. 같은 레지스터
  0x59A0을 쓴다(`drivers/thermal/intel/int340x_thermal/processor_thermal_rapl.c:87`, Linux v7.3.4). **윈도우 PnP 목록에
  8086:461D가 없다**(Intel DTT 장치도 없다). 펌웨어가 숨겼다면 리눅스에도 `intel-rapl-mmio`가 나타나지 않는다(추정). 리눅스
  7.3.4에서 측정: `/sys/class/powercap`에 `intel-rapl-mmio`는 없고 `intel-rapl:0`만 있다. 그것이 `00:04.0`이 숨겨져 있기
  때문인지는 `lspci -nn -s 00:04.0`로 확인하지 않았다.
- 그 경우 MCHBAR PL은 펌웨어가 부팅 때 넣은 값으로 남는다. 실효 PL은 MSR과 MMIO 중 낮은 값이므로 리눅스는 MSR
  (`intel-rapl:0`)로 **낮추기만** 할 수 있다. 펌웨어가 MMIO에 MSR과 같은 35/60 W를 넣는지는 알 수 없다. 윈도우에서 재부팅한
  직후 윈도우가 마지막으로 쓴 값(대기 진입 직전이었다면 6 W)이 남아 있는지도 알 수 없다. 리눅스에서 MCHBAR를 직접 읽어
  확인한다(5절).
- MMIO로 올려야 한다면 선택지는 (a) MCHBAR 0x59A0/0x59A4를 쓰는 작은 커널 모듈 또는 `surface_platform_profile`의 확장,
  (b) 부트 매개변수 `iomem=relaxed`와 `/dev/mem`에 쓰는 도구다. (a)가 낫다.

### 1.4 팬

SAM 요청은 FAN, TID 1, IID 1로 간다.

| 무엇 | SAM 요청(FAN TID 1 IID 1) | 값 | 근거 | 확신도 |
|---|---|---|---|---|
| 팬 프로필 | CID 0x0e, `u8` | 모드별: 균형 2, 더 나은 성능 3, 최고 성능 4. ETW `O_FAN1_PROFILE` | ETW(2, 3, 4를 봄, 3절과 3.2절) | 값 2–4 확인됨. 배터리 절약 모드는 측정하지 않음 |
| 팬 상태 | CID 0x0f, `u8` | 1 평상, 2 대기 | linux-surface `surface_platform_profile` | 윈도우 쪽은 추정 |
| rpm 요청 | 밝히지 못함. CID 0x0c는 아니다: 그 명령은 팬을 움직이지 않는다(측정, 아래). CID 0x0b `u16` rpm이 팬 속도를 정하는 명령이다(측정, 아래). 윈도우가 그것으로 요청을 보내는지는 미확인 | CPU 패키지 평균 온도 약 60 °C 아래에서는 0. 그 위에서는 60 °C 3000 rpm에서 85 °C 4600 rpm까지 선형으로 오르고 거기서 상한. ETW `O_FAN1_ACTIVE_RPM` | ETW(`I_CPU_TEMP_AVG` 3517 → 4191 rpm) | 동작은 확인됨. SAM 명령은 미확인 |

- 리눅스의 linux-surface는 프로필(0x0e, `platform_profile`을 따른다)과 상태(0x0f, 절전 때 2)만 보낸다.
- 이 저장소의 패치 0013은 #1726 트레이스를 근거로 CID 0x0b에 0을 보낸다. 아래 리눅스 측정이 이 명령 선택과 맞는다: 0x0b가
  rpm 명령이고 0x0c는 아니다. 윈도우에서 부하를 준 뒤 패치가 들어간 커널로 재부팅하자, 기기가 아직 따뜻한 처음 2분 동안 팬이
  돌다가 0 rpm이 되었다(측정, SAM-4). 따라서 하한이 남지 않았다. 패치 없이 같은 왕복은 하지 않았으므로, 그것을 푸는 것이
  패치라는 점은 비교로 보이지 않았다.
- **리눅스 측정(7.3.4, `surface_aggregator_cdev`로 FAN TID 1 IID 1에 직접 요청, 유휴 35–45 °C, `balanced`)**:
  - **CID 0x0b `u16` rpm이 팬 속도를 정한다.** 멈춘 팬에 4000을 보내면 약 30초에 3992 rpm, 0을 보내면 몇 초 안에 0 rpm이
    된다. 1500 / 3000 / 4600 / 5000 / 6000 / 7500 요청은 1588 / 2977 / 4569 / 4988 / 5958 / 7407 rpm이 되었다(각각
    22–25초 뒤, 아직 오르는 중인 값 포함). 요청은 모두 status 0을 돌려준다.
  - **CID 0x0c는 아무것도 하지 않는다.** `float32`(4000, 6000)로도 `u16`으로도 팬을 돌리지 못했다(멈춘 팬, status 0).
    rpm 요청이 아니다.
  - **SAM이 스스로 팬을 돌리는 동안에는 0x0b가 무시된다.** `performance`에서 `stress-ng --cpu 12` 중(패키지 85–89 °C, 팬
    약 5950 rpm) 7000과 2000을 각각 40초 동안 보냈는데 rpm은 5926–5971에서 움직이지 않았다(status 0). 하한도 상한도 아니고,
    SAM 자신의 목표가 0일 때만 따른다. 그래서 낮은 값으로 냉각을 막을 수는 없고, 쓸 곳은 유휴나 가벼운 부하에서 팬을 미리
    돌리는 것뿐이다. 빌드 직후 팬이 약 3000 rpm으로 돌던 때 0x0b 5000이 아무 변화를 내지 못한 경우도 같은 상황이다. 그때
    0x0c `u16` 5000 직후 3000 → 1600 rpm으로 떨어진 것은 한 번의 관찰이고 원인은 알 수 없다.
- 윈도우에서는 실제 팬 rpm을 읽을 곳을 찾지 못했다(`Win32_Fan` 없음. ACPI `FAN0`에는 자체 `_FST`가 없고 값이 사용자
  모드에 노출되지 않는다). ETW의 rpm은 요청값이다.

### 1.5 그 밖의 제어

| 무엇 | 동작 | 근거 |
|---|---|---|
| VTS1 오프셋 | 윈도우는 SAM에 VTS1 오프셋을 설정한다(TMP CID 0x24). 이 기기에서는 부팅 때마다 "VTS offset configuration failed. Instance 9"가 기록된다 | 이벤트 로그 |
| 대기 상태(ETW `I_MS_NOTIFY`) | 이 기기에서는 화면을 끄는 것(`SC_MONITORPOWER` off)이 곧바로 Modern Standby 진입이다. 화면 꺼짐과 대기가 따로 있지 않다. 진입 순간 `I_MS_NOTIFY`가 4 → 2가 되고 PL1과 PL2가 6 W로 간다 | Kernel-Power 506/507, ETW |
| PPM(윈도우 전원 설정) | 오버레이별 EPP(%, OEM 프로비저닝 `Prov*SettingIndex`): 효율 AC 60 / DC 72, 기본 균형 60 / 75, 더 나은 성능 45 / 60, 최고 성능 25 / 33. P코어와 E코어(Class 1)에 같은 값. HWP EPP로는 x 255 / 100 = 153, 115, 64 | `PowerSettings\54533251…\36687f9e…6863`, `…6864` |

## 2. 모드별 한도

윈도우가 슬라이더 상태마다 적용하는 한도로, 표면 온도·배터리·대기에 따른 감소 전의 값이다. 3절(AC)과 3.2절(배터리)의
회차에서 전력 추적기가 보고한 값이다. 측정한 값만 적는다.

| 슬라이더 | 뜻 | PL1 | PL2 | tau | 팬 프로필 | 표면 설정점과 첫 PL1 |
|---|---|---|---|---|---|---|
| 1 | 균형 AC(기본 체계. 최고 전력 효율도) | 28 W | 35 W | 28 s | 2 | 측정하지 않음 |
| 2 | 균형 DC(최고 전력 효율도) | 13 W | 35 W | 8 s | 2 | 측정하지 않음 |
| 3 | 더 나은 성능 AC(AC 기본) | 28 W | 45 W | 28 s | 3 | 47 °C → 23 W |
| 4 | 더 나은 성능 DC | 28 W | 35 W | 28 s | 3 | 측정하지 않음 |
| 5 | 최고 성능 AC | 35 W | 60 W | 28 s | 4 | 48 °C → 25.5 W |
| 6 | 최고 성능 DC | 30 W | 45 W | 28 s | 4 | 측정하지 않음 |
| 7 | 배터리 절약 모드 | 측정하지 않음 | | | | |

이 값 위에 얹히는 감소:

- **표면 온도(VTS1)**: VTS1이 설정점에 이르면 PL1이 먼저 표의 값으로 떨어지고 그 뒤 조절된다(3절: 최고 성능은 48.0 °C에서
  35 → 25.5 W, 더 나은 성능은 47 °C 근처에서 28 → 23 → 21.6 W). 다른 모드의 설정점과 VTS1에 따른 PL2 감소는 어느 회차에서도
  보지 못했다.
- **대기**: Modern Standby 중 PL1과 PL2는 6 W(측정, 3절).
- PL4와 PSys는 배터리 방전 능력과 어댑터 크기를 따른다(1.3의 범위).

## 3. 윈도우 측정

[`tools/windows/perf-modes.ps1`](../../../tools/windows/perf-modes.ps1)로 각 모드를 1초 간격으로, 유휴 60 s → 12스레드 부하
120 s(EcoQoS 끔) → 식힘 60 s 순서로 측정했다(다른 작업 없음, 대기 진입 없음). 바꾼 것은 전원 모드 오버레이뿐이고, 끝에
원래 값(`3af9b8d9`)으로 되돌렸다. 충전기를 뽑고 같은 스크립트를 돌리면 배터리 쪽 결과를 `battery-<mode>.md`로 쓴다.

| 모드 | `I_SLIDER` | SMF PL1 / PL2 | 팬 프로필 | 최고 팬 rpm 요청 | 유휴 W | 최대 부하 W | 지속 W(마지막 30 s) | 지속 실효 클럭 MHz | 최고 패키지 °C | 부하 끝의 VTS1 |
|---|---|---|---|---|---|---|---|---|---|---|
| 최고 전력 효율(`961cc777`) | 1 | 28 / 35 W | 2 | 3238 | 3.1 | 20.5 | 18.8 | 2426 | 65 | 45.6 °C |
| 균형(오버레이 없음) | 1 | 28 / 35 W | 2 | 3238 | 3.3 | 20.0 | 19.1 | 2426 | 65 | 45.8 °C |
| 더 나은 성능(`3af9b8d9`, AC 기본) | 3 | 28 / 45 W | 3 | 4358 | 3.7 | 35.5 | 28.1 | 2800 | 84 | 46.8 °C |
| 최고 성능(`ded574b5`) | 5 | 35 / 60 W. 부하 110 s에 표면 온도 제어가 PL1을 25.5 W로 낮춘다 | 4 | 4600 | 4.2 | 35.7 | 29.4 | 2794 | 97 | 48.0 °C |

확인된 것:

- **슬라이더 경로**: `I_SLIDER`가 효율과 균형에서 1, 더 나은 성능에서 3, 최고 성능에서 5로 바뀌고, 같은 순간 SMF가 PL2
  (35 → 45 → 60 W), PL1(28 → 28 → 35 W), 팬 프로필(2 → 3 → 4)을 바꾼다. 최고 전력 효율은 Surface 쪽에서 균형과 같다(같은
  슬라이더 1, 같은 EPP AC 60, 같은 측정값). 둘의 차이는 윈도우 PPM의 코어 파킹 설정뿐이다.
- **MMIO 경로**: MSR 0x610은 네 모드 내내 35 / 60 W다. 더 나은 성능의 지속 전력은 28.1 W로 SMF PL1(28 W)에 붙는다. MSR
  PL1(35 W)이 실효 값이었다면 최고 성능처럼 33–36 W까지 올라갔어야 한다.
- **표면 온도 제어**: 최고 성능에서 부하 110 s에 VTS1(ETW `I_VTS_SAM_9`)이 48.0 °C(3211)에 이르자 PL1이 35 → 25.5 W로
  떨어졌다. 기기가 더 따뜻했던 다른 회차에서(대기 진입 전 부분이라 유효) 더 나은 성능은 VTS1 47 °C 근처에서
  28 → 23 → 21.6 W로 갔고, 효율 모드는 18.6 W까지 내려갔다. 효율과 균형 모드의 설정점은 정하지 못했다.
- **슬라이더 1의 클럭 쪽 제한**: 효율과 균형에서 SMF PL1은 28 W지만 부하 전력은 20 W를 넘지 않았다(P코어 배수 32, E코어 27. 더 나은 성능은 37/31). PL이 아니라 클럭 쪽(슬라이더 상태별 윈도우 PPM 설정)에서 묶인 것으로 보인다(추정). 리눅스
  `balanced`에서 같은 효과를 내려면 EPP나 `scaling_max_freq`를 써야 한다. 어느 쪽인지는 남은 질문이다.
- **팬 rpm 요청**: CPU 평균 온도 60 °C 아래에서 0, 그 위에서 3000–4600 rpm. 최고 성능 부하에서는 85 °C를 넘어 4600
  상한에 붙었다.
- **PL2 버스트**: 최대 부하는 더 나은 성능 35.5 W, 최고 성능 35.7 W로 PL2(45 / 60 W)에 못 미친다. 짧은 버스트조차 PL2보다
  먼저 전류나 온도(최고 성능 97 °C, TCC 오프셋 10으로 90 °C부터 스로틀)에 걸린다(추정. 0x64F는 읽지 못했다).
- **대기 상태**: 다른 회차에서 다른 작업이 화면을 끄자 곧바로 Modern Standby에 들어갔다(Kernel-Power 506/507). 이 기기에서는
  화면 꺼짐 = 대기 진입이다. `I_MS_NOTIFY`가 4 → 2로 바뀌고 PL1과 PL2가 6 W로 내려갔다가, 복귀 때 돌아왔다. 위 표는 대기
  진입이 없는 회차의 것이다.

### 3.1 PWR-9(26.7 W)와 SAM-5(13.1 W)의 윈도우 회차 사이의 차이

이벤트 로그에 따르면 둘 다 AC에서 더 나은 성능(슬라이더 3, SMF PL1 28 W / PL2 45 W)으로 돌았다(AC를 연결한 뒤, 두 시험
전에 28/45 W). 전력 한도의 차이가 아니다.

- SAM-5는 `% Processor Utility` 71 %, `% Processor Time` 70 %, `% Processor Performance` 100 %(기본 클럭에 고정)였다.
  PWR-9는 130 %였다. 12스레드 중 약 8개만 돌고 클럭이 기본값에 묶인 모습은 부하 프로세스에 윈도우 EcoQoS(전력 스로틀링)가
  걸렸을 때의 모습이다(추정). 그 시험의 부하 프로세스는 창 없는 백그라운드 프로세스였다. `perf-modes.ps1`은 부하 프로세스의
  EcoQoS를 끄므로(`-DefaultQos`는 켜 둔다) 이 차이는 되풀이되지 않는다.
- PWR-9의 300 s 부하 동안 전력이 32 → 22.5 W로 떨어진 것은 표면 온도 제어다. 같은 때 이벤트 로그에 ch0(PL1)이
  28 → 23 W로 갱신된 것이 보인다.

### 3.2 배터리

충전기를 뽑고 같은 스크립트(최고 전력 효율과 균형은 같은 슬라이더 2를 보고한다):

| 모드 | `I_SLIDER` | SMF PL1 / PL2, tau | 팬 프로필 | 최고 팬 rpm 요청 | 유휴 W | 최대 부하 W | 지속 W(마지막 30 s) | 지속 실효 클럭 MHz | 최고 패키지 °C |
|---|---|---|---|---|---|---|---|---|---|
| 최고 전력 효율 | 2 | 13 / 35 W, 8 s | 2 | 0 | 5.6 | 15.7 | 12.9 | 1988 | 55 |
| 균형 | 2 | 13 / 35 W, 8 s | 2 | 0 | 3.4 | 12.7 | 12.2 | 1872 | 54 |
| 더 나은 성능 | 4 | 28 / 35 W, 28 s | 3 | 4358 | 3.8 | 29.0 | 27.9 | 2675 | 86 |
| 최고 성능 | 6 | 30 / 45 W, 28 s | 4 | 4600 | 5.3 | 37.5 | 30.4 | 2818 | 95 |

배터리에서는 120 s 부하 동안 한도가 움직이지 않았다(표면 온도 제어에 이르지 않음).

## 4. 리눅스 설계

### 4.1 누가 무엇을 하나

| 제어 | 리눅스 경로 | 사는 곳 |
|---|---|---|
| SAM TMP 프로필 | `surface_platform_profile`(기존) | 커널(linux-surface) |
| 팬 프로필과 상태 | `surface_platform_profile`(기존, 0x0e와 0x0f) | 커널 |
| 팬 rpm 요청 해제 | CID 0x0b 0(패치 0013). CID 0x0c는 효과 없음(측정, 1.4절) | 커널 패치 0013 |
| PL1/PL2/tau(MSR) | `/sys/class/powercap/intel-rapl:0/constraint_{0,1}_power_limit_uw`, `constraint_0_time_window_us` | 사용자 공간: 기기 도우미가 프로필이나 전원이 바뀔 때마다 |
| PL1/PL2/tau(MMIO) | `intel-rapl-mmio:0`이 있으면 그 아래의 같은 파일(도우미가 그것도 쓴다). 이 기기에는 없다(측정). 한도를 펌웨어의 MMIO 값보다 올리려면 MCHBAR 0x59A0/0x59A4를 쓰는 작은 드라이버가 필요하다 | 커널(필요가 확인되면). 아무것도 없다 |
| PL4 | `intel-rapl:0/constraint_2_power_limit_uw` | 쓰지 않는다: 펌웨어 값을 유지 |
| PSys | `intel-rapl:1/constraint_{0,1}_power_limit_uw` | 쓰지 않는다: 펌웨어 값을 유지 |
| EPP | `/sys/devices/system/cpu/cpufreq/policy*/energy_performance_preference`(intel_pstate active) | 사용자 공간: 기기 도우미 |
| 표면 온도 보호 | `surface_thermal` hwmon의 `temp9`(VTS1)에 따라 PL을 낮춤 | 사용자 공간: 도우미의 표면 온도 보호(실험적, 기본 꺼짐) |

있는 것. 사용자 공간 행은 기기 도우미 `sp9-helperd`가 구현한다([helper.md](../../helper.ko.md). 정책 세부와 검증 상태는
[helper-reference.md](../../helper-reference.ko.md)). NixOS 모듈에는 이를 위한 옵션 `hardware.surface-pro-9.helper.enable`
(기본 꺼짐) 하나가 있고, 전력 한도 옵션은 없다. 설정은 도우미 자신의 것이다(`/etc/sp9/helper.toml`, `sp9-ctl`로 바꾼다):

- **프로필별 한도**(`follow_profile`, 기본 켜짐. `sp9-ctl follow on|off`): `platform_profile`이나 전원이 바뀌면 도우미가 4.3의
  표에 있는 PL1/PL2/tau를 RAPL에, EPP를 cpufreq에 쓴다. `low-power`에는 한도 행이 없다(배터리 절약 모드는 측정하지 않음):
  거기서는 도우미가 EPP만 쓰고 RAPL은 그대로 둔다. 기기에서 측정: 쓴 값이 커널에서 그대로 읽힌다. 부하에서 효과가 나는지는
  미확인이다.
- **덮어쓰기**(`sp9-ctl limits set <profile> ac|dc <PL1> <PL2> <tau> <EPP>`, `limits reset`): 표의 한 행을 바꾼다.
  PL1 5–35 W, PL1 ≤ PL2 ≤ 60 W, tau 1–28 s 안에서(상한은 윈도우에서 측정한 가장 높은 값이고, 하한은 도우미 자체의 것이다).
- **표면 온도 보호**(`skin_guard`, 실험적, **기본 꺼짐**. `sp9-ctl skin-guard on`): 설정점을 측정한 두 모드인
  `balanced-performance`와 `performance`에서 VTS1에 따라 PL1을 낮춘다(4.2). 기기에서는 미확인이다.

### 4.2 고정값으로 충분한가

AC에서 화면이 켜져 있을 때 윈도우의 모드별 값은 상수지만, 부하 중에는 표면 온도 제어가 PL1을 깎았다(3절). 바뀌는 부분은
(1) 배터리 방전 능력에 따른 PL4와 PSys, (2) 대기 / 화면 꺼짐의 6 W, (3) VTS1에 따른 표면 온도 제어다. 리눅스에서는:

- (1) PL4와 PSys는 펌웨어 기본값으로 둔다. 리눅스는 배터리 방전 한계를 따로 보호하지 않으므로, 배터리에서 높은 부하 중
  전압 강하는 리눅스에서 살펴볼 거리다(5절).
- (2) s2idle 중에는 CPU가 PC10에 있으므로 PL은 의미가 없다.
- (3)이 위험이다. 오래 가는 부하에서는 표면 온도 제어가 패키지 PL1보다 먼저 걸린다(VTS1 47–48 °C에서 21.6–25.5 W).
  리눅스에서 PL1을 28–35 W로 고정해 두면 VTS1이 설정점을 지나 계속 올라 표면이 윈도우보다 뜨거워진다(보호 없이 리눅스에서
  측정: `performance`에서 29.9 W로 꾸준한 10분 부하 중 `temp9`가 51 °C까지 오른다. 시험 PWR-9). 도우미의 표면 온도 보호가
  이를 위한 것이다. `balanced-performance`에서는 47 °C에 PL1을 23 W로, `performance`에서는 48 °C에 25.5 W로 낮추고(2절의
  측정값), 그 뒤 비례-적분 제어로 조절한다. PL2는 건드리지 않는다. 다른 프로필은 설정점을 측정할 때까지 보호가 없다.
  주기는 1초면 충분하다.

### 4.3 예: `platform_profile` 대응

| `platform_profile` | 윈도우 대응 | TMP | 팬 프로필 | PL1 / PL2 / tau | EPP(0–255) AC / 배터리 |
|---|---|---|---|---|---|
| `low-power` | 배터리 절약 모드(슬라이더 7) | 2 | 1 | 쓰지 않음(배터리 절약 모드는 측정하지 않음) | 184(72 %, 효율 모드의 배터리 값) |
| `balanced` | 균형(슬라이더 1/2) | 1 | 2 | AC 28 / 35 W / 28 s, 배터리 13 / 35 W / 8 s | 153(60 %) / 191(75 %) |
| `balanced-performance` | 더 나은 성능(3/4, 윈도우 AC 기본) | 3 | 3 | AC 28 / 45 W / 28 s, 배터리 28 / 35 W / 28 s | 115(45 %) / 153(60 %) |
| `performance` | 최고 성능(5/6) | 4 | 4 | AC 35 / 60 W / 28 s, 배터리 30 / 45 W / 28 s | 64(25 %) / 84(33 %) |

- PL1/PL2/tau는 3절과 3.2절의 전력 추적기 값이고, EPP는 1.5의 오버레이별 값이다.
- `balanced-performance`는 윈도우 AC 기본이므로 노출하는 것이 맞다. 데스크톱(`power-profiles-daemon`)은 세 단계만 쓰므로,
  `balanced-performance`를 AC 기본 프로필로 만드는 것은 데몬이나 udev 규칙이 따로 설정해야 한다.
- "최대 성능"은 `performance` + 표면 온도 보호다. MSR만 쓸 수 있다면 MMIO 값(펌웨어 기본값)이 상한이다.
- 도우미는 이 표를 그대로 쓴다. `low-power`에서는 EPP만 쓰고, PL1/PL2/tau는 그 전에 적용되던 값을 유지한다(최대 펌웨어의
  35 / 60 W).

## 5. 남은 질문과 리눅스에서 측정할 것

| 질문 | 리눅스에서 할 일 |
|---|---|
| 프로세서 열 PCI 장치가 보이는가 | `lspci -nn -s 00:04.0`. `ls /sys/class/powercap/`에 `intel-rapl-mmio:0`이 있는지. 측정: `intel-rapl-mmio`는 없고 `intel-rapl:0`만 있다. `lspci`는 돌리지 않았다 |
| 실제 MCHBAR PL 값(콜드 부트, 윈도우에서 재부팅한 직후) | `setpci -s 00:00.0 48.l`로 MCHBAR 베이스를 확인하고(0xFEDC0000 예상), 이어서 `busybox devmem 0xfedc59a0 64`(`iomem=relaxed`가 필요할 수 있다) 또는 `intel-rapl-mmio:0/constraint_*` |
| MSR 쪽 값 | `turbostat --quiet --show PkgWatt,PkgTmp,Bzy_MHz --interval 1`. `rdmsr -a 0x610 0x601 0x65c 0x615 0x64f`. `grep . /sys/class/powercap/intel-rapl:*/constraint_*`. 측정(유휴, 도우미가 쓰기 전): 패키지 PL1 35 W / 27.98 s, PL2 60 W, 피크 121 W로 윈도우의 MSR 0x610 값과 같다 |
| PL1 변경이 먹히는가(MSR만) | `stress-ng --cpu 12 -t 120` 중 `constraint_0_power_limit_uw`를 20000000 / 35000000 사이로 바꾸며 PkgWatt를 본다. 측정하지 않음 |
| 남는 팬 rpm은 무엇인가 | 패치 0013이 있으면 윈도우 부하 뒤 아무것도 남지 않는다(측정, SAM-4, 1.4절). 남은 일: 패치 없는 커널에서 같은 왕복 |
| 팬 rpm 요청은 하한인가 목표인가 | CID 0x0b로 측정(1.4절): 하한도 상한도 아니고, SAM 자신의 목표가 0일 때만 따른다. CID 0x0c는 효과 없음 |
| SAM TMP 프로필의 효과 | 같은 PL과 EPP에서 `platform_profile`만 바꿀 때의 팬 rpm과 온도 차이 |
| 리눅스의 어느 `surface_thermal` 채널이 VTS1인가 | 구조상 `temp9`다(ACPI `TZ09` `_UID` 9, 윈도우 `I_VTS_SAM_9`, 드라이버는 채널 n을 인스턴스 n에 대응시킨다). 레이블이 `I_RTS1–8` 다음에 `I_RTS1–3`이라 이름으로는 고를 수 없다. 같은 순간의 온도를 윈도우 `\_SB.TZ09`와 비교하는 일은 남아 있다 |
| EPP 적용 | `cat /sys/devices/system/cpu/cpufreq/policy*/energy_performance_preference`, `rdmsr -a 0x774`. 도우미로 측정: 프로필을 바꾸면 표의 값(64, 153 등)이 읽힌다 |
| 배터리에서의 윈도우 값 | 윈도우에서 충전기를 뽑고 `perf-modes.ps1`을 다시 돌린다(`battery-<mode>.md`) |
| PL4와 PSys 없이 배터리에서 높은 부하가 괜찮은가 | 배터리에서 `performance` + `stress-ng`: `upower -d`의 전압, `dmesg`의 PROCHOT, 전원이 끊기는지 |

윈도우에서 더 볼 것: MCHBAR 값을 직접 읽는 방법(HVCI 아래에서 서명된 읽기 도구), 균형의 슬라이더별 클럭 제한이 어떻게
적용되는지, 어떤 SAM FAN 명령이 rpm 요청을 나르는지(SSH 트레이스).
