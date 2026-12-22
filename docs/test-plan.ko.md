<!-- source-blob: 0d1eedb3f369 -->
# 시험 계획

먼저 [설치 후 점검](#설치-후-점검사람-없이)으로 설정을 바꾸지 않고 현재 상태를 확인한다. 그다음 시험할 기능을 고른다.
각 표에 절차와 기대 결과, [윈도우와 비교할 항목](research/gaps/README.ko.md)을 적었다.

- [펜](#펜-pen) · [터치](#터치-touch) · [카메라](#카메라-cam) · [SAM과 플랫폼](#sam과-플랫폼-sam)
- [오디오](#오디오-aud) · [디스플레이](#디스플레이-dsp) · [전원](#전원-pwr) · [네트워크](#네트워크-net)
- [도구](#도구) · [기록 방법](#기록-방법) · [이전 결과](test-results.ko.md)

## 시험 방법

| 종류 | 시험 수 | 필요한 작업 |
|---|---:|---|
| 스크립트 | 6 | 스크립트가 로그와 카운터를 읽고 정해진 시간 동안 반복 실행하거나, RTC로 기기를 깨우거나, 스피커 소리를 마이크로 녹음한다. |
| 수동 | 27 | 기기를 조작하고 직접 보거나 듣거나 느낀다. 다른 기기나 윈도우와 비교하는 시험도 있다. |
| 혼합 | 19 | 자동 절차를 실행한 뒤 종류 열에 적힌 수동 작업을 한다. |

시험 52개는 [post-install-check.sh](../tools/linux/post-install-check.sh)가 수집한 상태에서 시작한다.
미확인이거나 기록이 없으면 판정을 보류한다. 시험 ID는 유지한다. 새 시험은 해당 영역의 마지막 번호 다음부터
매기고 없어진 시험의 번호는 다시 쓰지 않는다.

## 기록 방법

- [시험 기록](test-results.ko.md)에 한 번에 한 행씩 추가한다. 같은 ID를 다시 시험할 때도 이전 행은 남겨 둔다.

  ```text
  | ID | Result | Evidence | Kernel | Config | Values, notes |
  | PEN-1 | pass | measured | 7.3.4 | default | max 4096, first stroke starts at 112 |
  ```

- **결과**: 통과(기대 결과와 같음) / 부분 / 실패 / 미확인. **근거**: 측정(로그,
  수치, 카운터) / 관찰(기기에서 보거나 듣거나 느낌). "드라이버가 붙었다"와 "장치 노드가 있다"는
  근거가 아니다.
- 반복하는 시험(절전, 모드 전환)은 N/M으로 적는다(예: 10회 중 9회 복귀).
- **커널**은 `uname -r`이고, **설정**은 비교에 영향을 주는 것이다: 커널 매개변수, iptsd 설정,
  필터 체인 유무.
- 원시 로그(`evtest`, `libinput debug-events`, 녹음)는 저장소 밖에 둔다. 블루투스 주소와
  시리얼이 섞이기 쉽다. 커밋할 값은 손으로 옮긴다.
- 결과가 나오면 조사 문서의 해당 행 "리눅스에서 확인" 칸과
  [하드웨어 상세 기록](hardware-status.ko.md)을 고친다. 판정이 바뀌면 [요약 표](../README.ko.md#하드웨어-상태)도 고친다.

## 도구

NixOS 모듈의 `hardware.surface-pro-9.diagnostics.enable`(기본 켬)이 아래 시험과 수집기가 부르는 도구를
시스템 PATH에 둔다: `cam`, `v4l2-ctl`과 `media-ctl`, `edid-decode`, `amixer`,
`arecord`와 `speaker-test`, `hda-verb`, `pactl`, `libinput`, `hid-decode`, `evtest`, `drm_info`, `i2ctransfer`,
`intel_vbt_decode`, `acpidump`와 `iasl`, `sensors`, iptsd 도구. 옵션에 들어 있지 않은 도구
(`sox`, `iw`, `fwupdmgr`, `s0ix-selftest-tool`)는 설치되지 않는다.
`nix shell nixpkgs#<package> -c <command>`로 돌린다.
펜 도구(`pen-haptic`, `surface-pen-connect`, `surface-pen-feedback`)는 `hardware.surface-pro-9.pen.enable`이
켜져 있을 때만 PATH에 있다(기본 끔). 그렇지 않으면 이 저장소의 체크아웃에서
`$(nix build .#surface-pen-tools --no-link --print-out-paths)/bin/`의 것을 돌린다.

- iptsd 도구(`iptsd-dump`, `iptsd-calibrate`, `iptsd-show`)를 쓰기 전에 `sudo systemctl stop 'iptsd@*'`를 하고,
  끝나면 다시 띄운다([pen-touch.md](research/gaps/pen-touch.ko.md)의 설치 후 시험 절).
- `turbostat`의 PkgTmp와 CoreTmp 열은 `msr` 모듈이 올라와 있을 때만 나온다(`sudo modprobe msr`).
- iio 센서의 sysfs `_raw` 파일을 한 번 읽으면 5초 넘게 걸린 뒤 0을 돌려줄 수 있다. 그 0은
  값이 아니라 응답이 없다는 뜻이다: 센서 허브는 바뀔 때만 보고한다
  ([sam-platform.md](research/gaps/sam-platform.ko.md) 시험 12). 버퍼 모드로 읽는다. 가속도계는
  옵션 `sensors.enable`(또는 `userspace/platform`의 udev 규칙)이 변화 민감도를 0으로 두며, 그러면
  한 번 읽기도 값을 돌려준다.
- 기록된 결과는 GNOME이 아닌 Wayland 컴포지터에서 얻었다. 초기 행들은
  iio-sensor-proxy 없이 얻었다. `sensors.enable`이 그것을 설치한다(`monitor-sensor`).
- `touch.daemon = "digitizerd"`이면 시스템에 iptsd가 없다: 그때 터치와 펜 행은
  `sp9-digitizerd`를 시험하며([digitizerd.md](digitizerd.ko.md)), 결과의 설정 열에 어느 데몬이 돌았는지 적는다.
- 카메라 행은 세션이 쓰는 libcamera로 돌린다: `camera.libcamera`(기본값)이면
  `userspace/libcamera`의 패치를 얹은 libcamera 0.8.0이고, PATH의 `cam`도 같은 빌드다.

## 표 읽는 법

"조사 행" 열은 시험이 판정하는 조사 문서의 행을 가리킨다. "차이 N"(또는 G2 같은
식별자)은 그 문서의 차이 표의 행이고, "시험 N"은 그 문서의 설치 후
시험 목록의 항목이다.

## 펜 (PEN)

| ID | 시험 | 종류 | 조사 행 | 방법 | 기대 결과 |
|---|---|---|---|---|---|
| PEN-1 | 압력 범위와 획 시작 압력 | 수동 | [pen-touch](research/gaps/pen-touch.ko.md) 차이 2 | IPTS 펜 장치에서 `sudo evtest`. 살짝 대기 → 세게 누르기, 10회 | ABS_PRESSURE가 최대 4096에 닿는다. 가장 가벼운 획이 시작되는 값(기록한다) |
| PEN-2 | 기울기 | 수동 | [pen-touch](research/gaps/pen-touch.ko.md) 차이 3 | 각도기에 대고 펜을 화면에서 30/45/60°로, 네 방향으로 든다 | ABS_TILT_X/Y가 각도와 같은 방향·크기로 바뀌고, 들고 있는 동안 흔들림이 작다. 각도마다 평균과 편차를 기록한다 |
| PEN-3 | 측면 버튼과 오감지 | 수동 | [pen-touch](research/gaps/pen-touch.ko.md) 차이 4 | 버튼을 10번 누른 뒤, 버튼 없이 30초 동안 계속 그린다 | 10/10 누름 인식, 그리는 동안 BTN_STYLUS 0 |
| PEN-4 | 지우개 | 수동 | [pen-touch](research/gaps/pen-touch.ko.md) 시험 5 | 지우개 끝으로 댄다 | `BTN_TOOL_RUBBER` 1, 그리기 응용 프로그램에서 지우개로 동작 |
| PEN-5 | BLE 페어링과 배터리 | 수동 | [pen-touch](research/gaps/pen-touch.ko.md) 차이 7 | 꼬리 버튼을 길게 눌러 페어링 모드로 → `bluetoothctl`(에이전트 `NoInputNoOutput`, `scan on`, `pair`, `trust`, `connect`) → `upower -d`. 그다음 펜이 스스로 끊길 때까지(약 80 s) 쓰지 않고 두었다가, 집어 들고 그리고 꼬리 버튼을 누른다. 따로, 커널 패치 0023과 기기 도우미로: `sp9-ctl pen auto-couple on` 상태에서 펜을 커버의 펜 슬롯에 넣거나 `sp9-ctl pen couple`을 실행하고([helper.md](helper.ko.md)의 펜 절), 유휴 끊김을 되풀이한다 | 연결되고 펜 배터리 %가 보인다. 펜이 끊긴 뒤 재연결되는지와 걸린 시간, 펜을 어떻게 본딩했는지 기록한다. 페어링 모드로 본딩한 펜은 끊긴 뒤 광고하지 않으므로(측정) 재연결되지 않는 것이 기대 결과다. 커버로 본딩한 펜은 집어 든 뒤 몇 초 안에 재연결되는 것이 기대 결과다 |
| PEN-6 | 꼬리 버튼 | 수동 | [pen-touch](research/gaps/pen-touch.ko.md) 차이 9 | BLE 키보드 장치에서 `evtest`. 한 번, 두 번, 길게 누르기 | 동작마다 다른 키 조합이 온다(키 코드를 기록한다) |
| PEN-7 | 디지타이저를 거치는 펜 리포트 | 수동 | [pen-touch](research/gaps/pen-touch.ko.md) 차이 7 | 펜으로 화면을 대는 동안 ithc hidraw를 읽기만 한다(`sudo cat /dev/hidrawN | xxd`) | 리포트 ID 0x54(84)와 0x6E(110)가 들어오는지 기록한다. 주소 바이트는 기록하지 않는다 |
| PEN-8 | 커널 쪽 중복 입력 | 수동 | [pen-touch](research/gaps/pen-touch.ko.md) 차이 12 | `libinput list-devices`에 045E:0C52 커널 장치가 보이면 그 장치에서 `evtest`를 돌리고 펜과 손가락으로 댄다 | 커널 장치에 이벤트가 오지 않는다 |
| PEN-9 | 햅틱 | 수동 | [pen-touch](research/gaps/pen-touch.ko.md) 차이 6 | 펜이 연결된 동안(페어링 직후, 유휴로 끊기기 전) `pen-haptic`으로 리포트 65 Manual Trigger의 클릭과 연속 파형, Feature 65 Auto Trigger를 쓰고, 펜 끝으로 화면에 그린다. 연속 파형에 필요한, 디지타이저로 가는 펜 속도 없이 한 번, 있게 한 번 한다: 도우미의 `sp9-ctl pen ink on`, 또는 도우미가 없는 시스템에서는 `surface-pen-feedback`(둘을 함께 쓰지 않는다) | 클릭과 획 도중의 연속 진동이 각각 느껴진다. 파형과 세기별로 느낀 것을 기록한다 |

## 터치 (TOUCH)

| ID | 시험 | 종류 | 조사 행 | 방법 | 기대 결과 |
|---|---|---|---|---|---|
| TOUCH-1 | 가벼운 탭과 스와이프 누락 | 수동 | [pen-touch](research/gaps/pen-touch.ko.md) 차이 1 | `libinput debug-events`를 돌리고, 손가락 끝으로 가볍게 20번 탭, 세 손가락 스와이프 10번. iptsd 기본값으로 한 번, 24/20/5 설정으로 한 번 | 24/20/5가 기본값보다 누락이 적다. 설정마다 N/20과 N/10을 기록한다 |
| TOUCH-2 | 손바닥 무시 | 수동 | [pen-touch](research/gaps/pen-touch.ko.md) 차이 5 | 펜이 호버하는 동안 손바닥을 화면에 올린다. `DisableOnStylus` 끔/켬 | 켬일 때 터치 이벤트 없음 |
| TOUCH-3 | 절전 후 복구 | 혼합: 복귀할 때마다 터치와 펜 | [pen-touch](research/gaps/pen-touch.ko.md) 차이 13 | s2idle 진입·복귀 10회, 매번 터치와 펜 | 10/10 복구, `dmesg`에 ithc "DMA RX timeout"이나 "failed to reset" 없음 |
| TOUCH-4 | 터치로 깨우기 | 수동 | [pen-touch](research/gaps/pen-touch.ko.md) 차이 14 | 화면이 꺼지고 s2idle인 동안 화면을 탭하고 펜으로 댄다 | 지금은 깨어나지 않는 것이 기대 결과다. 결과만 기록한다 |

## 카메라 (CAM)

`cam`(libcamera-tools)으로 캡처한다. 이름은 `cam -l` 출력의 것을 쓴다.

| ID | 시험 | 종류 | 조사 행 | 방법 | 기대 결과 |
|---|---|---|---|---|---|
| CAM-1 | 후면 캡처와 방향 | 혼합: 물체 놓기, 방향 판정 | [camera](research/gaps/camera.ko.md) 차이 7 | `cam -c '\_SB_.PC00.I2C2.CAMR' -C30 -F`, 위아래를 알아볼 수 있는 물체를 30 cm 이상 앞에 두고 | 30 프레임, 이미지가 바로 서 있다(뒤집혔는지 기록한다) |
| CAM-2 | 전면 캡처 | 혼합: 방향 판정 | [camera](research/gaps/camera.ko.md) 차이 1 | `cam -c '\_SB_.PC00.I2C3.CAMF' -C30`. 수정하지 않은 linux-surface 커널에서 한 번, 0x4800 패치를 넣은 커널에서 한 번 | 수정 안 함: 0 프레임 예상(`stream stop time out`). 패치: 30 프레임, 방향이 맞음 |
| CAM-3 | 비닝 모드 | 스크립트 | [camera](research/gaps/camera.ko.md) 차이 2 | `cam -c … -s width=1280,height=720 -C30`, 로그에 `Input 1296x972`가 나오는지, 즉 센서가 비닝 모드인지 확인한다(libcamera 0.7.2의 SoftISP는 `width=1296,height=972` 요청에 센서의 2592x1944 모드를 고른다). 패치 0020이 있는 커널은 이 모드를 내놓지 않으므로 어떤 요청도 비닝 모드에 닿지 않는다: 이 시험은 0020 없이 빌드한 `ov5693` 모듈로만 돌릴 수 있다 | `Frame sync error`나 `Transfer FIFO overflow` 없이 프레임이 온다(고치기 전에는 실패 예상) |
| CAM-4 | 자동 초점 | 혼합: 장면마다 카메라 들기, 미리보기 보기 | [camera](research/gaps/camera.ko.md) 차이 4와 6.3절 | VCM 패치를 넣은 커널에서, 미리보기를 보며 `v4l2-ctl -d /dev/v4l-subdevN -c focus_absolute=…`를 바꾼다. 패치한 libcamera로: 후면 카메라를 세부가 있는 먼 장면에, 그다음 30 cm 떨어진 인쇄물에 대고, 각각 [`tools/linux/cam-af-check.sh`](../tools/linux/cam-af-check.sh)를 돌린다 | 초점이 가까이와 멀리로 움직인다. 자동 초점이 고른 위치가 스윕에서 가장 선명한 위치에 가깝고, 두 장면에서 다르다 |
| CAM-5 | 프라이버시 LED | 수동 | [camera](research/gaps/camera.ko.md) 차이 11 | 전면과 후면 카메라로 번갈아 스트리밍하면서 기기를 본다 | 어느 LED가 켜지는지 기록한다(전면 카메라 옆 흰 LED 예상) |
| CAM-6 | 화질 | 수동 | [camera](research/gaps/camera.ko.md) 차이 10 | 같은 실내 조명에서 윈도우 카메라 앱과 비교한다 | 노출, 색, 잡음의 차이를 사진 두 장으로 기록한다(저장소 밖에 보관) |
| CAM-7 | 처리된 이미지의 줄과 노출 | 혼합: 미리보기 보기 | [camera](research/gaps/camera.ko.md) 6절 | 전면과 후면 카메라에 대해 `cam -c N -s width=1920,height=1080 -C60 -F`와 카메라 응용 프로그램의 미리보기(PipeWire 경로). 일정한 간격으로 색이 다른 열이나 행이 있는지 보고, 메타데이터에서 프레임별 노출 시간, 게인, 평균 밝기를 적는다. [`tools/linux/cam-raw.sh`](../tools/linux/cam-raw.sh)의 원시 프레임을 [`cam-raw-stats.py --columns`](../tools/linux/cam-raw-stats.py)로 비교한다 | 이웃과 다른 열이나 행이 없다. 밝기는 시작 후 약 1초 안에 자리 잡고 그 뒤로 출렁이지 않는다. 이미지가 날아가지도 어둡지도 않다 |
| CAM-8 | IR 캡처와 조명 | 혼합: 방 어둡게 하기, 이미지 판정 | [camera](research/gaps/camera.ko.md) 차이 8 | 패치 0027–0029가 있는 커널에서 `cam -l`의 IR 카메라 이름으로 `cam -c N -C90 -F`. 실행 동안 커널 로그의 `csi2-3 error` 줄을 센다. 방 조명을 끄고 되풀이해 저장된 프레임을 본다 | CSI-2 오류 없이 10-bit 흑백 프레임(644×604) 90개. 조명을 끄면 IR 조명 아래 방이 보인다 |

## SAM과 플랫폼 (SAM)

| ID | 시험 | 종류 | 조사 행 | 방법 | 기대 결과 |
|---|---|---|---|---|---|
| SAM-1 | Type Cover 떼기/붙이기 | 수동 | [sam-platform](research/gaps/sam-platform.ko.md) 시험 1 | 커버를 5번 떼고 붙인다. 매번 키보드, 터치패드, 백라이트 키 | 5/5 다시 동작, `/sys/bus/surface_aggregator/devices/`의 노드 `01:15:02:0{1,2,3,5}:00`가 나타나고 사라진다 |
| SAM-2 | 태블릿 모드 | 수동 | [sam-platform](research/gaps/sam-platform.ko.md) 시험 10 | 태블릿 모드 스위치에서 `evtest`. 커버를 뒤로 접고, 뗀다 | `SW_TABLET_MODE` 1/0. 데스크톱이 이 스위치에 반응하면 그 동작도 기록한다 |
| SAM-3 | 버튼 | 수동 | [sam-platform](research/gaps/sam-platform.ko.md) 시험 11 | 재부팅 5번마다 전원, 볼륨 올림/내림 | 5/5 동작, 볼륨 방향 맞음, 전원 버튼이 s2idle에서 복귀시킨다 |
| SAM-4 | 남아 있는 팬 최소 RPM | 수동 | [sam-platform](research/gaps/sam-platform.ko.md) G2 | 윈도우에서 5분 부하 → 리눅스로 재부팅 → 5분 유휴 뒤 `sensors` | 패치 전: 낮은 온도에서도 약 3800 RPM 예상. 패치 후: 0 또는 낮은 RPM |
| SAM-5 | 성능 모드 | 혼합: 소음 | [sam-platform](research/gaps/sam-platform.ko.md) 시험 4 | `platform_profile` 4단계마다 같은 부하(`stress-ng --cpu 12 -t 120`): `turbostat` PkgWatt, 팬 RPM, 소음 | 단계마다 PkgWatt와 RPM이 다르다. 표로 기록한다 |
| SAM-6 | 배터리와 충전 | 혼합: AC 꽂기, 데스크톱 표시 | [sam-platform](research/gaps/sam-platform.ko.md) G9 | AC를 5번 꽂고 뽑는다. 80% 근처의 상태 | 꽂을 때마다 `ADP1/online`, `BAT1/status`, 데스크톱 표시가 갱신된다. 80%로 제한될 때의 상태 문자열을 기록한다 |
| SAM-7 | 회전과 자세 센서 | 수동 | [sam-platform](research/gaps/sam-platform.ko.md) 시험 12 | 가속도와 방향 값을 읽으면서 기기를 네 방향으로 돌린다. iio-sensor-proxy가 있으면 `monitor-sensor`, 없으면 iio 버퍼 모드의 `accel_3d`. 감도 0에서 버퍼를 끄고 3초 안에 절전한 뒤 복귀 후 3초 안에 다시 켠다 | 5초의 읽기 타임아웃 없이 다시 값이 들어온다. 방향 변화가 맞게 나온다. 화면이 따라 도는지는 회전을 처리하는 데스크톱에서만 기록한다 |
| SAM-8 | SAM 이벤트 관찰 | 혼합: 덮개와 충전기 변화 | [sam-platform](research/gaps/sam-platform.ko.md) G6, G7 | `surface_aggregator` 트레이스포인트를 켜고 덮개, 충전기, 부하를 바꾼다 | 들어오는 이벤트의 TC와 CID를 기록한다(개발용) |

## 오디오 (AUD)

| ID | 시험 | 종류 | 조사 행 | 방법 | 기대 결과 |
|---|---|---|---|---|---|
| AUD-1 | 스피커: 좌우, 왜곡 | 혼합: 왜곡과 위치 듣기 | [audio](research/gaps/audio.ko.md) G2, G3 | `speaker-test -c2 -t wav`. 같은 음악을 볼륨 25/50/75/100%로 | 좌우가 맞고 75%까지 왜곡이 없다. 100%에서의 상태를 기록한다 |
| AUD-2 | 스피커 필터 체인 | 혼합: 듣기 | [audio](research/gaps/audio.ko.md) G4 | 같은 소스를 필터 체인 끔/켬으로, `speaker-test -t sine -f 40/100/3700` | 켬일 때 최대 볼륨의 저역 왜곡과 3–4 kHz의 거친 소리가 줄어든다 |
| AUD-3 | 내장 마이크 | 혼합: 정면에서 말하기 | [audio](research/gaps/audio.ko.md) G5 | 정면에서 말하며 `arecord -D hw:0,0 -c2 -r48000 -f S16_LE -d 5 m.wav`. G5의 sox 합/차 비교 | 두 채널 모두 신호, 위상 반전 여부를 기록, 어느 Mic Boost 단계에서도 클리핑 없음 |
| AUD-4 | 통화 | 혼합: 통화 | [audio](research/gaps/audio.ko.md) G5 | 반향 제거 소스로 화상 통화 응용 프로그램을 시험한다(스피커가 재생하는 동안) | 상대방에게 반향이 들리지 않는다 |
| AUD-5 | 블루투스 오디오 | 수동 | [audio](research/gaps/audio.ko.md) 시험 9 | A2DP 재생, HFP 통화 마이크 | 둘 다 소리가 난다 |
| AUD-6 | 외부 모니터 오디오 | 수동 | [audio](research/gaps/audio.ko.md) 시험 9 | USB-C DP/HDMI 모니터의 스피커로 재생 | 소리가 난다 |
| AUD-7 | 스피커 볼륨 눈금 | 혼합: 낮은 볼륨에서 듣기 | [audio](research/gaps/audio.ko.md) G9 | `tools/linux/volume-curve.py`: 볼륨 5–100 %에서 디지털 이득과 1 kHz 톤 녹음. 낮은 쪽은 볼륨 키로 귀로 듣는다 | 20에서 100 %까지 윈도우 표([windows-volume-curve.txt](reference/audio/windows-volume-curve.txt))와 1 dB 안. 조용한 방에서 25 %가 들린다 |

## 디스플레이 (DSP)

| ID | 시험 | 종류 | 조사 행 | 방법 | 기대 결과 |
|---|---|---|---|---|---|
| DSP-1 | 화면 깜빡임과 PSR | 혼합: 깜빡임 지켜보기 | [display-power](research/gaps/display-power.ko.md) 차이 1, 2 | `i915.enable_psr` 기본/1/0으로 차례로 부팅. 정지 화면, 타이핑과 스크롤 10분. AC와 배터리에서 | `=1`에서 깜빡임 없음. 설정마다 깜빡임 여부, `i915_edp_psr_status`의 모드, `turbostat` Pkg%pc8/pc10을 기록한다 |
| DSP-2 | 60↔120 Hz | 혼합: 전환하며 화면 보기 | [display-power](research/gaps/display-power.ko.md) 차이 3 | 컴포지터의 출력 모드 설정으로 5번 전환. 컴포지터가 지원하면 VRR 켬/끔 | 전환할 때 화면이 꺼졌다 켜지는지 기록한다. 120 Hz에 머무는 동안 표시 결함 없음 |
| DSP-3 | 백라이트 최소 | 수동 | [display-power](research/gaps/display-power.ko.md) 차이 13 | `brightness`에 0과 1을 쓴다. 밝기 키로 끝까지 내리고 올린다 | 0에서 화면이 완전히 꺼지는지 기록한다. 조절하는 동안 깜빡임 없음 |
| DSP-4 | 조도 센서 | 수동 | [display-power](research/gaps/display-power.ko.md) 시험 6 | 윈도우에서 47 lux가 나온 같은 실내 조명에서, 센서를 가리면서 iio 버퍼 모드로 `als`를 읽는다(`in_illuminance_raw` 한 번 읽기는 타임아웃에서 0을 돌려준다) | 윈도우 값과 비슷하고, 가리면 떨어진다 |
| DSP-5 | 외부 모니터와 독 | 수동 | [display-power](research/gaps/display-power.ko.md) 차이 7, [sam-platform](research/gaps/sam-platform.ko.md) G1 | 두 USB-C 포트 각각에 모니터와 충전기를 연결하고 뺀다 | 화면이 나오고, 핫플러그 때 `dmesg`에 GPE 오류가 쌓이지 않는다 |

## 전원 (PWR)

| ID | 시험 | 종류 | 조사 행 | 방법 | 기대 결과 |
|---|---|---|---|---|---|
| PWR-1 | s2idle 왕복 | 혼합: 전원 버튼 복귀(나머지는 RTC 깨우기로 된다) | [display-power](research/gaps/display-power.ko.md) 차이 6 | 전원 버튼으로 10번 진입·복귀 | 10/10 복귀, `suspend_stats` fail 0 |
| PWR-2 | 덮개(커버)와 GPE | 수동 | [sam-platform](research/gaps/sam-platform.ko.md) G10, [display-power](research/gaps/display-power.ko.md) 차이 7, 10 | 충전하면서 커버를 닫기 → 열기 5번, `pci=hpiosize=0` 없이/있게 | 있을 때: 5/5 복귀, `gpe52`가 주기마다 몇 카운트 넘게 오르지 않음, "No handler or method for GPE" 없음 |
| PWR-3 | 오디오 경로와 연속 절전 | 스크립트 | [audio](research/gaps/audio.ko.md) G1 | 소리를 낸 뒤 `rtcwake -m freeze -s 20`을 연속 3번. 매번 전에 `00:1f.3` runtime_status | 3/3 진입·복귀. SOF에서 막히면 `dsp_driver=1`로 같은 시험을 돌린다 |
| PWR-4 | 대기 전력 | 스크립트 | [display-power](research/gaps/display-power.ko.md) 차이 6 | 배터리, 화면을 끄고 s2idle 1시간. 전후의 `energy_now`와 `slp_s0_residency_usec` | 참고: 윈도우 52–102 mW, HW DRIPS 99.8–99.9%. 리눅스의 mW와 체류율을 기록한다 |
| PWR-5 | 실행 중 화면 끔 PC10 | 스크립트 | [display-power](research/gaps/display-power.ko.md) 차이 6 | s0ix-selftest-tool `-r off`, `pmc_core/ltr_show` | 체류율과 막는 IP를 기록한다(위키: 0.01%) |
| PWR-6 | RTC 깨우기 | 스크립트 | [sam-platform](research/gaps/sam-platform.ko.md) G5 | `sudo rtcwake -m freeze -s 60` | 60초 뒤 스스로 깨어나는지 기록한다 |
| PWR-7 | 종료 | 수동 | [sam-platform](research/gaps/sam-platform.ko.md) G12, [display-power](research/gaps/display-power.ko.md) 차이 8 | `poweroff` 5번. 연결한 USB 허브의 LED와 전원 LED | 5/5 완전히 꺼짐 |
| PWR-8 | 최대 절전 | 스크립트 | [display-power](research/gaps/display-power.ko.md) 차이 9 | Secure Boot가 꺼져 있을 때만. `HibernateMode=reboot`, `systemctl hibernate` 3번 | 3/3 복원. Secure Boot가 켜져 있으면 lockdown에 거부되는 것이 정상 결과다 |
| PWR-9 | 발열과 지속 성능 | 혼합: 손으로 느끼는 뒷면 온도, 윈도우 비교 | [sam-platform](research/gaps/sam-platform.ko.md) G3, [display-power](research/gaps/display-power.ko.md) 차이 12 | `stress-ng --cpu 12 -t 600` 동안: `turbostat` PkgWatt와 PkgTmp, `sensors` RTS, 팬, 손으로 느끼는 뒷면 온도. 윈도우에서 같은 부하와 비교한다 | 10분 동안 스로틀 진동 없음. 수치를 표로 기록한다 |

## 네트워크 (NET)

| ID | 시험 | 종류 | 조사 행 | 방법 | 기대 결과 |
|---|---|---|---|---|---|
| NET-1 | Wi-Fi | 혼합: 윈도우 비교 | [display-power](research/gaps/display-power.ko.md) 차이 11 | 5 GHz AP에 연결하고, 같은 자리에서 윈도우와 처리량 비교(`iperf3`), 복귀 후 재연결 | 연결이 유지되고, 복귀 후 자동으로 재연결된다 |
| NET-2 | 블루투스 | 수동 | 없음(블루투스 행이 있는 조사 문서가 없다. 상태는 [hardware-status.md](hardware-status.ko.md)) | 마우스와 이어폰 연결, 복귀 후 재연결 | 연결이 유지되고, 복귀 후 재연결된다 |

## 설치 후 점검(사람 없이)

`sudo tools/linux/post-install-check.sh`는 `~/sp9-check-<host>-<id>/`에 영역별 파일과 `summary.txt`를 만든다.
네트워크를 쓰지 않고 읽기만 한다(i2c 없음, `hda-verb` 없음, 카메라 스트리밍 없음, sysfs 쓰기 없음). root가 아니면
debugfs, ACPI 테이블, libinput, turbostat, `iptsd-check-device`를 건너뛴다.
DIFF와 MISSING은 기기 상태만 가리킨다. 도구가 설치되지 않은 항목은 대신 sysfs와
procfs를 읽거나(`/proc/asound/pcm`, SecureBoot EFI 변수, SAM과 미디어 노드) 도구 이름과 함께 SKIP을 기록한다.
NixOS에서는 PATH에 `/run/current-system/sw/bin`과 사용자 프로필을 덧붙이고, iptsd
도구를 돌고 있는 데몬 옆에서 찾는다. 커널 로그는 journal과 dmesg 중 긴 것을 쓴다(링
버퍼가 넘치면 dmesg에서 초기 부팅 줄이 빠진다).

| 파일 | 다루는 조사 시험 항목 |
|---|---|
| `00-system.txt`, `kernel-log.txt` | 커널, cmdline, Secure Boot, lockdown, 펌웨어 로드 실패, DMI(시리얼 제외) |
| `10-pen-touch.txt`, `hid/` | pen-touch 시험 1, 2, 6, 7(장치, 디스크립터), 9(fwupd), sp9-digitizerd와 iptsd의 실행 상태, iptsd 설정 |
| `20-camera.txt` | camera 시험 1, 2, 3, 4(`cam -l`까지. 없으면 서브디바이스 등록만), 7과 8(`camera_sensor_rotation`과 `focus_absolute` 컨트롤 유무) |
| `30-sam-platform.txt` | sam-platform 시험 1, 2, 6, 8(목록), 9(GPE 카운트), 10과 11(입력 장치 존재), 12(iio 목록) |
| `40-audio.txt`, `codec-*.txt` | audio 시험 1, 2, 7, 10 |
| `50-display.txt`, `debugfs/` | display-power 시험 1(런타임 VBT를 자체 길이 필드만큼 잘라 [`docs/reference/firmware-hashes.tsv`](reference/firmware-hashes.tsv)의 `vbt/` 행과 sha256으로 비교: MATCH는 그 행 이름을 대고, DIFF는 그 해시를 가진 행이 없다는 뜻), 2(EDID를 `edid.bin` 행과 sha256으로 비교: MATCH 또는 DIFF. EDID에는 개체마다 다를 수 있는 시리얼 필드가 있으므로 DIFF만으로 다른 패널이라는 뜻은 아니다), 3(현재 PSR 상태), 4(`vrr_range`, DRRS 상태, 모드별 주사율), 5(백라이트 장치와 최대값), 6(채널 존재, 읽기 시간). 해시 표가 스크립트 옆에 없으면(도우미가 설치하는 사본) VBT와 EDID는 해시와 함께 INFO로 보고된다 |
| `60-power.txt` | display-power 시험 7과 8의 카운터 현재 값, RAPL, NVMe APST, PCI 런타임 PM |
| `70-net.txt` | display-power 시험 10, 12 |
| `acpi/` | 리눅스가 보는 ACPI 테이블(MSDM 제외)과, DSDT를 해시 표의 `acpi/dsdt.dat` 행(윈도우에서 만든 덤프의 해시와 크기)과 비교한 결과: 해시가 같으면 MATCH, 길이가 다르면 DIFF, 길이는 같고 해시가 다르면 INFO. 펌웨어가 부팅할 때마다 DSDT의 체크섬과 NVS 주소를 다시 쓰므로, 기준 펌웨어 버전에서는 INFO가 정상 결과다. 해시로는 그 바이트와 다른 변경을 구별할 수 없다 |

`summary.txt`의 MATCH는 "문서가 기대하는 값과 같다"는 뜻이지, 무엇이 동작한다는 확인이 아니다.
그것은 위 표들의 시험이 판정한다.
