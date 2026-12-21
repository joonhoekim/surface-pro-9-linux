<!-- source-blob: ef3d7eb45650 -->
# tools/

수집·측정 도구다. 리눅스 도구는 기기에서 돌리고, 윈도우 도구는 조사 문서가 비교 대상으로 삼는 윈도우 기준을 읽는 데 썼다.

- **출력.** 수집 도구는 추적되는 파일이 아니라 작업 사본에 쓴다. 기기 고유 값이 없는 요약은 `hw/` 아래에,
  원시 출력(시리얼 번호, 주소와 그 밖의 기기 고유 값이 들어 있을 수 있다)은 `private/` 아래에, 빌드한 보조 프로그램은
  `out/` 아래에 둔다. 셋 다 git이 무시한다(`.gitignore`). 윈도우 수집 도구는 `hw\windows`와 `private\windows`를 쓴다.
  이 결과는 어느 것도 이 저장소에 들어 있지 않다. 검토를 거친 장치 목록은
  [`docs/reference/`](../docs/reference/)에 있다. 아래에서 "로컬에"는 이 디렉터리 중 하나를 뜻한다. 각 도구는
  어디에 썼는지 출력한다.
- **보조 파일.** 표의 도구가 빌드하거나 호출하는 파일은 그 옆에 있고 따로 적지 않는다:
  `baseline/` (`common.ps1`, `elevated.ps1`, `sampler.ps1`, `camera-sources.ps1`, `audio.py`, `hidlog.py`,
  `summarize.py`, `sp9probe.cs`), `perf/` (`counters.ps1`, `perfprobe.cs`, `etw-providers.txt`,
  `summarize.py`), `btetl/etldump.cs`, `typecover-probe.cs`.
- **실행.** PowerShell 스크립트: `powershell -ExecutionPolicy Bypass -File tools\windows\<script>.ps1`.
  윈도우의 Python 스크립트: `python -I -X utf8`.

| 도구 | 하는 일 |
|---|---|
| [`windows/collect-hwinfo.ps1`](windows/collect-hwinfo.ps1) | 윈도우에서 하드웨어 정보를 모은다(관리자 권한 없음, 약 30초). 요약과 원시 출력을 로컬에 쓴다 |
| [`windows/collect-admin.ps1`](windows/collect-admin.ps1) | 관리자 권한이 필요한 점검(BitLocker, TPM, Secure Boot, 펌웨어 부트 항목, WinRE). `run-elevated.ps1`로 실행한다 |
| [`windows/run-elevated.ps1`](windows/run-elevated.ps1) | 스크립트를 승격해 실행하고 그 출력을 돌려준다(UAC가 묻지 않도록 설정되어 있다고 가정한다. 윈도우 sudo 대신 쓴다). `powershell -ExecutionPolicy Bypass -File tools\windows\run-elevated.ps1 <script.ps1>` |
| [`windows/dump-acpi.ps1`](windows/dump-acpi.ps1) | 자기 기기의 ACPI 테이블 전부(`GetSystemFirmwareTable`과 레지스트리의 DSDT·SSDT, MSDM 제외)를 로컬 디렉터리에 덤프하고 `dsl/`로 디컴파일한다. iasl은 MSYS2에서 ACPICA 소스로 빌드한다. 덤프는 이 저장소에 없다. 이 모델의 테이블은 [linux-surface/acpidumps](https://github.com/linux-surface/acpidumps)(`surface_pro_9_intel`)에도 있다 |
| [`windows/sam-events.ps1`](windows/sam-events.ps1) | 윈도우 이벤트 로그에서 SAM 이벤트 등록(TID/TC/IID), Surface 드라이버의 경고, SMF CPU 전력 한도 갱신의 범위를 뽑는다(관리자 권한 없음) |
| [`windows/collect-power.ps1`](windows/collect-power.ps1) | 전력 기준(`powercfg /a`, sleepstudy, systempowerreport, 모든 전원 설정)을 로컬에 저장한다. `run-elevated.ps1`로 실행한다 |
| [`vbt-extract.py`](vbt-extract.py) | 펌웨어 이미지(예: Surface UEFI 캡슐)에서 Intel VBT를 뽑아 sha256과 함께 저장한다. 디코딩은 `intel_vbt_decode`로 한다. VBT는 이 저장소에 없다 |
| [`windows/driver-map.ps1`](windows/driver-map.ps1) | 장치별 드라이버 패키지(INF, DriverStore 폴더, 파일 목록)를 로컬에 `hw\windows\driver-packages.txt`로 쓴다 |
| [`windows/hid-caps.ps1`](windows/hid-caps.ps1) | HID 컬렉션마다 capabilities(링크 컬렉션, 버튼·값 usage, 논리·물리 범위, 리포트 ID)를 덤프한다. `-Filter`는 장치 경로에 대한 정규식을 받는다. 블루투스 주소는 가린다 |
| [`linux/post-install-check.sh`](linux/post-install-check.sh) | 설치 후 리눅스에서: 조사 문서의 시험 항목 가운데 자동으로 확인할 수 있는 것을 아무것도 바꾸지 않고 모두 읽고, 결과를 `~/sp9-check-<host>-<id>/`에 모은다(네트워크 없음, root 전용 부분은 sudo로 돌릴 때만). 런타임 VBT, EDID, DSDT를 [`docs/reference/firmware-hashes.tsv`](../docs/reference/firmware-hashes.tsv)의 해시와 비교한다. 도구가 없으면 대신 sysfs나 procfs를 읽거나, 그 도구 이름과 함께 SKIP을 기록한다(NixOS 프로필 경로는 스스로 찾는다) |
| [`public-scan.sh`](public-scan.sh) | 트리에서 공개하면 안 되는 것을 읽기만 해서 점검한다: 한글 텍스트, MAC·블루투스 주소, 홈 경로, 바이너리 안의 위치를 가리키는 참조, 바이너리 파일과 너무 큰 파일, 그리고 커밋하지 않은 로컬 패턴 파일에 적힌 이름 |
| [`linux/build-kernel.sh`](linux/build-kernel.sh) | x86-64 리눅스 호스트에서: v7.3.4 + linux-surface + `kernel/patches`를 적용하고, 설정을 검증하고, Debian 패키지(기본값)나 tarball을 빌드한다. MOK 서명은 선택이다(`--sign-key`, `--sign-cert`; `--make-key`는 키 쌍을 만든다. 저장소 디렉터리 안의 키는 거부한다). `--tarball`, `--prepare-only`. 결과는 `out/kernel/dist/`에 있다. 끝까지 실행해 본 적이 없다([docs/install-from-source.md](../docs/install-from-source.ko.md)) |
| [`windows/baseline/baseline.ps1`](windows/baseline/README.ko.md) | 윈도우에서 docs/test-plan.md의 시험을 단계별로 진행하면서 펜, 터치, HID, 블루투스 ETW, 오디오, 카메라, 센서, 전력 로그를 자동으로 모으고, 결과 행을 리눅스 결과와 같은 형식으로 로컬에 기록한다. `-List`, `-Test ID`, `-Area X`, `-DryRun` |
| [`windows/baseline/setup.ps1`](windows/baseline/setup.ps1) | 위 도구를 준비한다: `sp9probe.exe` 빌드(.NET Framework csc → `out/baseline/`), Python venv(hidapi, numpy, sounddevice), ffmpeg, busiotools의 BluetoothStack.wprp |
| [`windows/btetl/btetl.py`](windows/btetl/btetl.py) | 블루투스 ETW 트레이스(.etl)의 BTHPORT HCIRAW 패킷을 HCI·ATT 타임라인과 btsnoop 파일로 디코딩한다(`etldump.cs`를 csc로 자동 빌드한다). `--markers`와 `--rawinput`은 시험 단계와 펜 접촉을 겹쳐 보인다. 주소는 가린다. `python -I -X utf8`로 실행한다 |
| [`windows/camera-controls.ps1`](windows/camera-controls.ps1) | 카메라마다 표준·고급 Media Foundation 컨트롤과 확장 컨트롤(id 0..63)의 GET 결과를 읽기만 해서 나열한다. 카메라를 잠깐 열기 때문에 LED가 켜질 수 있다. `-Group`은 한 그룹으로 한정한다 |
| [`windows/volume-curve.ps1`](windows/volume-curve.ps1) | 기본 재생 장치의 볼륨 눈금(슬라이더 % → dB)을 읽는다. 슬라이더를 움직였다가 되돌린다. 소리는 내지 않는다. `-Out`은 표를 쓴다(이 기기의 결과: [`docs/reference/audio/windows-volume-curve.txt`](../docs/reference/audio/windows-volume-curve.txt)) |
| [`windows/volume-acoustic.py`](windows/volume-acoustic.py) | 실제 음량 눈금을 측정한다: 슬라이더 위치마다 톤을 재생하고 내장 마이크로 녹음한다(render APO를 거친 경우와 우회한 경우). 소리를 낸다. 기준 키트의 Python venv에서 돈다(이 기기의 결과: [`docs/reference/audio/windows-volume-acoustic.tsv`](../docs/reference/audio/windows-volume-acoustic.tsv)) |
| [`linux/volume-curve.py`](linux/volume-curve.py) | PipeWire 싱크의 볼륨 눈금: 볼륨 퍼센트마다 무음 구간을 녹음한 뒤 톤을 녹음하고, 톤 레벨, 잡음, SNR, 이득을 쓴다. null 싱크의 monitor(`--monitor`)는 디지털 경로를, 내장 마이크는 음향 경로를 준다. 소리를 낸다. 싱크 볼륨을 되돌린다(결과: [`docs/reference/audio/`](../docs/reference/audio/)) |
| [`windows/camera-trace.ps1`](windows/camera-trace.ps1) | 카메라를 스트리밍하면서 초점 위치와 상태, 노출, ISO, 화이트 밸런스, 프레임 메타데이터를 시간에 따라 기록한다. `-FocusTest`는 렌즈를 손으로 양 끝으로 보낸 뒤 연속 자동 초점이 거기서 어떻게 초점을 잡는지 기록한다(이 기기의 결과: [`docs/reference/camera/`](../docs/reference/camera/)) |
| [`windows/collect-display.ps1`](windows/collect-display.ps1) | 디스플레이 제어 상태(Intel·모니터 클래스 키, GraphicsDrivers 설정, 패널 보정 UEFI 변수, WMI 밝기, 디스플레이 전원 설정, ETW 공급자)를 로컬에 저장한다. `run-elevated.ps1`로 실행한다 |
| [`windows/dpcd-read.ps1`](windows/dpcd-read.ps1) | Intel IGCL `ctlAUXAccess`로 내장 패널의 DPCD를 읽기만 해서 범위별 hex로 출력한다(`-Ranges 0x700:16`). `run-elevated.ps1`로 실행한다 |
| [`sdc-blob.py`](sdc-blob.py) | Surface 패널의 공장 보정 UEFI 변수(`Type_1`/`Type_2`, 윈도우 덤프나 리눅스 efivarfs에서)를 디코딩한다: 측정값, 밝기 모델, TRC, sRGB → 패널 행렬을 출력하고, `--icc`로 패널 고유 색역의 ICC 프로필을 쓴다. 기기 도우미의 `GenerateIcc`가 쓴다 |
| [`windows/uefi-vars.ps1`](windows/uefi-vars.ps1) | UEFI 변수 이름, GUID, 속성, 크기를 나열한다. `-Name`은 거르고, `-Values`(`-MaxBytes`)는 값을 hex로 출력하고, `-SaveTo`는 값을 로컬 파일에 쓴다. `run-elevated.ps1`로 실행한다 |
| [`windows/battery-state.ps1`](windows/battery-state.ps1) | WMI `root\wmi` 배터리 클래스, Win32_Battery, 전원 상태(시리얼은 가린다). `-Watch N`은 계속 따라가고, `-Report`는 batteryreport를 로컬에 저장한다 |
| [`windows/input-trace.ps1`](windows/input-trace.ps1) | 유휴, 디스플레이 꺼짐(= Modern Standby), SetSuspendState(깨우기 타이머, `-Standby`), 커버 떼기와 백라이트 변경(`-Manual`) 동안 THC, KIP, 버튼으로 보낸 HID SET/GET 요청(ETW: IOCTL, 리포트 ID, 프로세스)과 Feature 스냅샷을 로컬에 기록하고 `input-trace.py`로 요약한다. 스스로 승격한다 |
| [`windows/input-trace.py`](windows/input-trace.py) | `input-trace.ps1` 실행을 디코딩한다: 어느 단계에서 어떤 HID 요청이 어느 컬렉션으로 갔는지, THC DMA 쓰기, Feature 스냅샷이 어떻게 바뀌었는지 |
| [`windows/typecover-probe.ps1`](windows/typecover-probe.ps1) | Type Cover(KIP)를 읽기만 해서 조사한다. 기본은 자동(승격)이다: 컬렉션 caps와 필드 비트 위치, 모든 Feature GET(그리고 Fn 상태·백라이트 리포트의 GET_INPUT), 드라이버와 필터를 포함한 KIP PnP 장치, PTP 레지스트리를 로컬에 쓴다(`layout.txt`, `features.txt`, `devices.txt`, `ptp-registry.txt`). `-Interactive`는 안내가 있는 창을 열고 Fn, 맨 윗줄, 백라이트, 가장자리 스크롤, 제스처, 특수 키를 단계별로 기록하며, Raw Input, ReadFile, 휠 훅, Feature 스냅샷, ETW를 함께 남긴다(글자 키는 가린다). `-Auto N`은 자체 시험이고 `-Summarize`는 요약을 돌린다 |
| [`windows/typecover-summary.py`](windows/typecover-summary.py) | 위의 단계 기록을 단계별로(키와 usage, 휠·스크롤에 대비한 터치패드 정지 구간, 백라이트 폴링, Feature 변화, ETW 요청) `summary.md`로 요약한다. `python -I -X utf8`로 실행한다 |
| [`windows/perf-modes.ps1`](windows/perf-modes.ps1) | 전원 모드 오버레이마다 유휴, 부하, 식는 구간을 측정한다(MSR, 카운터, SMF ETW 노드, 대기 구간 표시). 오버레이만 바꾸고 되돌린다. 결과는 로컬에. `run-elevated.ps1`로 실행한다 |
| [`windows/standby-trace.ps1`](windows/standby-trace.ps1) | Modern Standby 진입·이탈을 트레이스한다(logman ETW: Kernel-Power, Acpi, Pep, PDC, Intel PEP, Surface 드라이버, 그리고 캡처 상태. 진입은 디스플레이 끄기로). 이탈은 기본적으로 손으로 전원 버튼을 누르는 것이다(N분 뒤, 이벤트 507을 기다림). `-TryTimerWake`는 실험적인 타이머 깨우기다(`standby-wake.ps1`). 끝에 `standby-summary.py`로 요약한다. `-Minutes`, `-Cycles`, `-DryRun`, `-Summarize`. 결과는 로컬에. `run-elevated.ps1`로 실행한다 |
| [`windows/standby-summary.py`](windows/standby-summary.py) | standby-trace 실행 폴더를 오프라인으로 요약한다: `etwdecode.cs`로 ETL을 디코딩하고, 어떤 공급자가 캡처되었는지, 506/507 구간, 타임라인(Kernel-Power, ACPI `_DSM`과 D-state, PEP, PDC, Surface), PDC activator, PEP 제약, sleepstudy 세션(HW DRIPS %, blocker, 에너지)을 `summary.md`로 쓴다. `python -I -X utf8`로 실행한다 |
| [`windows/standby-wake.ps1`](windows/standby-wake.ps1) | 위 두 트레이스 도구를 위한 Modern Standby 시간 지정 이탈: [`standby-wake.cs`](windows/standby-wake.cs)로 빌드한 수동 시작(demand-start) 서비스와 로그온한 사용자의 예약 작업이며, 둘 다 실행이 끝나면 다시 지운다 |
| [`windows/etwdecode.cs`](windows/etwdecode.cs) | ETL을 TDH로 디코딩해 이벤트마다 TSV 한 줄(시각, 공급자, id, task, 이벤트 이름, 속성)로 만든다. Manifest·TraceLogging 공급자, GUID 필터. csc로 빌드한다(`standby-summary.py`가 `out/standby/`에 자동으로 빌드한다) |
| [`linux/s2idle-trace.sh`](linux/s2idle-trace.sh) | 리눅스에서 사람 없이 s2idle을 되풀이 측정한다: `rtcwake -m freeze`를 N 주기 돌리고, 주기마다 pmc_core 체류율, `low_power_idle_*_residency_us`, suspend_stats, 깨우기 원인, dmesg(LPS0 `_DSM`, 충족되지 않은 제약), ftrace(PM 콜백, `ssam`), 배터리 에너지(mW)를 `summary.tsv`에 넣는다. `-n -s -a -t(pm_test) --turbostat`. 바꾼 설정은 되돌린다. root로 실행한다 |
| [`linux/perf-profiles.sh`](linux/perf-profiles.sh) | 플랫폼 프로필마다 같은 CPU 부하(`stress-ng`)를 건 뒤 `performance`에서 긴 부하를 건다(시험 계획 SAM-5, PWR-9). 5초마다 turbostat(PkgWatt, PkgTmp, Bzy_MHz), 팬 rpm, 패키지 온도, `surface_thermal` 최댓값과 temp9를 읽고, 실행마다 한 줄을 `summary.tsv`에 쓴다. `-l -c -s -o`. 끝에 프로필을 되돌린다. root로 실행한다. 윈도우 `perf-modes.ps1`의 짝이다 |
| [`linux/kmod-dev.sh`](linux/kmod-dev.sh) | NixOS의 모듈 개발 루프: `nix develop .#kernel-dev` 안에서 부팅한 커널 derivation의 src, 패치, `dev` 출력(.config, Module.symvers; `dev`가 없으면 `/proc/config.gz`)으로 `~/.cache/sp9-kdev/src`를 만들고(`prepare`), `make M=`으로 디렉터리 하나만 빌드하고(`build`), 모듈을 그 holder와 함께 내린 뒤 새 모듈을 `insmod`하고(`load`), 커밋을 `kernel/patches/`의 다음 번호로 내보낸다(`patch`). 설명은 [docs/nixos.md](../docs/nixos.ko.md)의 모듈 개발 루프 절에 있다 |
| [`linux/digitizer-snapshot.sh`](linux/digitizer-snapshot.sh) | 터치와 펜이 함께 멈췄을 때: 몇 초 동안 만지면서 단계마다(ithc 인터럽트, hidraw 바이트, `sp9-digitizerd` 카운터, 가상 evdev 바이트) 세고 입력이 어디서 멈추는지 알려 준다. THC 레지스터, 저널, 데몬 상태를 로컬에 저장한다. 읽기 전용. [입력 멈춤 진단](../docs/digitizerd-internals.ko.md#14-터치와-펜이-같이-멈출-때) |
| [`linux/ithc-rearm.sh`](linux/ithc-rearm.sh) | THC에 RX 데이터가 대기 중인데 인터럽트를 올리지 않을 때(패치 0033이 없는 커널) 터치와 펜을 되살린다: 드라이버의 debugfs로 `dma_rx[1]`의 인터럽트 enable 비트를 지웠다가 다시 켠다. 리셋도 데몬 재시작도 없다. `-n`은 보고만 한다 |
| [`linux/ithc-miss-test.sh`](linux/ithc-miss-test.sh) | THC가 RX 인터럽트를 일부러 놓치게 하고(누군가 화면을 만지는 동안 인터럽트 enable 비트를 지움) 인터럽트 수, 데몬 리포트, 상태를 매초 출력한 뒤 비트를 다시 켠다. 패치 0033을 시험한다 |
| [`linux/le-legacy-oob.py`](linux/le-legacy-oob.py) | 커널 관리 소켓을 통한 LE legacy OOB 페어링: 상대의 16 B Temporary Key를 저장하고(`add-tk`), 페어링하고(`pair`), 키를 지운다(`clear`). 커널 패치 0023이 필요하다. `c1`은 트레이스의 Pairing Confirm에서 TK의 어느 바이트 순서가 맞는지 오프라인으로 가린다. `selftest`는 그 계산을 Core Specification 예제 데이터로 확인한다. Slim Pen 2의 커버 결합에 쓴다([pen-vendor-exchange.md](../docs/research/gaps/pen-vendor-exchange.ko.md) 2.5절). root로 실행한다 |
| [`linux/pen-bond-from-windows.py`](linux/pen-bond-from-windows.py) | 윈도우가 커버를 통해 만든 Slim Pen 2 본딩(LTK, EDIV, Rand, IRK)을 윈도우 SYSTEM 하이브에서 읽어 BlueZ `info` 파일로 쓴다. 복사하는 동안 윈도우 파티션을 읽기 전용으로 마운트했다가 다시 언마운트한다. 기본으로는 쓸 내용을 보여 주기만 한다(키는 가린다). `--install`이 쓴다. root로 실행한다 |
| [`linux/cam-raw.sh`](linux/cam-raw.sh) | libcamera 없이 IPU6 ISYS 노드에서 바로 원시 Bayer 프레임 하나를 캡처한다(`front` 또는 `rear`; 노출, 게인, 디지털 게인, 초점, flip, 크기는 인자로). 파이프라인 형식도 설정한 채로 두므로 아래 두 C 도구의 준비 단계다 |
| [`linux/cam-raw-stats.py`](linux/cam-raw-stats.py) | 원시 프레임의 통계: Bayer 위치별 평균, 포화 픽셀 비율, 선명도(Tenengrad와 라플라시안 분산, 밝기로 나눔). `--columns`는 이웃과 다른 열과 행(원시 데이터의 선 결함)을 나열하고, `--png`는 미리보기를 쓴다 |
| [`linux/cam-ctrl-delay.c`](linux/cam-ctrl-delay.c) | 스트리밍 중에 센서 컨트롤(노출, 게인, vblank)을 바꾸고 변화가 어느 프레임에서 처음 보이는지 측정한다. libcamera 센서 속성의 지연 값을 정하는 데 썼다. `cc -O2`로 빌드한다 |
| [`linux/cam-focus-sweep.c`](linux/cam-focus-sweep.c) | 렌즈(`focus_absolute`)를 범위 안에서 위아래로 움직이며 각 위치에서 원시 프레임의 대비(libcamera 패치가 쓰는 척도와 더 세밀한 척도)를 출력하고 가장 선명한 프레임을 저장한다. `cc -O2`로 빌드한다 |
| [`linux/cam-af-check.sh`](linux/cam-af-check.sh) | 후면 초점 확인 한 번(15 s): 패치한 libcamera의 자동 초점과 위의 스윕을 같은 장면에서 돌리고, 자동 초점이 고른 위치를 스윕의 최댓값 옆에 출력한다. 후면 카메라는 손으로 장면을 향해 든다. 저장된 프레임에 방이 찍히므로 출력 디렉터리는 `private/` 아래에 둔다 |
| [`linux/cam-ref.sh`](linux/cam-ref.sh) | 한 장면의 윈도우 참조 캡처와 같은 세트를 `cam`으로 찍는다: 해상도마다 첫 프레임 뒤 5.0, 5.5, 6.0 s의 PNG, 6 s 1280x720 영상, 모든 프레임의 메타데이터 TSV. 다른 튜닝은 `LIBCAMERA_IPA_CONFIG_PATH`로 시험해 볼 수 있다. `QUICK=1`은 영상 없이 1920x1080만 찍고, `CAM`은 `cam` 실행 파일을 고른다. 사진에 방이 찍히므로 출력 디렉터리는 `private/` 아래에 둔다 |
| [`linux/cam-ref-compare.py`](linux/cam-ref-compare.py) | 같은 장면의 윈도우·리눅스 사진을 비교한다: 밝기, R/G와 B/G, 채도, 선명도, 잡음. 리눅스 사진은 먼저 윈도우 방향으로 돌린다. `--sbs`는 나란히 놓은 JPEG를 쓴다 |
| [`linux/aiqb-dump.py`](linux/aiqb-dump.py) | 윈도우 카메라 드라이버의 Intel 튜닝 파일(.aiqb)에서 CMC 레코드를 나열하고, 광원별 CCM을 출력하거나 렌즈 셰이딩 격자를 저장한다. 튜닝 파일은 이 저장소에 없다 |
| [`linux/aiqb-tuning.py`](linux/aiqb-tuning.py) | .aiqb의 CCM, 렌즈 셰이딩 격자, 광원 색도로 libcamera SoftISP 튜닝 YAML(`Awb` `colourGains`, `Lsc`, `Ccm`)을 만든다 |
| [`linux/vcm-noise.py`](linux/vcm-noise.py) | 내장 마이크로 녹음하면서 후면 렌즈를 점프, 50 걸음, 7 걸음으로 움직이고 각 움직임이 얼마나 시끄러운지 측정한다. 비교할 VCM 레지스터 0x07(SAC 타이밍) 값을 받거나(`sudo -n i2ctransfer`), `keep`을 받아 드라이버가 쓴 값을 읽는다 |
| [`linux/vcm-onoff.py`](linux/vcm-onoff.py) | 내장 마이크로 녹음하면서 후면 렌즈를 켜고 끄며, 켤 때(초점 위치로 옮김)와 끌 때(쉼 위치로 내림) 소리가 얼마나 큰지 잰다 |
| [`windows/posture-trace.ps1`](windows/posture-trace.ps1) | 커버 자세 변화(펜 수납 덮개 접기 같은) 전후의 스냅샷(커버 Feature, KIP·PnP 장치, 태블릿 모드)과 그 사이의 ETW(Surface 전원 추적기의 자세 노드, SMF, ACPI, PnP)를 비교한다. `-Seconds`, `-Label`. `run-elevated.ps1`로 실행한다 |
| [`repo-key.sh`](repo-key.sh) | apt·pacman 저장소에 서명하는 OpenPGP 키를 오프라인으로 만든다: certify 전용 기본 키와 만료되는 서명 서브키. `packaging/keyring/`용 공개 키, CI secret용 서브키, 오프라인 백업을 쓰고 다음 단계를 출력한다(`--renew-subkey`는 새 서브키를 더한다). 저장소 안의 디렉터리는 거부한다([docs/releasing.md](../docs/releasing.ko.md)) |
| [`labels-sync.sh`](labels-sync.sh) | `.github/labels.tsv`로 저장소의 GitHub 레이블을 만들거나 갱신한다(목록에 없는 레이블은 건드리지 않는다). `tools/labels-sync.sh [OWNER/REPO]`, `gh`가 필요하다 |
