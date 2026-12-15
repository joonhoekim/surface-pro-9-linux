<!-- source-blob: 03bae2425df8 -->
# 입력 장치 제어: 윈도우가 보내는 것과 리눅스의 같은 제어

이 문서는 윈도우가 터치 컨트롤러(THC `8086:51D0` 뒤의 `045E:0C52`), Type Cover(KIP), 전원·볼륨 버튼(`MSHW0040`)에 어떤 제어를 언제 보내는지, 그리고 리눅스에서 같은 제어를 어디서 해야 하는지 정리한다.
요약: 윈도우는 깨어 있는 동안 거의 아무것도 보내지 않는다. Modern Standby 전후로 터치 모드(Feature 5와 9)와 터치패드 모드를 다시 쓰고, Fn lock과 백라이트는 커버 펌웨어가 스스로 처리한다. 리눅스의 실제 차이는 하나, ithc 내부 리셋이 터치 모드를 다시 보내지 않는다는 것이다(4절).
펜의 BLE 쪽은 [pen-ble-trace.md](../gaps/pen-ble-trace.ko.md)가, THC 컬렉션 전체 표와 HEAT 메타데이터는 [pen-touch.md](../gaps/pen-touch.ko.md)가 기준이다.

모두 읽기 전용으로 모았다: HID capabilities(`tools/windows/hid-caps.ps1`, 관리자 권한), 현재 Feature 값(`HidD_GetFeature`, SET 없음), 레지스트리, 디컴파일한 ACPI 테이블, 짧은 ETW 기록.
기기마다 다른 값(펜 ID, BD 주소, 시리얼)은 적지 않는다.
출처 표기: `0006-ithc.patch:N`은 [kernel/README.md](../../../kernel/README.ko.md)에 고정한 커밋의 linux-surface `patches/7.3/0006-ithc.patch`의 줄이다. 커널 파일 이름만 있으면(`hid-input.c:N`) 리눅스 v7.3.4 소스 트리의 파일이다. `src/…`와 `etc/…`는 iptsd 소스의 경로다. "패치 0016"과 "패치 0017"은 `kernel/patches`에 있는 이 저장소의 패치다.

## 1. 채널

| 채널 | 윈도우 구성 요소 | 리눅스 대응 | 근거 |
|---|---|---|---|
| HID over THC (SPI) | `IntelTHCBase.sys` 3.0.0.279. HID 요청을 THC DMA 쓰기로 바꾼다. ETW에서 GET_FEATURE 하나는 종류 4(길이 0x78)의 DMA 쓰기와 그 뒤의 종류 4 DMA 읽기로 나타난다 | 레거시 모드의 ithc. 같은 코드를 쓴다: 3 = SET_FEATURE, 4 = GET_FEATURE, 5 = OUTPUT, 7 = 리셋(`0006-ithc.patch:716`–775, 991–999) | 3.2절의 ETW, IntelTHCBase 이벤트 101/102 |
| HID over SAM (SSH UART) | `SurfaceHidMiniDriver.sys`(`mshidkmdf` 미니드라이버). KIP 쪽: SHP 장치 1(키보드), 2(펜 충전기), 3(터치패드), 5(펌웨어와 색). SAM 쪽: 6(센서), 7(UCSI) | `surface_hid`: 카테고리 0x15, 출력 0x01, GET_FEATURE 0x02, SET_FEATURE 0x03(`drivers/hid/surface-hid/surface_hid.c:36`–39), SP9 노드 IID 1/2/3/5(`surface_aggregator_registry.c:195`–213) | PnP 부모 관계, HIDCLASS rundown |
| 버튼 GPIO → 가상 HID | `SurfaceButton.sys` 4.64.139.0이 GPIO 인터럽트를 받아 VHF HID 장치(`045E:F002`, Portable Device Control)로 내보낸다. 기본 내장 `buttonconverter`가 이것을 키 조합(Ctrl+Alt+Del 등)으로 바꾼다 | `soc_button_array` → `gpio-keys` | 2.4절 |
| 커버 붙임/뗌과 자세 | `SurfaceHotPlug.sys`(KIP 연결 이벤트, HID PDO를 만들고 지운다) → 노트북/태블릿 표시기 `MSHW0005`(`PNP0C60`, `msgpiowin32`) | `surface_aggregator_hub`(KIP 허브), `surface_aggregator_tabletsw`(POS 자세) | 4절 |

## 2. 윈도우에서 읽은 값

### 2.1 THC Col04(HEAT)의 현재 Feature 값

[pen-touch.md](../gaps/pen-touch.ko.md) 1.5절과 같다. 5 = `01`(히트맵 모드), 9 = `01`, 17 = 펜별 설정(펜 고유 바이트가 들어 있어 값은 적지 않는다).
그 밖에: Col01 Feature 92 = `03 00 00 00 08 00 00 00 08 …`(나머지는 0이고 끝 근처에 `08`이 하나), Col05 Feature 34와 35 = 0, Col03 Feature 41–45와 72 = 0, Col02 Feature 90은 GET이 실패한다(오류 1, 지원하지 않음).

### 2.2 THC 드라이버 설정

| 항목 | 값 | 출처 |
|---|---|---|
| SPI 읽기·쓰기 속도 | Min 2, Max 3(ADL), 읽기 IO 모드 마스크 7(single/dual/quad), 쓰기 7, 최대 읽기 패킷 128 | 레지스트리의 장치 `Device Parameters` |
| 전원 | `EnhancedPowerManagementEnabled = 1`, `SystemInputSuppressionEnabled = 1`, `WakeScreenOnInputSupport = 1` | 레지스트리의 장치 `Device Parameters` |
| 서비스 매개변수 | `MiniMumResetAssertMs = 150`, `LowPowerLTRValue = 1023`, `UseTICReportDescriptorOnly = 1`, `LogPages = 16`, `VerboseOn = 1` | `Services\IntelTHCBase\Parameters` |
| ACPI | THC0에는 HIDSPI, QuickSPI, LTR `_DSM`이 없다. 위 값은 모두 레지스트리에서 온다 | [pen-touch.md](../gaps/pen-touch.ko.md) 1.7절 |

### 2.3 Type Cover(KIP) 컬렉션

SHP 장치 번호는 리눅스 `surface_hid` IID와 같다. VID는 모두 `045E`다.

| SHP/IID | PID | Col | TLC | 리포트 | 현재 Feature 값 |
|---|---|---|---|---|---|
| 1 키보드 | 09AE | 01 | 0001:0006 Keyboard | In 1(modifier + 0..0x91), Out 1(LED 1–3: Num/Caps/Scroll), Feature 1: 000C:02C1–02C6(Extended Keyboard Attributes) | F1 = `01 02 01 02`(첫 바이트는 리포트 ID. 폼 팩터 2 compact, 키 종류 1, 물리 배열 2 = 103키 한국어. [typecover.md](typecover.ko.md) 1절) |
| | | 02 | 0001:0080 System Control | In 91: 0001:0097/0098/0099(System Function Shift = Fn, Fn Lock, Fn Lock 표시) | |
| | | 03 | 000C:0001 Consumer | In 3(0..0x3FF) | |
| | | 04 | 0001:0013 Call State Management Control | In 94: 0001:00E1 Call Mute Toggle, 1비트 | |
| | | 05 | **000C:0007 키보드 백라이트** | In 213: 000C:0515, 1비트. Out 213: 000C:007B(Keyboard Backlight Set Level) 0..12. Feature 213: 000C:0517, 8비트 × 4. Feature 214: 000C:007B 0..12 | **F213 = `00 03 06 0C`(지원 단계 4개), F214 = `06`(현재 단계)** |
| 2 펜 충전기 | 09B0 | 01 | Keyboard | In 92: 0x6D–0x6F(F18–F20) | |
| | | 02 | FFF4:000A 펜 OOB 페어링 | In 20: BD 주소 6 B + 0..100(배터리) | |
| | | 03 | FFF4:0001 펜 BLE LC | THC Col07과 같은 구조(84/85/86/110/111/112/115) | |
| 3 터치패드 | 09AF | 01 | 0001:0002 Mouse | In 2(버튼 2개, 상대 X/Y) | |
| | | 02 | 000D:0005 Touch Pad | In 4: 손가락 5개(0D:42 Tip, 0D:47 Confidence, 0D:51 ID 0..5, X 0..1924(9.62 cm), Y 0..1049(5.24 cm)), Scan Time, Contact Count, 버튼 1개. Feature 4: 0D:59 Pad Type + 0D:55 Contact Count Max. Feature 6: 0D:60 Latency Mode. Feature 5: FF00:00C6 + FF00:00C7 × 32 | F4 = `05`(최대 5, clickpad), F5 = `07 FF…FF`, F6 GET 실패(121) |
| | | 03 | 000D:000E Device Configuration(`MTConfig`) | Feature 7: 0D:52 Input Mode 0..10. Feature 8: 0D:57 Surface Switch, 0D:58 Button Switch | F7과 F8 GET 실패(121, 쓰기 전용) |
| | | 04 | FF07:0001 "Surface Navigation Accessory" | In 9와 10(38 B), Out 9와 10(20 B), Feature 9와 11(1 B) | GET 실패(1784, 121) |
| | | 05 | FF05:0004 USP Encapsulation | In/Out 14(60 B) | |
| 5 | 0991 | 01 | FF05:0001 "Surface HID Color" | In/Out 13(2 B + 32 B) | |
| | | 02 | FF0B:0101 CFU | Type Cover 펌웨어 업데이트 | |
| | | 03 | FF05:0004 USP Encapsulation | In/Out 14(260 B) | |

터치패드에는 PTP 인증 blob(FF00:00C5, 256 B)이 없다. 대신 FF00:00C6과 00C7이 있다.

### 2.4 버튼

ACPI `\_SB.MSBT`(`MSHW0040`), SSDT 가운데 하나에 정의되어 있다. ACPI 테이블은 이 저장소에 없다. 이 모델의 덤프는 <https://github.com/linux-surface/acpidumps>(디렉터리 `surface_pro_9_intel`)에 있고, 자기 기기에서 덤프해도 된다.

| GpioInt | 핀 | 의미 | 속성 |
|---|---|---|---|
| 0 | 0x0003 | 전원 | Edge, ActiveBoth, **SharedAndWake** |
| 2 | 0x0143 | 볼륨 + | Edge, ActiveBoth |
| 4 | 0x0147 | 볼륨 − | Edge, ActiveBoth |

`_DSM 6fd05c69-…` rev 1: fn0 = `0x0F`, fn1 = 0, fn2 = `OMPR`(OEM 플랫폼 리비전), fn3 = `SBFF`.

윈도우 HID 경로:

| 장치 | TLC | 내용 | 현재 Feature 값 |
|---|---|---|---|
| VHF `045E:F002` Col01 | 0001:000D Portable Device Control | In 1: Win(07:E3), 전원(01:81), 볼륨 +/−(0C:E9/EA), 회전 잠금(01:CA). Feature 1: 0001:00CB Control Enable, 5비트(버튼마다 하나) | `0E` = 전원, 볼륨 +, 볼륨 − 활성. Win과 회전 잠금은 비활성(이 기기에 없는 버튼) |
| `ButtonConverter` | Keyboard / Consumer / System Control | Ctrl, Alt, Del, Win, F14–F17, 볼륨, 시스템 전원 | (변환 결과. 전원+Vol− → Ctrl+Alt+Del) |
| VHF `045E:F001` | Keyboard + Consumer | 일반 키 주입용 | |

윈도우의 버튼 동작:

| 동작 | 내용 |
|---|---|
| 조합 | 전원 + Vol+ = 화면 캡처, 전원 + Vol− = SAS(Ctrl+Alt+Del) |
| 대기 중 버튼 | Modern Standby 진입과 해제 때 `svchost`가 Control Enable Feature를 설정한다(3.3). 쓰는 값은 읽지 못했다 |
| 전원 버튼 끄기 | Portable Device Control SET_FEATURE(Control Enable Feature)로 |

## 3. ETW가 보여 주는 것

### 3.1 공급자

| 공급자 | GUID | 용도 |
|---|---|---|
| HIDCLASS WPP | `47c779cd-4efd-49d7-9b10-9f16e5c25d06`(busiotools `BluetoothStack.wprp`) | 켜는 순간의 rundown(인스턴스 경로가 붙은 장치, usage page와 usage가 붙은 컬렉션). 요청마다: 컬렉션, IOCTL, 리포트 ID(이 빌드에서는 이벤트 id 21). 페이로드는 없다 |
| IntelTHCBase | `937AD94E-CA8D-4B8E-8143-3FCE4ACCB8CB` | 이벤트 100 = 트레이스 메시지, 102 = DMA 쓰기(종류, 길이), 101 = DMA 읽기 |
| Microsoft-Windows-Input-HIDCLASS | `6465DA78-…` | 장치 정보 rundown만 |
| Microsoft-Surface-SurfaceHidMiniDriver / SerialHubDriver / HotPlug | `2FEA7205-…` / `8DDB06D0-…` / `69CD60E3-…` | manifest 이벤트는 오류와 상태 변화뿐이다(HotPlug: `BaseAttached`, `Connected`) |

### 3.2 확인한 것

- 40초 유휴 기록(아무것도 건드리지 않음)에서 이 공급자들은 rundown 말고는 조용하다. 윈도우는 유휴 중 THC나 KIP에 주기적인 요청을 보내지 않는다.
- 같은 기록 중 Col04 Feature 5를 GET하면 HIDCLASS id 21에 `IOCTL 0x000B0192, report 5`, THC 102에 종류 4 / 0x78 B, 101에 종류 4가 남는다. 디코더는 같은 형식에서 `IOCTL_HID_SET_FEATURE`(0xB0191), `SET_OUTPUT_REPORT`(0xB0195), `GET_INPUT_REPORT`(0xB01A2)를 찾는다.
- 따라서 "누가(어느 프로세스가) 어느 컬렉션의 어느 리포트에 언제 SET했는가"는 ETW로 얻을 수 있다. **SET 페이로드는 얻을 수 없다.** 대신 단계 경계마다 Feature를 다시 읽어 바뀐 값을 비교한다(`tools/windows/input-trace.ps1`).

### 3.3 디스플레이 끄기 = Modern Standby 진입과 해제 때 실제로 보낸 요청

`SC_MONITORPOWER`로 디스플레이를 끄자 **곧바로 Modern Standby에 들어갔다**(Kernel-Power 506, `ES_SYSTEM_REQUIRED`를 쥐고 있어도). 이 기기에서는 이 방법으로 "디스플레이만 꺼진" 상태를 만들 수 없다. 기기는 약 8분 뒤 깨어났다(507. 깨어난 원인은 기록 밖에 있다).
시간은 Modern Standby 진입(506)을 0으로 한 초다.

| 시간 s | 프로세스 | 요청 |
|---|---|---|
| 0.0 | `ISM` | THC Col04 **SET_FEATURE 9**(THC DMA 쓰기, 64 B) |
| 0.0 | `WUDFHost` | SAM 센서(SHP 6, 0020:0001) SET_FEATURE 161, 137, 203(센서 속성, 입력과 무관) |
| 0.3 | `svchost` | 버튼 VHF **SET_FEATURE 1**(Control Enable) ×2 |
| (대기 중) | | THC나 KIP 요청 없음 |
| 498.3 | `svchost` | 버튼 VHF SET_FEATURE 1 ×2 |
| 498.5 | `System` | 터치패드(SHP 3) Col03 **SET_FEATURE 7(Input Mode)과 8(Surface/Button Switch)** |
| 498.8 | `System` | 터치 IC의 THC 호스트 개시 리셋(THC 트레이스 메시지), 이어서 Col04 **SET_FEATURE 9, 5** |
| 498.8 | `System` | 펜 충전기(SHP 2) Col03 SET_FEATURE 115 |
| 498.8 | `ISM` | Col04 **SET_FEATURE 5, 9, 9** |
| 498.8 | `svchost` | THC Col07 SET_FEATURE 112, 86(펜 페어링) |
| 499.8–500.1 | `WUDFHost` | BLE 펜 Col03 SET_OUTPUT 45 ×7(펜 재연결, [pen-ble-trace.md](../gaps/pen-ble-trace.ko.md)의 16 B 왕복과 같은 순간. CFU 펌웨어 오퍼다, [pen-vendor-exchange.md](../gaps/pen-vendor-exchange.ko.md) 4절) |

읽은 스냅숏에서 바뀐 것: THC Col01 Feature 92가 `…08…08…08`에서 `…09…09…09`로 바뀌었다(리셋 또는 복귀 횟수로 추정). Col04 Feature 5와 9는 깨어난 뒤 다시 `01`과 `01`이다. 대기 중의 값은 프로세스가 얼어 있어 읽을 수 없었다.

## 4. 제어 → 윈도우 경로 → 리눅스

| 제어 | 윈도우 경로 | 값과 계기 | 근거 | 리눅스의 같은 제어 | 남은 것 |
|---|---|---|---|---|---|
| 터치 히트맵 모드(IPTS 모드) | THC Col04 Feature 5(FF00:C8, 1 B)에 SET → THC DMA 종류 3. `System`(드라이버 스택)과 `ISM`(입력 서비스)이 각각 쓴다 | `01` = 멀티터치(히트맵). Modern Standby 해제 때 THC 호스트 리셋 직후 두 번. 진입 때는 쓰지 않는다 | 3.3, 2.1, [pen-touch.md](../gaps/pen-touch.ko.md) 1.5절 | iptsd가 시작할 때 1을 쓰고(`src/core/linux/runner.hpp:128`) 끝날 때 0을 쓴다(170–175). 복귀는 ithc가 새 hid 장치를 만들고 iptsd가 다시 시작하므로 처리된다(`0006-ithc.patch:1577`–1616, `etc/udev/50-iptsd.rules.in:1`–4). **차이: ithc 내부 리셋(RX 코드 7 → `ithc_reset`, `0006-ithc.patch:792`–794, 1425–1439)은 hidraw 노드를 유지하므로, 장치가 싱글 터치로 돌아갔더라도 iptsd는 모드를 다시 보내지 않는다.** 필요한 것: ithc가 리셋 뒤 마지막 Feature 5 SET을 다시 보내거나, iptsd가 데이터가 끊기면 모드를 다시 쓴다 | 리눅스에서 리셋이 실제로 일어나는지(`dmesg`). 디스플레이가 켜진 채 장치가 스스로 리셋할 때(RX 7) 윈도우도 다시 쓰는지 |
| Col04 Feature 9(FF00:C9, 63 B) | `ISM`이 SET한다. 해제 때는 `System`도 한다 | **Modern Standby 진입 때 한 번(대기용 값으로 추정), 해제 때 리셋 직후 1–3번.** 깨어 있을 때 GET = `01` | 3.3 | 쓰지 않는다. 리눅스 절전은 터치 IC를 NRESET에 묶어 두어 진입 쪽을 대신한다. 복귀 뒤 F9를 `01`로 되돌리는 것은 없다. 리눅스에서 GET하면 윈도우와 같은 `01`이 돌아오므로([pen-touch.md](../gaps/pen-touch.ko.md) 1.5절, 측정) 펌웨어 기본값이 `01`인 것으로 보인다 | 진입 때 쓰는 값(페이로드는 기록되지 않음). 리눅스의 디스플레이만 꺼진 상태(DPMS)에서 같은 값을 쓰면 터치 전력이 줄어드는지. Feature 9는 윈도우 터치 프로세서가 `8e …` 메시지(디스플레이 상태, 프레임마다의 펜 피드백)를 보내는 리포트이기도 하다. 리눅스에서는 `surface-pen-feedback`이 펜 피드백을 쓴다([pen-vendor-exchange.md](../gaps/pen-vendor-exchange.ko.md) 1절) |
| Col04 Feature 17(FF00:59, 63 B) | HEAT로 추정. `RecentPens`에 있는 것 같은 펜별 바이트 | 펜 페어링 뒤 | [pen-touch.md](../gaps/pen-touch.ko.md) 1.5절 | 쓰지 않는다(펌웨어 기본값) | 리눅스에서 측정: 64 B, 모두 0([pen-touch.md](../gaps/pen-touch.ko.md) 1.5절). 윈도우는 거기에 펜별 바이트를 둔다. 그 뒤: Feature 17은 호스트가 쓰는 것이 아니라 Feature 9에 마지막으로 쓴 디스플레이 상태 메시지를 펌웨어가 되돌려 보여 주는 것이다([pen-vendor-exchange.md](../gaps/pen-vendor-exchange.ko.md) 1절) |
| THC 전송 | `IntelTHCBase.sys`: SET/GET Feature와 Output을 DMA 종류 3/4/5로 | 종류 4는 ETW로 확인됨 | 3.2 | ithc 레거시 모드는 같은 종류를 쓴다(`0006-ithc.patch:716`–775) | 종류 3과 5를 ETW에서 직접 보기(트레이스) |
| SPI 클록과 IO 모드 | 레지스트리 Min/Max 속도 2..3, 읽기 IO 마스크 7, 쓰기 7, 패킷 128 | 드라이버 시작 | 2.2 | ithc는 clkdiv 2 ÷8 single로 시작해 장치 설정의 `spi_cfg`로 바꾼다. 쓰기는 항상 single이다(`0006-ithc.patch:1015`, 1086–1091) | 윈도우의 "속도 2와 3"이 몇 MHz인지. ithc가 고르는 값(`dmesg`)과 비교 |
| LTR | `LowPowerLTRValue = 1023`(서비스 매개변수). 활성 LTR 값은 설정되어 있지 않다 | 유휴 진입 | 2.2 | ithc 기본값: 활성 50 µs, 유휴 100 ms. `ithc.activeltr=`, `ithc.idleltr=`(`0006-ithc.patch:1252`–1256, 1405–1415) | 1023의 단위(µs라면 약 1 ms로 ithc의 유휴 100 ms보다 훨씬 짧다). 전력과 DMA 시간 초과에 주는 영향은 리눅스에서 측정할 것 |
| 리셋 타이밍 | `MiniMumResetAssertMs = 150`(서비스 매개변수). Modern Standby 해제 때마다 호스트 개시 리셋 | 시작, 복귀, 장치 개시 리셋 | 2.2, 3.3 | ithc에는 따로 정한 NRESET-low 시간이 없다. 올린 뒤 `irq_cause`를 1 s 기다리고, 실패하면 1 s 쉬고 다시 시도한다(`0006-ithc.patch:1032`–1049) | 복귀 뒤 리셋이 실패하면 150 ms assert를 넣는다 |
| 하트비트 | THC 프로토콜에 응답 시간 제한이 있는 하트비트가 있을 수 있다(추정) | 주기 모름 | 추정 | ithc: TODO(`0006-ithc.patch:959`, 964) | 유휴 ETW에 THC 쓰기가 없었으므로 이 펌웨어에서는 꺼져 있을 수 있다(추정) |
| 터치 장치 전원 상태 | 모름(TMF 없음) | | | ithc는 설정 위치 0x0C(`touch_cfg`)에 ENABLE + POWER_STATE(3)를 쓰고, 절전 때 0x04만 남긴 뒤 NRESET을 내린다(`0006-ithc.patch:1001`–1009, 1441–1470) | 윈도우가 디스플레이 끄기나 대기 때 `touch_cfg`를 바꾸는지(3/4/5 밖의 종류인 THC DMA 쓰기가 후보다) |
| THC 유휴(selective suspend) | `EnhancedPowerManagementEnabled = 1`, HIDCLASS 유휴 알림 → THC D3 | 입력이 없을 때 | 2.2 | ithc에는 런타임 PM이 없다 | 윈도우에서 THC 장치가 실제로 D3에 들어가는지(트레이스의 IDLE_NOTIFY, 전력 측정) |
| 디스플레이가 꺼진 동안의 터치 | `SystemInputSuppressionEnabled = 1`: 디스플레이가 꺼진 동안 시스템이 입력을 버린다. `WakeScreenOnInputSupport = 1`: 입력이 디스플레이를 깨운다. 이 기기에서 디스플레이 끄기는 Modern Standby 진입이고, 그때 장치로 가는 것은 Col04 F9뿐이다 | 디스플레이 끄기 = 대기 진입 | 장치의 `Device Parameters`, 3.3 | 커널도 iptsd도 디스플레이 상태를 다루지 않는다. 기기 도우미에는 기본으로 꺼진 설정이 있다(`sp9-ctl touch-off on`): eDP 커넥터가 꺼진 동안 iptsd의 가상 터치스크린에 `inhibited`를 건다. 설정은 켜고 꺼지지만, 디스플레이가 꺼졌을 때의 효과는 미확인이다([helper-reference.md](../../helper-reference.ko.md)). 전력을 줄이지는 않는다. 그러려면 F9 값을 알게 된 뒤 같은 SET을 해야 한다 | F9 진입 값 |
| 키보드 백라이트 | 키보드 Col05(000C:0007)의 Output 213 `0x7B` Set Level. 단계 = Feature 213 `00 03 06 0C`, 현재 = Feature 214. 키 누름은 Input 213 `0x515`로 호스트에 닿는다. 이 컬렉션에는 커널 드라이버가 없다(사용자 모드가 연다) | 키 누름, 디스플레이 끄기(디스플레이 상태마다 KIP 요청 CID 0x0A/0x0B, [typecover.md](typecover.ko.md) 4절) | 2.3, typecover.md 4절(추정) | `hid-input`은 0x79/0x7A/0x7C만 안다(`hid-input.c:1169`–1171). 0x7B/0x515/0x517은 무시된다 → `hid-input`으로는 LED 장치가 생기지 않는다. 이 저장소의 패치 0017이 `hid-surface`에 LED `surface::kbd_backlight`를 더한다(최대 3, 단계 0/3/6/12 → Output 213, `surface_hid` 명령 0x01). 쓰기는 기기에서 동작한다(단계가 다시 읽히고, 0에서 꺼지고 3에서 켜진다, 관찰). 키 누름 때의 단계 갱신은 미확인이다([kernel/PROVENANCE.md](../../../kernel/PROVENANCE.ko.md)). 도우미는 이 LED로 단계를 설정하고, LED가 없으면 hidraw로 대신한다. 리눅스에서 SAM 디스플레이 꺼짐 알림(0x15/0x16)은 절전 준비와 완료 때만 보낸다(`aggregator/core.c:426`, 446) | 단계별 기록으로 정리됨([typecover.md](typecover.ko.md) 6.1): 키 누름 때 펌웨어가 스스로 단계를 바꾸고 Input 213으로 알린다. 호스트는 아무것도 쓰지 않는다. 백라이트는 약 52 s 뒤 꺼진다. 남은 것: 리눅스 데스크톱에서 단계가 키를 따라가는지 |
| Fn / Fn Lock | 키보드 펌웨어. 상태를 Col02 In 91(0x97/0x98/0x99)로 알린다. 호스트가 쓰는 리포트는 없다 | Fn+Esc | 2.3 | 윗줄 키 동작은 같다. `hid-input`은 0x97–0x99를 몰라서 `BTN_0`–`BTN_2`로 만든다(`hid-input.c:871`–880, 1407–1414). linux-surface의 `hid-surface`는 `BTN_0`만 버린다. 이 저장소의 패치 0016은 세 usage를 모두 무시한다. 그 결과로 생기는 입력 장치는 기기에서 확인하지 않았다([typecover.md](typecover.ko.md) 2절) | lock과 표시 비트가 1로 머무는지 |
| Caps Lock LED | Output 1(LED 페이지 1–3) | 키 누름 | 2.3 | `surface_hid` 출력 명령 0x01로 같다(`surface_hid.c:36`) | |
| 커버 붙임/뗌 | SAM KIP 이벤트 → `SurfaceHotPlug`가 KIP HID PDO(SHP 1/2/3/5)를 만들고 지운다 | 붙일 때와 뗄 때 | PnP: KIP HID 장치가 커버와 함께 나타나고 사라진다 | `surface_aggregator_hub`: KIP 카테고리 0x0E 명령 0x2C 조회와 이벤트, 붙일 때 250 ms 지연(`surface_aggregator_hub.c:289`–328). 측정: 6회 반복에서 키보드와 터치패드 입력 장치가 사라졌다 돌아온다(SAM-1) | 윈도우가 붙인 직후 키보드나 터치패드에 SET을 보내는지(트레이스 `-Manual`) |
| 노트북/태블릿 신호 | `SurfaceHotPlug` → `MSHW0005`(`\_SB.SLT`, `PNP0C60`, 리소스 없음)에 상태 주입 → `ConvertibleSlateMode` | 현재 `ConvertibleSlateMode = 1`(노트북) | SSDT의 `\_SB.SLT` 장치, `HKLM\…\Control\PriorityControl` | POS 자세(카테고리 0x26 명령 0x01–0x03) → `SW_TABLET_MODE`. 뗌, 뒤로 접음, 책 = 1. 닫힘, 노트북 = 0(`surface_aggregator_tabletsw.c:422`–433, 476–597). 측정: 떼고 뒤로 접으면 1, 다시 붙이고 펴면 0(SAM-2) | 윈도우가 같은 POS 자세를 쓰는지 |
| 터치패드 Input Mode | `System`(HID 스택, `MTConfig` Col03)이 Feature 7 0D:52에 SET | 3(PTP, 사양대로). 시작 때, **Modern Standby 해제 때** | 2.3, 3.3 | `hid-multitouch` `mt_set_modes`가 probe, 복귀, open 때 3을 쓴다(`hid-multitouch.c:1819`–1922, 2206) | 값(페이로드는 기록되지 않음. 사양대로면 3) |
| 터치패드 선택적 보고 | Feature 8 0D:57/0D:58 | **해제 때만 SET**(켜는 것으로 추정). 진입 때는 보내지 않는다 | 3.3 | 절전 때 wakeup이 허용되면 ALL, 아니면 NONE. 입력 장치가 닫히면 NONE(`hid-multitouch.c:2214`–2271) | 윈도우는 진입 때 끄지 않는다. 리눅스가 절전 때 NONE을 보내도 해가 없는지(복귀 뒤 터치패드 동작) |
| 터치패드 Latency Mode | Feature 6 0D:60 | 대기 진입과 해제 어느 때도 SET 없음 | 3.3 | 절전과 close 때 HIGH(`hid-multitouch.c:2214`–2271) | 윈도우가 이 리포트를 쓰는 때가 있는지 |
| 터치패드 벤더 컬렉션 | Col04 FF07:0001 "Surface Navigation Accessory" | 모름 | 2.3 | 없음 | 어느 프로세스가 언제 쓰는지. 감도 설정일 수 있다(추정) |
| 터치패드 장치 분류 | PTP 인증 blob(FF00:C5) 없음 | | 2.3 | FF00:C6(count 1, size 8)이 Win8 감지를 켜서 `MT_CLS_WIN_8`이 된다(`hid-core.c:857`–859, [typecover.md](typecover.ko.md) 3절) | 리눅스에서 손바닥과 버튼 동작 확인 |
| 전원 버튼 | GPIO 0x03(SharedAndWake) → `SurfaceButton` 디바운스 → VHF 01:81. 두 번 누름과 4초 길게 누름은 따로 처리한다(추정) | 누름 | 2.4 | `soc_button_array` → `gpio-keys` `KEY_POWER`, 디바운스 50 ms, 깨우기 켜짐(`soc_button_array.c:229`–230, 593–597). 두 번 누름이나 길게 누름 처리는 없다. 측정: s2idle에서 기기를 깨운다(5/5) | 윈도우의 디바운스 값(레지스트리 값 없음 = 드라이버 기본값) |
| 볼륨 버튼 | GPIO 0x143/0x147 → VHF 0C:E9/EA | 누름. `svchost`가 Modern Standby 진입 때 두 번, 해제 때 두 번 VHF Control Enable(Feature 1)을 SET한다. 값은 읽지 못했다 | 2.4, 3.3 | `gpio-keys` `KEY_VOLUMEUP/DOWN`, 자동 반복, 깨우기 없음(대기 중 눌러도 깨어나지 않으므로 결과는 같다) | |
| 버튼 조합 | `SurfaceButton`: 전원 + 볼륨 + = 화면 캡처, 전원 + 볼륨 − = SAS(Ctrl+Alt+Del) | 함께 누름 | 2.4 | 커널에는 없다. 원하면 사용자 공간(keyd, 데스크톱 단축키)에서 KEY_POWER+KEY_VOLUMEUP을 스크린숏에 연결한다 | |
| 버튼 켜기와 끄기 | VHF Feature 1(Control Enable) | 현재 `0E` | 2.4 | 해당 없음 | |

## 5. 관찰하지 못한 것과 기록 방법

기본으로 `tools/windows/input-trace.ps1`은 유휴만 기록한다. `-Standby`를 주면 깨우기 타이머(`SetWaitableTimer` fResume)를 설정하고 디스플레이 끄기(`SC_MONITORPOWER`, 이 기기에서는 곧바로 Modern Standby) → 유휴 → `SetSuspendState` → 유휴를 실행한다. 그동안 "깨우기 타이머 허용"(`SUB_SLEEP/RTCWAKE`)을 켜 두고 끝에 되돌린다. 타이머로 깨어난 뒤에도 디스플레이가 꺼져 있으면 전원 버튼을 누른다(대기 중에는 스크립트가 얼어 있어 스스로 켜지 못할 수 있다).
`-Manual`을 주면 사람이 커버를 떼었다 붙이고, 백라이트 키를 누르고, 커버로 화면을 덮는다. 단계 경계마다 Feature를 다시 읽는다. 결과는 실행의 출력 디렉터리에 있는 `summary.txt`에 쓴다(요청, THC DMA 쓰기, 바뀐 Feature, Kernel-Power 이벤트).

```powershell
powershell -ExecutionPolicy Bypass -File tools\windows\input-trace.ps1 -Standby -Manual
```

| 질문 | 기록에서 볼 것 |
|---|---|
| 3.3이 되풀이되는가(진입 때 F9, 해제 때 리셋 + F5와 F9, 터치패드 F7과 F8) | `displayoff`와 `standby` 단계의 SET 타임라인 |
| `SetSuspendState`는 디스플레이 끄기와 다른 경로인가 | 두 단계의 요청 목록 비교, `kernel-power.csv` |
| 백라이트 키를 누를 때 누가 무엇을 쓰는가 | `backlight` 단계에서 Col05 리포트 213의 SET_OUTPUT과 프로세스 이름, Feature 214의 변화 |
| 커버를 붙일 때 Input Mode와 선택적 보고를 다시 쓰는가 | `coverattach`에서 09AF Col03의 리포트 7과 8 |
| SET 페이로드 | ETW에는 없다. Feature 스냅숏의 변화로 추정한다. 필요하면 해당 프로세스에서 `HidD_SetFeature`/`WriteFile` API를 후킹한다(별도 작업) |
