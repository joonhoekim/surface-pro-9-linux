<!-- source-blob: 63f031070091 -->
# 윈도우 기준 시험 실행기

윈도우에서 [docs/test-plan.md](../../../docs/test-plan.ko.md)의 시험을 진행하는 동안 로그를 자동으로 모은다.
결과 행은 [docs/test-results.md](../../../docs/test-results.ko.md)의 리눅스 결과와 형식이 같아서 둘을 ID별로 나란히
비교할 수 있다. 시스템 설정은 바꾸지 않는다. 예외는 오디오 시험 동안의 스피커 엔드포인트 볼륨 하나다.
시험 동안 고정값으로 맞췄다가 끝나면 되돌린다.

결과는 로컬, 즉 작업 사본에 쓴다. 기준 결과는 이 저장소에 들어 있지 않다.

## 준비

```powershell
powershell -ExecutionPolicy Bypass -File tools\windows\baseline\setup.ps1
```

`baseline.ps1`도 처음 실행할 때와 `sp9probe.cs`가 바뀌었을 때마다 이 스크립트를 부른다. 다시 실행해도
안전하다(`-Force`는 전부 다시 빌드한다).

| 의존성 | 위치 | 용도 |
|---|---|---|
| `sp9probe.exe` | `out/baseline/`(gitignore됨). 윈도우에 딸린 .NET Framework `csc.exe`(C# 5, WinForms)로 `sp9probe.cs`에서 빌드한다. 설치할 것이 없다 | 펜·터치 캔버스(WM_POINTER), Raw Input, 전원·덮개·디스플레이 알림, 디스플레이 모드 목록, CPU 부하, 스피커 볼륨 저장과 복원 |
| Python 3.13 venv | `%LOCALAPPDATA%\sp9-baseline\venv`. 기반 Python은 `winget install Python.Python.3.13`. `python -I`는 사용자 site-packages를 무시하므로 패키지는 venv에 넣는다 | `hidlog.py`, `audio.py`, `summarize.py` |
| pip: `hidapi`, `numpy`, `sounddevice` | venv 안 | HID 읽기, 신호 분석, WASAPI 재생·녹음 |
| ffmpeg | `winget install Gyan.FFmpeg` | 카메라 모드 목록과 캡처(DirectShow) |
| `BluetoothStack.wprp` | `%LOCALAPPDATA%\sp9-baseline\`. [microsoft/busiotools](https://github.com/microsoft/busiotools/tree/master/bluetooth/tracing)(MIT)에서 내려받는다 | 블루투스 ETW 기록(`wpr`, 승격) |
| [`../run-elevated.ps1`](../run-elevated.ps1) | 이 저장소 | 승격이 필요한 수집(ETW, THC Col04·Col07 읽기, sleepstudy, BLE 펜 capabilities) |

## 실행

```powershell
cd <repository>
powershell -ExecutionPolicy Bypass -File tools\windows\baseline\baseline.ps1 -List
powershell -ExecutionPolicy Bypass -File tools\windows\baseline\baseline.ps1 -Test PEN-1,PEN-2
powershell -ExecutionPolicy Bypass -File tools\windows\baseline\baseline.ps1 -Area CAM
```

| 옵션 | 뜻 |
|---|---|
| `-List` | ID, 이름, 필요한 것(승격, 소리, 외부 장비), 한 줄 설명 |
| `-Test A,B` / `-Area PEN` | 대화형 실행 |
| `-DryRun [-StepSeconds 3]` | 사람 없이: 단계마다 몇 초 기다리고 수집과 요약만 해 본다. 원시 출력은 원시 출력 디렉터리의 `_dryrun` 폴더로 가고, 결과는 기록하지 않는다. 부하는 `-StepSeconds`초로 줄인다 |
| `-Auto` | 스크립트로 할 수 있는 부분만 측정하고 묻지 않고 기록한다(아래). `-Test`/`-Area`가 없으면 모든 ID를 돌며 수동인 것은 건너뛴다 |
| `-AllowSound` | 드라이런과 자동 모드에서 소리를 내는 단계를 돌린다(기본은 건너뜀) |
| `-NoElevated` | 승격이 필요한 수집을 건너뛴다 |

실행 순서:

1. 시험마다 할 일, 필요한 것, 주의 사항(소리, 승격)을 보여 주고 Enter를 기다린다
   (`s`는 건너뛴다).
2. 수집을 시작하고 첫 데이터가 들어올 때까지 기다린다.
3. 단계마다 지시를 보여 주고 Enter를 기다린다. 펜·터치 시험은 같은 지시와 맨 위에 "Next (Enter)" 버튼이 있는
   전체 화면 캔버스를 연다. 자동 단계(부하, 소리, 카메라 캡처)는 끝나면 다음 단계로 넘어간다. 단계가 기본값
   15분(시험마다 다르다)보다 오래 걸리면 실행기는 표시를 남기고 넘어간다.
4. 수집을 멈추고 요약을 출력한 뒤 결과(통과 / 부분 / 실패 / 미확인), 근거(측정 / 관찰), 설정, 값과 비고를 묻는다.
   값과 비고의 기본값은 요약에서 뽑은 제안이다(Enter = 그대로, `+text` = 덧붙임).
5. 결과 행과 요약 파일을 쓴다.

### 자동 모드 (`-Auto`)

```powershell
powershell -ExecutionPolicy Bypass -File tools\windows\baseline\baseline.ps1 -Auto -AllowSound
```

`baseline.ps1`의 `$AutoPlan`은 ID마다 자동 단계(모두 `S` 단계: 부하, 캡처, 정해진 길이의 수집)와 수동 부분을
정의한다. 대화형 실행은 바뀌지 않는다.

- 아무것도 묻지 않는다. 시작 확인, 펜 깨우기, 결과 질문은 모두 빠진다.
- 시험을 건너뛸 때는 이유를 "skipped: …" 줄로 보이고 결과 행을 쓰지 않는다. 윈도우 짝이 없는 시험(`Na`),
  관찰만 하는 시험(`Manual`), 펜이나 손 입력 또는 커버·버튼 조작이 필요한 시험, 지금 연결되지 않은 장비가
  필요한 시험이 그렇다. 연결 상태는 실행 시작 때 한 번 읽는다: AC(`BatteryStatus.PowerOnline`),
  활성 디스플레이 수(`sp9probe display`), 블루투스 A2DP 싱크(`BTHENUM\{0000110B…}`), Type Cover(KIP
  노드).
- 결과는 "측정"(제안 값이 있을 때) 또는 "미확인", 근거는 "측정(무인)"으로 기록하고, 값과 비고로는 제안 값 뒤에
  아직 남은 수동 부분을 붙여 쓴다. 원시 출력 폴더 이름은 `<time>-auto`다. `-DryRun`과 함께 쓰면 단계는
  `-StepSeconds`초로 줄고 아무것도 기록하지 않는다.
- 절대 하지 않는 것: 대기, 잠금, 종료, 전원 모드·밝기·주사율 바꾸기, 연결 끊기. 소리는 20 % 볼륨과
  −24 dBFS로만 낸다(`-AllowSound`일 때).

| ID | 자동 측정 | 수동 부분 |
|---|---|---|
| CAM-1, 2 | 후면 1920x1080과 3840x2160, 전면 1920x1080과 1920x1440, 각 3초; 모드 목록(IR: 목록만) | 저장된 프레임의 방향 |
| CAM-3 | 전면·후면 카메라의 모든 DirectShow 모드, 각 2초 | 없음 |
| CAM-6 | 가장 높은 해상도의 프레임 하나(원시 출력에만 둔다) | 리눅스 사진과 비교 |
| SAM-5 | AC에서: 현재 전원 모드로 유휴 30초 → 부하 120초 → 식힘 30초 | 나머지 두 전원 모드 |
| SAM-6 | 배터리 60초(AC, 충전량, 충전·방전 속도) | 충전기 꽂고 빼기, 80 % 한도 |
| SAM-7 | 현재 자세에서 가속도와 방향 10초 | 네 방향과 평평하게 눕힌 상태 |
| SAM-8 | 전후의 `sam-events.ps1`; 유휴 20초 → 부하 30초 → 식힘 20초 동안의 SMF 값 | 커버와 충전기 떼기 |
| AUD-1 | 20 % 볼륨의 1 kHz 톤과 스윕(좌우 균형, THD) | 듣기, 25–100 % 단계 |
| AUD-2 | 20 % 볼륨의 40/100/3700 Hz 톤과 스윕, APO를 켠 경우와 우회한 경우 | 높은 볼륨에서의 소리 차이 |
| AUD-3 | 스윕으로 마이크 사이의 지연과 극성; 무음 5초(잡음 바닥) | 말소리 녹음 |
| AUD-5, 6, DSP-5 | 엔드포인트와 디스플레이 목록, 장치가 연결되어 있을 때만 | 소리와 화면 확인 |
| DSP-1 | 정지 화면 60초 동안의 패키지 W, 밝기, AC | 깜빡임 살피기, 배터리 상태 |
| DSP-2 | 현재 모드와 해상도별 주사율 | 60↔120 Hz 전환 |
| DSP-3 | 현재 밝기와 단계 수 | 0에서 꺼짐, 깜빡임 |
| DSP-4 | 보통 조명에서 10초 동안의 lux | 센서를 가린 상태 |
| PWR-4 | 지난 하루의 sleepstudy(세션별: 길이, 배터리 mW, SW/HW DRIPS %); 배터리일 때만 유휴 방전 5분 | 대기 1시간 |
| PWR-9 | AC에서: 유휴 30초 → 모든 코어 부하 300초 → 식힘 60초, 30초 구간별 | 부하 10분, 뒷면 온도 |
| NET-1 | 어댑터 링크 속도, 드라이버, 지원 무선 표준, 신호 막대(위치 서비스 없이 읽을 수 있는 것만) | iperf3, 대기 후 재연결 |

## 결과가 가는 곳

모두 로컬, 작업 사본 아래에 쓴다. 여기 있는 것은 어느 것도 공개 저장소에 들어 있지 않다.

| 경로 | 내용 |
|---|---|
| `private/windows/baseline/<ID>/<time>/` | 모든 원시 출력: `markers.csv`(단계 경계), `probe/`(pen.csv, touch.csv, rawinput.csv, events.csv, devices.txt), `hid/`와 `hid-elev/`(리포트 바이너리), `sampler/`, `audio/`(wav, json), `cam/`(jpg), `bt/bt.etl`, `win/winevents.csv`, `info/`. 이 디렉터리는 gitignore되어 있다 |
| `hw/windows/baseline/<ID>.md` | 마지막 실행의 설정, 결과, 거친 단계, 수집 요약 |
| `hw/windows/baseline/results.md` | `docs/test-results.md`와 같은 `\| ID \| Result \| Evidence \| Kernel \| Config \| Values, notes \|`. "Kernel" 열에는 윈도우 빌드(`Windows 26200.x`)가 들어간다. 같은 ID를 다시 돌리면 행이 하나 더해진다 |

요약 파일에 무엇이든 쓰기 전에 블루투스·MAC 주소, 장치 인스턴스 경로의 끝부분, GUID, 호스트 이름, SSID, BSSID,
시리얼 번호를 가린다(`common.ps1`의 `Protect-Text`). Col07 리포트(펜의 BD 주소)와 BLE 본딩 리포트의 바이트는
요약에 옮기지 않는다. 키보드 키 코드는 Slim Pen 2의 BLE 키보드(꼬리 버튼)에서 온 것만, 그것도 PEN-6에서만
기록한다. Type Cover 같은 다른 키보드는 개수만 남긴다.

## 수집 백엔드

"확인됨"은 이 기기(윈도우 26200)에서 사람 없이 확인한 것이다. "경로만"은 내용을 보려면 수동 입력이나 펜이
필요한 것이다.

| 백엔드 | 방법 | 이 기기에서 | 한계 |
|---|---|---|---|
| 펜·터치 포인터 | `sp9probe pointer`: 최대화한 캔버스에서 `WM_POINTER` + `GetPointerPenInfoHistory`(정규화된 압력 0..1024, 기울기 ±90°, 버튼·지우개 플래그) + `GetRawPointerDeviceData`(장치 논리값: 네이티브 펜 0..4096, HEAT 가상 펜 0..65535, 기울기 −9000..9000 등). 터치는 `GetPointerTouchInfo`로 | 확인됨(주입한 합성 펜·터치로 로그와 요약까지) | 실제 펜 값은 사람이 그려야 한다 |
| 포인터 장치 | `sp9probe devices`: 장치별 HID usage와 논리·물리 범위 | 확인됨: 네이티브 THC 펜(Col09, 압력 0..4096, 기울기 0..18000)과 터치(Col06)가 HEAT 가상 펜(`Microsoft HID RID\000D_0002`, 압력 0..65535, 회전 0D:3F, 시리얼 번호 0D:5B, 0D:91, 호버 Z 01:32), 가상 터치(접점 10개)와 함께 있다 | |
| Raw Input | `RIDEV_INPUTSINK`로: 0D:02 펜, 0D:04 터치, 0D:20 스타일러스(BLE 펜), 0C:01 consumer, 01:80 system, 그리고 (PEN-6에서만) 01:06 키보드. 디지타이저 리포트는 preparsed data로 버튼, 압력, 기울기를 디코딩한다 | 확인됨(THC Col06·Col09, HEAT 가상 장치, KIP·VHF 장치가 등록된다) | |
| 원시 HID (hidapi) | `hidlog.py`가 045E:0C52(THC), 0C0F(BLE 펜), 09B0(KIP)을 usage page별로 열고 타임스탬프와 리포트 바이트를 기록한다. 쓰기와 피처 요청은 보내지 않는다 | 확인됨. 승격 없이: Col01–03, 05, 08과 KIP FFF4:000A. 승격하면 Col04(히트맵 000D:000F)와 Col07(FFF4:0001)도 열린다 | Col06, Col09, 키보드는 윈도우가 독점해서 hidapi로 열 수 없다(Raw Input이 다룬다). BLE 펜 컬렉션은 펜이 깨어 있는 동안에만 있다 |
| 블루투스 ETW | `wpr -start BluetoothStack.wprp!BluetoothStack -filemode`(승격) → `bt.etl` | 확인됨: 트레이스가 기록되고(BLE 트래픽 없이 5초에 13.6 MB, BTHUSB·WPP 이벤트), 펜 세션의 HCI 패킷을 [`../btetl/btetl.py`](../btetl/btetl.py)로 거기서 디코딩한다([pen-ble-trace.md](../../../docs/research/gaps/pen-ble-trace.ko.md)) | 윈도우는 ATT write 값을 잘라서 기록한다. 변환: 아래 |
| 배터리 | `root\wmi BatteryStatus`(mW, mWh, mV) + `Win32_Battery` % | 확인됨 | 대기 중에는 샘플링이 멈춘다. 속도는 충전량 변화로 계산한다 |
| CPU, 전력, 온도 | 성능 카운터: `% Processor Performance` × `Processor Frequency` = 실효 클럭, `Energy Meter(RAPL_Package0_PKG/PP0/PP1)\Power`(mW), `Thermal Zone Information\High Precision Temperature`(0.1 K) | 확인됨 | PL1/PL2 값 자체는 읽을 수 없다. 대신 SMF가 쓰는 채널 값(이벤트 로그)을 남긴다 |
| SMF 전력 한도 | `Microsoft-Surface-SurfaceIhvCpuSmfClient/Operational`의 `Channel Index/Instance/Value` | 확인됨(예: ch0/51 = 13000, ch1/52 = 35000) | 채널의 뜻은 추정이다([sam-events.ps1](../sam-events.ps1)) |
| 이벤트 로그 | 시험 구간의 Kernel-Power 506/507(Modern Standby 진입·이탈), 42/107, 109와 `Microsoft-Surface-*` 로그 | 확인됨 | |
| 센서 | WinRT `Windows.Devices.Sensors`: 가속도계, 자이로스코프, 경사계, 조도, SimpleOrientation | 확인됨(조도 약 50 lux, 정지 시 가속도 (0.01, −0.81, −0.56) g) | 자력계 없음 |
| 밝기 | `WmiMonitorBrightness` | 확인됨 | |
| 디스플레이 | `EnumDisplaySettingsEx`(현재 모드, 해상도별 주사율), 250 ms 폴링과 `WM_DISPLAYCHANGE` | 확인됨(2880x1920: 30/48/60/75/100/120 Hz) | PSR과 DRRS 상태는 윈도우에서 보이지 않는다 |
| 전원, 덮개, 태블릿 모드 | `RegisterPowerSettingNotification`(덮개, AC/DC, 디스플레이 상태, 전원 구성표, 절전 모드), `SM_CONVERTIBLESLATEMODE`, `WM_DEVICECHANGE` | 확인됨(초기값 기록까지) | 킥스탠드에는 센서가 없다 |
| 장치 노드 | `Win32_PnPEntity`로 펜의 BLE·HID 노드, Type Cover, KIP 노드가 나타나고 사라지는 것 | 확인됨 | |
| 전원 모드 | `powercfg /getactivescheme`와 `ActiveOverlay{Ac,Dc}PowerScheme` | 확인됨 | `3af9b8d9`는 Better Performance다(그 모드에서 `I_SLIDER` 3 측정) |
| 오디오 | `audio.py`: 내장 2채널 마이크(WASAPI)로 녹음하면서 내장 스피커(Surface Omnisonic)로 로그 스윕과 톤을 재생한다. 스윕 역필터 → 임펄스 응답 → 1/3옥타브 응답, 지연, 마이크 사이의 지연(µs)과 극성, 좌우 균형. 톤 → 마이크 레벨, SNR, THD. 녹음 → 채널 레벨, 클리핑, GCC-PHAT 지연, 합 − 차 | 확인됨(20 % 볼륨, −24 dBFS): 공유 모드에서 마이크 사이 지연 L −104 µs / R +125 µs, 두 마이크 극성 같음, SNR 54–59 dB | 녹음은 공유 모드만(capture APO 켜짐). PortAudio의 WASAPI 독점 캡처는 이 기기에서 중복 버퍼를 내주므로 쓰지 않는다. 독점 재생(render APO 우회)은 된다 |
| 카메라 | ffmpeg DirectShow `-list_options`; 캡처 뒤 showinfo 타임스탬프로 측정한 fps와 마지막 프레임의 jpg. IR을 포함한 모드 목록은 WinRT `MediaFrameSourceGroup`(공유 읽기 전용)으로 | 확인됨: 전면 1920x1080 27 fps, 후면 29 fps, 후면 3840x2160 29 fps. IR 640x600@60 NV12/P010(WinRT로만 보인다), 후면 VideoRecord 1280x720@120 | IR: 모드 목록만, 프레임 캡처 없음 |
| Wi-Fi | `netsh wlan show interfaces`의 무선 종류, 대역, 채널, 속도, 신호(SSID·BSSID 없이). 안 되면 `Get-NetAdapter`의 링크 속도. `netsh wlan show drivers`(지원 표준)와 WinRT 연결 프로필의 신호 막대는 위치 권한 없이 된다(프로필 이름은 쓰지 않는다). 처리량은 `iperf3`가 있고 서버를 입력했을 때 | 링크 속도만 확인됨(AX211, 수신 585 / 송신 867 Mbit/s) | `netsh wlan`은 위치 서비스가 켜져 있어야 한다(승격은 소용없다). 켜는 것은 설정 변경이라 도구는 하지 않는다. iperf3는 따로 설치한다 |
| 대기 보고서 | `powercfg /sleepstudy`(승격, 1일). `summarize.py`가 XML을 세션별 길이, 충전량 변화, SW/HW DRIPS 표로 바꾼다 | 확인됨 | 30분보다 짧은 세션은 충전량 해상도 때문에 mW 값이 거칠다 |

## 시험별 수집 항목과 리눅스 짝

`-List`도 같은 것을 보여 준다. "비교 값"은 리눅스 결과 옆에 놓고 읽을 열이다.

| ID | 윈도우에서 수집 | 비교 값 | 필요 |
|---|---|---|---|
| PEN-1 | 포인터(원시 압력), 포인터 장치 | 원시 압력의 최댓값과 범위, 획 시작의 최소·중앙값 원시 압력 ↔ `ABS_PRESSURE` | 펜 |
| PEN-2 | 포인터(12단계: 30/45/60° × 4방향) | 단계별 tiltX/Y의 평균 ± 편차 ↔ `ABS_TILT_X/Y` | 펜, 각도기 |
| PEN-3 | 포인터 | 측면 버튼 누름 수, 그리는 중 누름 ↔ `BTN_STYLUS` | 펜 |
| PEN-4 | 포인터 | 지우개·inverted 플래그 ↔ `BTN_TOOL_RUBBER` | 펜 |
| PEN-5 | 블루투스 ETW(승격), 장치 노드, 펜 배터리(PnP `{104EA319…} 2`) | 재연결 시간(2단계의 길이), 배터리 % ↔ `upower` | 펜(잠든 상태에서 시작) |
| PEN-6 | Raw Input 키보드(펜 BLE만), hidapi(BLE) | 꼬리 버튼 동작별 VK와 스캔 코드 ↔ `evtest` 키 코드 | 펜(깨어 있음) |
| PEN-7 | 포인터 + 승격 hidapi(Col07) | 리포트 84/110의 수 ↔ ithc hidraw | 펜 |
| PEN-8 | 포인터 + Raw Input | THC Col09·Col06과 HEAT 가상 장치의 리포트 수 비교 ↔ 커널의 0C52 입력 장치 이벤트 | 펜 |
| PEN-9 | 블루투스 ETW(승격), hidapi(BLE), 펜 BLE capabilities(승격 hid-caps) | 햅틱 동안의 BLE 쓰기(리포트 65)를 ETW에서 찾는다. 느껴지는 것 | 펜(깨어 있음), 햅틱을 쓰는 응용 프로그램 |
| TOUCH-1 | 포인터 | 접점 수, 짧은 탭 수, 최대 동시 접점 ↔ `libinput debug-events` | |
| TOUCH-2 | 포인터 | 펜이 근접해 있는 동안 들어온 터치 수 | 펜 |
| TOUCH-3 | 포인터, 이벤트 로그 | 대기 진입·이탈 횟수, 복귀 후 입력 | 펜 |
| TOUCH-4 | 전원 알림, 이벤트 로그 | 깨어났는지 | 펜 |
| CAM-1, 2 | ffmpeg 캡처, 모드 목록(IR 포함) | 해상도와 측정 fps, 방향 ↔ `cam -C30` | |
| CAM-3 | 모든 DirectShow 모드, 각 2초 | 모드별 성공 여부와 fps. 전면 카메라의 윈도우 센서 모드는 1296x972 하나다([camera.md](../../../docs/research/gaps/camera.ko.md) 1.5절) | |
| CAM-4 | 가까운 곳과 먼 곳의 후면 캡처 | 선명도(라플라시안 분산) | 가까운 물체 |
| CAM-5 | 전면·후면 10초 스트리밍 | 어느 LED가 켜지는지(관찰) | |
| CAM-6 | 가장 높은 해상도의 프레임 하나(원시 출력에만 둔다) | 사진 비교 | 같은 조명 |
| SAM-1 | 전원 알림, 장치 노드, 이벤트 로그 | 커버 노드의 변화, 태블릿 모드 | Type Cover |
| SAM-2 | 전원 알림(ConvertibleSlateMode) | 태블릿 모드 전환 ↔ `SW_TABLET_MODE` | Type Cover |
| SAM-3 | Raw Input consumer·system, 이벤트 로그 | 볼륨·전원 버튼 리포트 | |
| SAM-4 | 부하 5분, CPU와 전력 | 부하 직후 리눅스로 재부팅(팬 RPM은 리눅스에서 읽는다) | 충전기 |
| SAM-5 | 전원 모드 3개 × 부하 120초 | 모드별 실효 클럭, 패키지 W, 온도 ↔ `platform_profile` 4단계의 `turbostat` | 충전기 |
| SAM-6 | 배터리, 전원 알림 | AC 전환 횟수, 충전 속도 | 충전기 |
| SAM-7 | 센서(자세 5가지) | 자세별 가속도 벡터 → mount matrix ↔ `monitor-sensor`, `in_accel_*` | |
| SAM-8 | 이벤트 로그, 전후의 `sam-events.ps1`, CPU | Surface 로그 이벤트, SMF 채널 값 ↔ `surface_aggregator` tracepoint | 충전기, Type Cover |
| AUD-1 | 볼륨 25/50/75(확인 뒤 100)의 1 kHz 톤, 50 %의 스윕 | 좌우 균형, THD ↔ `speaker-test` | 조용한 방 |
| AUD-2 | APO를 켠 경우와 우회한 경우의 40/100/3700 Hz 톤과 스윕 | 처리 유무에 따른 응답과 THD ↔ 필터 체인 꺼짐/켜짐 | 조용한 방 |
| AUD-3 | 스윕(마이크 위상), 녹음한 말소리 5초 | 마이크 사이의 지연과 극성, 합 − 차, 클리핑 ↔ G5 sox 비교 | 조용한 방 |
| AUD-4 | 없음(관찰) | 반향이 있는지 | 통화 상대 |
| AUD-5, 6 | 전후의 오디오 엔드포인트 목록 | 소리가 나는지 | BT 이어폰 / 외부 모니터 |
| DSP-1 | 전원 알림, 밝기, 배터리, CPU와 전력 | 깜빡임(관찰), 패키지 W | 충전기 |
| DSP-2 | 디스플레이 모드 폴링, 모드 목록 | 전환 횟수, 화면이 어두워지는지(관찰) | |
| DSP-3 | 밝기 | 가장 낮은 단계, 0에서 꺼짐(관찰) | |
| DSP-4 | 조도 센서 | 보통 조명과 가린 상태의 lux ↔ `in_illuminance_raw` | |
| DSP-5 | 디스플레이 수, 장치 노드, 이벤트 로그 | 연결과 연결 해제 | USB-C 모니터 |
| PWR-1, 2, 3 | 이벤트 로그(506/507), 덮개 알림 | N/M 복귀 | 충전기, 커버(PWR-2) |
| PWR-4 | 배터리, 이벤트 로그, sleepstudy(승격) | 대기 mW(충전량 변화로), HW DRIPS ↔ `energy_now`, `slp_s0_residency_usec` | 1시간 |
| PWR-5, 6, 8 | 윈도우 짝 없음(이유는 `-List`에) | | |
| PWR-7 | 없음(관찰) | 완전히 꺼짐 | USB 허브 |
| PWR-9 | 부하 10분, CPU와 전력, SMF | 30초 구간별 클럭, W, 온도 ↔ `turbostat` | 충전기 |
| NET-1 | 무선 상태, iperf3(선택) | 대역, 채널, 속도, 처리량 | 액세스 포인트, iperf3 서버 |
| NET-2 | 블루투스 장치 목록, 장치 노드 | 재연결 | 마우스, 이어폰 |

펜이 깨어 있어야 하는 시험(PEN-6, PEN-9)은 시작 전에 BLE HID 노드를 확인하고, 없으면 꼬리 버튼으로 펜을
깨울 때까지 기다린다. PEN-5는 반대다: 펜이 잠든 상태에서 시작한다.

## 블루투스 ETW 변환

`bt.etl`은 WPR 형식이다. HCI 패킷을 보려면 다음 중 하나를 쓴다.

- 이 저장소의 [`tools/windows/btetl/btetl.py`](../btetl/btetl.py): BTHPORT HCIRAW 이벤트를 HCI·ATT
  타임라인과 btsnoop 파일로 디코딩한다. 방법과 한계는
  [pen-ble-trace.md](../../../docs/research/gaps/pen-ble-trace.ko.md) 1절에 있다.
- Windows Driver Kit의 `btetlparse.exe`(`Windows Kits\10\Tools\<arch>\Bluetooth\BTETLParse\`): ETL에서 HCI
  트래픽을 텍스트와 `.cfa`로 뽑는다.
- Microsoft Bluetooth Test Platform의 BTVS(`btvs.exe`): 시험 중에 HCI를 Wireshark로 실시간 넘긴다.
  같은 시험을 ETL 대신 이것으로 되풀이하면 btsnoop이나 pcapng로 저장할 수 있다.

뒤의 둘은 이 저장소의 도구가 설치하지 않는다(WDK나 BTP를 설치하는 것은 사람이 정할 일이다). 옵션은 각자의
문서에 있다. 펜 햅틱은 HID over GATT 출력 리포트 65(ATT Write)를, 페어링과 재연결은 LE 연결·암호화 이벤트를
본다. 주소는 원시 출력에만 남는다.

## 파일

| 파일 | 하는 일 |
|---|---|
| `baseline.ps1` | 진입점. 시험 정의, 단계 진행, 수집 시작과 정지, 요약, 결과 기록 |
| `setup.ps1` | 빌드, venv, ffmpeg, wprp를 준비한다 |
| `common.ps1` | 경로와 공용 함수(`Protect-Text`로 가리기 등) |
| `sp9probe.cs` | 포인터 캔버스, Raw Input, 전원·디스플레이 알림, 장치 범위, 디스플레이 모드, 부하, 볼륨 |
| `sampler.ps1` | 배터리, CPU, 전력과 온도, 센서, 밝기, 장치 노드, 전원 모드의 주기적 수집 |
| `elevated.ps1` | 승격 부분(블루투스 ETW 시작과 정지, 승격 hidlog, sleepstudy). `run-elevated.ps1`로만 호출한다 |
| `hidlog.py` | HID 입력 리포트를 읽는다(hidapi) |
| `audio.py` | 마이크 녹음을 곁들인 스피커 재생과 분석 |
| `camera-sources.ps1` | WinRT 프레임 소스의 모드 목록(IR 포함) |
| `summarize.py` | 원시 출력 폴더 → Markdown 요약과 제안 값 |
