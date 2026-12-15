<!-- source-blob: c1b4c4f3bcc4 -->
# 펜과 터치: 윈도우 기준 대비 linux-surface의 차이

요약: 터치와 펜은 윈도우와 같은 원시 히트맵 경로를 거치고, 윈도우 터치 프로세서 대신 iptsd(또는 `sp9-digitizerd`)가 처리한다.
SP9 프리셋과 이 저장소의 iptsd 패치를 쓰면 펜 위치와 기울기가 같은 캡처에 대해 윈도우가 보고하는 값과 맞고(5절),
필기, 측면 버튼, 지우개가 동작한다(관찰). 펜 햅틱과 커버 슬롯 본딩은 [pen-vendor-exchange.md](pen-vendor-exchange.ko.md)에서 다룬다.

대상: THC `PCI\VEN_8086&DEV_51D0`(ADL-P THC0, `00:10.6`) 뒤의 터치 컨트롤러(HID `045E:0C52`, 펌웨어 표기 "Touch G6")와 Surface Slim Pen 2(BLE `045E:0C0F`).
윈도우 쪽 값은 이 기기에서 읽었다. HID capability는 [`tools/windows/hid-caps.ps1`](../../../tools/windows/hid-caps.ps1)의 출력이다(Col04와 Col07은 승격이 필요하다: `run-elevated.ps1`로 실행한다).
블루투스 주소, 펜 식별자, 호스트 ID 값은 기기 하나에 고유하므로 적지 않는다.

## 1. 윈도우 기준

### 1.1 처리 구조

| 계층 | 윈도우 구성요소 | 근거 |
|---|---|---|
| PCI THC | `IntelTHCBase.sys` 3.0.0.279 (`intelthcbase.inf`). 컨트롤러의 HID 디스크립터를 바꾸지 않고 그대로 올린다(`UseTICReportDescriptorOnly = 1`) | `docs/reference/driver-packages.txt`, 레지스트리 `HKLM\SYSTEM\CurrentControlSet\Services\IntelTHCBase\Parameters` |
| 히트맵 → 터치와 펜 | 인박스 HEAT 프레임워크(`heat.inf`가 `HID_DEVICE_UP:000D_U:000F`에 붙는다, `HeatCore.dll`) + Surface 전용 터치 프로세서 `TouchPenProcessor0C52` 18.124.139.0. Col04의 HEAT 소프트웨어 프로세서로 등록된다. 리눅스의 iptsd에 해당한다 | `C:\Windows\INF\heat.inf`, `surfacetouchpenprocessorupdate.inf`(Col04에만 매칭) |
| 처리 결과 주입 | HID 컬렉션이 아니다: HEAT가 입력 스택에 직접 주입한다. 시스템의 모든 HID 장치 가운데 Digitizer TLC는 THC의 Col06(0x04)과 Col09(0x02), 그리고 Type Cover 터치패드뿐이다 | `hid-caps.ps1` 전체 덤프에서 `TLC UP 000D` 검색 |
| 펜 BLE 본딩 | `SurfacePenBleLcAddrAdaptationDriver.sys` 3.55.3.0 (THC Col07, 키보드 펜 충전기 KIP `09B0` Col03). 인박스 "Bluetooth Loosely-Coupled Pen"(`bthlcpen.inf`, `BthLC\Pen` VHF) | `pnp-devices.csv`, DriverStore `bthlcpen.inf_amd64_*\bthlcpen.inf` |
| 펜 햅틱 | 인박스 입력 스택이 펜의 HID Simple Haptic Controller를 구동한다. 촉각 신호는 설정 → 펜 및 Windows Ink에서 켜고 끄고 세기를 정할 수 있다 | 윈도우 설정, [pen-ble-trace.md](pen-ble-trace.ko.md)의 펜에 대한 쓰기 |
| 펌웨어 갱신 | 터치: `SurfaceCFUOverHid` (Col08). 펜: `SurfacePenCfuOverBleLc` (Col0A 노드, 전송은 BLE GATT) | `driver-packages.txt` |

### 1.2 THC HID 컬렉션 (`045E:0C52`, ver 0001, product "precise touch")

| Col | TLC (page:usage) | 윈도우 이름 | 리포트 (ID: 내용) |
|---|---|---|---|
| 01 | FFFF:0001 | Surface Touch Utility | Feature 92: 벤더 값 21개(32비트, 16비트, 16비트 × 20 배열) |
| 02 | FFFF:0001 | Surface Touch Utility | Input 91: 32비트 × 128, Feature 90: 32비트 × 128 |
| 03 | FF0B:000B | Surface Touch Communications | Input 46–55 (15–7487 B), Feature 41–45 (15–510 B), Feature 72 (2 B) |
| 04 | **000D:000F** (Capacitive Heat Map Digitizer) | Surface Touch Pen Processor | Input 7,8,10,11,12,13,18,26,28: `0D:56` Scan Time 16비트 + `0D:61` 데이터 61/253/997/1537/1817/1997/3497/4337/7485 B. Feature 5: `FF00:C8` 1 B (모드). Feature 6: `0D:63` 119 B (메타데이터). Feature 9: `FF00:C9` 63 B. Feature 17: `FF00:59` 63 B |
| 05 | FF0F:0050 | Surface Digitizer Utility | In/Out 31 (60 B), In 33·34, Feature 34·35 (32비트 값) |
| 06 | 000D:0004 Touch Screen | Surface Touch Screen Device | Input 64: Tip Switch, X 0..32767 (물리 0..27.31 cm), Y 0..32767 (0..18.08 cm). Contact ID와 Contact Count가 없다 = 단일 터치 |
| 07 | FFF4:0001 | Surface Pen BLE LC Adaptation Driver | Input 84·110: `FF0F:0050` 4 B + `FFF4:0002` 6 B (BD 주소의 길이). Output 85·111, Feature 86·112·115. 하위 컬렉션 FFF4:0005/6/7/13/15/16 |
| 08 | FF0B:0101 | Surface Touch G6 Firmware Update (CFU) | In/Out/Feature 95·96·98·101 |
| 09 | 000D:0002 Pen, 하위 컬렉션 000D:0020 Stylus | Surface Touch Pen Device | 표 1.3 |
| 0A | FFA1:0060 | Surface Pen Cfu Over Ble LC Connection | preparsed data 없음(UMDF 드라이버가 쥐고 있다) |
| 0B | FF0F:0051 | Surface HID Pen ID | Feature 102: 8비트 × 2 + 32비트 × 14 |

근거: `docs/reference/pnp-devices.csv`의 `HID\VID_045E&PID_0C52&ColNN&UP:..._U:...`, `hid-caps.ps1 -Filter 'dev_51d0'`.

리눅스(ithc)가 컨트롤러에서 받는 디스크립터(1288 B)에는 애플리케이션 컬렉션이 9개 있다(측정). Col01과 Col02(FFFF:0001, 리포트 90·91·92)가 없고,
Col03–Col0B에 해당하는 9개가 같은 순서, 같은 리포트 ID와 크기로 나온다. 디스크립터는 전역 항목 뒤에 FF0B:000B 컬렉션으로 시작한다.
앞의 두 컬렉션은 윈도우 THC 드라이버가 덧붙인 것으로 본다(추정, 윈도우 쪽에서 확인하지 않음). 따라서 1.1의 "그대로 올린다"와 이 표의 Col 번호는
리눅스에 그대로 옮겨지지 않는다. 윈도우에서 읽지 못한 Col0A는 16비트 값 하나(FFA1:0003)로 된 Input 88이다(측정).

### 1.3 펜 컬렉션 Col09, 리포트 ID 1 (16 B)

| usage | 의미 | 논리 범위 | 물리 범위와 단위 |
|---|---|---|---|
| 0D:42 | Tip Switch | 1비트 | |
| 0D:44 | Barrel Switch (측면 버튼) | 1비트 | |
| 0D:45 | Eraser | 1비트 | |
| 0D:3C | Invert | 1비트 | |
| 0D:32 | In Range | 1비트 | |
| 01:30 | X | 0..9600 | 0..2739 × 10⁻² cm (27.39 cm) |
| 01:31 | Y | 0..7200 | 0..1826 × 10⁻² cm (18.26 cm) |
| 0D:30 | Tip Pressure | 0..4096 | 단위 없음 |
| 0D:3D / 0D:3E | X Tilt / Y Tilt | 0..18000 | −9000..9000 × 10⁻² 도 |
| 0D:56 | Scan Time | 0..65535 | 10⁻⁴ s |
| FF00:01 | 벤더 | 8비트 | |

Transducer Serial Number(0D:5B)는 없다. 펜 식별은 Col0B Feature 102와 Col07이 맡는다.

### 1.4 HEAT 메타데이터 (Feature 6, 119 B)

같은 바이트가 `HKLM\SYSTEM\CurrentControlSet\Enum\HID\VEN_8086&DEV_51D0&...&Col04\...\Device Parameters\Heat\CurrentParams`에 저장되어 있고 `HidD_GetFeature(6)`로 읽은 값과 일치한다. iptsd의 `protocol::hid::Frame` + `protocol::metadata::Frame` (105 B) 구조로 그대로 풀린다.

| 필드 | 값 |
|---|---|
| HID 프레임 | size 0x77, type 0 (중첩) → size 0x70, type 2 (Metadata) |
| rows × columns | 46 × 68 |
| width × height | 27389 × 18259 (mm×100) = 27.389 × 18.259 cm |
| unknown_byte | 1 |
| transform (xx, yx, tx, xy, yy, ty) | 408.79, 0, 0, 0, 405.76, 0 (= 27389/67, 18259/45). 음수 값이 없다 → InvertX/InvertY = false |
| 알 수 없는 float 16개 | 178, 182, 180, 1, 178, 182, 180, 1, 90, 171, 100, 20, 172, 177, 175, 2 |

### 1.5 그 밖의 Col04 피처 값 (윈도우 동작 중, 승격한 `HidD_GetFeature`)

| ID | 값 | 해석 |
|---|---|---|
| 5 | `01` | 멀티터치(히트맵) 모드. iptsd와 ithc의 set-mode와 같은 리포트 |
| 9 | `01 00 …` | 알 수 없음 |
| 17 | `01 00 90 01 …`, 그리고 0x22 위치부터 `Heat\VendorSpecific\RecentPens`와 같은 펜별 바이트 | 0x90은 iptsd의 `report::Type::Button`과 같은 값이다. 호스트가 디지타이저에 써 넣는 펜별 설정으로 보인다(추정) |

리눅스에서 읽은 값(측정, `HIDIOCGFEATURE`): Feature 5 = `01`, Feature 9 = `01 00 …`로 윈도우와 같고, Feature 17은 64 B 전부 0이다.
이후 바로잡음([pen-vendor-exchange.md](pen-vendor-exchange.ko.md) 1절): Feature 9는 호스트가 디지타이저에 `8e …` 메시지(디스플레이 상태, 그리고 펜이 있는 동안의 펜 피드백)를 보내는 리포트이고, Feature 17은 호스트가 쓰지 않는다: 펌웨어가 마지막 디스플레이 상태 메시지를 그 안에 되돌려 준다(리눅스에서 측정). 리눅스에서 전부 0이라는 것은 그런 메시지가 보내진 적이 없다는 뜻이다.

### 1.6 레지스트리의 터치 프로세서 설정

Col04 HEAT 키 아래에 있는 값은 `CurrentParams`, `SoftwareProcessor`, `VendorSpecific\FastHostId`, `VendorSpecific\RecentPens`뿐이다(압력 곡선은 설정되어 있지 않다).

### 1.7 THC 장치 매개변수와 ACPI

| 항목 | 값 | 근거 |
|---|---|---|
| THC 드라이버 매개변수 | `MiniMumResetAssertMs = 150`, `LowPowerLTRValue = 1023`, `UseTICReportDescriptorOnly = 1` | `Services\IntelTHCBase\Parameters` |
| 장치 매개변수 | SPI 읽기·쓰기 속도 2..3, IO 모드 마스크 7 (single/dual/quad), `SpiReadMaxPacketSizeSupported = 128`, `MSISupported = 1`, `WakeScreenOnInputSupport = 1`, `SystemInputSuppressionEnabled = 1` | `Enum\PCI\VEN_8086&DEV_51D0...\Device Parameters` |
| ACPI THC0 | `_ADR 0x00100006`. `_DSM`은 공용 `PCIC/PCID` 하나뿐이다 — HIDSPI(`6e2ac436…`), QuickSPI(`300d35b7…`), LTR(`84005682…`) DSM이 없다. `_CRS` GpioInt Edge ActiveHigh pin 0x131. 전원 리소스 `PRTP`: `_ON`이 GPIO 0x090C0009를 1로 설정하고 `_OFF`는 아무것도 하지 않는다. `_S0W 3` | DSDT, 장치 `THC0` |
| ACPI THC1 | `00:10.7`, HIDSPI/QuickSPI/LTR DSM이 있다(`TMD1 == 1`일 때). 이 기기에는 51D1 장치가 없다 | DSDT, 장치 `THC1` |
| 터치 펌웨어 | CFU 컴포넌트 11, 현재 = 제공 버전(`FirmwareUpdateStatus = 5`) | `Col08\Device Parameters\SurfaceCFUOverHid` |

DSDT는 이 저장소에 없다. 자기 기기에서 [`tools/windows/dump-acpi.ps1`](../../../tools/windows/dump-acpi.ps1)로 덤프하고 디컴파일하거나, <https://github.com/linux-surface/acpidumps>(디렉터리 `surface_pro_9_intel`)를 본다.

### 1.8 Slim Pen 2 (BLE, `045E:0C0F` rev 0596)

윈도우 동작 중에는 Feature 86 = 0, 112 = `03`, 115 = FastHostId다. 리눅스에서는 112 = `02`, 115 = `fe ff`이고, 86은 리포트 ID 한 바이트만 돌아온다(측정). 이후 확립된 것([pen-vendor-exchange.md](pen-vendor-exchange.ko.md) 2절): Output 111의 16 B는 호스트가 만들어 그대로 보내는 페어링 키이고, Feature 112의 비트 0010은 호스트가 설정한다. 펜을 본딩하는 채널은 Type Cover가 가진 이 컬렉션의 사본이다: 그 Feature 86에 호스트 주소를 쓰면 커버가 슬롯에 있는 펜을 알린다.

GATT 서비스(PnP 노드): `1800`, `1801`, `180A` Device Information, `180F` Battery, `1812` HID, 벤더 `e7661000-3f85-40f5-8745-284e9095a1e2`, `e7661100-…`, `e7661200-…`, `e7661201-…`, `7a441000-7fc2-45bd-83e6-d6d78c5669d1`.

| 벤더 UUID | 쓰임(추정) |
|---|---|
| 서비스 `e7661100-…`, 특성 `e7662100`–`e7662104` | 펜 펌웨어 CFU |
| `e7661201-…`, `e7662301-…`, `e7660010-…` | 펜 텔레메트리 |
| `e7661000-…`, `7a441000-…` | 알 수 없음 |

HID over GATT 컬렉션(펜이 연결되어 있는 동안에만 생긴다. 펜이 잠들어 있어서 윈도우에서 capability를 읽지 못했다):

| Col | TLC | 윈도우 이름 |
|---|---|---|
| 01 | 0001:0006 Keyboard | Surface HID Keyboard (꼬리 버튼) |
| 02 | FF0B:0100 | Surface Pen Generic Device |
| 03 | FF0B:0101 | SurfacePen0C0F Firmware Update |
| 04 | FF0B:0053 | HID-compliant vendor-defined device |
| 05 | 000D:0020 Stylus | HID-compliant device (햅틱 컬렉션이 여기 있는 것으로 본다, 추정) |

윈도우에서 펜–호스트 본딩에는 페어링 모드가 필요 없다: 펜을 Type Cover의 펜 슬롯에 놓으면 본딩된다(관찰). 커버에는 FFF4:0001 컬렉션의 자체 사본과 "Surface HID Pen Bluetooth OOB Coupling" 컬렉션(FFF4:000A)이 있다. `SurfacePenBleLcAddrAdaptationDriver`는 디지타이저와 커버의 FFF4:0001 컬렉션에 붙는다.
펜은 이를 위해 호스트마다 두 번째 주소를 쓴다. 그 주소를 만드는 방법과 리눅스에서 동작하는 결합 순서는 [pen-vendor-exchange.md](pen-vendor-exchange.ko.md) 2절에 있다.

## 2. 현재의 linux-surface

| 구성요소 | 하는 일 | 위치 |
|---|---|---|
| ithc | `51d0`에 붙는다. THC0에 HIDSPI DSM이 없으므로 `use_quickspi = false` → 레거시(IPTS) 모드. 장치에서 HID 디스크립터를 읽어 `hid_device`(BUS_PCI, 045E:0C52)를 등록한다. Feature get/set과 Output set을 지원한다 | linux-surface `patches/7.3/0006-ithc.patch:1217`–1235 (ID 표), 1391, 1754–1761 (`acpi_check_dsm`), 716–776 (`raw_request`), 2731 (`0x51d0`) |
| ithc LTR | ACPI LTR DSM이 없으므로 기본값이 적용된다: active 50 µs, idle 100 ms. 리셋: NRESET을 풀고 `irq_cause`를 기다린다. 실패하면 1 s 쉬고 다시 시도한다(최대 6회) | `0006-ithc.patch:1404`–1415, 1032–1049 |
| 업스트림 intel-thc-hid | `51d0`을 모른다(QuickSPI/QuickI2C는 더 새로운 플랫폼만 다룬다) | 커널 `drivers/hid/intel-thc-hid/` |
| iptsd 장치 판별 | `0D:56`+`0D:61` Input = 터치 데이터, `FF00:C8` 1 B Feature = 모드, `0D:63` Feature = 메타데이터. Col04와 정확히 맞는다 | iptsd `src/ipts/protocol/descriptor.hpp:21`–61 |
| iptsd 메타데이터 | rows/cols/width/height/invert만 쓴다. 알 수 없는 float 16개는 버린다 | `src/ipts/parser.hpp:182`–197, `src/core/linux/config-loader.hpp:37`–41 |
| iptsd 프리셋 | SP9(`0x0C52`)용 프리셋이 없다. 메타데이터에 의존한다 | `etc/presets/` (`0C52`에 맞는 것이 없다) |
| iptsd 터치 기본값 | `ActivationThreshold 40`, `DeactivationThreshold 36`, `OrientationThresholdMax 15`. 그런데 `etc/iptsd.conf`의 주석은 24/20/5라고 한다 | `src/core/generic/config.hpp:41`–48, `etc/iptsd.conf:87`, 96, 132 |
| iptsd 손바닥 | 접촉 크기와 종횡비만 검사한다. `DisableOnPalm`과 `DisableOnStylus`의 기본값은 false다 | `config.hpp:29`–30, `src/apps/daemon/touch.hpp:246`–254, `daemon.hpp:64` |
| iptsd 펜 (DFT) | 위치 = 0x06 창의 보간, 기울기 = 두 번째 송신기의 위치와 `dft_tilt_distance 0.6` cm, 압력 = 0x0B의 주파수 보간(곡선 없음), 버튼/지우개 = 0x09 창의 위상, MPP2 버튼 = 0x0A 창, MPP2 접촉 = 0x07 창 | `src/core/generic/dft.hpp:108`–309, `config.hpp:61`–69 |
| iptsd 펜 uinput | X 0..9600, Y 0..7200, 압력 0..4096, 기울기 ±9000, `BTN_STYLUS`, `BTN_TOOL_RUBBER`. 해상도는 메타데이터의 width/height로 계산한다 | `src/apps/daemon/stylus.hpp:26`–72 |
| 펜 햅틱 | 커널의 `hid-haptic`은 hid-multitouch 터치패드 전용이다(`HID_HAPTIC` "Haptic touchpad support"). BLE 펜에는 붙지 않는다. iptsd에도 햅틱 코드가 없다(`src/meson.build:189`의 `use_haptic=disabled`는 디버그 도구용 SDL 옵션일 뿐이다) | 커널 `drivers/hid/Kconfig:95`–101, `drivers/hid/hid-multitouch.c:608` |
| 펜 BLE | BlueZ HOGP를 거치는 일반 HID. 수동 페어링(꼬리 버튼 길게 누르기). 자동 본딩이나 OOB 본딩은 없다 | linux-surface #1656, #1066 |
| 위키, SP9 | 터치가 오동작하면 `[Contacts] ActivationThreshold=24, DeactivationThreshold=20, OrientationThresholdMax=5`를 권한다 | linux-surface 위키 `Surface-Pro-9.md:27`–40 |

## 3. 차이

| # | 틀렸거나 빠진 것 | 근거 | 영향 | 채우는 방법 | 확신도 | 리눅스에서 확인 |
|---|---|---|---|---|---|---|
| 1 | SP9용 iptsd 프리셋이 없고, 코드 기본값의 터치 임계값(40/36/15)이 문서와 위키의 값(24/20/5)과 다르다 | 2절의 iptsd 터치 기본값, 위키 | 가벼운 터치와 스와이프가 누락된다(iptsd #171) | `etc/presets/surface-pro-9.conf`: `[Device] Vendor=0x045E Product=0x0C52`, `[Contacts] ActivationThreshold=24 DeactivationThreshold=20 OrientationThresholdMax=5`. Width/Height는 설정하지 않는다: 메타데이터로 충분하다 | 확인됨(값이 다르다). 최적값은 추정 | `iptsd-calibrate`와 `libinput debug-events`로 가벼운 탭의 누락 비율을 비교한다 → 측정: 프리셋이 `/etc/iptsd.d/surface-pro-9.conf`로 로드되고, 24/20/5에서 접촉 없이 150초 동안 유령 터치가 0건이었다. 일상 사용에서 이상을 느끼지 못했다(관찰). 기본값과 비교해 누락된 탭과 스와이프를 센 것은 미확인(TOUCH-1) |
| 2 | (5절에서 채움.) 펜 압력 곡선, 기울기 보정 압력, 힘 없는 접촉(zero-force contact)이 없다. iptsd의 압력은 주파수 보간의 선형 값이다 | 5.2, `dft.hpp:233`–248 | 필압 감각과 첫 획의 시작이 윈도우와 다르다 | iptsd에 `[Stylus] PressureCurve` 같은 설정을 추가하거나(감마/스플라인 후처리), libinput 태블릿 압력 곡선(`libinput` pressure range quirk, GNOME/KDE 펜 압력 곡선)으로 보정한다 | 확인됨(기능이 없다). 수치는 알 수 없음 | `evtest`로: 획이 시작되는 최소 ABS_PRESSURE, 같은 힘에서의 값 분포 → 측정: iptsd 가상 스타일러스의 ABS_PRESSURE 범위는 0..4096이다(선언). 4096 도달과 획 시작 압력은 미확인(PEN-1) |
| 3 | (5절에서 채움.) 기울기 필터가 없다. `TiltDistance 0.6` cm는 SP9과 Slim Pen 2에 대해 확인된 값이 아니다 | 5.2, `config.hpp:69` | 기울기 값의 떨림, 각도 오차 | 메타데이터의 알 수 없는 float(178/182/180 …)이 기울기나 송신기와 관련 있는지 확인한 뒤 프리셋에 `[DFT] TiltDistance`를 설정한다. iptsd에 중앙값 필터를 추가한다 | 추정 | 각도기로 펜을 30/45/60°에 고정하고 ABS_TILT_X/Y를 기록한다 → 측정: ABS_TILT_X/Y 범위 −9000..9000, 해상도 5730(선언). 각도와의 비교는 미확인(PEN-2) |
| 4 | 측면 버튼 오검출에 대한 기본값 | iptsd #102, #99 (사용자마다 2000에서 20000까지), `config.hpp:64`·67 | 그리는 중에 엉뚱한 우클릭이 생긴다 | SP9 프리셋에 `[DFT] ButtonMinMag` 값을 정한다(측정이 필요하다). 그 전에 Slim Pen 2가 MPP2 경로(`Mpp2ButtonMinMag`)를 쓰는지 알아낸다 | 확인됨(이슈). 값은 추정 | `iptsd-dump`로 버튼을 누른 상태와 뗀 상태에서 0x09와 0x0A 창의 크기를 모은다 → 측정: `BTN_STYLUS`가 선언되어 있다. 버튼을 누른 채 그리기가 동작하고(관찰, PEN-3), 펜이 범위에 들어올 때 나타나던 엉뚱한 버튼은 iptsd 패치 0017 뒤에 사라졌다(5.3). 30 s 동안의 오검출 횟수는 세지 않았다 |
| 5 | 손바닥 판정이 크기와 종횡비 규칙뿐이다. 윈도우는 필기하는 손도 안다(펜 및 Windows Ink의 설정) | 윈도우 설정 | 펜을 쓰는 동안 손바닥 터치가 입력으로 받아들여진다 | 첫 단계: 프리셋에 `[Touchscreen] DisableOnStylus = true`(펜이 근접해 있는 동안 터치를 막는다). 장기적으로: iptsd에 펜 위치를 기준으로 손 쪽 영역을 막는 기능(handedness)을 추가한다 | 확인됨(기능이 다르다). 효과는 추정 | 펜을 호버하고 손바닥을 화면에 댄 채 `libinput debug-events`에 터치 이벤트가 나오는지 → 측정: 드롭인이 `DisableOnStylus = true`로 덮어쓴다(로드 순서는 저널에서, 덮어쓰기는 코드를 읽어서). 효과는 미확인(TOUCH-2) |
| 6 | 펜 햅틱이 지원되지 않는다 | 1.1, #1066 (리포트 65로 수동 진동을 얻었다), 커널의 `HID_HAPTIC`은 터치패드 전용. 윈도우 ETW 분석: [pen-ble-trace.md](pen-ble-trace.ko.md) | 진동이 없다 | 단기: BLE 펜의 hidraw에 리포트 65를 쓰는 사용자 공간 도구(잉킹 중 시작/정지, 세기). 장기: `hid-haptic`을 Stylus TLC의 Simple Haptic Controller까지 넓히거나 FF 장치로 노출한다. 펜의 디스크립터를 얻는 것이 먼저다. 시제품: [userspace/pen](../../../userspace/pen/README.ko.md) | 확인됨(없다). 프로토콜 세부는 추정 | `/sys/class/hidraw/*/device/report_descriptor`를 `hid-decode`로 풀어 0x0E 페이지의 usage를 확인한 뒤 리포트 65를 쓴다 → 관찰(펜의 hidraw에 직접 쓰기, PEN-9): 리포트 65 Manual Trigger의 클릭(서수 3)은 느껴진다. ink-continuous(서수 9)는 윈도우 캡처와 같은 바이트로도, 세기 255로도 느껴지지 않았다. Feature 65의 Auto Trigger에 9를 쓰면 획을 긋는 동안 약하고 띄엄띄엄한 진동이 온다: 윈도우의 연속 진동과 다르다. 파형 9–13 사이, 세기 100/255 사이의 차이는 느껴지지 않았다. **이후 해결됨**(관찰): 원인은 리포트 65가 아니라 디지타이저였다. 호스트가 Feature 9로 펜의 속도를 디지타이저에 되먹이면(차이 11) 연속 파형이 재생된다. 이것은 기기 도우미나 `surface-pen-feedback`이 한다. 윈도우가 잉킹 중에 쓰는 값을 캡처했고, 여기서 시도한 값이 그것이다([pen-vendor-exchange.md](pen-vendor-exchange.ko.md) 1절, 5절) |
| 7 | 디지타이저(Col07)를 거치는 펜 자동 본딩과 키보드 충전기를 거치는 OOB 본딩이 구현되어 있지 않다 | 1.8, Col07 capability. 윈도우 ETW 분석: [pen-ble-trace.md](pen-ble-trace.ko.md) | 페어링이 수동이고, 펜이 잠든 뒤의 재연결이 느리다(#1656의 "윈도우는 다른가"에 대한 단서: 윈도우는 BLE 밖의 디지타이저 채널로 펜의 주소를 얻는다) | 사용자 공간 데몬: ithc hidraw에서 Col07 Input 84/110(펜 ID + 6 B 주소)을 읽고 BlueZ D-Bus로 그 주소에 연결하고 페어링한다. 호스트 주소 Feature는 형식이 정해지기 전에는 쓰지 않는다. 시제품: [userspace/pen](../../../userspace/pen/README.ko.md) | 확인됨(윈도우 동작). 리포트의 의미는 추정 | 리눅스에서 펜이 닿을 때 ithc hidraw에 리포트 84/110이 오는지 확인한다(읽기만) → 측정: ithc 디스크립터에 FFF4:0001 컬렉션과 Input 84·110(각 12 B)이 있다. 오는지는 미확인(PEN-7). 손으로 하는 페어링은 동작한다: 꼬리 버튼을 길게 눌러 펜을 페어링 모드로 넣고 `NoInputNoOutput` 에이전트로 본딩한다(2/2, 에이전트가 없으면 `AuthenticationFailed`). 배터리는 96 %로 보인다(PEN-5). 디지타이저에서는 Feature 86·112를 SET해도 다시 읽으면 그대로이고, 획을 그어도 Input 84·110이 오지 않는다(윈도우가 쓰는 바이트를 모른 채 추측한 형식이었다). 페어링 모드로 본딩한 펜은 약 80 s 뒤 스스로 끊고(0x13), 그 뒤에는 집어 들어도, 그려도, 꼬리 버튼을 눌러도 광고하지 않는다. **이후 바로잡음**([pen-vendor-exchange.md](pen-vendor-exchange.ko.md) 2–4절, 측정): Type Cover의 펜 슬롯을 거치면 페어링 모드 없이 본딩된다(커버가 가진 이 컬렉션의 사본 + LE legacy OOB 페어링, 커널 패치 0023. 펜을 슬롯에 넣으면 기기 도우미가 이를 실행한다). 그렇게 본딩되고 호스트가 identity key를 준 펜은 50 s 유휴 끊김 뒤 집어 들자 3.5 s 만에 재연결되었다. 윈도우가 재연결 때 하는 교환은 펌웨어 갱신 확인이지 광고의 조건이 아니다 |
| 8 | 펜 식별(Col0B Feature 102, RecentPens)을 BLE 펜과 잇는 것이 없다 | 1.2, 1.5 | 펜별 설정이 없고, 햅틱을 특정 펜에 보낼 방법이 없다 | #7과 같은 데몬에서 펜 ID ↔ BLE 장치 매핑 | 추정 | 다른 펜을 화면에 대면 Feature 102 GET 값이 바뀌는지 → 측정: Feature 102는 59 B이고 0이 아닌 바이트가 14개다(값은 기기 고유라 적지 않는다). 다른 펜으로 하는 시험은 미확인 |
| 9 | 꼬리 버튼은 BLE 키보드 컬렉션으로만 온다. 윈도우에서는 Surface 앱이 한 번/두 번/길게 누르기를 동작에 매핑한다 | 1.8 Col01 Keyboard | 리눅스에서는 키 조합만 들어온다 | 들어오는 키 조합을 `evtest`로 확인한 뒤 데스크톱 단축키로 쓰거나 hwdb `KEYBOARD_KEY_…`로 다시 매핑한다 | 확인됨(경로). 키 코드는 추정 | `evtest`, 꼬리 버튼 한 번, 두 번, 길게 → 측정(PEN-6): `Surface Slim Pen 2 Keyboard`로, 한 번 Meta+F20, 두 번 Meta+F19, 길게 Meta+F18 |
| 10 | 메타데이터의 알 수 없는 float 16개를 버린다 | 1.4, `parser.hpp:182` | 의미를 모른다. 기울기나 주파수 매개변수일 수 있다 | iptsd에 디버그 출력을 추가해 값을 기록하고 다른 Surface 기기와 비교한다 | 추정 | `iptsd-dump`의 메타데이터 출력에 같은 값이 나오는지 → 측정: `hidraw` Feature 6으로 읽은 알 수 없는 float 16개가 윈도우 값과 같다. `iptsd-dump`는 실행하지 않았다 |
| 11 | iptsd가 Col04 Feature 9·17을 다루지 않는다 | 1.5 | Feature 9는 호스트의 펜 피드백(그 가운데 펜의 속도)을 나른다. 이것이 없으면 Slim Pen 2가 연속 햅틱 파형을 재생하지 않는다. Feature 17은 펌웨어가 되돌려 주는 값이지, 처음 추정한 것처럼 펜별 설정이 아니다([pen-vendor-exchange.md](pen-vendor-exchange.ko.md) 1절) | 기기 도우미([helper.md](../../helper.ko.md)), 또는 그것이 없으면 `surface-pen-feedback`([userspace/pen](../../../userspace/pen/README.ko.md))이 Feature 9에 펜 속도를 쓴다. iptsd 자체는 아무것도 보내지 않는다 | 추정 | `hidraw` GET_FEATURE 9·17 → 측정: Feature 9는 윈도우와 같고 17은 전부 0이다(1.5). Feature 17을 GET하면 ithc가 ID만 든 1 B 응답을 하나 더 넘겨 dmesg에 `hid_input_report failed with -22`가 남고, 바로 뒤의 Feature 읽기가 그 1 B를 받을 수 있다(3회 중 3회 재현). 패치 0018을 적용하면: Feature 17·112를 연달아 읽어도 모든 응답이 요청한 리포트의 것이고 `hid_input_report failed` 줄은 0줄이다(측정). 펌웨어가 두 번째 응답을 보내는 이유는 미확인 |
| 12 | 펌웨어 자체의 Col06(단일 터치)과 Col09(네이티브 펜)도 커널 hid-multitouch 입력 장치로 잡힐 수 있다 | 1.2, hid-core 그룹 선택 | 멀티터치 모드에서 이 리포트들이 오면 iptsd uinput 장치와 입력이 중복된다 | 온다면: ithc에서 그 컬렉션들을 숨기거나 hwdb/udev `LIBINPUT_IGNORE_DEVICE=1` | 추정 | `libinput list-devices`에 "IPTS"/"045E:0C52" 커널 장치가 있는지, `evtest`로 그 장치에 이벤트가 나오는지 → 측정: 커널 쪽 장치가 실제로 있다(`Intel Touch Host Controller Touchscreen`·`… Stylus`, hid-generic). libinput이 이들을 터치 장치와 태블릿 장치로 받고 컴포지터가 연다. 실행 중인 시스템에서 이들의 evdev 상태에는 이벤트의 흔적이 없었다(X, Y, 압력 모두 0). 접촉 중에 이벤트가 오는지는 미확인(PEN-8). 커널 쪽 스타일러스의 기울기 범위는 0..18000이어서 원점이 iptsd 장치(−9000..9000)와 다르다 |
| 13 | LTR과 리셋 타이밍이 다르다: 윈도우 `LowPowerLTRValue 1023`, `MiniMumResetAssertMs 150` / ithc idle 100 ms, 명시적인 리셋 유지 시간 없음 | 1.7, 2절 | DMA RX timeout, 복귀 뒤 리셋 실패의 가능성 | 문제가 생기면 모듈 매개변수 `ithc.idleltr=`, `ithc.activeltr=`로 조정한다. 실패가 재현되면 150 ms 리셋 유지를 패치로 추가한다 | 추정 | `dmesg | grep ithc`의 "DMA RX timeout", "failed to reset" → 측정(TOUCH-3): s2idle 17회 뒤 두 줄 모두 0. 복귀 뒤 터치와 펜이 동작하는지는 미확인 |
| 14 | 입력으로 화면 깨우기(`WakeScreenOnInputSupport`)와 GpioInt 0x131을 쓰지 않는다 | 1.7 | 화면이 꺼진 동안 터치로 깨울 수 없다 | 필요하면 ithc에 GPIO 깨우기 지원 | 추정 | 펜이나 터치가 s2idle에서 기기를 깨우는지 → 측정: `0000:00:10.6`의 `power/wakeup` = disabled. ithc에는 깨우기 설정 코드가 없으므로 깨어나지 않을 것으로 본다(추정, TOUCH-4) |
| 15 | 터치 펌웨어와 펜 펌웨어를 갱신하는 경로가 없다(CFU over HID, CFU over BLE GATT) | 1.1, 1.8 | 리눅스에서 펌웨어를 갱신할 수 없다(윈도우에서 해야 한다) | fwupd에 Surface CFU 플러그인이 있는지 확인한다. 없으면 윈도우에서 갱신한다 | 확인됨(경로). fwupd 지원은 미확인 | `fwupdmgr get-devices` → 측정: 시험 시스템에 fwupd가 설치되어 있지 않다. nixpkgs fwupd 2.1.6의 `cfu` 플러그인 quirk에 `0C52`나 `0C0F` 항목이 없으므로 설치해도 장치가 목록에 나오지 않을 것으로 본다(추정, 실행하지 않음) |

## 4. 리눅스 설치 뒤 시험 항목

1. `dmesg | grep ithc`: 레거시 모드로 붙는지, config 줄의 `device_id = $TIC`, product `0x0c52`, 오류 플래그.
   → 측정: `no ACPI config, using legacy mode`. config 줄은 `device_id` 0x43495424 (`$TIC`), product 0x0c52, `error` 0x00000000이다.
2. `cat /sys/bus/hid/devices/*0C52*/report_descriptor | hid-decode`의 디스크립터가 표 1.2의 Col03–Col0B(컬렉션 9개, 리포트 ID)와 같은지.
   → 측정: 9개 컬렉션의 TLC, 리포트 ID, 크기가 표와 같다. Col01과 Col02는 없다(1.2).
3. iptsd 메타데이터: rows 46, columns 68, width 27.389, height 18.259, 반전 없음.
   → 측정: Feature 6 (120 B)의 rows 46, columns 68, width 27389, height 18259, transform 408.79/405.76 (반전 없음)이 1.4와 같다.
4. 터치: 기본값과 24/20/5 사이에서 놓친 가벼운 탭과 세 손가락 스와이프를 비교한다.
   → 세지 않았다(TOUCH-1). 일상 사용의 터치: 이상을 느끼지 못했다(관찰).
5. 펜: `evtest`로 압력이 0..4096에 이르는지, 기울기 ± 각도, 측면 버튼 오검출(30초 동안 계속 그릴 때 BTN_STYLUS가 튀는 횟수), 지우개 끝의 `BTN_TOOL_RUBBER`.
   → 5절의 iptsd 패치로: 필기, 그리는 동안 누른 측면 버튼, 지우개 끝이 동작한다(관찰, PEN-1, PEN-3, PEN-4). 4096 도달, 실제 각도에 대한 기울기(PEN-2), 30초 동안의 버튼 오검출 횟수는 기기에서 재지 않았다. 5.3절의 캡처 재생이 측정이다.
6. `libinput list-devices`에 커널 쪽 0C52 입력 장치가 나오는지, 이벤트가 중복되는지.
   → 측정: 있다(차이 12). 이벤트가 중복되는지는 미확인(PEN-8).
7. BLE: 페어링 뒤 `hid-decode`로 펜 디스크립터를 얻는다(Col05 Stylus 아래의 0x0E 햅틱 usage). 리포트 65로 진동, 꼬리 버튼 키 조합, 배터리(`upower -d`).
   → 차이 6, 7, 9. 페어링, 배터리, 꼬리 버튼은 동작한다. 페어링 모드로 본딩한 펜은 재연결되지 않고, 커버의 펜 슬롯으로 본딩한 펜은 재연결된다. 클릭은 동작하고, 연속 파형은 디지타이저 피드백과 함께 동작한다([pen-vendor-exchange.md](pen-vendor-exchange.ko.md)).
8. 펜이 닿을 때 ithc hidraw에 리포트 84/110이 오는지(읽기만).
   → 미확인(PEN-7).
9. s2idle 진입과 복귀 뒤 터치와 펜의 회복, `fwupdmgr get-devices`의 터치와 펜.
   → s2idle 뒤의 커널 로그는 차이 13을 본다. `fwupdmgr`는 시험 시스템에 없다(차이 15).

## 5. 펜 처리 경로: 윈도우와의 비교와 iptsd 패치

2절의 "iptsd 펜 (DFT)" 행은 패치 전 상태다. [userspace/iptsd](../../../userspace/iptsd/README.ko.md)의 패치 0001–0017이
아래 내용을 바꾼다. Rust 데몬 [sp9-digitizerd](../../digitizerd.ko.md)는 같은 처리 경로를 구현한다.

### 5.1 원시 프레임

디지타이저는 66.6 Hz (15.014 ms)로 프레임을 보낸다. 한 프레임에는 다음 DFT 창이 이 순서로 들어 있다.

| 창 | 내용 | 프레임 안의 시각 |
|---|---|---|
| 0x06 Position | 25 kHz의 펜 끝, 8행 | 0 |
| 0x09 Button | 4행 | |
| 0x07 PositionMPP_2 | 10행. 0행 펜 끝(161.4 kHz), 1행 링, 2행 "힘 없음" 톤, 3행 "힘 있음" 톤 | +2.88 ms |
| 0x0A BinaryMPP_2, 두 번 | 16행 | +3.72, +4.42 ms |
| 0x0B Pressure | 16행. 0–5행 압력 톤, 6행 "힘 없음" 톤, 7–15행 디지털 비트 | +7.42 ms |
| 0x08 | 두 번째 MPP v2 위치 창(165.9 kHz) | +10.12 ms |

### 5.2 기하와 맞춰야 할 동작

리눅스에 필요한 수치는 프리셋
[`surface-pro-9.conf`](../../../userspace/platform/iptsd/surface-pro-9.conf)의 값이다. 기하:

| 항목 | 값 |
|---|---|
| 화면 좌표 | 안테나 번호 × 안테나 간격 + 첫 안테나의 위치(가로 4.0748 mm와 0.44 mm, 세로 4.0158 mm와 0.94 mm) |
| 기울기 | 같은 창에서 펜 끝과 링 사이의 거리로 구한다. 링은 펜 위쪽으로 9.098 mm에 있다 |

같은 펜 움직임에 대해 윈도우가 내는 것(캡처 재생으로 비교, 5.3): 두 MPP v2 창 모두에서 얻은 위치(한 프레임에 두 번),
떨림이 적은 기울기, 좌표가 움직이지 않는 멈춘 펜, 힘 없이 시작하는 획(zero-force contact), 그리고 바닥값이 아니라
획의 시작부터 올라가는 압력.

### 5.3 iptsd 패치 뒤

캡처를 재생해 측정했다. 기준은 같은 원시 프레임에 대해 윈도우가 보고하는 값이다.

| 항목 | 전 | 후 |
|---|---|---|
| 위치 보고 | 초당 67 | 초당 133 |
| 위치(필터 전, 필기 구간의 중앙값) | 가장자리에서 가로 최대 0.44 mm, 세로 최대 0.94 mm 어긋남 | 0.04–0.05 mm |
| 기울기 | 9–32° 너무 크고, 표본 사이 떨림 3–7° | 차이의 중앙값 2° 안, 떨림 1–2° |
| 획 수(기울인 펜으로 필기) | 12 | 19 (윈도우 19) |
| 획 수(작고 가벼운 글씨) | 47 | 50 (윈도우 53) |
| 가벼운 힘에서의 압력 | 1.8배 | 1.0배 |
| 압력 바닥값에서 시작하는 획 | 100 % | 0–6 % |
| 멈춘 펜의 떨림(중앙값) | 0.029 mm | 0 |

- 칼만 필터(`InkFilter`)는 구현되어 있고 프리셋은 이를 끈다: 켜면 출력이 윈도우와 0.05–0.07 mm까지 맞지만
  0.16–0.24 mm 뒤처진다. 기기에서는 흔들림에 눈에 보이는 차이가 없었고 선이 더 늦게 따라왔다(관찰).
- 윈도우와의 0.1 mm 이하의 남은 위치 차이는 재현하지 않는다.
- 접촉은 거리 추정이 아니라 펜 끝 신호의 세기로 판정한다. 기준은 펜마다 힘이 실린 프레임에서 배운 값이다.
  이 펜에서는: 5 mm 호버에서 0.09–0.30, 유리에 얹었을 때 0.85–1.01, 글자 사이에서 펜을 드는 순간 0.65 이하.
- 안테나 칸마다 되풀이되는 오차(느린 대각선이 물결 모양으로 나온다)는 패치 0015가 없앤다.
  곧은 자를 대고 그은 획의 편차는 보통의 필기 각도에서 전 0.078–0.090 mm rms, 후 0.026–0.061 mm였다.
  펜을 약 45°까지 눕히면 0.050–0.155 mm, 눕히고 아주 느리게 그으면 0.34 → 0.21 mm.
- 가볍게 이어 쓴 글씨: 패치 0016 전에는 글자 아홉 개가 획 12개로 나왔다(펜이 힘 보고를 멈춘 15–60 ms의 끊김 세 번).
  패치 뒤의 캡처에는 획 안의 끊김이 없다.
  펜이 범위에 들어올 때 40 ms 동안 나타나던 측면 버튼(그리기 애플리케이션을 선택 모드로 바꾸던 것)은
  패치 0017 뒤의 캡처에서 사라졌다.
- 남은 차이: 작고 가벼운 글씨의 짧은 틈 세 곳은 신호 세기로 가를 수 없다. 힘 없이 유리에 얹어 둔 펜은
  접촉 상태로 남는다.
- 재생으로 다루지 못한 것: 측면 버튼을 누른 상태, 지우개, 화면 가장자리, 손바닥, 다른 펜, 회전한
  화면.
- 기기에서: 그리기 애플리케이션에서의 필기, 그리는 동안 누른 측면 버튼, 지우개 끝을 손으로
  시도했다([test-results.md](../../test-results.ko.md) PEN-1, PEN-3, PEN-4). 지우기를 마치고 펜을
  떼어 낸 뒤, 데몬은 도구가 사라졌다고 보고하는데도 애플리케이션은 지우개 커서를 계속 보여 준다. 이 현상은
  iptsd와 sp9-digitizerd에서 똑같이 일어난다(PEN-4).

iptsd 도구(`iptsd-dump`, `iptsd-calibrate`, `iptsd-show`)는 끝날 때 Feature 5를 단일 터치 모드로 되돌리고, 데몬은 모드를 다시 쓰지 않는다(코드를 읽어서 안 것,
실행하지 않음). 데몬이 도는 동안 이 도구들을 실행하면 터치가 꺼질 수 있으므로 먼저 `sudo systemctl stop 'iptsd@*'`를 한다. 이 도구들과 `libinput`,
`hid-decode`가 PATH에 있는지는 [test-plan.md](../../test-plan.ko.md)의 도구 절을 본다.
