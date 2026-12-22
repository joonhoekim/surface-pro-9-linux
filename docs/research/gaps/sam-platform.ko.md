<!-- source-blob: f91814317aab -->
# SAM과 플랫폼 장치: 윈도우 기준과 linux-surface의 차이

요컨대 linux-surface의 SP9 SAM 노드 구성은 윈도우가 쓰는 것과 맞고, Type Cover, 버튼, 태블릿 스위치, 배터리와
충전기, 센서, 팬 읽기가 동작한다. 빠진 것은 USB-C UCSI와 SAM RTC(이 저장소의 패치로 더했다), 그리고
리눅스에 대응하는 것이 없는 윈도우의 호스트 쪽 열 관리(SMF)다. 결론은 아래에 나열했다.

대상은 Surface Aggregator Module(SAM, UART 위의 SSH 프로토콜), 그 위의 기능(배터리와 AC, 온도 센서, 팬, 성능 모드, 태블릿 모드,
SAM HID), 그리고 SAM에 기대는 ACPI 플랫폼 장치(`MSHW0084`, `MSHW0343`, `MSHW0153`, `MSHW0187`/`MSHW0188`, `MSHW0299`,
`MSHW0040`, `MSHW0005`, `ACPI000E`, `PNP0C0B`, 덮개 GPE)다. 윈도우 쪽은 이 기기에서 읽은 PnP 트리, ACPI 표, 드라이버 저장소, 이벤트 로그이고,
리눅스 쪽은 linux-surface `patches/7.3`과 그 base v7.3.4다. SAM 명령 ID는 프로토콜 사실(TC와 CID, 그리고 그
명령이 하는 일)로 적는다.

표기:

- ACPI 객체는 표와 경로로 부른다. "Surface SSDT"는 `\_SB.SSH`와 `\_SB.WSID`를 정의하는 SSDT다(OEM table ID `SSDTSURF`).
  표는 이 저장소에 없다. 자기 기기에서 [`tools/windows/dump-acpi.ps1`](../../../tools/windows/dump-acpi.ps1)로 덤프해 디컴파일하거나,
  <https://github.com/linux-surface/acpidumps>(디렉터리 `surface_pro_9_intel`)에서 받는다.
- `L/path:N` = 리눅스 v7.3.4 소스 트리의 파일과 줄. `LS/0007:N` = linux-surface `patches/7.3/0007-surface-sam.patch`의 줄.
- `pnp-devices.csv` = 이 기기의 윈도우 PnP 장치 목록(`docs/reference/`).
- `EVT` = [`tools/windows/sam-events.ps1`](../../../tools/windows/sam-events.ps1)의 출력(SSH 드라이버가 이벤트 로그에 남긴 SAM 이벤트 등록과 그 밖의 항목).
- SAM 장치 이름은 리눅스 형식 `ssam:dd:cc:tt:ii:ff`(domain:category:target:instance:function)로 쓴다. TC는 타깃 카테고리, TID는
  타깃(1=SAM, 2=KIP), IID는 인스턴스, CID는 명령이다. `ssam:` 접두어는 modalias와 software node 이름에만 있다.
  sysfs 장치 이름(`/sys/bus/surface_aggregator/devices/`)은 `01:02:01:01:00`처럼 접두어가 없다(측정).
- 리눅스 7.3.4에서 측정한 결과는 3장의 "리눅스에서" 칸과 4장에 있다. 패치 범위 없이 적은 값은 패치 0001–0017 커널의 것이다.
- 패치 번호: "패치 00NN"은 언제나 이 저장소의 커널 패치(`kernel/patches`)다. linux-surface 패치는 언제나
  `patches/7.3`의 파일 이름으로 부른다(`0007-surface-sam.patch`, `0009-surface-button.patch`, `0011-surface-shutdown.patch`, `0012-surface-gpe.patch`). 두 시리즈의 번호가 겹친다.
- `#N` = linux-surface/linux-surface의 이슈나 풀 리퀘스트 N; 커널 트리의 것은 `linux-surface/kernel#N`으로 쓴다.

## 결론 요약

- **SP9 SAM 노드 구성은 윈도우와 맞는다.** 윈도우가 실제로 이벤트를 켜는 모든 SAM 기능(BAT/0, FAN/1, KIP/0, POS/0, HID/1·2·3·5(KIP),
  HID/6·7(SAM))에 대응하는 노드가 리눅스 `ssam_node_group_sp9`에 있다. ID 오류는 찾지 못했다.
- **linux-surface에는 USB-C UCSI가 없다.** UCSI PPM은 SAM HID IID 7(`HID\VID_045E&UP:FF00_U:F900`)로만 드러나고, ACPI `PNP0CA0`/`USBC000`은 없다.
  리눅스는 이 HID 장치를 만들지만 그것을 위한 UCSI 전송 드라이버가 없어서 `/sys/class/typec`이 비어 있는 것으로 보인다. 드라이버는 linux-surface/kernel#184로 올라와 있다(병합 안 됨).
  그것을 이 저장소의 패치 0007–0008로 넣은 커널에서는 `typec` port0과 port1, 그리고 파트너가 나타난다(측정).
- **팬 최소 RPM이 남는다.** 윈도우는 FAN CID 0x0b로 팬 속도를 설정하고(#1726의 시리얼 트레이스), 리눅스는 그것을
  지우지 않는다. #1726이 든 증상(다른 사용자의 SP9)의 원인이 이것으로, 윈도우에서 재부팅한 뒤 팬이 ~3800 RPM에 머문다; 거기서는 `0x0b 0` 한 번으로 지워진다.
  패치 0013이 이 요청을 보낸다. 이 기기에서는 윈도우에서 부하를 준 뒤 재부팅하면 기기가 식은 뒤 팬이 멈춘다
  (측정, SAM-4); 패치 없는 커널과의 비교는 하지 않았다.
- **호스트 쪽 열 관리(SMF)가 통째로 없다.** 윈도우는 SAM 온도 센서 11개(RTS1–8, VTS1–3)를 ACPI `MSHW0188` 열 영역으로 받고,
  SMF 코어가 CPU 전력 한도를 계속 바꾼다(이벤트 로그에 채널 8개, 범위 6000–130000). 리눅스는 `surface_temp`로 온도를 읽기만 하고,
  ACPI 열 영역은 `_TMP`가 없어서 만들어지지 않는다(측정: 열 영역은 `x86_pkg_temp`와 `iwlwifi_1`뿐).
  RTS1–8과 VTS1–3은 ACPI `_STR`의 이름이다. 리눅스 hwmon의 이름은 `surface_thermal`(드라이버는 `surface_temp`)이고, 11개 채널의 레이블은
  `I_RTS1`–`I_RTS8` 다음에 `I_RTS1`, `I_RTS2`, `I_RTS3`이 한 번 더 나온다(측정). `VTS`라는 이름은 없다.
- **SAM RTC와 깨우기 알람이 연결되어 있지 않다.** 윈도우에서는 `ACPI000E`(`_GCP`=0)에 대해 필터 드라이버가 TAD 메서드를 모두 SAM으로 구현한다.
  리눅스에서는 `acpi_tad`가 기능 0개로 붙고, linux-surface `rtc-surface` 드라이버는 있지만 `ssam:01:01:01:00:00`을 담은 노드 그룹이 없어서 로드되지 않는다.
  패치 0012가 이 노드를 더한 커널에서는 `rtc1`(surface_rtc)이 나타나고 그 시각이 시스템 UTC와 맞는다(측정). 알람은 없다.
- 윈도우가 켜는 SAM 이벤트 중 리눅스는 TMP/0, FAN/1, PMC(=Power)/0, SPT/0, REG/0을 켜지 않는다. 영향은 미확인이다.

## 1. 윈도우 기준

### 1.1 장치 트리

`Get-PnpDevice` + `DEVPKEY_Device_Parent`/`BiosDeviceName`으로 읽었다.

| ACPI 경로 | HID | 윈도우 드라이버(버전) | 자식 |
|---|---|---|---|
| `\_SB.SSH` | `MSHW0084` | SurfaceSerialHubDriver 9.166.37.0 | 없음(SSH 전송만) |
| `\_SB.WSID` | `MSHW0343`(`_HID`는 `ToString(SIDH)`) | SurfaceIntegrationDriver 93.52.12.0 | 아래의 모든 SID_DEVICE |
| └ `\_SB.WSID.SHPS`(`_ADR 0x9086E8DA`) | `{9086E8DA-…}\Target_SAM&Category_HostRegister` | SurfaceHotPlug 3.206.1.0("Surface Hot Plug - SAM") | SAM HID IID 6, 7 |
| └ | `{BFD21D0B-…}\SurfaceBattery` | SurfaceBattery 2.117.139.0 | |
| └ | `{16C280BF-…}\SurfaceSystemManagementFramework` | SMF Core 3.180.139.0 | |
| └ | `{C65C8174-…}\SurfaceSmfThermalClient`, `…SystemClient`, `…FanClient` | SurfaceSmfClient 8.127.139.0 | |
| └ | `{80499AFE-…}\SurfaceSmfAlderlakeClient` | SurfaceIhvCpuSmfClient 1.174.34.0 | |
| └ | `{A1B1D6F0-…}\SurfaceSmfDisplayClient`, `{2683FA3B-…}\SurfaceSmfSensorClient` | 9.32.137.0, 1.9.139.0 | |
| └ | `{4047F442-…}\SurfacePowerStateDriver`, `{D69C83F8-…}\SurfacePowerTrackerCore` | 3.19.139.0, 2.149.19.0 | |
| └ | `{98DE32A9-…}\SurfaceSarManager`("Surface Radio Monitor"), 원격 분석, ML 서비스, Intel ICPS | | |
| `\_SB.SHPS` | `MSHW0153` | SurfaceHotPlug("Surface Hot Plug - KIP") | KIP HID IID 1, 2, 3, 5 |
| `\TPOL`(루트 스코프의 ThermalZone) | `MSHW0187` | SurfaceThermalPolicy 8.85.139.0 | |
| `\_SB.TZ01`–`\_SB.TZ0B` | `MSHW0188` x11 | SurfaceSmfClient("Thermal Zone Sensor") | |
| `\_SB.SAPD` | `MSHW0299` | SurfaceAcpiPlatformExtensionDriver 3.40.137.0(PEP) | |
| `\_SB.FAN0` | `PNP0C0B`, `_STR "SAM FAN"` | 기본 제공 ACPI Fan | |
| `\_SB.MSBT` | `MSHW0040` | SurfaceButton 4.64.139.0(lower filter, VHF) | VHF 키보드 2개 |
| `\_SB.SLT` | `MSHW0005`, `_CID PNP0C60` | 기본 제공 msgpiowin32 | |
| `\_SB.SRTC` | `ACPI000E`, `_SUB MSHW0217` | acpitime + SurfaceTimeAlarmAcpiFilter(lower filter) | |
| `\_SB.LID0` | `PNP0C0D` | 기본 제공 ACPI Lid | |

윈도우에서 SAM 클라이언트를 열거하는 버스는 `MSHW0343`(Surface Integration)이다. 리눅스는 같은 HID를 플랫폼 허브로 쓴다(2장).

### 1.2 SAM 이벤트 등록(EVT)

SSH 드라이버가 드라이버가 시작될 때마다 남기는 "register events succeeded" 항목에서 모았다. 로그에 남은 9번의 시작이 모두 같은 15개 등록을 보인다.

| TID | TC | IID | 등록 CID | 등록 경로 | 윈도우 쪽 사용자(추정 포함) |
|---|---|---|---|---|---|
| 1 | BAT(0x02) | 0 | 0x0b | SAM 레지스트리 | SurfaceBattery |
| 1 | TMP(0x03) | 0 | 0x0b | SAM | SMF(트립 포인트 알림, 추정) |
| 1 | PMC(0x04, 전원) | 0 | 0x0b | SAM | 미확인 |
| 1 | FAN(0x05) | 1 | 0x0b | SAM | SMF 팬 클라이언트(rpm 트립 포인트 알림, 추정) |
| 1 | KIP(0x0e) | 0 | 0x0b | SAM | HotPlug(Type Cover 붙이기) |
| 1 | SPT(0x22) | 0 | 0x0b | SAM | Power Tracker(추정) |
| 1 | POS(0x26) | 0 | 0x0b | SAM | Integration 드라이버(자세) |
| 1 | REG(0x21) | 0 | 0x01 | REG | HotPlug - SAM(추정) |
| 1 | HID(0x15) | 6, 7 | 0x01 | REG | SurfaceHidMiniDriver |
| 2 | REG(0x21) | 0 | 0x01 | REG | HotPlug - KIP(추정) |
| 2 | HID(0x15) | 1, 2, 3, 5 | 0x01 | REG | SurfaceHidMiniDriver |

로그의 CommandID는 이벤트 CID가 아니라 등록 명령(SAM 0x0b, REG 0x01)이다. 리눅스 `SSAM_EVENT_REGISTRY_SAM`/`_REG`와 같은 값이다.

### 1.3 SAM HID 인스턴스

| 경로 | IID | HID VID:PID | 최상위 컬렉션 → 윈도우 드라이버 |
|---|---|---|---|
| SAM(TID 1) | 6 | 045E:005D | `0020:0001` → "HID Sensor Collection V2"(기본 제공 센서 클래스). WinRT를 거쳐 Accelerometer, Gyrometer, LightSensor, Orientation이 이 장치에 붙는다(Compass/Inclinometer는 같은 퓨전 장치다). Magnetometer나 Barometer는 없다 |
| SAM(TID 1) | 7 | 045E:005D | `FF00:F900` → "Surface UCM UCSI HID Client"(서비스 의존성 `UcmUcsiCx`), 하드웨어 ID `HID\VID_045E&UP:FF00_U:F900`("Any UCSI PPM HID")으로 붙는다 |
| KIP(TID 2) | 1 | 045E:09AE | Keyboard, System Control, Consumer Control 2개, `0001:0013` |
| KIP | 2 | 045E:09B0 | Keyboard, 펜 BLE OOB 본딩(`FFF4:000A`), 펜 BLE LC(`FFF4:0001`) |
| KIP | 3 | 045E:09AF | Mouse, 터치패드, Digitizer configuration, Navigation(`FF07`), USP(`FF05:0004`) |
| KIP | 5 | 045E:0991 | Surface HID Color(`FF05:0001`), Type Cover v7 펌웨어 업데이트(`FF0B:0101`), USP |

인스턴스 ID 끝의 `SHP_DEVICE_0000000N_…`에서 N이 IID다. ACPI에서 SAM 쪽 HostRegister 노드의 `_DSM`(5515a847…, fn 6)은 `0x060C`를,
KIP 쪽 `MSHW0153`의 것은 `0x080E`를 돌려준다. 비트의 뜻은 밝히지 못했다.

### 1.4 ACPI 플랫폼 장치 구성

| 장치 | 값 | 근거 |
|---|---|---|
| SSH `_CRS` | `UartSerialBusV2` → `\_SB.PC00.UA00`, 8N1, RTS/CTS 흐름 제어, 버퍼 0x40/0x40. 속도는 `_INI`가 `PSBR`=0x3D0900(4 Mbps)으로 채운다. `GpioInt(Edge, ActiveHigh, SharedAndWake)` 핀 0xAE + 같은 핀의 `GpioIo`. `_DEP` = UA00. `_S0W` = 3 | Surface SSDT, `\_SB.SSH`(`_CRS`, `_INI`, `_DEP`, `_S0W`) |
| SSH `_DSM` d5e383e1…, rev 0 | 지원 비트 `E1 0F`(fn 0, 5–11). fn5 전원 프로필=`SSHP`(MNVS), fn6 화면이 켜진 상태의 UART 유휴 200 ms, fn7 화면이 꺼진 상태 150 ms, fn8 D3에서 핸들 닫기=0, fn9 버퍼 0x30, fn0A "SSH driver Interface"=2, fn0B 고해상도 타이머=1 | Surface SSDT, `\_SB.SSH._DSM` |
| `MSHW0343` `_DSM` a653cdf4… | 지원 0x49(fn 0, 3, 6). fn3 `OMPR`, fn6 `BCLE`(배터리 충전 한도를 쓰는지; `\_SB._OSC` CAP0 bit19와 `SCAP` 비트 0x400으로 정해진다) | Surface SSDT, `\_SB.WSID._DSM`과 메서드 `OBCL`; DSDT, `OBCL`을 부르는 `\_SB._OSC` |
| `MSHW0040` | `GpioInt` 핀 0x03(전원, SharedAndWake), 0x143, 0x147(볼륨, ActiveBoth). `_DSM` 6fd05c69… rev1 fn2 `OMPR`, fn3 `SBFF` | Surface SSDT, `\_SB.MSBT` |
| `MSHW0005` | `_HID`, `_CID PNP0C60`, `_STA`뿐. GPIO 자원 없음 | Surface SSDT, `\_SB.SLT` |
| `MSHW0187`(TPOL) | `OPTS` = `"\_SB.PAGD"`. 다른 열 메서드 없음 | Surface SSDT, `\TPOL` |
| `MSHW0188` TZ01–TZ0C | `TZSM`의 비트에 따라 조건부로 만들어진다. `_STR` RTS1–RTS8, VTS1–VTS4. `_DSM` e484ea9d… fn1 = 센서 번호 1–0x0C, fn2 = 1. `_TMP`, `_PSV`, `_CRT` 없음. 윈도우에는 TZ01–TZ0B의 11개 영역이 있으므로 `TZSM`=0x7FF(VTS4 없음) | Surface SSDT, `\_SB.TZ01`–`\_SB.TZ0C`; PnP `ACPI\MSHW0188\1`–`\B` |
| `MSHW0299`(SAPD) | `_HID`뿐 | Surface SSDT, `\_SB.SAPD` |
| `PNP0C0B`(FAN0) | `_STR "SAM FAN"`, `_DEP` SSH, `_STA`뿐. `_FIF`/`_FPS`/`_FSL`/`_FST`/`_PR0` 없음 | Surface SSDT, `\_SB.FAN0` |
| `ACPI000E`(SRTC) | `_DEP` SSH, `_GCP` = 0. `_GRT`/`_SRT`/`_PRW` 없음 | Surface SSDT, `\_SB.SRTC` |
| `LID0` | `_LID`는 GPIO 패드 0x090C0012를 읽는다. `_PRW` 없음. 덮개 GPE는 `_L52`(극성을 뒤집어 양쪽 에지를 감지) | DSDT, `\_SB.LID0`과 `\_GPE._L52` |
| CMOS RTC | DSDT에 `PNP0B00` 없음. FADT "CMOS RTC Not Present" = 0, "RTC wake not in fixed reg space" = 1 | FADT 부트 플래그 |

### 1.5 윈도우가 SAM 위에 만드는 호스트 기능

| 기능 | 설명 | 근거 |
|---|---|---|
| ACPI 팬 장치 | `\_SB.FAN0`에 기본 제공 ACPI 팬 드라이버가 붙지만 자체 `_FST`, `_FIF`, `_FPS`, `_FSL`이 없으므로 윈도우는 ACPI 팬 메서드로 팬을 제어하지 않는다. 윈도우에서 이 기기의 팬 읽기 값이 어디서 오는지는 미확인이다. `MSHW0299` 드라이버는 이름으로 보아 플랫폼 확장(PEP)이다 | PnP 트리, Surface SSDT(`\_SB.FAN0`) |
| 시각과 알람 | `ACPI000E` 아래의 필터가 시각과 알람(TAD) 메서드를 SAM으로 제공한다. SAM 명령은 시각 설정/읽기(SAM 0x0f/0x10, linux-surface `rtc-surface`가 쓰는 것)다. 깨우기 알람 명령은 모른다; 찾으려면 SSH 트레이스가 필요하다 | PnP 트리(필터 스택), Surface SSDT의 `_GCP`=0 |
| SMF 열 관리 | SMF 코어 + 열, 팬, 시스템 클라이언트 + CPU(Alder Lake), 디스플레이, 센서 클라이언트. 열 클라이언트는 `MSHW0188` 영역마다 SAM 온도를 읽는다(추정). 이 기기에서는 부팅마다 "VTS offset configuration failed. Instance 9 Error 0xC0000010"(VTS1)이 기록된다 | PnP 트리, EVT |
| CPU 전력 한도 | CPU SMF 클라이언트가 채널 8개를 계속 갱신한다. 최근 500개 항목의 범위: ch0 6000–28000, ch1 6000–46000, ch2 101000–130000, ch3 45000–100000, ch4 45000–118000, ch7 65000–130000, ch9 8000–28000, ch17 0–1. 단위는 mW이고 ch0/ch1이 PL1/PL2다([power-thermal.md](../control/power-thermal.ko.md) 1.3). 이 기기에는 Intel DTT/DPTF 장치가 없다 | EVT, `pnp-devices.csv` |
| 팬 속도 요청 | 윈도우는 FAN 0x0b를 보낸다(다른 사용자의 SP9 시리얼 트레이스, linux-surface#1726). 다른 FAN 명령: 0x01 현재 속도(리눅스 `surface_fan`), 0x0e 프로필과 0x0f 상태(리눅스 `surface_platform_profile`) | #1726 |
| 화면 꺼짐 알림 | 윈도우는 화면이 꺼질 때 SAM에 알린다; 이 기기에서 화면 꺼짐은 Modern Standby 진입이기도 하다([standby.md](../control/standby.ko.md)). 회선에서 트레이스하지 않았다 | 추정 |
| 배터리 부가 기능 | 충전 한도(BCL) 상태, 어댑터 정격(BAT 0x0f, linux-surface/kernel#184), 스마트 충전(linux-surface/kernel#167) | [battery-charging.md](../control/battery-charging.ko.md) |
| 자세 | Integration 드라이버가 POS 이벤트로 `ConvertibleSlateMode`를 갱신한다. `MSHW0005`는 GPIO가 없으므로 직접적인 입력원이 아니다(추정) | 레지스트리, PnP 트리 |

## 2. linux-surface와 업스트림의 상태

### 2.1 SP9 노드 그룹

`MSHW0343` → `ssam_node_group_sp9`(L/drivers/platform/surface/surface_aggregator_registry.c:455, 그룹은 :373–389).
SP10/SP11/SP12(Intel)도 같은 그룹을 쓴다(LS/0007:244).

| 노드(정의 줄) | 이름 | 리눅스 드라이버 | 윈도우 대응 |
|---|---|---|---|
| `ssam_node_root`(:38) | `ssam_platform_hub` | registry | `MSHW0343` |
| `ssam_node_hub_kip`(:43) | `ssam:00:00:01:0e:00` | surface_aggregator_hub(KIP 이벤트, TC 0x0e) | KIP/0 이벤트 |
| `ssam_node_bat_ac`(:55) | `ssam:01:02:01:01:01` | surface_charger(CID 0x01, 0x0d) | SurfaceBattery(BAT/0) |
| `ssam_node_bat_main`(:61) | `ssam:01:02:01:01:00` | surface_battery(CID 0x01–0x04) | 위와 같음 |
| `ssam_node_tmp_perf_profile_with_fan`(:86) | `ssam:01:03:01:00:01` + `has_fan` | surface_platform_profile(TMP 0x02/0x03, FAN 0x0e; linux-surface `0007-surface-sam.patch`가 있으면 FAN 0x0f도) | 슬라이더(윈도우에서 부르는 구성요소는 밝히지 못했다) |
| `ssam_node_tmp_sensors`(:93) | `ssam:01:03:01:00:02` | hwmon surface_temp(TMP 0x04, 0x01, 0x0e; 센서 최대 16개) | `MSHW0188` x11 |
| `ssam_node_fan_speed`(:99) | `ssam:01:05:01:01:01` | hwmon surface_fan(FAN 0x01, 읽기 전용) | `FAN0`(`PNP0C0B`) |
| `ssam_node_pos_tablet_switch`(:219) | `ssam:01:26:01:00:01` | surface_aggregator_tabletsw(POS 이벤트 CID 0x03) | POS/0 이벤트 |
| `ssam_node_hid_kip_{keyboard,penstash,touchpad,fwupd}`(:195–218) | `ssam:01:15:02:0{1,2,3,5}:00` | surface_hid(REG 레지스트리) | KIP HID IID 1, 2, 3, 5 |
| `ssam_node_hid_sam_sensors`(:135) | `ssam:01:15:01:06:00` | surface_hid → hid-sensor-hub | SAM HID IID 6 |
| `ssam_node_hid_sam_ucm_ucsi`(:141) | `ssam:01:15:01:07:00` | surface_hid → hid-generic만 | SAM HID IID 7(UCSI) |

linux-surface에 없는 노드: SAM/SAM(`ssam:01:01:01:00:00`, rtc-surface; 이 저장소의 패치 0012가 더한다), PMC, SPT, 그리고 ACPI `MSHW0187`/`MSHW0188`/`MSHW0299`의 드라이버.

### 2.2 그 밖의 드라이버와 패치

이 표에 나오는 패치는 모두 이 저장소의 것이 아니라 linux-surface의 것(`patches/7.3`)이다.

| 항목 | 리눅스 | 근거 |
|---|---|---|
| SSH | `MSHW0084` serdev. `_CRS`에서 속도와 흐름 제어를 읽는다. `_DSM`은 fn5–9만 읽고 fn0A/0B는 무시한다. 깨우기 IRQ 핸들러는 SAM 이벤트 비우기(GPIO 콜백)를 구현하지 않았다; TODO 주석이 있다 | L/drivers/platform/surface/aggregator/core.c:311–335, controller.c:1013–1160, controller.c:2672–2700 |
| 깨우기 GPIO 지연 | `gpiod_get_optional`로 바꾸고 `-EPROBE_DEFER`를 전달한다(SAM이 로드되지 않는 문제를 고침, SP9에서 재현됨) | linux-surface `0007-surface-sam.patch`, 커밋 "propagate -EPROBE_DEFER" |
| 절전 중 팬 | 절전 진입 때 FAN 0x0f(팬 상태)=2(대기), 복귀 때 1 | linux-surface `0007-surface-sam.patch`, 커밋 "platform_profile: add fan power state"(LS/0007:271–343) |
| RTC | `rtc-surface`(SAM 0x0f/0x10, 읽기와 쓰기만, 알람 없음). `SSAM_SDEV(SAM, SAM, 0x00, 0x00)`에 맞추지만 레지스트리에 그런 노드가 없다 | LS/0007:73–176 |
| 버튼 | `soc_button_array` `MSHW0040`(GPIO 인덱스 0, 2, 4), OMPR `_DSM`을 확인한다. linux-surface `0009-surface-button.patch`는 GPIO 컨트롤러보다 먼저 probe되면 지연하게 한다 | L/drivers/input/misc/soc_button_array.c:553–613, linux-surface `0009-surface-button.patch` |
| 덮개 GPE | `surface_gpe`가 SP9(`DMI_PRODUCT_SKU "Surface_Pro_9_2038"`)를 받는다 → GPE 0x52 | linux-surface `0012-surface-gpe.patch` |
| 종료 | linux-surface `0011-surface-shutdown.patch`: DMI `Surface Pro 9`이면 PCI 461e, 461f, 462f, 466d, 46a8의 shutdown 콜백을 건너뛴다. 5개 모두 이 기기에 있다 | linux-surface `0011-surface-shutdown.patch`, `pnp-devices.csv` |
| `MSHW0153` | `surface_hotplug`는 GPIO가 없는 `MSHW0153`을 `-ENODEV`로 거부한다(SB2/3 dGPU용이다) | L/drivers/platform/surface/surface_hotplug.c:206–212 |
| ACPI 열 영역 | `MSHW0188`과 `TPOL`은 ThermalZone 객체이므로 LNXTHERM으로 열거되고, `_TMP`가 없어서 `acpi_thermal_add`가 실패한다 | L/drivers/acpi/thermal.c:827–830 |
| ACPI 팬 | `FAN0`은 ACPI4 메서드가 없어 ACPI 1.0 경로(전원 상태 켜기/끄기)로 붙는다 | L/drivers/acpi/fan_core.c:557–562 |
| `ACPI000E` | `acpi_tad`가 기능 없이 붙는다: `_GCP`=0, `_PRW` 없음 | L/drivers/acpi/acpi_tad.c:842–853 |

## 3. 차이

확신도: **확인됨** = 윈도우 측정, 윈도우 로그, ACPI 표 또는 리눅스 코드로 확인함, **추정** = 근거는 있지만 리눅스에서 미확인.

"리눅스에서" 칸의 "확인"은 명령이나 절차이고 "측정"은 이 기기에서 그것이 준 결과다.

| # | 차이 | 근거 | 영향 | 메우는 법 | 확신도 | 리눅스에서 |
|---|---|---|---|---|---|---|
| G1 | SAM HID(IID 7) 위 UCSI의 드라이버가 없다 | 1.3, `pnp-devices.csv`의 "Surface UCM UCSI HID Client"; DSDT에 `PNP0CA0`/`USBC000` 없음; 업스트림 `drivers/usb/typec/ucsi/`에 HID 전송 없음 | USB-C 포트 2개의 역할, PD 계약, 파트너 정보, DP alt mode 상태가 typec 클래스에 나오지 않는다. 충전과 데이터 자체는 펌웨어가 처리하므로 동작할 가능성이 높다(추정) | linux-surface/kernel#184(UCSI-over-HID 드라이버, 병합 안 됨)를 넣고 시험한다. 노드는 이미 있다 | 확인됨(없음) | 확인: `ls /sys/class/typec`; `/sys/bus/hid/devices/*045E:005D*`의 리포트 디스크립터에 `FF00:F900`; #184를 넣으면 `typec` 포트 2개. 측정(패치 0007–0008): `typec` port0과 port1, `port0-partner`(PD), `ucsi-source-psy` 2개, IID 7 디스크립터 앞부분 `06 00 ff 0a 00 f9`. 부팅마다 `GET_CABLE_PROPERTY failed (-95)` 한 줄이 기록된다: SAM이 이 명령을 지원하지 않는다고 답하는 것으로, 예상된 동작이다(`port0-cable` 노드는 없다). 패치 0019가 없으면 포트 자신의 PDO 값이 틀리게 나온다(sink 1 = 3750 mV 120 mA 등). hidraw로 읽은 원시 바이트: SAM은 포트 PDO 앞에 길이 바이트를 붙이고, 명령 하나에 파트너 PDO를 최대 3개 쓴다. 패치 0019를 넣으면(측정): 두 포트의 source는 5 V 3 A 하나, sink는 5 V 3 A fixed, 5–20 V 60 W battery, 5–20 V 3 A variable이고, 충전기의 source는 9/12/15 V 3 A 셋이다. 고치지 않은 것: 파트너 목록이 두 번째 PDO부터 시작해 5 V 항목이 없고, `voltage_now`=0이다 |
| G2 | 팬 최소 RPM(FAN 0x0b)이 지워지지 않는다 | #1726(SP9 시리얼 트레이스; `ctrl.py request 0x05 0x1 0x0b 0x01 0 0x00 0x00`으로 지워짐) | 윈도우에서 재부팅한 뒤 식어 있어도 팬이 ~3800 RPM으로 돈다 | `surface_platform_profile` probe(와 복귀)에서 `has_fan`이면 FAN TID1 IID1 CID 0x0b에 `__le16 0`을 보낸다 | 다른 SP9에서 확인됨(#1726); 이 기기에서는 재현되지 않음 | 확인: 윈도우→리눅스 재부팅 직후 `sensors`의 surface_fan RPM. 측정(패치 0013): 유휴 표본 12개 모두에서 `fan1_input`=0 RPM, 패치의 경고(`failed to clear the minimum fan speed`) 없음. 그 뒤 패치 0013 커널에서 측정(SAM-4, 통과): 윈도우에서 부하를 준 뒤 리눅스로 재부팅하자 처음 2분 동안 `fan1_input`이 2996–3001 RPM(가장 높은 SAM 센서 42.4 → 39.1 °C)이었고, 부팅 후 236 s(38.8 °C)부터 6분이 끝날 때까지 0 RPM이었다; 식으면 팬이 하한에 머물지 않는다. 패치 없는 커널과의 비교는 하지 않았다. cdev로 측정([power-thermal.md](../control/power-thermal.ko.md) 1.4, 리눅스 측정): `u16` rpm을 준 0x0b는 멈춘 팬의 속도를 정하고(1500–7500 요청에 1588–7407 rpm, 0은 몇 초 안에 0 rpm) SAM이 스스로 팬을 돌리는 동안에는 무시된다. 0x0c는 `float32`를 주든 `u16`을 주든 아무것도 하지 않는다. 부하 중 팬은 4745–5960 rpm이었다 |
| G3 | 호스트 열 관리(SMF)가 없다 | 1.5의 SMF와 CPU 전력 한도 행, EVT(CPU 채널 갱신 수백 건) | 리눅스는 SAM 펌웨어 자체 루프와 BIOS 기본 PL만으로 돈다. 표면 온도에 따른 스로틀링이 없으므로 표면이 더 뜨거워지거나, 반대로 SAM PROCHOT에 기대는 거친 스로틀링이 있을 수 있다 | 첫째: `surface_temp` hwmon(RTS/VTS)을 센서로, `intel_rapl` PL1을 냉각 장치로 하는 thermald 설정을 넣는다. 둘째: 윈도우 ch0–ch9 값을 RAPL MSR과 비교해 채널의 뜻을 알아낸다. TMP 트립 포인트 명령(0x09)과 그 알림(0x0b)을 쓰는 것은 그 다음이다 | 확인됨(윈도우 동작), 영향은 추정 | 확인: 부하 중 `turbostat`의 PkgWatt와 PL, `sensors`의 RTS 값, `/sys/class/powercap/intel-rapl:0/constraint_*`를 윈도우의 같은 부하와 비교한다. 측정(유휴): `intel-rapl:0` long_term 35 W, short_term 60 W, 윈도우 MSR 0x610 값(35/60 W/28 s)과 같다. `intel-rapl-mmio`는 없다. EPP는 12개 코어 모두 `performance`(power-profiles-daemon이 performance 상태). 부하 중(`stress-ng --cpu 12`, SAM-5와 PWR-9): `low-power`만 6 W이고, 나머지 세 프로필은 33 W로 최대 팬 속도만 다르다(4745 / 4918 / 5553 rpm). `performance` 10분은 29.9 W로 안정적이고, 패키지 최대 94 °C, temp9(VTS1)는 51 °C까지 계속 오른다. 윈도우는 VTS1 47–48 °C에서 PL1을 21–25.5 W로 낮추므로, 같은 부하에서 리눅스의 표면이 더 뜨겁다(측정; 뒷면의 체감과 윈도우의 같은 부하와의 비교는 미확인). 기기 도우미가 돌고 있으면 윈도우 표의 PL1/PL2/EPP를 프로필마다 쓴다([helper.md](../../helper.ko.md)) |
| G4 | ACPI 열 영역 12개(`TPOL`, TZ01–TZ0B)가 비어 있다 | `\TPOL`과 `\_SB.TZ01`–`TZ0B`에 `_TMP` 없음(Surface SSDT), L/drivers/acpi/thermal.c:827 | SAM 센서가 `/sys/class/thermal`에 나오지 않는다. 기본 thermald 설정과 데스크톱 도구가 표면 온도를 볼 수 없다. dmesg에 열 영역 실패가 남을 수 있다 | 문제가 되면 `surface_temp`가 채널마다 열 영역을 직접 등록하게 하거나, G3의 thermald 설정으로 대신한다. `_DSM` fn1 센서 번호 = SAM 센서 IID라는 대응을 쓴다 | 추정 | 확인: `dmesg \| grep -i thermal`; `ls /sys/class/thermal`; `sensors`의 `surface_thermal` 채널 11개. 측정: 열 영역은 `x86_pkg_temp`와 `iwlwifi_1`뿐이고, `LNXTHERM:00–0a`(TZ01–TZ0B)와 `\TPOL`은 드라이버 없이 남는다. hwmon `surface_thermal`은 채널 11개이고 레이블은 `I_RTS1`–`I_RTS8`과 반복된 `I_RTS1`–`I_RTS3`이다(값은 다르다: temp1 40.8 °C, temp9 36.9 °C). 채널 9–11이 VTS1–3이라는 것은 `_DSM` fn1 센서 번호로 추정한 것이다. 로그에 열 오류는 없다 |
| G5 | SAM RTC와 깨우기 알람이 연결되어 있지 않다 | 1.4의 SRTC 행, 1.5의 시각과 알람 행; `rtc-surface` 노드 없음(2.1); 기능 0개인 `acpi_tad` | 윈도우의 깨우기 타이머 경로(SAM 알람)가 리눅스에는 없다. `rtcwake`가 쓸 `rtc_cmos`가 s2idle에서 깨우는지는 윈도우 쪽에서는 알 수 없다(윈도우는 CMOS RTC 장치를 열거하지 않는다) | `ssam_node_group_sp9`에 노드 `ssam:01:01:01:00:00`을 더한다(rtc-surface: 시각만). 알람은 rtc-surface의 `set_alarm`에 SAM 깨우기 알람 명령이 필요한데 그 명령을 모른다; 윈도우 SSH 트레이스가 필요하다 | 확인됨(없음), 영향은 추정 | 확인: `ls /sys/class/rtc`; `rtcwake -m freeze -s 60`; 노드를 더하면 `rtc1` 시각 = UTC. 측정(패치 0012): `rtc0` = rtc_cmos(`wakealarm` 있음), `rtc1` = surface_rtc(`wakealarm` 없음), rtc1 시각은 시스템 UTC와 1초 이내. `acpi-tad`는 "Missing _PRW"를 보고한다. 확인한 네 번의 부팅 모두에서 CMOS RTC가 지역 시각으로 읽혀, 시계가 지역 UTC 오프셋만큼 어긋난 채 시작했다가 고쳐졌다(측정). 펌웨어가 부팅 때 CMOS RTC를 다시 채운다는 것은 추정이다. s2idle에서 깨우기는 `rtc0`으로 동작한다: `rtcwake -m freeze` 17회 모두 요청한 시간이 지난 뒤 깨어났다(PWR-6) |
| G6 | SAM 이벤트 TMP/0, FAN/1, PMC/0, SPT/0, REG/0이 등록되지 않는다 | 1.2; 리눅스에는 이 카테고리의 알림 수신기가 없다(surface_acpi_notify의 TMP는 `MSHW0091` 전용) | 미확인. 트립 포인트, 팬 RPM 트립, 전원 이벤트를 받지 못한다. SAM은 켜지 않은 이벤트를 보내지 않으므로 오동작보다는 빠진 기능일 가능성이 높다 | `surface_aggregator_cdev` + `ctrl.py`로 이벤트를 하나씩 켜고 들어오는 CID와 페이로드를 `trace`로 기록한 뒤, 필요한 것만 드라이버로 만든다 | 확인됨(차이), 영향은 추정 | 확인: `echo 1 > /sys/kernel/tracing/events/surface_aggregator/enable`을 한 뒤 덮개, 전원, 부하를 바꾼다. 측정: tracepoint 27개. 유휴 40초 동안 이벤트 1개(BAT CID 0x53)와 요청 483개, 모두 status 0, 타임아웃과 재전송 0. 충전기 꽂고 빼기와 충전 중 덮개 닫고 열기는 tracepoint 없이 해서 그 이벤트의 TC와 CID는 기록되지 않았다(SAM-8); 꽂고 빼는 동안 커널 로그에 오류는 없었고 덮개 복귀 때 시리얼 허브 파서 줄이 하나 있었다 |
| G7 | 깨우기 IRQ에서 SAM 이벤트를 비우지 않는다 | L/…/controller.c:2679–2697(TODO) | s2idle 중 SAM이 신호하면 시스템이 매번 완전히 복귀하거나 대기 중인 이벤트가 남는다. 절전 중 팬과 배터리 이벤트 처리 차이의 후보다 | 주석의 절차를 구현한다(콜백 명령을 되풀이 → 0을 돌려주면 다시 무장). 명령 ID를 모른다 | 확인됨(리눅스 코드), 영향은 추정 | 확인: `/sys/power/suspend_stats`, `dmesg`의 "pm: wake irq triggered"(dyndbg), 절전 중 Type Cover 붙이고 떼기 |
| G8 | 화면 꺼짐(절전 아님) 알림이 없다 | 1.5의 화면 꺼짐 행; 리눅스는 절전 경로에서만 0x15/0x33을 보낸다(L/…/controller.c:1826–1850, core.c의 PM 콜백) | 화면만 꺼진 유휴 상태에서 Type Cover와 SAM이 활성인 채로 남아 전력을 더 쓸 수 있다 | 리눅스에는 "디스플레이 꺼짐" 커널 이벤트가 없으므로 사용자 공간에서 ioctl로 보내는 것(logind idle hint)이 현실적이다. 우선순위 낮음 | 추정 | 확인: 화면을 끈 유휴 전력 비교(`upower`) |
| G9 | 배터리 부가 기능(어댑터 정격, 스마트 충전 끄기, BCL 상태)이 없다 | 1.5의 배터리 행, [battery-charging.md](../control/battery-charging.ko.md) | 80% 충전 한도가 걸려 있을 때 리눅스는 "Not charging"만 보인다. 어댑터 와트 정보가 없다 | linux-surface/kernel#184(충전기 Artg, BAT 0x0f)와 #167(스마트 충전과 인증 상태)을 넣는다 | 확인됨(없음) | 확인: 80%에서 `cat /sys/class/power_supply/*/status`; #167을 넣으면 `charge_control_end_threshold`. 측정(패치 0010): `ADP1/input_power_limit` = 45 W. 100 %에서 `BAT1` 상태는 `Full`이 아니라 `Charging`이다. `charge_control_end_threshold`는 없다. 스마트 충전이 엔게이지되면 79 %에서 충전이 멈추고 상태는 `Not charging`으로 읽힌다; 그 상태에서 꽂으면 먼저 약 1초 동안 `Unknown`으로 읽힌다. 두 포트에서 6번 꽂고 7번 뽑는 동안 `ADP1/online`이 모든 변화를 따라갔다(측정, SAM-6). #167은 넣지 않았다; 기기 도우미가 사용자 공간에서 cdev로 스마트 충전 상태를 읽는다([helper-reference.md](../../helper-reference.ko.md)) |
| G10 | 덮개 GPE 0x52 폭주와 복귀 문제(#1082) | `\_GPE._L52` + `LID0`에 `_PRW` 없음; linux-surface `0012-surface-gpe.patch`가 0x52를 깨우기 GPE로 켠다. SL5에 대한 분석에 따르면 INTC1055 패드의 PADCFG가 깨지면 가짜 GPE 0x52 SCI가 생긴다(linux-surface/kernel#162) | 충전 중 덮개를 닫거나 덮개로 복귀할 때 GPE 오류 폭주와 느린 복귀 | 같은 GPE, 같은 GPIO 컨트롤러이므로 #162의 `surface_s2idle_fix`를 SP9 DMI로 넓혀 시험한다. 위키의 우회책 `pci=hpiosize=0` | 추정(SP9에 해당하는지) | 확인: 충전 중 덮개 닫기 → `dmesg`의 "No handler or method for GPE"; `/sys/firmware/acpi/interrupts/gpe52`의 증가. 측정(기준): `gpe52` 0회이고 켜져 있음, `sci` 0, "No handler or method for GPE" 0줄. 덮개 닫기 → 열기 4회(배터리, `pci=hpiosize` 없이, PWR-2): s2idle 진입과 복귀 4/4, `gpe52`는 모두 9(닫기/열기마다 약 2), GPE 오류 줄 0. 충전 중(PWR-2, 1회): 절전과 복귀, 복귀 때 `surface_serial_hub` 파서 줄 하나(`invalid start of frame`), 다른 오류 없음; GPE 카운터는 기록하지 않았다 |
| G11 | `ACPI000E`, `FAN0`, `MSHW0187`, `MSHW0188`, `MSHW0299`처럼 "윈도우 필터가 채우는" ACPI 객체를 리눅스는 날것 그대로 본다 | 1.4, 1.5 | `FAN0`이 아무것도 하지 않는 냉각 장치 `Fan`으로 보일 수 있다. 팬 RPM은 surface_fan에서 오므로 잃는 정보는 없다 | 따로 할 일 없음. 혼란을 피하려면 G4와 함께 정리한다 | 추정 | 확인: `ls /sys/class/thermal/cooling_device*/type`의 `Fan`. 측정: `cooling_device12` type = `Fan`(cur 1/max 1). `acpi-tad` caps 0x00. `MSHW0153`, `MSHW0005`, `MSHW0299`는 드라이버가 없다 |
| G12 | 종료 문제(#1058)에는 PCI 우회책만 있다; SAM 쪽 원인은 미확인 | linux-surface `0011-surface-shutdown.patch`, #1058(열림). 이 기기에서 윈도우가 SAM에 종료 관련 명령을 보내는지는 모른다 | linux-surface `0011-surface-shutdown.patch`가 없는 커널(업스트림만)에서는 전원이 꺼지지 않는다 | 그 패치를 유지한다. 원인을 조사해야 하면 윈도우 종료의 SSH 트레이스에서 마지막 명령을 찾는다 | 확인됨(우회책 있음), 원인은 추정 | 확인: `poweroff` 뒤 전원 LED와 USB 허브 전원. 측정: 실행 중인 커널에 linux-surface `0011-surface-shutdown.patch`의 `quirk_no_shutdown` 심볼이 있다. 이 커널에서 journal의 종료 7회와 재부팅 16회가 모두 `systemd-shutdown`에 도달했고, 전원이 꺼진 뒤 켜진 채 남은 것은 없었다(PWR-7, 측정 + 관찰) |

맞아서 할 일이 없는 항목:

- KIP와 SAM HID IID(1, 2, 3, 5 / 6, 7)와 이벤트 레지스트리(REG, TID별)는 윈도우와 같다(1.2, 1.3, L/drivers/hid/surface-hid/surface_hid.c:212–214).
- 배터리와 AC는 SAM 레지스트리로 BAT/0 이벤트를 켜는 것까지 같다. 윈도우는 장치 하나, 리눅스는 둘로 나눌 뿐이다.
- 태블릿 모드: 윈도우도 POS 이벤트(Integration 드라이버의 자세 모듈)를 쓴다. 리눅스 SP9 그룹의 POS 스위치가 맞다. `MSHW0005`는 GPIO가 없으므로 리눅스 드라이버가 필요 없다(추정).
- 버튼: 윈도우와 리눅스 모두 `MSHW0040`의 GPIO 3개를 GPIO로 읽는다(윈도우 이벤트 로그에 버튼용 SAM 이벤트 등록이 없다).
- 성능 모드 명령(TMP 0x02/0x03, FAN 0x0e)과 절전 중 팬 멈춤(FAN 0x0f)은 윈도우가 쓰는 것이다([power-thermal.md](../control/power-thermal.ko.md) 1.2, 1.4).
- SSH UART 구성(4 Mbps, RTS/CTS, 깨우기 GPIO 0xAE)을 리눅스는 `_CRS`에서 그대로 읽는다.
- SAR 관리자(Radio Monitor)는 WWAN이 없는 이 기기에 해당하지 않는다. 원격 분석, Power Tracker, ML 서비스는 기능상 영향이 없다(추정).

## 4. 리눅스에서 확인할 것과 그 결과

각 항목은 확인할 것이고, 결과가 있으면 그 뒤에 리눅스 7.3.4에서의 결과를 적었다.

1. SAM 노드: `ls /sys/bus/surface_aggregator/devices/` → `01:02:01:01:00/01`, `01:03:01:00:01/02`, `01:05:01:01:01`,
   `01:26:01:00:01`, `01:15:01:06:00`, `01:15:01:07:00`, `01:15:02:0{1,2,3,5}:00`(Type Cover를 붙인 상태)과 각각의 드라이버 바인딩.
   `dmesg | grep -i ssam`에 오류가 없는지; `ssam_controller_caps`(dyndbg)의 전원 프로필과 타임아웃 값이 1.4와 같은지.
   결과(측정): 위의 8종 + RTC(`01:01:01:00:00`) + KIP 장치 4개 + 허브 = 장치 14개가 모두 있고 드라이버에 붙어 있다. 커널 로그의 SAM 줄은 펌웨어 버전
   (6.603.139)뿐이고 오류는 없다. `ssam_controller_caps`는 probe 때만 찍히며 미확인이다.
2. 온도: `sensors`의 `surface_thermal` 채널 수(11개 예상)와 레이블. ACPI 이름 RTS1–8, VTS1–3과의 대응(G4). `ls /sys/class/thermal`, `dmesg | grep -i thermal`(G4).
   결과(측정): G4 참고.
3. 팬: 윈도우에서 부하를 준 뒤 리눅스로 재부팅해 식었을 때의 RPM을 본다(G2). `cdev`로 0x0b 0을 보내고 RPM 변화를 본다.
   절전 중 팬 멈춤(linux-surface `0007-surface-sam.patch`, 팬 전원 상태).
   결과(측정, SAM-4): 윈도우를 다녀온 뒤 기기가 식으면 팬이 멈춘다. 0x0b의 동작은 G2 참고.
4. 성능 모드: `/sys/firmware/acpi/platform_profile`의 4단계에 걸친 부하 중 RPM과 PkgWatt의 차이.
   결과(측정): G3 참고(SAM-5).
5. 전력 한도: `turbostat`의 PL1/PL2와 PkgWatt, `intel-rapl` constraint 값. 윈도우 CPU SMF 채널 값(`sam-events.ps1`)과 비교한다(G3).
   결과(측정): G3 참고. 윈도우 SMF 채널 값과의 비교는 하지 않았다.
6. USB-C: `ls /sys/class/typec`(비어 있는지), SAM HID IID 7 디스크립터 덤프. #184를 넣은 커널에서 포트와 PD 정보(G1).
   결과(측정): G1 참고.
7. 배터리: `upower -d`, 80% 근처에서 보이는 상태, AC 꽂기/뽑기 이벤트(G9).
   결과(측정): G9 참고(SAM-6). `upower`도 같은 값을 보인다.
8. RTC와 깨우기: `ls /sys/class/rtc`, `rtcwake -m freeze -s 60`(G5). rtc-surface 노드를 더한 커널에서 시각 읽기.
   결과(측정): `rtc0`과 `rtc1`; 시각 읽기는 G5 참고.
9. 덮개와 GPE: 충전 중 덮개 닫고 열기, 덮개로 s2idle에서 복귀, `/sys/firmware/acpi/interrupts/gpe5*` 횟수(G10).
   결과(측정): G10 참고.
10. 태블릿 모드: Type Cover를 뒤로 접거나 뗄 때 `evtest`의 `SW_TABLET_MODE`(POS 스위치).
    결과(측정): Type Cover를 붙인 상태에서 `SW_TABLET_MODE`=0, sysfs `state`=`laptop`. 떼고 다시 붙이기 1회: 뗀 상태에서 1, 다시 붙인 뒤 0. 뒤로 접기 1회: `state`=`folded-canvas`로 1, 편 뒤 `state`=`laptop`으로 0(SAM-2).
11. 버튼: 전원과 볼륨 올림/내림의 키 코드와 방향(GPIO 인덱스 2=0x143, 4=0x147), 전원 버튼으로 s2idle에서 복귀.
    결과(측정): `gpio-keys.0` = KEY_VOLUMEDOWN과 KEY_VOLUMEUP, `gpio-keys.1` = KEY_POWER(wakeup 켜짐). Type Cover를 뗀 상태에서 전원 버튼과 볼륨 버튼이 동작하고(관찰), 전원 버튼이 s2idle에서 기기를 5/5 깨운다(측정). 다섯 번의 재부팅 각각 뒤의 누름은 미확인이다(SAM-3).
12. 센서: SAM HID IID 6에서 accel_3d, gyro_3d, als, rotation(dev_rotation)이 `iio:device*` 아래에 나타나는지, 그리고 값이 기기의 자세를 따라가는지
    (iio-sensor-proxy가 있으면 `monitor-sensor`, 없으면 iio 버퍼 모드).
    결과(측정): iio 장치 7개(gyro_3d, accel_3d, incli_3d, als, dev_rotation, gravity, magn_3d)가 `01:15:01:06:00` 아래에 있다. 버퍼 모드는 8초 동안 가속도 표본 1개를 주었다
    (크기 9.70 m/s²). accel, gravity, als의 sysfs `_raw` 한 번 읽기는 5초 넘게 걸린 뒤 0을 돌려준다(0은 값이 아니라 응답이 없다는 것이다).
    `dev_rotation`은 0.2–0.3초 안에 값을 돌려준다. 그때 시험 시스템에는 iio-sensor-proxy가 설치되어 있지 않았다.
    원인(측정, 그리고 코드에서): SAM HID 전송에는 입력 리포트를 요청하는 방법이 없다. `surface_hid_core.c`의 `raw_request`는
    출력 리포트와 피처 리포트만 받고 나머지에는 −EIO를 답한다(윈도우 `SurfaceHidMiniDriver`도 Type Cover에 대한 GetInputReport에
    오류 121을 답한다, [typecover.md](../control/typecover.ko.md)). `hid-sensor-hub`의 한 번 읽기는
    GET_REPORT를 보낸 뒤 입력 리포트를 5초 기다리는데, 허브는 읽은 값이 변화 감도(가속도계 0.05 g, gravity 0.004)보다 크게
    움직였을 때와 센서를 꺼진 상태에서 켠 직후 한 번만 그것을 보낸다. 그래서
    가만히 있는 기기에서는 버퍼가 빈 채로 남고 한 번 읽기는 0을 돌려준다. 가속도계의 감도를 0으로 쓰면
    (`in_accel_hysteresis`) 센서가 켜져 있는 동안 허브가 8 Hz로 보고하고, 한 번 읽기는 0.09초 만에 값을 돌려준다.
    iio-sensor-proxy 3.9는 기본 감도에서의 빈 버퍼를 고장으로 여겨 폴링으로 물러나 (0, 0, 0)을 읽는다;
    감도 0에서는 버퍼 드라이버를 쓰고 방향을 보고한다(별도의 시스템 버스에서 측정).
    [`userspace/platform/udev/rules.d/61-sp9-sensors.rules`](../../../userspace/platform/udev/rules.d/61-sp9-sensors.rules)가
    감도를 0으로 정한다(NixOS 옵션 `sensors.enable`). 부팅 때 규칙이 적용되고 iio-sensor-proxy가 돌고 있으면, iio-sensor-proxy를
    읽는 컴포지터에서 기기를 돌릴 때 화면이 따라간다(관찰, SAM-7). 수치는
    [test-results.md](../../test-results.ko.md)의 SAM-7에 있다. 감도는 사용자 공간에서 설정한다.
    마지막 사용자가 센서 사용을 중단한 뒤 3초 안에 시스템이 잠들면 별개의 문제가 생긴다. runtime PM의
    autosuspend가 실행되기 전에 시스템 절전으로 전원이 꺼진다. 다음 요청은 장치 상태가 active라서 runtime
    resume을 건너뛴다. [패치 0038](../../../kernel/README.ko.md)은 `pm_runtime_get_if_active()`로 참조를 잡고
    전원을 복구한다. `pm_runtime_put_autosuspend()`로 참조를 놓으면 쓰지 않는 센서는 다시 꺼질 수 있다.
13. SAM 이벤트 관찰: `surface_aggregator` tracepoint를 켜고 덮개, 전원, 부하, 충전 변화 때 들어오는 이벤트를 본다(G6, G7).
    결과(측정, 유휴만): G6 참고. 덮개와 충전기 변화는 트레이스하지 않았다(SAM-8).
14. 종료: linux-surface `0011-surface-shutdown.patch`를 포함한 커널에서 `poweroff` 뒤 기기가 완전히 꺼지는지(G12).
    결과: 미확인(G12).
