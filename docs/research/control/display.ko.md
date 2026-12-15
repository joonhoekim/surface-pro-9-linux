<!-- source-blob: 2b2ba5eeff15 -->
# 디스플레이·패널 제어: 윈도우가 하는 일과 리눅스에서 같은 제어

윈도우가 내장 패널(LGD `0x0719`, 2880×1920, eDP)을 어떻게 제어하는지 구성요소·통로·값 단위로 정리하고, 리눅스에서 같은 제어를 얻는
방법을 적는다. 요약하면: 링크, VRR 능력, PSR2 대신 PSR1, PWM 백라이트 경로에서는 리눅스가 이미 윈도우와 같다(윈도우는 AC에서 PSR도 끄는데,
기기 도우미가 이를 따라 할 수 있다). 리눅스에 없는 것은 DPST, 기기별 색 보정(생성한 ICC 프로필이 대신한다), 그리고 통로를 모르는 LED 전류 조정이다.
관찰값과 차이 목록은 [`docs/research/gaps/display-power.md`](../gaps/display-power.ko.md)에 있다.

확신도는 **확인됨**(데이터: 레지스트리, DPCD, UEFI 변수, ICC 파일)과 **추정**(정황 근거)으로 나눈다. 모든 수집은 읽기 전용이었고,
설정은 하나도 바꾸지 않았으며, 모든 값은 **AC** 전원에서 수집했다.

## 1. 구성요소와 통로

| 구성요소 | 위치 | 하는 일 | 통로 |
|---|---|---|---|
| Intel KMD `igdkmdn64.sys` 32.0.101.7085 | `iigd_dch.inf` + Surface 확장 `iigd_ext_zc.inf` | 모드·링크, PSR, VRR(Adaptive Sync), DPST, PWM 백라이트, 파이프 색 처리 | 레지스터 직접, DPCD(AUX), VBT |
| `SurfaceOemPanel.dll` 6.137.139.0 | 모니터 장치의 UMDF 하위 필터(`LowerFilters=WUDFRd`), `surfaceoempanel.inf` | 기기별 공장 보정을 색과 밝기에 적용하는 것으로 본다(이름, 모니터 스택 안의 위치, 보정 변수로부터 추정; 트레이스하지 않음) | UEFI 변수, 인텔 드라이버의 파이프 색 처리, 활성 ICC 프로필 |
| `ColorCalibrationComputation.dll` | 같은 패키지 | 행렬·감마 계산 라이브러리 | 라이브러리 호출 |
| `surfaceoempanelcustomization.inf` 5.19.137.0 | 확장 INF(`LGD0719`, `LGD06B2`) | ICC 프로필 `SurfacesRGB.icm`, `SurfaceVivid.icm` 등록, `MicrosoftApprovedAcmSupport=1`, Dolby Vision 확장 구성요소 | 레지스트리 |
| `SurfaceSmfDisplayClient.sys` 9.32.137.0 | SMF 클래스 | 현재 밝기와 모니터 도착을 SMF/SAM에 알린다(추정) | 전원 설정, SAM(추정) |
| Surface TCON 펌웨어 161.33.3.35 | UEFI 캡슐 `surfacetcon.inf` | TCON 펌웨어 갱신(EDID 문자열 포함) | UEFI 캡슐(ESRT `{4216782b-…}`) |
| OS(dxgkrnl, DWM, 전원 관리자) | — | 주사율 선택과 DRR, 밝기 수준, ALS 자동 밝기, ACM | CCD 데이터베이스, 전원 설정, 밝기 인터페이스 |

## 2. 제어 표

| 제어 | 윈도우 경로 | 값과 계기 | 근거 | 리눅스에서 같은 제어 | 남은 것 |
|---|---|---|---|---|---|
| 주사율 60↔120 Hz | OS CCD 구성 → Intel KMD 모드셋. 두 모드는 타이밍이 다르다(60: htotal 3000/vtotal 1975, 120: 2980/2000) | 현재 60 Hz(`VSyncFreq` 35550000/592500), `VirtualRefreshRate` 60, `BoostRefreshRateMultiplier` 1 = **DRR 꺼짐** | `GraphicsDrivers\Configuration\LGD0719…\00\00`, EDID | DRM 모드 선택(컴포지터). 60↔120 전환은 전체 모드셋이다(DRRS 불가, display-power.md 차이 3): 측정 결과 전환마다 화면이 약 1.1 s 어둡다(DSP-2) | 설정에서 "동적(DRR)"을 고를 때 바뀌는 값(`VirtualRefreshRate`/`Boost`)은 설정을 하나도 토글하지 않았으므로 미확인 |
| 적응형 동기(VRR, DRR의 바탕) | Intel KMD가 eDP에서 **MSA 무시를 켠다** | DPCD `0x007`=`0xc0`(bit6 `MSA_TIMING_PAR_IGNORED`=1), **`0x107`=`0x80`(bit7 `MSA_TIMING_PAR_IGNORE_EN` 켜짐, 60 Hz 상태에서도)**. `AdaptiveVsyncEnable=1`, `AdaptiveVsyncEnableUserSetting=7`, `MonitorFlickerProfile_…_60` = 30000/60000/16666/16666. Adaptive-Sync SDP 없음(`0x2214`=0), DisplayID에 Adaptive Sync 블록 없음 | AC에서 읽은 DPCD(`tools/windows/dpcd-read.ps1`), 클래스 키 | i915 `intel_vrr_is_capable()`: VBT `vrr`=1 + DPCD `0x007` bit6 + EDID 범위 30–120 → 셋 다 충족한다. 커넥터 `vrr_capable`=1(측정, display-power.md 차이 3). 120 Hz 모드 + 컴포지터 VRR(KWin "Adaptive sync: Always", mutter `variable-refresh-rate`)은 윈도우 DRR과 같은 효과를 낸다(유휴일 때 vblank를 늘린다) | 윈도우가 60 Hz에서도 MSA 무시를 켜는 이유(항상 VRR 타이밍으로 도는지). 깜빡임 프로필의 단위 |
| 미디어 주사율 맞춤 | Intel KMD | `MediaRefreshRateSupport=0x803F` | 레지스트리(클래스 키) | VRR + 재생기(mpv 등)의 표시 동기 | — |
| PSR1/PSR2 | Intel KMD, Surface 확장 INF | `PSR2Disable=1`, `PsrDisableInAc=1`, `Psr2DrrsEnable=1`. 싱크: `0x070`=`0x03`(PSR2 + Y 좌표), `0x071`=`0x1b`(종료 시 재훈련 불필요, 설정 시간 55 µs, Y 좌표 필요), ALPM 가능(`0x02e`=`0x03`). **AC에서 `0x170`=0, `0x2008`=0 → PSR 꺼짐 확인됨** | 레지스트리(클래스 키), DPCD | PSR1만: 이 저장소의 패치 0014(PSR2 quirk), 또는 그 패치가 없는 커널에서는 `i915.enable_psr=1`. AC/DC 분기는 debugfs `i915_edp_psr_debug`에 AC `0x01`(끔), 배터리 `0x03`(PSR1 강제)을 쓴다(`intel_display_types.h:1762-1764`, Linux v7.3.4). 기기 도우미가 PSR 정책으로 이것을 한다(`sp9-ctl psr off psr1`; AC 쪽은 동작, 배터리 쪽은 미확인) | 배터리에서 `0x170` 값(PSR1이 실제로 켜지는지): 배터리에서 `dpcd-read.ps1`을 다시 실행한다 |
| Panel Replay | Intel KMD | `DisplayPcFeatureControl=0x11C0000`. 싱크 `0x0b0`=0(**지원하지 않음**) | 레지스트리(클래스 키), DPCD | 해당 없음(싱크가 지원하지 않음) | — |
| 백라이트 경로 | Intel KMD → **PWM 핀**(VBT 블록 43 DDI PWM, 200 Hz) | DPCD `0x721`=`0x00`(PWM 핀 모드), `0x720`=`0x04`(FRC 켜짐, TCON DBC 꺼짐). TCON은 AUX 밝기도 지원한다(`0x702`=`0xff`, `0x724` PWM 비트 10). 인텔 HDR AUX 인터페이스는 없다(`0x340` 모두 0) | DPCD, VBT | `intel_backlight`(VBT가 말하는 대로). `i915.enable_dpcd_backlight=2`로 VESA AUX 경로를 강제할 수 있지만 윈도우와 다르다 | — |
| 밝기 수준 → 휘도 | OS 밝기(0–100, WMI 101단계, ACPI `_BCL`→ASLE) → `SurfaceOemPanel`(추정) | 20점 보정 표(PWM 0.2%→상대 휘도 0.0021 … 100%→1.0, 거의 선형), 표 안의 최저 PWM은 0.2%. 조사한 기기에서 측정(한 기기의 예): PWM 0.2% = 1.1 nits, 100% = 553.6 nits | UEFI `Type_2` 표 2, `Type_1` 표 4 | sysfs `intel_backlight`는 듀티 사이클에 선형이다. 윈도우에 맞추려면 사용자 공간에서 0.2% 하한 + 감마 곡선(작은 데몬이나 데스크톱의 밝기 곡선) | OS 슬라이더 % → nits 곡선(nits 기반 밝기 인터페이스를 쓰는지) |
| 최대 휘도와 LED 전류 | 윈도우가 최대 휘도를 제한하는지는 미확인 | 보정 때 19.6 mA에서 553.6 nits(한 기기의 예). ICC `MHC2` 최대 450 nits | `Type_1` 표 4, ICC | 경로를 모른다. 리눅스는 TCON/LED 드라이버의 기본 전류를 그대로 두므로 최대 밝기가 윈도우보다 높고 전력이 더 들 수 있다 | **전류를 쓰는 통로**(DPCD 벤더 레지스터? SAM? `0x350` 영역은 읽을 때마다 바뀌어 상태 레지스터로 보인다). 같은 화면으로 최대 휘도 비교 측정 |
| DPST(내용 기반 백라이트) | Intel KMD | `PowerDpstAggressivenessLevel=6`, `DpstEpsmWeight=100`, `FeatureTestControl=0x9200`. TCON DBC는 꺼짐(`0x721` bit5=0) | 클래스 키, DPCD | i915에 없다. 대체 수단 없음(display-power.md 차이 4) | 윈도우 설정 "내용에 따라 밝기 변경"이 저장되는 곳과 DPST 수준과의 관계 |
| ALS 자동 밝기 | OS 전원 설정 `ADAPTBRIGHT`(AC와 DC 모두 **켜짐**)[^adaptbright]. 센서는 SAM HID ALS | 곡선은 OS 기본값이다(ACPI `_ALR` 없음). VBT ALS 표(0/10/80/300/1000 lux → 70/73/85/100/150%)는 인텔 쪽 것이다 | `powercfg /qh SUB_VIDEO`, ACPI 검색 | iio-sensor-proxy + GNOME 자동 밝기(또는 wluma 같은 데몬). iio-sensor-proxy가 ALS를 읽는다(측정, DSP-4). 데스크톱의 자동 밝기는 미확인 | OS가 쓰는 lux → 밝기 곡선 |
| 색 보정(공장, 기기별) | 윈도우는 UEFI 변수 `Type_1`(측정, 410 B)과 `Type_2`(구성, 4865 B)의 기기별 공장 보정을 써서, 파이프 색 처리로 패널을 활성 ICC 프로필의 목표 색 공간(`mscs` 태그)에 맞춰 보정하는 것으로 본다(추정). `MsPlatformDisplayInfoVariable`(15 B)에는 TCON 버전이 들어 있다 | 장치 이름 "Surface Calibrated Panel"(보정값 있음). 변수 속성 `0x7`(NV+BS+RT) → 리눅스 efivarfs에서 보인다. 측정값은 4장 | UEFI 변수 목록(`tools/windows/uefi-vars.ps1`), `Type_1`/`Type_2`의 내용 | efivarfs `Type_1-0c3b397f-4162-4ed2-9aaa-5baf400e3aaf` → `tools/sdc-blob.py`로 (a) 고유 색역의 ICC 프로필을 만들어 colord/KWin에서 지정하거나, (b) sRGB 모드라면 DRM `DEGAMMA_LUT`(ADL-P 129점, 모든 채널 같음) → `CTM` → `GAMMA_LUT`(1024)에 직접 쓴다(컴포지터가 관리하지 않을 때) | 윈도우가 실제로 적용하는 LUT 값(인텔 그래픽 제어 라이브러리로 읽을 수 있음; 시도하지 않음) |
| 색 모드 sRGB/Vivid | 설정의 "색 프로필" = ICC 연결. 클래스 키 `ICMProfile`={`SurfacesRGB.icm`, `SurfaceVivid.icm`}(어느 항목이 기본인지는 모른다). 사용자별 연결 키 없음 | sRGB: 목표 원색 sRGB, D65. Vivid: 원색 0.650/0.318, 0.297/0.655, 0.155/0.061(측정한 패널 고유 색역과 거의 같다) + D65. 두 프로필 모두 TRC = sRGB, `MHC2` 단위 행렬, 0.5–450 nits | ICC 해석(3장) | 같은 ICC 목표를 쓰되, 패널이 고유 색역으로 돌므로 "Vivid" ≈ 백색점만 D65로 옮긴 고유 색역, "sRGB" = 위의 CTM | 지금 어느 프로필이 활성인지(미확인: 수집에 쓴 세션에서 `EnumDisplayDevices`가 아무것도 돌려주지 않아 WCS 조회가 실패했다) |
| 자동 색 관리(ACM)와 HDR | OS(Advanced Color) | `MicrosoftApprovedAcmSupport=1`, `AutoColorManagementSupported=1`, 전원 설정 "Advanced Color quality bias" AC 1/DC 0. Dolby Vision 확장(`PQConfig.dv` = `SurfaceVivid.icm`과 같은 파일) | 레지스트리, 해시 | 컴포지터 색 관리(KWin 6, mutter). Dolby Vision에 대응하는 것은 없다 | ACM이 켜져 있는지 |
| TCON 기능 | TCON 펌웨어의 고정 동작 + KMD DPCD | 싱크 OUI `00-22-B9`(IEEE 등록부에서 Analogix), 장치 ID `Spruce`, 펌웨어 rev 1.3, eDP 1.4b(`0x700`=4), FRC 켜짐, 오버드라이브 제어 없음(`0x703`=0), 자체 보정 없음 | DPCD | 같은 TCON이므로 따로 제어할 필요가 없다. 펌웨어 갱신은 ESRT 캡슐(fwupd) | - |
| SMF 밝기 보고 | `SurfaceSmfDisplayClient.sys`가 현재 모니터 밝기와 모니터 도착을 따라간다(역할에서 추정) | 명령은 미확인 | 추정 | 그런 드라이버가 없다. 열 모델에 쓰이는 것이라면 영향은 작다(추정) | SAM에 보내는 명령 |
| 링크 | Intel KMD | HBR2 ×4(`0x100`=`0x14`, `0x101`=`0x84`), downspread 꺼짐, `eDPFecDisable=1`, `NoFastLinkTrainingForeDP=1` | DPCD, 레지스트리(클래스 키) | i915 기본값과 같다 | — |

## 3. ICC 프로필

프로필 파일은 이 저장소에 없다. 이 기기에는 두 개가 색 프로필로 설치되어 있다. (윈도우가 설치된 색 프로필을 두는 곳, 보통
`%SystemRoot%\System32\spool\drivers\color`는 윈도우 일반 지식이고 이 기기에서 기록하지는 않았다.) 설치된 두 파일에는
기기 고유 태그(시리얼 같은 것)가 없다: `dmnd`=`MSFT`, `dmdd`=`Surface`이고, `DVB1`(Dolby Vision 메타데이터)에는
모델 이름 `Surface_Pro_9`만 들어 있다.

| 파일 | desc | 원색 xy (R, G, B) | 백색 | TRC | 기타 |
|---|---|---|---|---|---|
| `SurfacesRGB.icm`(설치됨) | sRGB | 0.640/0.330, 0.300/0.600, 0.150/0.060 | D65(`chad` 역변환) | 1024점, sRGB EOTF와 2e-5 차이 | `lumi` 450 nits, `MHC2` 단위 행렬, 2점 LUT, 0.5–450 nits, `ACFI`=0, `mscs`=sRGB→XYZ 행렬 |
| `SurfaceVivid.icm`(설치됨, = `PQConfig.dv`) | Vivid | 0.650/0.318, 0.297/0.655, 0.155/0.061 | D65 | 같음 | 같음, `mscs`=Vivid 원색의 행렬 |

ICC 프로필은 **목표 색 공간**만 기술한다. 패널을 그 목표로 맞추는 것은 윈도우에서 별도 단계다(공장 보정을 쓰는
`SurfaceOemPanel`로 추정). 그래서 이 ICC 프로필을 리눅스에서 그대로 지정하면 보정 없이 "패널이
이미 sRGB/Vivid다"라고 가정하는 셈이 되고, 이는 틀리다. 리눅스는 4장의 고유 색역 프로필을 써야 한다.

## 4. 기기별 보정 데이터(SDC)

변수 자체는 이 저장소에 없다. 자기 기기에서 읽는다(리눅스에서는 efivarfs, 5장). 구조는
`tools/sdc-blob.py`의 머리말에 설명되어 있다. 아래 값은 한 기기에 대한 해석(반올림)이며
한 기기의 예로 든다. 식별자가 아니라 측정값이지만 기기마다 다르다.

- 측정(100% PWM, 19.6 mA): 백색 553.6 nits, xy 0.3003/0.3057(약 7600 K, 푸른 쪽), 흑색 0.369 nits(명암비 약 1500:1).
  원색(흑색을 뺀 값) R 0.6534/0.3135, G 0.2981/0.6544, B 0.1519/0.0585. 가법성 0.997.
- PWM 0.2%: 1.11 nits. 회색 수준 30/180/230도 측정되어 있다.
- 구성(값으로 정체를 알 수 있는 필드만): 측정 때의 PWM 듀티와 LED 전류, sRGB 구간별
  곡선(0.04045, 12.92, 0.055, 2.4), 지수 2.2의 거듭제곱 곡선, 그리고 백색 D65인 원색 한 벌 0.664/0.326, 0.292/0.640, 0.151/0.0585
  (용도 모름).
- 톤 곡선(`Type_2`의 표 11과 12): 50% 지점의 실효 감마 2.41과 2.08. 각각 어느 밝기에 속하는지는 모른다.
- 선형 sRGB(D65) → 패널 RGB 행렬(백색 최대 1.0으로 정규화, 100% PWM에서 약 540 nits):
  `[[0.9268, 0.0619, -0.0091], [0.0261, 0.9688, 0.0051], [-0.0021, 0.0542, 0.7647]]`.
  DRM `CTM`(S31.32 부호-크기)에 넣으려면 `DEGAMMA_LUT`=sRGB EOTF와 `GAMMA_LUT`=패널 TRC의 역함수가 함께 필요하다.

## 5. 리눅스 쪽에서 할 일

1. 같은 범위의 DPCD를 읽어 윈도우 값과 비교한다: `/dev/drm_dp_aux*`(커널 `CONFIG_DRM_DISPLAY_DP_AUX_CHARDEV`) 또는
   `/sys/kernel/debug/dri/*/eDP-1/i915_dpcd`. 특히 `0x107` bit7(VRR을 켠 상태), `0x170`(PSR), `0x721`. 측정: 비교한
   범위는 `0x170`과 `0x2009`를 빼고 같다(display-power.md, 차이 표 다음 문단).
2. `vrr_capable`은 1이고 60↔120 Hz 전환은 동작한다(10/10, DSP-2). 120 Hz에 VRR을 켠 상태로 16번 부팅하는 동안
   디스플레이 오류가 없었다(측정). 120 Hz + VRR 상시 켜짐과 60 Hz 고정의 전력 비교(display-power.md 4장 항목 4): 하지 않음.
3. PSR: 이 저장소의 커널에서는 매개변수 없이 PSR1이 선택된다(패치 0014). AC/DC 분기는 도우미의 PSR 정책이다
   (`i915_edp_psr_debug` 0x01/0x03; AC에서 동작, 배터리는 미확인).
4. 색: `python3 tools/sdc-blob.py /sys/firmware/efi/efivars/Type_1-0c3b397f-… /sys/firmware/efi/efivars/Type_2-0c3b397f-… --icc sp9.icc`
   → colord(`colormgr device-add-profile`)나 KWin 디스플레이 설정에서 지정한다. 기기 도우미가 같은 스크립트를 실행한다
   (`sp9-ctl icc`). 파일은 만들어지며, 그것을 지정했을 때의 색은 미확인.
5. 밝기: 0.2% 하한과 감마 1.8 곡선을 쓰는 매핑(데스크톱이 지원하지 않으면 작은 데몬).
   이것이 없으면 가장 낮은 raw 단계(96000 중 0과 1)에서 화면이 사실상 어둡다(관찰, DSP-3). 최대
   휘도를 휘도계로 윈도우와 비교한다.
6. 자동 밝기: iio-sensor-proxy가 SAM ALS를 본다(가렸을 때 0.00–0.51 lux, 가리지 않았을 때 517–616 lux; DSP-4). 그 위의
   데스크톱 자동 밝기는 미확인.

## 6. 남은 항목

- LED 전류를 바꾸는 통로와 그것이 실제로 적용되는지(리눅스의 최대 휘도와 전력 차이의 열쇠).
- DRR을 켰을 때의 CCD 값, 그리고 인텔이 60 Hz에서도 MSA 무시를 켜는 조건.
- 배터리에서의 DPCD(PSR1이 실제로 활성인지, ALPM).
- 활성 색 프로필(sRGB/Vivid), ACM 상태, "내용에 따라 밝기 변경" 설정이 저장되는 곳, OS ALS 곡선.
- `SurfaceSmfDisplayClient`가 SAM에 보내는 명령.
- `FeatureTestControl`과 `DisplayPcFeatureControl` 비트의 의미.

## 7. 수집 방법

| 대상 | 방법 |
|---|---|
| 레지스트리, UEFI 변수, WMI, 전원, ETW | `tools/windows/collect-display.ps1`(관리자). 출력에는 인스턴스 경로와 기기별 보정 데이터가 들어 있어 이 저장소에 없다 |
| DPCD | `tools/windows/dpcd-read.ps1`(관리자, Intel IGCL `ctlAUXAccess`, 읽기 전용). DPCD는 윈도우에서도 읽을 수 있다 |
| SDC 보정 | `tools/sdc-blob.py` |
| ETW 공급자 | `Microsoft-Surface-SurfaceOemPanel` `{3D53356D-424B-496A-A094-2154D8D2B304}`(Operational 채널, 이벤트 없음 = 색 파이프라인 오류 없음), `Intel-Gfx-Display-External` `{31AB337F-…}`, `Microsoft-Windows-DisplayColorCalibration`, `Microsoft-Windows-DxgKrnl` |

VBT와 EDID도 이 저장소에 없다. 리눅스에서 VBT는 `/sys/kernel/debug/dri/0/i915_vbt`이고(`intel_vbt_decode`로
해독), 또는 `tools/vbt-extract.py`로 펌웨어 이미지에서 뽑는다. EDID는 `/sys/class/drm/card*-eDP-1/edid`이다.

[^adaptbright]: `ADAPTBRIGHT`(`fbd9aa66-…`, "Enable adaptive brightness")는 "조명이 바뀌면 밝기를 자동으로
    변경"의 바탕이 되는 설정이다. 이 기기에서 꺼져 있는 전원 설정 "Adaptive display"(`VIDEOADAPT`, `90959d22-…`)는
    다른 설정이다: 디스플레이 끄기 시간 제한을 늘리며 ALS와는 관계가 없다.
