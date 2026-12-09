<!-- source-blob: 64ec90ea25f6 -->
# 디스플레이·그래픽·전원 관리: 윈도우 기준 대비 리눅스의 차이

요약하면: 패치 0014로 패널은 커널 매개변수 없이 윈도우처럼 PSR1로 돌고, 7.3.4에서는 `pci=hpiosize=0`이 필요 없으며,
덮개, s2idle, 60↔120 Hz 전환이 동작한다. 남은 차이: 주사율 전환은 매번 전체
모드셋이고(약 1.1 s 어두움), DPST가 없으며, s2idle은 S0i2.0까지만 간다(윈도우는 대기 시간의 97–99 %를 가장
깊은 상태에서 보낸다). 배터리 대기 전력은 약 190 mW로 윈도우의 52–102 mW보다 많고, 실내 조명에서는 가장 낮은 두
백라이트 단계에서 화면이 어둡다.

이 문서는 윈도우 11(같은 기기, 모든 하드웨어 연결)에서 찾은 값을 기준으로 삼아 리눅스
(v7.3.4 + linux-surface 7.3 패치)가 놓치거나 다르게 하는 것을 적는다. 리눅스 쪽 근거는 iwlwifi를 포함한 v7.3.4 소스
트리의 `file:line`으로 적는다. 확신도는 **확인됨**(코드나 데이터로 확인)과 **추정**(근거는 있으나 기기의 리눅스에서
재현하거나 측정하지 않음)으로 나눈다.

리눅스 7.3.4에서의 측정은 3장의 "리눅스에서 확인" 칸과 4장에 있다. 따로 적지 않으면
AC에서 커널 명령줄 `i915.enable_psr=1 pci=hpiosize=0`으로 쟀다. 두 매개변수 없이 부팅한 값은 그렇다고
표시했다. 측정 동안 계속 갱신되는 터미널이 화면에 떠 있었고 같은 기기에서 다른 측정이 돌고 있었으므로,
PSR과 패키지 C-state 수치는 유휴 정지 화면의 값이 아니다.

표기: ACPI 객체는 테이블과 경로로 부른다. 테이블을 적지 않으면 DSDT에 있는 것이고, SSDT는 OEM
테이블 ID로 부른다. 테이블은 이 저장소에 없다: 자기 기기에서
[`tools/windows/dump-acpi.ps1`](../../../tools/windows/dump-acpi.ps1)로 덤프해 디컴파일하거나, <https://github.com/linux-surface/acpidumps>(디렉터리
`surface_pro_9_intel`)를 본다. `#N`은 linux-surface/linux-surface의 이슈다. 파일 이름으로 부르는 패치(`0011-surface-shutdown.patch`)는
linux-surface의 `patches/7.3`에 있는 것이고, "패치 0014"는 `kernel/patches`에 있는 이 저장소의 패치다. 시험 ID(`DSP-n`, `PWR-n`,
`NET-n`, `SAM-n`)는 [test-plan.md](../../test-plan.ko.md)와 [test-results.md](../../test-results.ko.md)를 가리킨다.

## 1. 윈도우 기준값

### 1.1 패널과 EDID

EDID는 확장 블록을 포함해 256 B다(sha256 `0555ee35…f168`). 파일은 이 저장소에 없다. 윈도우에서는
레지스트리 값 `Enum\DISPLAY\LGD0719\...\Device Parameters\EDID`이고, 리눅스에서는 `/sys/class/drm/card*-eDP-1/edid`이다.

| 항목 | 값 |
|---|---|
| 제조사/제품 | `LGD` `0x0719`, 2021년. 문자열 `LGD_MP2.3_`, `LP129WT252166` |
| 시리얼 필드(0x0C–0x0F) | **TCON 펌웨어 버전 161.33.3.35**(`Surface TCON` 장치의 리비전)와 같다. 기기별 값이 아니다 |
| 입력 | EDID 1.4, 디지털, DisplayPort, **8 bpc**, 27×18 cm, features `0x03`(continuous frequency 켜짐) |
| 블록 0 DTD(선호) | 2880×1920 **60.00 Hz**, 355.50 MHz, htotal 3000, vtotal 1975 |
| 범위 디스크립터 | `range limits only`(플래그 `0x01`), **수직 30–120 Hz**, 수평 240–240 kHz, 최대 720 MHz |
| 확장 블록 1 | **DisplayID 1.3**, Type I 상세 타이밍 하나: 2880×1920 **120.00 Hz**, 715.20 MHz, htotal 2980, vtotal 2000(hfp 8, hs 32, vfp 66, vs 8) |

60 Hz와 120 Hz 타이밍은 htotal과 vtotal이 다르다(3000/1975 대 2980/2000). 픽셀 클럭만 다른
짝이 아니다.

### 1.2 인텔 그래픽 드라이버 설정(윈도우 레지스트리)

장치: `PCI\VEN_8086&DEV_46A8&SUBSYS_00631414`, 드라이버 32.0.101.7085.
값은 실행 중인 시스템의 `HKLM\SYSTEM\CurrentControlSet\Control\Class\{4d36e968-…}\0000`에서 읽었다.
해석은 키 이름이 말하는 대로이고, 비트 필드의 의미는 모른다.

| 키 | 값 | 해석 |
|---|---|---|
| `PSR2Disable` | **1** | PSR2 끔 |
| `PsrDisableInAc` | **1** | AC 전원에서 PSR 끔 |
| `FeatureTestControl` | **`0x9200`** | 비트 필드, 의미 모름 |
| `DisplayPcFeatureControl` | `0x11C0000` | 비트 필드, 의미 모름 |
| `Psr2DrrsEnable` | 1 | PSR2가 꺼져 있는 동안은 의미 없음 |
| `AdaptiveVsyncEnable` | 1 | 적응형 동기(VRR) 허용 |
| `DpstEpsmWeight`, `PowerDpstAggressivenessLevel` | 100, 6 | DPST(내용 기반 백라이트 감소) 설정 |
| `eDPFecDisable`, `NoFastLinkTrainingForeDP` | 1, 1 | eDP FEC 끔, 빠른 링크 훈련 안 함 |
| `MonitorFlickerProfile_800050_<EDID bytes 8–17>_60` | `30000, 60000, 16666, 16666` | 이 패널의 60 Hz 모드용 깜빡임 프로필(키에 EDID 앞부분이 들어 있다). 30.000–60.000 Hz 범위로 읽힌다(단위는 추정) |

현재 모드는 2880×1920 60 Hz다(최대 120 Hz; `docs/reference/display.txt`). 밝기: WMI `WmiMonitorBrightness`는
101단계(0–100)이고 현재 52다. ACPI `\_SB.PC00.GFX0.DD1F._BCL`은 `\PBCL`(1–100, 기본값 50/50)을 돌려주고, `_BCM`은
OpRegion ASLE(`BCLP`, `ASLC=2`)로 넘긴다(`_BCL`과 `_BCM`은 SSDT `IGFXSSDT`에, `\PBCL`은 DSDT에 있다).

### 1.3 VBT

값은 실행 중인 시스템이 쓰는 VBT의 것으로, Surface UEFI 24.103.143에서 리눅스의 `/sys/kernel/debug/dri/*/i915_vbt`로 읽고
`intel_vbt_decode`로 해독했다. VBT는 이 저장소에 없다. 자기 크기 필드(8701 B; debugfs는 8704 B로 채운다)로
자르면 sha256은 `eb0062ebc10b52f6b9066a5cf598be23996077b51c32f7d8ed480317d9c51388`이다
([firmware-hashes.tsv](../../reference/firmware-hashes.tsv) `vbt/running.bin`).

`$VBT ALDERLAKE-P`, BDB 249이고 체크섬이 맞다. 기기별 값은 없다. 블록 41(LFP 데이터 포인터)은 없다(리눅스는 `generate_lfp_data_ptrs()`로 만든다, `intel_bios.c:367`).
주요 값(`panel_type` = 2 기준):

| 블록 | 값 |
|---|---|
| 40 LFP options | `panel_type` 2, `panel_type2` 3, DRRS 모드 비트 = 2(**seamless**) |
| 42/58 LFP timings | 일반적인 인텔 참고값(panel 2 = 1024×768 60 Hz). 실제 패널 타이밍은 EDID에서 온다 |
| 44 LFP power | dpst 1(aggressiveness 6), **psr 1**, drrs 1, dmrrs 1, adb 1, lace 지원·켜짐, **vrr_feature_enabled 1**, hobl 0, ALS 켜짐(0/10/80/300/1000 lux → 70/73/85/100/150%) |
| 9 PSR | full_link 0, aux wake 0, idle_frames 0, TP1과 TP2/3 wake-up 선택 2(**2500 µs**), PSR2 TP2/3 선택 2(2500 µs) |
| 27 eDP | PPS t1_t3 200 ms, t8 1 ms, t9 200 ms, t10 50 ms, t11_t12 500 ms. color_depth 18 bpp(EDID의 8 bpc가 우선한다), fast link 매개변수 0 |
| 43 backlight | **PWM**(type 2), 제어 방식 2 = **display DDI PWM**(DPCD AUX 아님), 200 Hz, active high, 밝기 정밀도 16비트, 최소 50/65535 |
| 2 child devices | 포트 A(DPA) eDP 4레인, 포트 B(DPB, Surface Connect DP로 추정), DPH와 DPI(Type-C/TBT 표시) |

### 1.4 전원 상태와 Modern Standby 기준

- FADT: `Low Power S0 Idle` = 1, PM profile = Tablet, 리셋 레지스터 I/O `0xCF9` 값 6, PM1a event `0x1800`, PM1a control
  `0x1804`, GPE0 블록 `0x1860`(길이 0x20)(FADT 필드).
- `powercfg /a`: S0 Low Power Idle (Network Connected), Hibernate, Fast Startup. S1–S3 없음.
- LPIT 항목 2개: PKG C10(MSR `0x632`, FFH)과 SLP_S0 체류 카운터(MMIO `0xFE00193C`, 0x2005 = 8197 Hz ≈
  122 µs 단위)(LPIT 항목).
- LPS0 장치 `\_SB.PEPD`(`INT33A1`): 인텔 `_DSM` 함수 0–6(마스크 `0x7F`), Microsoft `_DSM` 함수 0–9(마스크 `0x3FF`).
  Microsoft 함수 2 이상은 `Notify(\_SB.SAPD, 0xC0 + function number)`만 한다(`\_SB.PEPD._DSM`). `SAPD`는 `MSHW0299`
  (SSDT `SSDTSURF`에 정의)이고, 윈도우에서는 `SurfaceAcpiPlatformExtensionDriver.sys`가 여기에 붙는다. 그 역할은 **Modern Standby
  진입/종료 알림을 SSH로 SAM(EC)에 전달하고 PEP 장치로서 팬을 관리하는 것**으로 본다(장치와 드라이버
  이름에서 추정; 정확한 SAM 명령은 미확인).
- **sleepstudy 기준**(배터리, 연결 끊긴 Modern Standby, `tools/windows/collect-power.ps1`로 수집):

| 세션 | 길이 | SW DRIPS | HW DRIPS | 소모 | 평균 | 종료 이유 |
|---|---|---|---|---|---|---|
| 1 | 36.89 h | 100.0% | **99.9%** | 1950 mWh | **52 mW** | 덮개 |
| 2 | 4.58 h | 99.9% | 99.8% | 470 mWh | 102 mW | 덮개 |
| 3 | 0.46 h | 98.6% | 98.6% | 350 mWh | 762 mW | 대기 배터리 예산 초과 |
| 4 | 0.25 h | 97.9% | 97.8% | 80 mWh | 319 mW | 대기 배터리 예산 초과 |

  종료 지연은 약 285 ms다. 설정: 대기에서 최대 절전으로 넘어가는 배터리 예산 5%, 최대 절전 켜짐. 대기를 막는 상위 항목은
  Serial IO UART(`UA00`, SAM 링크), Surface Serial Hub, NVMe이고 모두 0%대다.

### 1.5 열과 CPU 전력

윈도우에는 인텔 DTT/DPTF 장치(`INTC1041`/`INT3400` 류)가 **없다**. 열 정책은 `MSHW0187`(Surface Thermal Policy),
`MSHW0188` 장치 11개(Thermal Zone Sensor, `_TMP`나 트립 포인트 없음; SSDT `SSDTSURF`의 `\_SB.TZ01`–`TZ0B`), SMF 클라이언트
(`SurfaceSmfAlderlakeClient` = `SurfaceIhvCpuSmfClient.sys`, `SurfaceSmfThermalClient`, `SurfaceSmfFanClient`)가 맡는다. CPU SSDT에는
`_CPC`가 없다(HWP를 쓴다). 실제 PL1/PL2 값은 윈도우에서 커널 드라이버 없이는 읽을 수 없어 알아내지 못했다.

### 1.6 조도 센서

ALS는 SAM 뒤의 `HID Sensor Collection V2`(`HID\VID_045E&PID_005D`)에 있고 동작한다(WinRT `LightSensor` 읽기 47 lux,
최소 보고 간격 750 ms). 자동 밝기(전원 설정 `ADAPTBRIGHT`, "Enable adaptive brightness")는 AC와
배터리 모두 켜져 있다. 전원 설정 "Adaptive display"(`VIDEOADAPT`)는 꺼져 있다. 이것은 디스플레이 끄기 시간 제한을 늘릴 뿐이고
조도 센서와는 관계가 없다.

### 1.7 Wi-Fi AX211 / BT SAR

- ACPI `\_SB.PC00.CNVW`에는 `SPLC`, `WRDD`, `ECKV`, `PPAG`(rev 1), `WTAS`(rev 1), `WAIS`, `GPC`, `GLAI`, `_DSM`(인텔 GUID
  `7266172c…` 함수 0–4, `f21202bf…` 함수 0–12)이 있다. **`WRDS`, `EWRD`, `WGDS`(정적 SAR와 지역
  테이블)는 없다.** BT용 `BRDS`도 없다. 대부분의 값은 NVS 변수라 윈도우에서 읽을 수 없었다.
- iwlwifi가 보는 UEFI 변수(GUID `92daaf2f…`, `e65d8884…`) 가운데 **`UefiCnvWlanPPAG`만 있다**(27 B, rev 1, mode 3).
  WRDS/EWRD/WGDS/SGOM/WTAS 변수는 없다.
- 윈도우는 별도의 `Surface Radio Monitor`(`SurfaceSarManager.dll`, UMDF)를 돌린다. 정적 SAR 테이블이 없으므로 이
  구성요소가 자세와 근접에 따른 동적 SAR를 인텔 드라이버에 넣는 것으로 추정한다.
- Wi-Fi 드라이버 23.160.0.4(`netwtw6e.inf`). 레지스트리에 SAR 관련 값은 없다.

### 1.8 TCSS/USB4

- 윈도우는 **Microsoft 소프트웨어 연결 관리자**(`USB4(TM) Host Router (Microsoft)`, `PCI\USB4_MS_CM`, NHI `8086:466D`)를 쓴다.
- **I/O 포트 할당**(`Win32_PnPAllocatedResource`): GPU의 `0x2000-0x203F`와 루트 브리지 창뿐이다. TBT 루트
  포트 `8086:461F`와 `462F`에는 **I/O 창이 없다**.
- 루트 브리지 I/O 창은 `0x0000-0x0CF7`과 `0x0D00-0xFFFF`다. PMBS(`0x1800`)에서 256 B를 덮는 `PNP0C02` 장치 `\_SB.PRRE`(UID `PCHRESV`)는
  `_STA = 0x08`(존재하지 않음)이다.
- TBT 루트 포트 `TRP0`–`TRP3`에는 `_DSD` 속성 `HotPlugSupportInD3`이 있다(SSDT `TCSSSSDT`). DMAR 플래그 `0x05`
  (인터럽트 리매핑 + **DMA protection platform opt-in**), IGD 전용 DMAR 유닛과 RMRR(`0x44000000`).

## 2. 리눅스의 상태

| 영역 | 리눅스 동작 | 근거 |
|---|---|---|
| EDID 120 Hz 모드 | DisplayID Type I 타이밍이 모드로 추가된다 | `drm_edid.c:6957` |
| VRR 범위 | 30–120 Hz는 EDID 1.4, continuous frequency, `range limits only`가 모두 있을 때만 쓴다. 이 패널은 셋 다 충족한다 | `drm_edid.c:6543-6601` |
| eDP VRR | VBT `vrr_feature_enabled`(BDB ≥ 233)를 확인한 뒤 DPCD `MSA_TIMING_PAR_IGNORED`가 필요하다 | `intel_bios.c:1423`, `intel_vrr.c:37-75` |
| 고정 모드 | 선호 모드(60 Hz)에 같은 해상도의 대체 모드(120 Hz)를 더한다 | `intel_panel.c:154-162,342-360` |
| DRRS | VBT는 seamless라고 하지만 픽셀 클럭만 다른 짝이 필요하다. 60/120 타이밍이 다르므로 `DRRS_TYPE_NONE` | `intel_bios.c:835-856`, `intel_panel.c:144-151,220-234,535-537` |
| PSR | eDP에서는 VBT `psr`(블록 44)를 따른다. 싱크가 PSR2를 지원하면 PSR2(selective update)까지 켠다. PSR2만 끄는 기기 quirk가 있다 | `intel_bios.c:1400`, `intel_psr.c:225-238,683`, `intel_quirks.c:97-100,264` |
| `enable_psr` | -1 기본, 0 끔, 1 PSR1까지, 2 PSR2까지 | `intel_display_params.c:118-121` |
| AC/DC별 PSR | 구분 없음 | `intel_psr.c`에 전원 원천에 따른 분기 없음 |
| Panel Replay | eDP는 AUX-less ALPM과 early transport가 필요하다 | `intel_psr.c:590-628` |
| PSR wake-up 시간 | VBT 선택값 2 → 2500 µs | `intel_bios.c:1576-1667` |
| 백라이트 | VBT type 2 → `INTEL_BACKLIGHT_DISPLAY_DDI`(PWM). DPCD AUX 백라이트는 VBT type 5일 때만. 최소: 16비트 정밀도에서 `50/255` = 0 | `intel_bios.c:1036-1111`, `intel_backlight.c:1206-1230` |
| eDP bpp | EDID에 bpc(8)가 있으면 VBT의 18 bpp 제한을 적용하지 않는다 | `intel_dp.c:1666-1675` |
| DPST/LACE | **구현 없음**(`intel_vbt_defs.h`에 정의만 있다) | `grep -w dpst` 결과 |
| 기기 quirk | `46a8:1414:0063`이나 `LGD 0x0719`에 대한 i915/EDID quirk 없음 | `intel_quirks.c`, `drm_edid.c` |
| s2idle | FADT LPS0 플래그 때문에 기본이 s2idle이다. 인텔과 Microsoft `_DSM`을 모두 쓴다(화면 끔/켬 3·4, 진입/종료 5·6, MS 7·8) | `acpi/x86/s2idle.c:41-51,441-500` |
| LPIT | 카운터 주파수 필드를 그대로 쓴다 | `acpi/acpi_lpit.c:107` |
| `MSHW0299`(SAPD) | **붙는 드라이버가 없다**. LPS0 `_DSM`이 보내는 Notify는 처리되지 않는다 | `grep MSHW0299`이 아무것도 찾지 못함 |
| 팬 대기 상태 | linux-surface는 절전 진입 때 SAM 팬을 대기로 바꾼다(`platform_profile: add fan power state`) | `patches/7.3/0007-surface-sam.patch:255` |
| SAM 장치 | SP9 그룹: 성능 프로필 + 팬, 온도 센서, 팬 속도, 태블릿 스위치, SAM HID 센서 | `surface_aggregator_registry.c:373-389` |
| 덮개 깨우기 | `LID0`에 `_PRW`가 없다. linux-surface `surface_gpe`가 GPE `0x52`를 깨우기 원천으로 설정한다(업스트림 아님) | DSDT `\_SB.LID0`, linux-surface `patches/7.3/0012-surface-gpe.patch` |
| 종료 | linux-surface는 TBT(`461e/461f/462f/466d`)와 GPU(`46a8`)의 PCI shutdown 콜백을 건너뛴다. 이유: 그러지 않으면 뒤따르는 EFI ResetSystem(shutdown)이 되돌아온다 | `patches/7.3/0011-surface-shutdown.patch:6-14,78-82` |
| 핫플러그 I/O | 핫플러그 브리지마다 I/O 256 B를 예약한다(브리지 창은 4 KiB로 정렬된다). `pci=hpiosize=`로 바꾼다 | `pci/pci.c:107-111,6870` |
| ACPI PM I/O 예약 | FADT 레지스터는 `fs_initcall_sync`에서 예약된다 | `acpi/osl.c:115-147` |
| TBT 루트 포트 D3 | `HotPlugSupportInD3`을 따른다 | `pci/pci-acpi.c:1048-1053` |
| USB4 | `_OSC`에서 네이티브 USB4 지원을 알린다 | `acpi/bus.c:494-516` |
| iwlwifi SAR | ACPI에서 `WRDS`/`EWRD`/`WGDS`/`PPAG`/`WTAS`/`SPLC`/`WRDD`/`ECKV`/`GLAI`/`WBEM`/`DSBR`을, UEFI 변수에서 같은 이름을 읽는다. Microsoft는 PPAG와 TAS의 DMI 허용 목록에 있다 | iwlwifi `fw/acpi.h:15-26`, `fw/uefi.h:10-28`, `fw/regulatory.c:46-60,123-147` |

## 3. 차이

마지막 칸에서 "측정" 앞의 글은 확인 방법이고, 뒤의 글은 이 기기에서의 결과다.

| # | 차이 | 근거 | 영향 | 채우는 방법 | 확신도 | 리눅스에서 확인 |
|---|---|---|---|---|---|---|
| 1 | **PSR2**: 윈도우는 이 SUBSYS에서 PSR2를 끈다. 리눅스는 VBT `psr=1`이고 패널이 알리면 PSR2까지 켠다 | 레지스트리 `PSR2Disable=1`(1.2), `intel_psr.c:683` | 위키와 #862의 깜빡임. 위키의 우회(`enable_psr=0`)는 PSR1 절전까지 버린다. 리눅스는 PSR1을 고르면 FBC를 잃는다(측정: `FBC disabled: PSR1 enabled (Wa_14016291713)`, 디스플레이 버전 12–13). 윈도우는 FBC를 켜 둔다(1.2). 전력 영향의 크기는 측정하지 않았다 | 첫 단계: `i915.enable_psr=1`(윈도우처럼 PSR1만). 업스트림 수정: `intel_quirks.c` 표에 `{ 0x46a8, 0x1414, 0x0063, quirk_disable_psr2 }`(패치 0014). 패치도 taint도 없이: 부팅 뒤 debugfs `i915_edp_psr_debug`에 `I915_PSR_DEBUG_FORCE_PSR1`(3)을 쓴다(플랫폼 구성요소 `psr`, NixOS `display.psr1`). 아래 "taint 없는 PSR1"을 본다 | 윈도우 설정 확인됨. PSR2가 깜빡임의 원인이라는 것은 추정 | `/sys/kernel/debug/dri/*/i915_edp_psr_status`(모드, PSR2 여부, 싱크의 PSR2 지원 여부). 기본값, `enable_psr=1`, `=0`에서 깜빡임을 재현한다. 측정(패치 0014 + `i915.enable_psr=1`): `applying disable PSR2 quirk`, `PSR mode: PSR1 enabled`, 싱크는 PSR2 가능(`PSR = yes [0x03]`). 10 Hz 600 샘플 중 16 %에서 SRDENT, 싱크 오류 0. 이 매개변수는 unsafe i915 옵션이라 그것을 쓰는 부팅마다 커널에 taint가 붙는다(`Setting dangerous option enable_psr - tainting kernel`, taint 플래그 64). 매개변수 없이 부팅(패치 0014의 quirk만, 측정): 여전히 `PSR mode: PSR1 enabled`, `tainted` 0, 화면이 갱신되는 동안 10 Hz 300 샘플에서 IDLE 295, SRDENT 3, 그리고 60 s 유휴에서 PkgWatt 1.6, Pkg%pc8 24–28, pc10 0.0. 이 커널에서는 매개변수가 필요 없다. 그 상태로 기기를 쓰는 동안 깜빡임은 눈에 띄지 않았다(관찰; 10분 정지 화면, 타이핑과 스크롤을 AC와 배터리에서 따로 한 시험은 아니다). 데스크톱의 VRR을 켜면 i915는 60과 120 Hz 모두에서 PSR을 꺼 둔다(`PSR mode: disabled`, 측정). VRR을 끄면 두 주사율 모두에서 PSR1이 켜지고 정지 화면에서 패널이 자체 갱신한다(60 Hz에서 90 샘플 중 87 %에서 SRDENT; 평소 사용 중에는 120 Hz와 60 Hz에서 샘플의 42 %와 33 %). 배터리에서 PSR1로 120 Hz와 60 Hz에서 각각 5분씩 타이핑, 스크롤, 정지 화면을 했을 때 깜빡임이 없었고(관찰, DSP-1), 커널 로그의 i915나 PSR 줄은 0이었다. **남은 일, 화면 켜진 유휴 전력:** 백그라운드에 애플리케이션이 돌고 있으면 정지 화면에서도 패키지가 3.2–3.8 W, Pkg%pc8 1–5 %, pc10 0–0.45 %에 머물고, 같은 조건의 두 회차가 배터리 전력에서 1.6 W 차이가 났다. 이것이 PSR의 이득을 가리며, 60 대 120 Hz 차이는 이 측정으로 가려지지 않는다. 다음 단계: 백그라운드 애플리케이션을 닫고 잰다. `=0` 부팅은 미확인(DSP-1) |
| 2 | **AC에서 PSR 끔**: 윈도우는 AC에서 PSR을 끈다. 리눅스는 전원 원천을 보지 않는다 | `PsrDisableInAc=1` | AC에서만 나는 깜빡임이 있다면 리눅스에서만 보인다. AC라서 전력 영향은 작다 | 필요하면 AC가 연결될 때 `i915_edp_psr_debug`에 끄기 값을 쓰는 udev 규칙(디버그 인터페이스) | 설정 확인됨, 필요성 추정 | 차이 1 이후 AC와 배터리에서 깜빡임을 지켜본다. 측정: AC에서 DPCD `0x170`=`05`(윈도우의 AC에서는 `00`으로 읽힌다). 리눅스는 AC에서도 PSR을 켠다는 뜻이다. 깜빡임은 미확인. 기기 도우미가 전원 원천별 분기를 적용할 수 있다(`sp9-ctl psr off psr1`; AC 쪽은 동작, 배터리 쪽은 미확인, [helper-reference.md](../../helper-reference.ko.md)) |
| 3 | **끊김 없는 60↔120 Hz 전환**: 윈도우에는 VBT seamless DRRS와 적응형 동기(`AdaptiveVsyncEnable=1`, 패널 깜빡임 프로필 30–60 Hz)가 있다. 리눅스에서는 60/120 타이밍이 달라 DRRS가 꺼지고 60↔120 전환이 전체 모드셋이다 | EDID(1.1), `intel_panel.c:144-151,220-234` | 120 Hz 고정이면 전력이 더 들고, 전환 때 화면이 깜박인다(모드셋) | VRR을 쓴다: 컴포지터에서 eDP VRR을 켜고 120 Hz 모드로 두면 vblank를 늘려 30–120 Hz 안에서 주사율을 낮춘다(DRRS의 대체). 다른 방법은 60 Hz 타이밍을 120 Hz의 htotal/vtotal에 클럭이 절반인 타이밍으로 바꾸는 EDID 오버라이드로, DRRS를 되살리겠지만 패널이 받아들이는지는 미확인 | 타이밍 차이와 DRRS 꺼짐 확인됨. 윈도우가 VRR로 전환한다는 것은 추정 | `i915_drrs_status`, 커넥터 속성 `vrr_capable`(`drm_info`/`modetest`), DPCD `0x007` bit 6(MSA 무시), debugfs `eDP-1/vrr_range`(범위 줄은 drm 디버그 메시지라 기본 커널 로그에 없다). 측정: 두 모드 2880×1920@60(선호, 활성)과 @120이 모두 노출되고, `vrr_capable`=1, `vrr_range` 30–120, DPCD `0x007`=`0xc0`(bit 6), `0x107`=`0x80`(60 Hz에서도 켜짐, 윈도우와 같음), CRTC `VRR_ENABLED`=0, DRRS enabled no. 전환(DSP-2, 측정): VRR을 켠 상태에서 10/10 전환이 적용됐다. 링크 속도가 바뀌므로(60 Hz에서 HBR, 120 Hz에서 HBR2) 각 전환은 전체 모드셋이고, 전환마다 화면이 1.03–1.14 s 어둡다. 120 Hz, `VRR_ENABLED`=1로 16번 부팅하는 동안 커널 로그에 pipe underrun, flip timeout, CRC 줄이 없다 |
| 4 | **DPST**: 윈도우는 DPST를 쓴다(aggressiveness 6). 리눅스에는 DPST가 없다 | 레지스트리 `PowerDpstAggressivenessLevel=6`, VBT 블록 44, i915에 구현 없음 | 배터리에서 백라이트 전력이 윈도우보다 많다(크기 측정 안 함). 화질 충실도로는 오히려 리눅스 쪽이 더 충실하다 | 커널 쪽 수단은 없다. 비교 측정에서 이 차이를 감안한다 | 확인됨(있고 없음). 전력 차이의 크기는 추정 | 같은 밝기, 같은 화면 내용으로 윈도우와 리눅스의 배터리 방전 속도를 비교한다 |
| 5 | **SAPD(MSHW0299) 알림**: 윈도우는 LPS0 `_DSM`의 화면 끔/켬과 대기 진입/종료 Notify를 받아 SAM에 전달하고 PEP로 팬을 관리한다. 리눅스에는 그것을 받는 드라이버가 없다 | 1.4, `grep MSHW0299` | 대기 중 팬 동작(#1445)은 linux-surface 팬 대기 패치가 일부 다룬다. SAM이 받아야 할 다른 상태(화면 끔 등)는 전달되지 않는다. 대기 전력 차이가 있을 수 있다 | `MSHW0299`에 붙어 `0xC2-0xC9` Notify를 받는 작은 드라이버. 보낼 SAM 명령은 윈도우에서 SSH 트래픽을 캡처해 알아내야 한다 | 알림 경로 확인됨, 영향 추정 | `acpi.debug_layer`로 SAPD Notify가 일어나는지 확인한다. s2idle 전후의 SAM 팬 상태와 대기 전력을 잰다 |
| 6 | **S0ix 체류율**: 윈도우 HW DRIPS 99.9%, 평균 52 mW(36.9 h). 리눅스 위키는 화면을 끈 상태의 런타임 PC10을 0.01%로 보고한다 | 1.4, 위키 Surface-Pro-9 "S0ix" | 대기 배터리 수명이 크게 다를 수 있다 | 원인을 가린다: `intel_pmc_core` substates/LTR(`ltr_show`, `ltr_ignore`), NVMe APST, `ithc`, IPU6(카메라를 쓰지 않을 때 D3), TCSS(TBT 장치가 없을 때 D3cold), CNVi. 차이 5와 함께 본다 | 윈도우 값 확인됨, 리눅스 원인 추정 | `cat /sys/kernel/debug/pmc_core/{slp_s0_residency_usec,substate_residencies,ltr_show}`, `/sys/devices/system/cpu/cpuidle/low_power_idle_{cpu,system}_residency_us`, `turbostat`, s0ix-selftest-tool. 측정(기준선, 화면 켠 채 60초 유휴, 다른 부하 있음): Pkg%pc2 26.7, pc6 13.5, pc8 0.12, pc10 0.00. `pmc_core/substate_requirements`는 0바이트라 그 진단 수단은 쓸 수 없다. `ltr_show`를 읽으면 `Invalid LTR scale factor 7`이 기록된다(일부 IP의 ns 변환은 믿을 수 없다). s2idle(AC, RTC로 깨움, PWR-1): 10/10 진입과 복귀, 회당 30.8–31.2 s 중 `slp_s0` 27.86–28.35 s, 충족되지 않은 LPI 제약 0. 체류는 S0i2.0에만 쌓이고 S0i3.0은 0이다. 회마다 `intel_ipu6.psys.40: Failed to get runtime PM` 경고 하나. 절전 밖에서 화면 끔(PWR-5, 측정): 패키지가 20.1 %의 시간 동안 PC10에 있고 PkgWatt가 1.42에서 0.94 W로 떨어진다. 배터리에서 1시간 대기 전력(PWR-4, 측정): `rtcwake -m mem -s 3600`, 화면 끔, 블루투스 마우스를 연결해 둔 채; `energy_now` 30.29 → 30.10 Wh, 평균 약 190 mW로, 윈도우의 52–102 mW와 대비된다. `slp_s0_residency_usec`는 잠든 시간의 99.86 %만큼 늘었다(윈도우 HW DRIPS 99.8–99.9 %). **남은 일:** 체류율이 같으므로 늘어난 전력은 진입 실패가 아니라 S0ix 안에서 전원이 유지되는 장치에서 온다(추정). 가를 후보: Wi-Fi(WoWLAN, 전원 상태), 살아 있는 블루투스 링크(BLE 마우스가 연결되어 있었다), USB, 카메라와 IPU, 터치 컨트롤러의 전원 상태. 방법: 후보를 하나씩 바꾸는 배터리 1시간 회차 |
| 7 | **ACPI GPE 폭주**: 윈도우는 TBT 루트 포트에 I/O 창을 주지 않는다. 리눅스는 핫플러그 브리지에 I/O를 예약한다. PMBS(`0x1800`)와 GPE0(`0x1860`)을 덮을 `PCHRESV`는 `_STA=0x08`이고, FADT 예약은 `fs_initcall_sync`에서 일어난다. `_STA=0x08`이어도 7.3.4는 `PCHRESV`의 자원을 예약한다(측정, 마지막 칸) | 1.8, `pci.c:107`, `osl.c:147`, #1082 | 덮개 닫기(AC), TBT 핫플러그, 덮개 깨우기 때 수천 개의 GPE 오류와 메모리·CPU 소모 | `pci=hpiosize=0`(윈도우와 같은 상태). 근본 수정은 `0x1000-0x1FFF`를 예약하는 quirk나 PCI 자원 할당 순서의 변경이다 | 우회는 이슈에서 확인됨. "브리지 I/O 창이 PM/GPE 레지스터와 겹친다"는 메커니즘은 추정 | 매개변수 없이 부팅해 `/proc/ioports`에서 TBT 루트 포트 창이 `1800-18ff`를 포함하는지 본다. `/sys/firmware/acpi/interrupts/`의 횟수. 측정(`pci=hpiosize=0`으로 부팅): PCI 브리지 창이 할당되기 전에 `acpi PNP0C02:01: Reserved [io  0x1800-0x18fe]`가 기록되고, `/proc/ioports`는 PM1a와 GPE0 블록을 `1800-18fe : PNP0C02:01` 아래에 보여 준다. TBT 루트 포트 `00:07.0`과 `00:07.3`의 I/O 창은 꺼져 있고, `sci`, `gpe_all`, `gpe52`는 0, GPE 오류 줄 0. 매개변수 없이 부팅(측정): `1800-18fe`는 여전히 `PNP0C02:01`이 예약하고, TBT 루트 포트의 I/O 창은 그 밖의 `0x3000-0x3fff`와 `0x4000-0x4fff`에 놓인다. 부팅 뒤 s2idle 3회와 덮개 닫기 → 열기 4회 동안 "No handler or method for GPE" 줄은 0이다(PWR-2). 이 커널에서는 매개변수가 필요 없다. 매개변수 없이 MST 모니터를 USB-C로 연결하고 떼기(DSP-5, 측정): 처음 꽂을 때 `gpe6D` +14, 그 뒤 세 번 떼는 동안 0, `gpe52`는 그대로, GPE나 i915 오류 줄 0 |
| 8 | **종료**: 윈도우는 정상적으로 꺼진다. linux-surface `0011-surface-shutdown.patch`가 없는 리눅스에서는 EFI ResetSystem(shutdown)이 되돌아온다 | `0011-surface-shutdown.patch`, #1058(열림) | 패치 없는 배포판 커널은 전원이 꺼지지 않는다 | linux-surface 커널을 쓴다. 차이 7의 I/O 겹침이 원인 중 하나인지 시험한다(PM1a control 레지스터 `0x1804`가 같은 범위에 있다) | 패치의 필요성 확인됨, 차이 7과의 관계는 추정 | 패치하지 않은 커널에 `pci=hpiosize=0`만 주고 종료 시험, 전원 꺼짐은 USB 허브의 LED로 확인한다. 이 저장소의 커널(패치 포함)에서는 저널의 종료 7회와 재부팅 16회가 모두 `systemd-shutdown`에 이르렀고, 전원이 꺼진 뒤 켜진 채 남은 것이 없었다(PWR-7, 측정 + 관찰). 패치하지 않은 커널은 미확인. `0011-surface-shutdown.patch`의 `quirk_no_shutdown` 심볼이 실행 중인 커널에 있다 |
| 9 | **최대 절전**: 윈도우는 최대 절전을 할 수 있고 대기 예산을 넘으면 그리로 넘어간다. 위키에 따르면 리눅스는 `HibernateMode=reboot`가 필요하다. Secure Boot가 켜져 있으면 커널 lockdown이 최대 절전을 막는다 | 1.4, 위키 | Secure Boot를 켜면 최대 절전이 없고, 끄면 reboot 방식이 필요하다 | Secure Boot 정책을 정한 뒤 `HibernateMode=reboot`와 `resume=`을 설정한다. 차이 8이 고쳐지면 `platform`/`shutdown`을 다시 시험한다 | lockdown 동작 확인됨(일반적인 커널 동작이며 이 소스 트리에서 확인하지는 않음). 기기에서의 동작은 추정 | `cat /sys/kernel/security/lockdown`, `cat /sys/power/disk`, 최대 절전 왕복. 측정: Secure Boot 꺼짐, lockdown LSM 포함 안 됨, `/sys/power/disk` = `[platform] shutdown reboot suspend test_resume`. 스왑이 zram뿐이라 측정한 구성에서는 최대 절전을 시험할 수 없다(PWR-8) |
| 10 | **덮개 깨우기**: `LID0`에 `_PRW`가 없다. 윈도우는 문제가 없다. 리눅스는 `surface_gpe`(linux-surface `0012-surface-gpe.patch`, 업스트림 아님)가 필요하고, 덮개를 닫은 뒤 깨어나지 않는다는 보고가 있다(#1183, #1910) | DSDT `\_SB.LID0`, linux-surface `0012-surface-gpe.patch` | 덮개를 닫았던 뒤 깨우기가 실패한다 | linux-surface 커널. 실패하면 차이 7(`hpiosize=0`)과 함께 다시 시험한다 | 패치의 필요성 확인됨, 실패 원인 추정 | 덮개를 닫았다 열어 깨우기, `/proc/acpi/wakeup`, `cat /sys/firmware/acpi/interrupts/gpe52`. 측정(기준선): `gpe52` 0회이고 enabled, 덮개 `PNP0C0D:00` wakeup enabled. 덮개 닫기 → 열기 4회(배터리, `pci=hpiosize` 없음): s2idle 진입과 복귀 4/4, `gpe52` 모두 9회. 충전 중(PWR-2): 1/1, 복귀 때 SAM 직렬 파서 줄 하나, 그 밖의 오류 없음 |
| 11 | **Wi-Fi SAR**: 정적 SAR 테이블(ACPI나 UEFI)이 없고, 윈도우는 Surface Radio Monitor로 처리한다. 리눅스 iwlwifi는 테이블이 없으면 SAR 제한 없이 동작하고 PPAG(UEFI), TAS, SPLC, WRDD를 쓴다 | 1.7 | 태블릿 자세에서 송신 전력이 윈도우보다 높을 수 있다(규제상의 차이). 성능 차이는 작다 | 커널 옵션은 없다. 필요하면 `iw dev <if> set txpower limit` 같은 것. 동적 SAR 동작을 알아내려면 윈도우의 자세별 송신 전력을 재야 한다 | 테이블 없음 확인됨, 윈도우 동작 추정 | `dmesg | grep -i -E "sar|ppag|tas|wrds"`, `iw dev`, `iw reg get`. 측정: 전역 규제 도메인은 `00`이고 phy는 국가가 설정된 self-managed다. 로그에 SAR/PPAG/TAS 줄이 없다(`IWLWIFI_DEBUG`가 꺼져 있어 찍히지 않는다). 5 GHz 80 MHz 연결 854초 동안 비콘 손실 0. s2idle 뒤 3.3 s 만에 스스로 다시 연결한다(2/2). 처리량 비교는 미확인(NET-1) |
| 12 | **열과 전력 한도**: 윈도우에는 DTT가 없고 Surface SMF가 CPU 전력과 팬을 조절한다. 리눅스는 SAM 성능 프로필만 바꾼다. 팬 최소 RPM이 계속 남는다는 보고가 있다(#1726) | 1.5, `surface_aggregator_registry.c:373` | 팬 소음, 표면 온도, 지속 성능의 차이 | 같은 부하에서 리눅스의 RAPL 값과 온도를 윈도우와 비교한다. 팬 최소 RPM은 SAM FAN 명령 `0x0b`로 초기화하자고 linux-surface에 제안한다(#1726의 댓글) | 구성 차이 확인됨, 영향 추정 | `/sys/class/powercap/intel-rapl:0/constraint_*`, `sensors`, `cat /sys/firmware/acpi/platform_profile*`, 같은 부하에서의 팬 RPM. 측정(SAM-5, PWR-9): [sam-platform.md](sam-platform.ko.md)의 G3 행을 본다. 전력이 다른 것은 `low-power`뿐이고, 10분 부하에서 표면 센서가 51 °C까지 오른다 |
| 13 | **백라이트 최소**: 윈도우에서는 0–100 눈금의 0%도 VBT 최소(50/65535)를 쓴다. 리눅스는 VBT 최소를 0으로 계산하므로 수준 0이 PWM 0일 수 있다 | `intel_backlight.c:1221-1229`, 1.3 | 가장 낮은 밝기에서 화면이 완전히 어두워질 수 있다 | 데스크톱이 0을 피하면 문제없다. 필요하면 최소값 처리에 대한 커널 패치 | 계산 확인됨, 어두운 화면 관찰 | `/sys/class/backlight/intel_backlight/{max_brightness,brightness}`에 0과 1을 쓰고 지켜본다. 측정: `intel_backlight`만 있고, type raw, max 96000. 17686 → 15686 쓰기가 `actual_brightness`에 반영된다. `brightness` 0과 1에서는 실내 조명에서 화면 내용을 볼 수 없다(관찰, DSP-3). 다만 드라이버는 0에서도 백라이트를 켜 둔다. 어두운 방에서는 1과 2에서 겨우 보이고(관찰), 0은 판단할 수 없었다. 데스크톱의 밝기 키는 1920(2 %)에서 멈추는데, 거기서 화면은 백라이트가 켜진 채 어둡다(관찰) |

차이가 없다고 판단한 항목: 백라이트 방식(둘 다 200 Hz DDI PWM, DPCD AUX 아님), eDP Panel Replay(윈도우에서 꺼짐;
리눅스에서는 ADL-P eDP에서 조건을 충족하지 못하는 것으로 추정), FEC(윈도우에서 eDP FEC 꺼짐; 리눅스도 패널이
DSC를 쓰지 않으면 쓰지 않는다), USB4 연결 관리자(둘 다 소프트웨어 CM으로 예상), DMA 보호(리눅스도 DMAR opt-in 플래그를 따른다),
ALS(커널 경로가 있다; 4장에서 확인).

리눅스에서 윈도우와 같다고 측정된 것: EDID(윈도우에서 읽은 EDID와 `cmp`로 같음), DPCD `0x000`–`0x00f`, `0x070`,
`0x0b0`, `0x700`, `0x720`–`0x725`(윈도우의 AC에서 `tools/windows/dpcd-read.ps1`로 읽은 값과 같음; 다른 것은
`0x170`과 `0x2009`), 보정 UEFI 변수 `Type_1`과 `Type_2`(속성 4바이트를 뺀 내용이
윈도우 덤프와 같고, `tools/sdc-blob.py`로 만든 ICC가 윈도우에서 만든 것과 바이트 단위로 같다), 그리고 DMC `adlp_dmc.bin`
v2.20, GuC 70.49.4, HuC 적재.


### taint 없는 PSR1

7.3.4의 i915(`drivers/gpu/drm/i915/display/intel_display_params.c`, `intel_psr.c`, `kernel/params.c`,
`fs/debugfs/file.c`)를 읽은 결과다:

- `enable_psr`는 `module_param_named_unsafe`로 선언되어 있다. 명령줄이든 `modprobe`든 값을 주면
  `param_check_unsafe()`를 거쳐 "Setting dangerous option enable_psr - tainting kernel"을 찍고
  `TAINT_USER`(플래그 64, `U`)를 더한다. PSR에 닿는 다른 i915 옵션도 모두 unsafe다(`enable_psr2_sel_fetch`,
  `enable_panel_replay`, `vbt_firmware`). 하나뿐인 safe 옵션 `psr_safest_params`는 PSR2를 끄지 않는다.
- 패치 0014의 quirk는 PCI 장치·서브시스템 ID로 맞추는 컴파일된 표다. 사용자 공간에서는 항목을 더할 수
  없고, DRM 코어의 DPCD quirk도 컴파일되어 있다. EDID 오버라이드는 싱크의 PSR 능력을 바꾸지 못한다.
  i915는 그것을 DPCD에서 읽는다.
- debugfs `i915_edp_psr_debug`(0644)는 같은 제한을 실행 중에 건다: 모드 3, `I915_PSR_DEBUG_FORCE_PSR1`은
  `sel_update_global_enabled()`를 거짓으로 만들고(PSR2나 selective update 없음) PSR은 켜 두며, 쓰기가
  fastset을 강제하므로 바로 적용된다. 값은 인코더의 PSR 상태에 들어 있어 절전과
  모드셋을 넘어 남고, i915가 unbind될 때만 사라진다. 이 핸들러도 debugfs 코어도 taint를 더하지 않는다.
  커널 lockdown(integrity나 confidentiality)에서는 debugfs가 쓰기 가능한 파일 열기를 모두 거부하고(`-EPERM`),
  대부분의 배포판은 Secure Boot와 함께 lockdown을 켠다. 모듈 매개변수는 lockdown이 막지 않는다.
- 트리 밖 도우미 모듈은 출구가 아니다: 적재하면 `TAINT_OOT_MODULE`(플래그 4096)이 붙고, Secure Boot 커널에서는
  서명해야 하며, 바꿀 PSR 상태가 export되어 있지 않다.

그래서 플랫폼 파일은 i915 카드가 나타날 때 `i915_edp_psr_debug`에 3을 쓰고(`psr/sp9-psr1`,
`udev/rules.d/61-sp9-psr1.rules`가 띄운다), `i915.enable_psr=1`은 lockdown된 커널용 opt-in `psr-param`으로만
남긴다. 쓰기가 실행되기 전, 부팅 초기의 몇 초 동안은 패치 0014가 없는 커널이 PSR2로 돌 수 있다. debugfs는
안정성 약속이 없는 디버그 인터페이스다. 배포판 커널을 위한 진짜 수정은 패치 0014의 quirk가
업스트림에 들어가는 것이다. 기기에서, 패치 0014가 없는 linux-surface 커널(Ubuntu, Debian,
Arch의 패키지 경로)에서: `i915_edp_psr_debug`가 3이고 커널 매개변수 없이 `PSR mode: PSR1 enabled`(측정,
[test-results.md](../../test-results.ko.md)의 그 경로들의 DSP-1).

## 4. 리눅스에서의 확인과 결과

1. **VBT 비교**: `head -c 8701 /sys/kernel/debug/dri/*/i915_vbt | sha256sum`을 1.3의 값과 비교하고,
   `intel_vbt_decode`로 `panel_type`, PSR, DRRS, VRR, 백라이트 값을 본다. debugfs 파일은 8704 B로 0 바이트 셋이 붙어 있어
   파일 전체의 해시는 어느 쪽과도 맞지 않는다.
   측정: 실행 중인 VBT는 1.3의 해시를 가진다(UEFI 24.103.143). panel
   type 2, PSR yes, VRR yes, 백라이트 PWM 200 Hz로 1.3과 같다.
2. **EDID**: `edid-decode /sys/class/drm/card*-eDP-1/edid`가 윈도우에서 읽은 EDID와 같은지, 그리고 모드
   목록에 120 Hz가 있는지.
   측정: 바이트 단위로 같다. 모드 목록에 60 Hz와 120 Hz가 있다.
3. **PSR**: 기본값에서 `i915_edp_psr_status`의 모드(PSR1/PSR2)와 싱크 지원. `enable_psr=1`, `=2`, `=0`에서
   깜빡임과 패키지 C-state(`turbostat`의 Pkg%pc8/pc10)를 비교한다.
   측정(`enable_psr=1`만): 차이 1을 본다. PSR은 데스크톱의 VRR이 꺼져 있을 때만 켜지고, VRR을 켜면 60과 120 Hz 모두에서
   꺼진 채다(차이 1). 소스와 싱크 모두 PSR1에 들어가고 나오지만, 60초 동안 DC6에 한 번도 이르지 못했고
   Pkg%pc8 0.01, pc10 0.00이었다. 화면의 갱신 중인 터미널이 이유라는 것은 추정이다. 정지 화면으로
   다시 재야 한다. 이 커널의 debugfs에는 누적 PSR 진입/종료 카운터가 없다. 매개변수 없는 부팅은
   차이 1을 본다(60 s 유휴에서 Pkg%pc8 24–28).
4. **주사율**: 60→120→60 전환에서 화면이 깜박이는지, `vrr_capable` 속성, 그리고 120 Hz + VRR과
   60 Hz 고정의 전력(`/sys/class/power_supply/BAT*/power_now`).
   측정: 차이 3을 본다(전환은 전체 모드셋, DSP-2). 전력 비교는 미확인.
5. **백라이트**: `intel_backlight` 최대값, 수준 0/1에서의 화면, 밝기를 바꾸는 동안의 깜빡임.
   측정: 차이 13을 본다.
6. **ALS**: `iio:device*` 가운데 `in_illuminance_*`가 나타나는지, 그리고 같은 조명에서 그 값이 윈도우의 읽기(실내
   47 lux)와 어떻게 비교되는지.
   측정: `iio:device3`(`als`), scale 0.01. sysfs 폴링 35번 중 2번만 값을 돌려주고(80.9, 82.1 lux), 나머지는
   5–7초 뒤 0을 돌려준다. 그 0은 "어둡다"가 아니라 응답 없음이다. 버퍼 경로는 조명이 일정한 30초 동안 샘플 0개를 준다. 센서가
   4 %보다 큰 변화에서만 보고한다는 것은 추정이다. iio-sensor-proxy를 거치면 센서를 가렸을 때 읽기가 517–616 lux에서
   0.00–0.51 lux로 떨어진다(측정, DSP-4).
7. **s2idle**: `pci=hpiosize=0`이 있을 때와 없을 때, 덮개를 닫고(AC/배터리) GPE 횟수, `/proc/ioports`,
   `slp_s0_residency_usec`, 1시간 대기 동안의 배터리 소모(mWh)를 기록한다. 기준은 윈도우의 52–102 mW와 HW DRIPS
   99.8–99.9%다.
   측정: 매개변수 없는 부팅의 `/proc/ioports`와 GPE는 차이 7, 덮개는 차이 10, s2idle
   체류율은 차이 6을 본다. 배터리에서 1시간 대기 전력은 약 190 mW다(차이 6, 늘어난 전력이 어디로 가는지 찾는
   남은 일이 있다). 매개변수가 있을 때와 없을 때의 비교는 미확인.
8. **화면을 끈 상태의 런타임 PC10**: s0ix-selftest-tool `-r off`, 그리고 막는 IP를 찾기 위한 `pmc_core` `ltr_show`.
   `turbostat`으로 측정(차이 6, PWR-5): 화면을 끈 상태에서 PC10 20.1 %. `s0ix-selftest-tool`은 실행하지 않았다.
9. **종료와 최대 절전**: linux-surface 커널에서 종료 시 전원 꺼짐, 패치하지 않은 커널에 `hpiosize=0`만 주었을 때의
   종료, lockdown 상태와 최대 절전.
10. **Wi-Fi**: iwlwifi 로그에서 SAR/PPAG/TAS 적용 결과, 그리고 국가 코드(`WRDD`)가 반영되는지.
    측정: 차이 11을 본다.
11. **열**: 같은 부하에서 RAPL PL1/PL2, 패키지 온도, 팬 RPM을 윈도우의 체감과 비교한다. 윈도우에서 리눅스로
    재부팅한 직후 팬 최소 RPM이 남는지.
    측정: 차이 12를 본다. 윈도우에서 부하를 준 뒤 재부팅하면 기기가 식으면서 팬이 멈춘다: 최소값이 남지
   않는다(SAM-4, [sam-platform.md](sam-platform.ko.md) G2). 체감 비교는 미확인.
12. **TBT/USB4**: `dmesg | grep thunderbolt`의 연결 관리자 종류, 그리고 핫플러그 때 GPE 오류가 나는지.
