<!-- source-blob: 231d2843091b -->
# 출처

`patches/`의 패치마다 어디서 왔는지 적는다. 시리즈는 아래 base 위에 `git am`으로 적용한다.
가져온 패치는 원래 저자(`From:`)와 `Signed-off-by`를 유지한다. 업스트림 백포트에는
`(cherry picked from commit …)`과 이 저장소의 `Signed-off-by`가 붙고,
linux-surface/kernel 풀 리퀘스트에서 가져온 패치에는 `Link:`가 붙는다.

## 기준

| 무엇 | 어디 |
|---|---|
| 업스트림 | stable `v7.3.4` = `7595a62d45ee1a2297eafa5f2ef5d0a45142d84d` |
| linux-surface | `linux-surface/linux-surface` `ea852b4eff5ed641571e13766bda5bd9cf121983`, `patches/7.3/*.patch`(복사하지 않음) |
| 설정 | 같은 커밋의 `configs/surface-7.3.config` + [`config/sp9.config`](config/sp9.config) |

## 상태

| 상태 | 뜻 |
|---|---|
| upstream (v7.4) | 메인라인(v7.4-rc)에 병합됨. base가 v7.4 이후로 옮겨 가면 뺀다 |
| pending (linux-surface/kernel#N) | 다른 사람의 풀 리퀘스트, 아직 병합되지 않음 |
| local | 이 저장소에서 개발한 패치 |
| local, 미확인 | 위와 같고, 요청 형식의 근거가 다른 기기와 다른 사용자의 관찰뿐이다 |
| pending (linux-media 리스트) | 커널 메일링 리스트에 올라온 다른 사람의 패치, 아직 병합되지 않음 |

## 패치

| 파일 | 제목 | 출처, 저자 | 상태 | 근거 |
|---|---|---|---|---|
| 0001 | media: ipu-bridge: Add ipu_bridge_get_ipu6() | torvalds/linux `eda381fd8c0c`, Sakari Ailus. 0004의 `ipu6-pci-table.h` include를 위해 가져왔다 | upstream (v7.4) | [camera.md](../docs/research/gaps/camera.ko.md) 차이 1 |
| 0002 | media: ipu-bridge: Assign endpoint property indices dynamically | `3436405beac8`, Fernando Rimoli | upstream (v7.4) | 같음 |
| 0003 | media: ipu-bridge: Match sensor configs per IPU and add config flags | `b883954d842f`, Fernando Rimoli | upstream (v7.4) | 같음 |
| 0004 | media: ipu-bridge: Request non-continuous clock for ov5693 on IPU6 | `8e3def7bf410`, Fernando Rimoli. `OVTI5693` 항목의 위치를 linux-surface에 맞췄다 | upstream (v7.4), 수정한 백포트 | 같음 |
| 0005 | media: ipu-bridge: Keep the clock-noncontinuous property name out of rodata | `a20c843c9bc4`, Fernando Rimoli(0004에 대한 Fixes) | upstream (v7.4) | 같음 |
| 0006 | media: i2c: ov5693: Gate the MIPI clock lane for non-continuous clock | `0e12587945f6`, Fernando Rimoli, Arsalan Naeem. linux-surface/kernel#180(HID 기반 우회책)과 같은 수정이다 | upstream (v7.4) | 같음. linux-surface#2171은 `0x4800=0x2d`를 쓴다. 이 패치가 있으면 스트리밍 중 레지스터가 0x20으로 읽힌다(측정) |
| 0007 | HID: Assign HID_GROUP_SURFACE_UCSI to Microsoft Surface UCSI collections | linux-surface/kernel#184 `7d5b2289aa63`, Jairo Valdivia | pending (linux-surface/kernel#184) | [sam-platform.md](../docs/research/gaps/sam-platform.ko.md) G1 |
| 0008 | usb: typec: ucsi: Add Microsoft Surface HID transport driver | #184 `353873373421`, Jairo Valdivia | pending (linux-surface/kernel#184) | G1 |
| 0009 | power: supply: surface_charger: Fix positive return value in spwr_ac_get_property() | #184 `925be86626f9`, Jairo Valdivia | pending (linux-surface/kernel#184) | G9 |
| 0010 | power: supply: surface_charger: Expose connected adapter power rating | #184 `aa4c309df17c`, Jairo Valdivia | pending (linux-surface/kernel#184) | G9. 알려진 문제: AC가 연결된 동안 Artg 요청이 한 번 실패하면 `input_power_limit`이 0이 되고 변경 이벤트가 난다(심각도 낮음. 실기에서 확인한 뒤 정한다) |
| 0011 | media: ipu-bridge: Map SSDB VCM type 0x11 to dw9800k | Joonhoe Kim | local. 패치한 커널에서 측정: 타입 0x11 VCM이 `dw9800k`로 붙고, 쓴 `focus_absolute`가 VCM 레지스터 0x03/0x04에서 그대로 읽히며, DAC 400–800에 걸쳐 영상이 바뀐다. 정확한 부품은 밝혀지지 않았다 | [camera.md](../docs/research/gaps/camera.ko.md) 차이 4 |
| 0012 | platform/surface: aggregator_registry: Add RTC node to the Surface Pro 9 group | Joonhoe Kim | local. 패치한 커널에서 측정: `rtc1`(surface_rtc)이 나타나고 그 시각이 시스템 UTC와 1초 안으로 맞는다 | [sam-platform.md](../docs/research/gaps/sam-platform.ko.md) G5 |
| 0013 | platform/surface: platform_profile: Clear the minimum fan speed at probe and resume | Joonhoe Kim. 요청 형식은 linux-surface#1726의 `ctrl.py` 명령이다(SP9 트레이스, SP11 Intel에서 시험됨). 같은 노드를 쓰는 SP10, SP11, SP12에도 보내지만, 실패해도 경고만 남는다 | local, 미확인. 패치한 커널에서 측정: 윈도우에서 부하를 준 뒤 재부팅하자 기기가 식은 뒤 팬이 멈췄다(하한이 남지 않음). 패치 없는 커널과 비교하지는 않았다 | G2; [test-results.md](../docs/test-results.ko.md) SAM-4 |
| 0014 | drm/i915/display: Disable PSR2 on the Microsoft Surface Pro 9 | Joonhoe Kim | local. 실행 중인 윈도우의 디스플레이 어댑터 레지스트리 키에서 `PSR2Disable=1`을 읽었다. PSR2가 깜빡임의 원인이라는 것은 추정이다 | [display-power.md](../docs/research/gaps/display-power.ko.md) 차이 1 |
| 0015 | platform/x86: int3472: Set the DSM clock frequency from the SSDB | Joonhoe Kim | local. 인자의 뜻은 DSDT와 coreboot ADL `camera_clock_ctl.asl`에서 가져왔다. 24 MHz 출력은 측정하지 않았다. SSDB가 24 MHz를 요구하는 IR 센서가 0027–0029와 함께 응답하고 스트리밍한다(측정) | [camera.md](../docs/research/gaps/camera.ko.md) 차이 9 |
| 0016 | HID: surface: Ignore Fn usages and map Call Mute Toggle to KEY_MICMUTE | Joonhoe Kim. linux-surface `0015-hid-surface.patch`의 `hid-surface.c` 위에 얹는다 | local, 미확인. usage는 윈도우에서 커버로부터 읽은 리포트 디스크립터와 리포트에서 가져왔다. 리눅스의 입력 장치, `BTN_*` 번호, Call Mute 키는 미확인이다 | [typecover.md](../docs/research/control/typecover.ko.md) 2장, 5장 |
| 0017 | HID: surface: Add keyboard backlight LED for the Type Cover | Joonhoe Kim. 같은 드라이버 | local, 미확인. 리포트 배치, 단계, 키 동작은 윈도우에서 커버의 Feature 읽기와 입력 기록으로 얻었다. 리눅스에서 GET_FEATURE 응답의 형식(리포트 ID를 포함하는지)과 키 알림 시점의 단계 갱신은 미확인이다. 패치한 커널에서 측정: LED `surface::kbd_backlight`가 `max_brightness` 3으로 있고, 쓴 0/1/2/3이 `brightness`에서 그대로 읽힌다. 백라이트는 0에서 꺼지고 3에서 켜진다(관찰) | [typecover.md](../docs/research/control/typecover.ko.md) 4장, 6.1 |
| 0018 | HID: ithc: Match feature responses to the requested report ID | Joonhoe Kim. linux-surface `0006-ithc.patch`의 `ithc-hid.c` 위에 얹는다 | local, 미확인. Feature 17 GET 뒤에 ID 바이트만 담은 두 번째 응답이 따라온다는 것은 실기에서 측정했다(13/13). 펌웨어가 왜 그것을 보내는지는 미확인이다. 업스트림(quo/ithc-linux, 메인라인 quickspi)에는 같은 수정이 없다. 패치한 커널에서 측정: Feature 17과 112를 연달아 읽는 시험에서 모든 응답이 요청한 리포트의 것이고, 커널 로그에 `hid_input_report failed`나 `too short` 줄이 0개다 | [pen-touch.md](../docs/research/gaps/pen-touch.ko.md) 차이 11 |
| 0019 | usb: typec: ucsi: surface_hid: Fix up GET_PDOS responses | Joonhoe Kim. 0008 위에 얹는다 | local, 미확인. SAM이 포트 PDO 앞에 길이 바이트를 붙이고 명령 하나에 상대 PDO를 최대 3개까지 쓴다는 것은 hidraw로 읽은 원시 바이트에서 확인했다. linux-surface/kernel#184에는 없다. 고치지 않은 것: 상대 목록이 두 번째 PDO부터 시작해서 5 V 항목이 빠지고 `voltage_now`가 0이다. 패치한 커널에서 측정: 두 포트 모두 소스는 5 V 3 A 하나, 싱크는 5 V 3 A 고정, 5–20 V 60 W 배터리, 5–20 V 3 A 가변이고, 충전기의 소스는 9/12/15 V 3 A 세 개다 | [sam-platform.md](../docs/research/gaps/sam-platform.ko.md) G1 |
| 0020 | media: i2c: ov5693: Do not offer the binned mode on non-continuous clock links | Joonhoe Kim | local, 미확인. binning한 1296x972 모드에서는 flip 중 하나라도 켜지면 모든 버퍼가 `Frame sync error`다(측정). flip이 없으면 20/20. 180 회전 때문에 libcamera가 flip 둘을 다 켠다. 원인은 미확인이라 모드를 고치지 않고 내놓지 않는다: 720p 이하 요청은 전체 모드(28.6 fps)로 간다. 잃는 것: flip 없는 binning 57 fps. linux-surface#2234, #2252 참고. 패치한 커널에서 측정: 전면 1280x720 요청이 센서의 2592x1944 모드로 가서 120/120 프레임(28.6 fps), 640x480 30/30, `Frame sync error` 줄 0개 | [test-results.md](../docs/test-results.ko.md) CAM-2, CAM-3 |
| 0021 | media: i2c: dw9719: Power up on the first focus write, not on open | Joonhoe Kim | local, 미확인. 열린 핸들은 runtime PM 참조를 쥐고 있고 `ipu-bridge`의 devlink가 센서를 깨우므로, WirePlumber가 렌즈 노드를 열어 두는 동안 후면 센서의 전원 레일과 클럭이 켜진 채로 남는다(측정: 5226 s 중 5211 s active). 메인라인 VCM 드라이버(dw9714, dw9768, ak7375)는 open에서 참조를 잡으므로 이 패치는 관례에서 벗어난다. 초점 쓰기가 없으면 스트리밍 중에도 VCM은 꺼진 채다. 패치한 커널에서 측정: WirePlumber가 렌즈 노드를 열어 둔 유휴 상태에서 센서와 VCM 모두 `suspended`. 후면 1080p 45/45 프레임. `focus_absolute=900`이 VCM 레지스터에서 `03 84`로 읽힌다. 초점을 쓴 뒤에는 WirePlumber가 노드를 닫을 때까지 둘 다 active로 남는다. 초점 쓰기가 없을 때의 화질은 미확인이다(시험 장면이 너무 어두워 선명도를 가릴 수 없었다) | [test-results.md](../docs/test-results.ko.md) CAM-4; [camera.md](../docs/research/gaps/camera.ko.md) 5.1절 |
| 0022 | media: i2c: ov13858: Enable runtime PM before registering the subdev | Joonhoe Kim | local, 미확인. probe가 subdev를 등록한 뒤에 runtime PM을 켜므로, 등록이 IPU 브리지 notifier를 곧바로 완료시키면 VCM 생성 work의 `pm_runtime_get_sync`가 -EACCES로 실패하고 VCM이 만들어지지 않는다(`Error -13 runtime-resuming sensor, cannot instantiate VCM`). 같은 커널 계열에서 부팅 두 번 중 한 번 실패했다(측정). 고친 모듈을 올린 뒤 VCM이 만들어진 것은 확인했지만, 그 순서(ISYS를 나중에 올림)는 경쟁을 재현하지 않는다: 경쟁이 사라졌는지는 여러 번 부팅해 보아야 한다 | 커널 로그; [test-results.md](../docs/test-results.ko.md) CAM-4 |
| 0023 | Bluetooth: SMP: Add LE legacy OOB pairing | Joonhoe Kim | local. 처음에는 모듈로 실기에서 돌렸다: 이 패치를 넣은 `bluetooth.ko`를 부팅한 7.3.4에 올리고(`tools/linux/kmod-dev.sh`), Slim Pen 2를 커버의 펜 슬롯에서 LE legacy OOB 페어링으로 본딩했으며(LTK와 IRK 저장), 펜은 유휴 끊김 뒤 재연결되었다. 호스트의 identity key를 제공하지 않던 판의 패치로는 본딩은 되고 재연결은 되지 않았다. responder 경로와 Secure Connections OOB 데이터와 함께 쓰는 경로는 컴파일 시험만 했다. 그 뒤로 이 패치로 빌드한 커널로 부팅했고, 그 위에서 같은 결합(기기 도우미를 통해)과 재연결을 다시 확인했다. 페어링이 TK를 쓰자마자 TK를 버리던 이전 판이 그 뒤의 결합 측정에서 돌던 판이었다: 같은 링크에서 시작한 두 번째 페어링에는 더 이상 OOB 플래그가 실리지 않았다(측정). 그 판은 첫 판처럼, 상대가 OOB 플래그로 답하지 않으면 IO capability로 방법을 골랐고, 이것은 펜의 경우 인증되지 않은 Just Works다. 현재 판은 실패하면 거부하는 쪽에 선다: 상대에 대한 TK가 저장되어 있는 동안 그것을 쓰지 않을 페어링(양쪽에 OOB 플래그가 없는 legacy 페어링, OOB 데이터 없는 Secure Connections)은 Pairing Failed, 이유 OOB Not Available로 거부한다. TK는 그것으로 페어링이 완료되면 버리고 실패하면 유지한다. 현재 판(`checkpatch.pl --strict` 깨끗함)은 이것으로 빌드해 부팅한 커널에서 `btmon`으로 확인했다: TK가 저장된 상태에서 펜이 OOB 플래그 없이 답한 페어링은 User Confirmation Request도 New Long Term Key도 없이 호스트의 Pairing Failed(OOB Not Available)로 끝났다. TK를 유지한 채 한 두 번째 페어링도 같은 식으로 거부되었다(실패 뒤에도 TK가 남는다). TK를 지우면 커널은 Just Works로 갔다(User Confirmation Request). 커버 결합(기기 도우미를 통해, 양쪽 OOB 플래그)과 유휴 끊김 뒤 페어링 없는 재연결은 이전 판들과 같다. 절차와 결과는 [pen-vendor-exchange.md](../docs/research/gaps/pen-vendor-exchange.ko.md) 2.5절 | [pen-vendor-exchange.md](../docs/research/gaps/pen-vendor-exchange.ko.md) 2.5, 3절; [test-results.md](../docs/test-results.ko.md) PEN-5 |
| 0024 | Bluetooth: hci_sync: Replace the resolving list entry when the IRK changed | Joonhoe Kim | local. 이것으로 빌드한 커널에서 확인: 같은 부팅 안에서 펜을 다시 본딩하고 유휴 상태가 된 뒤, 커널이 resolving list와 accept list를 다시 썼고 펜은 집어 드는 순간 재연결되었다(측정). 패치 없을 때의 증상도 측정했다(끊김 뒤 목록 쓰기 없음. 펜은 discovery 스캔이 돌거나 어댑터를 껐다 켜야만 재연결된다). 현재 판(항목을 지우기 전에 IRK를 복사하고, 지우기 실패를 반환함)은 컴파일 시험만 했다. 메인라인 7.4-rc3에도 같은 문제가 있다 | [pen-vendor-exchange.md](../docs/research/gaps/pen-vendor-exchange.ko.md) 2.10절 |
| 0025 | media: i2c: ov5693: Limit the analogue gain to the range the sensor follows | Joonhoe Kim. linux-surface `0013-cameras.patch`가 넓힌 범위(1–2047) 위에 얹는다 | local, 미확인. raw 프레임 평균으로 측정한 응답(`tools/linux/cam-raw.sh`): 16(1x)부터 992(62x)까지 값에 비례한다. 993부터는 512(32x) 수준으로 떨어져 1023까지 그대로다. 1024–2047은 더 낮은 게인을 되풀이한다. 16 아래에서는 센서가 감쇠한다. 이 패치로 빌드한 `ov5693.ko`를 부팅한 7.3.4에 올려 확인했다(`tools/linux/kmod-dev.sh`): 컨트롤 범위는 16–992, 993을 쓰면 992로 잘리고, 패치한 libcamera의 전면 노출이 진동하지 않는다(프레임 30 이후 표준편차 0.5–0.7). 그 뒤로 0001–0026으로 빌드한 커널로 부팅했다. 그 위에서 범위를 다시 읽지는 않았다 | [camera.md](../docs/research/gaps/camera.ko.md) 6.2절; [test-results.md](../docs/test-results.ko.md) CAM-7 |
| 0026 | media: i2c: ov13858: Limit the analogue gain to the range the sensor follows | Joonhoe Kim | local, 미확인. raw 프레임 평균으로 측정한 응답: 0x80(1x)부터 0x7c0(15.5x)까지 값에 비례한다. 0x7c0–0x7ff는 같은 밝기다. 0x800과 0x1000은 0x400의 밝기, 0x1fff는 0x7ff의 밝기다. 0x80 아래에서는 게인이 1x 밑으로 내려가지 않고 단조롭지 않다. 이 패치로 빌드한 `ov13858.ko`를 부팅한 7.3.4에 올려 확인했다: 컨트롤 범위는 128–1984, 2048을 쓰면 1984로 잘리고, libcamera 0.7.2의 후면 게인이 8191 대신 14.9x에서 멈추며 밝기가 안정된다(표준편차 0.15–0.83, 패치 전 7.8). 그 뒤로 0001–0026으로 빌드한 커널로 부팅했다. 그 위에서 범위를 다시 읽지는 않았다 | [camera.md](../docs/research/gaps/camera.ko.md) 6.2절; [test-results.md](../docs/test-results.ko.md) CAM-7 |
| 0027 | media: ipu-bridge: Add the ST VD55G0 (SMO55F0) | Joonhoe Kim. 항목은 linux-surface/kernel#164(Surface Pro 11)의 것을 따른다 | local. CSI-2 포트 3과 레인 하나는 SSDB에서 가져왔다. 0028과 함께만 들어간다: 드라이버가 없으면 IPU6 notifier가 IR 센서를 기다려 전면과 후면 카메라 노드가 나타나지 않을 수 있다. 0001–0028로 부팅한 커널에서 측정: `Found supported sensor SMO55F0:00`, 센서가 미디어 그래프에서 `CSI2 3`에 있고, 전면과 후면 카메라는 여전히 프레임을 낸다(각 10/10) | [camera.md](../docs/research/gaps/camera.ko.md) 차이 8과 4.1절; [test-results.md](../docs/test-results.ko.md) CAM-8 |
| 0028 | media: i2c: Add the ST VD55G0 driver | STMicroelectronics의 드라이버(GPL-2.0)를 André Gilerson이 linux-surface/kernel#164에서 Surface Pro 11용으로 고친 것(병합되지 않음). Joonhoe Kim의 Surface Pro 9 변경: 두 번째 레일을 INT3472가 등록하는 이름인 `dovdd`로 요청하고, reset GPIO를 ACPI 경로에서도 요청한다 | pending (linux-surface/kernel#164), 수정함. 측정: 드라이버가 probe에서 모델 ID 0x4730과 리비전 0x1111(cut 1)을 읽고 붙는다. 0001–0028로 부팅한 커널에서 센서가 스트리밍한다(0029와 함께, 그쪽 참고) | 같음 |
| 0029 | media: i2c: vd55g0: Light the Surface Pro 9 IR illuminator, use 10-bit output | Joonhoe Kim | local. 실기에서 측정: 8비트 출력(Y8, SGRBG8)은 시도한 모든 프레임 크기와 프레임률에서 프레임의 약 90 %가 잘려서 온다(`Transfer FIFO overflow`, ISYS 오류 `STR2MMIO`). 10비트 출력은 온전하다(209 프레임에 오류 0개). 그래서 device tree가 없으면 10비트 코드만 제공한다. IR 조명은 센서 GPIO 1에 있고, 노출이 프레임의 약 65 %를 넘으면 빛나지 않으므로 strobe가 켜진 동안 노출 범위를 프레임의 60 %로 제한한다. Surface Pro 9(DMI)에서는 strobe가 기본으로 켜지고 노출은 수동 1000줄, 아날로그 게인 16으로 시작해 libcamera가 노출과 게인을 제어한다. `led_gpio` 모듈 매개변수로 다른 센서 GPIO를 고른다. 0001–0028로 부팅한 커널에 모듈로 올렸을 때: libcamera가 CSI-2 오류 0개로 10비트 프레임 90개를 받았고, 어두운 방이 조명 아래에서 보인다(관찰). 그 뒤로 0001–0029로 빌드한 커널로 부팅했다: 설정을 바꾸지 않고 R10 60 프레임, CSI-2 오류 0개, 전면과 후면 카메라는 각 10/10 프레임 | 같음 |
| 0030 | media: intel/ipu6: Capture packed and 8-bit formats through the SoC raw pin | Joonhoe Kim | local. 업스트림은 자기 비트 깊이로 저장되는 형식을 long packet header를 버리고 MIPI pin으로 캡처한다. 이 기기에서는 그 때문에 두 카메라 포트 모두에서 대부분의 프레임이 잘린다(OV5693 packed 10비트 109/110, VD55G0 packed 10비트 197/211, 8비트 205/212. 측정). 이 패치는 unpacked 형식이 이미 그랬듯이 모든 형식을 일반 저장 모드로 SoC raw pin을 통해 캡처한다. 0001–0031로 부팅한 커널에서 측정: 오류 난 프레임이 IR GREY 0/211, packed 0/211, unpacked 0/211, 전면 packed 0/110, unpacked 0/110. libcamera 전면, 후면, IR 각 30/30 프레임. PipeWire를 통해 세 카메라 모두. 모든 IPU6 센서에 적용된다. 다른 IPU6 기기에서는 확인하지 않았다 | [test-results.md](../docs/test-results.ko.md) CAM-8 |
| 0031 | media: i2c: vd55g0: Offer 8-bit output on ACPI systems again | Joonhoe Kim | local. 0030이 있으면 8비트 출력이 온전히 오므로, device tree가 없을 때 10비트 코드로만 제한하던 0029의 제한을 푼다. 기본값은 Y10 그대로다. 0001–0031로 부팅했다(0030의 IR GREY 행) | 같음 |
| 0032 | platform/x86/intel/pmc: Show substate requirements on Tiger Lake and Alder Lake-L | Joonhoe Kim | local, 업스트림 후보. `_DSM` `57a6512e` 함수 1의 192바이트(모드 8개 × 맵 6개)는 이미 읽고 있었지만 debugfs 파일의 fops가 NULL이었다. 0001–0031 커널에 모듈로 올렸을 때(측정): S0i3.0은 S0i2.0에 더해 MainPLL, Fast XTAL, XTAL USB2PLL 꺼짐, ADSP D3, CNVi와 ISH 요청을 요구한다 | [standby.md](../docs/research/control/standby.ko.md) 12장 |
| 0033 | HID: ithc: Recover when an RX interrupt is missed | Joonhoe Kim. linux-surface `0006-ithc.patch`의 `ithc-main.c` 위에 얹는다 | local, 미확인. 멈춘 상태(status pending, 링 버퍼 가득 참, 인터럽트 수가 그대로)와 인터럽트 enable 비트를 지웠다 다시 켜면 입력이 돌아온다는 것은 실기에서 한 번 측정했다. 인터럽트를 왜 놓쳤는지는 모른다. 0001–0032 커널에 모듈로 올렸을 때(측정): THC가 모든 인터럽트를 놓치도록 인터럽트 enable 비트를 지운 상태에서(`tools/linux/ithc-miss-test.sh`) 인터럽트 0개로 약 1초마다 리포트 16개씩 입력이 이어졌고, 기기가 유휴였다가 시작된 입력도 마찬가지였다. 일반 입력 중에는 경고가 없다. 실제 멈춤을 잡아내는 것은 아직 보지 못했다 | [입력 멈춤 진단](../docs/digitizerd-internals.ko.md#14-터치와-펜이-같이-멈출-때) |
| 0034 | media: i2c: ov5693: fix horizontal flip polarity and Bayer phase | Jakob Berg Jespersen, linux-media "Surface Pro 7+ camera flip fixes" v2 2/2([lkml.iu.edu 2607.3/11065](https://lkml.iu.edu/2607.3/11065.html)). 아카이브가 주소를 가리므로 `From:`과 태그의 주소는 가려진 채로 둔다 | pending(v3 대기). 저자가 v2 스레드에서 철회했다. 극성 수정은 맞지만 0x3810 보정은 상하 flip이 켜져 있을 때만 맞고, 꺼져 있으면 좌우 두 상태 모두 한 열 어긋난다. libcamera는 이 전면 카메라를 두 flip을 모두 켜고(회전 180) 쓰므로 패치가 맞는 상태이고, 영상은 바르며 색이 끼지 않는다 | [camera.md](../docs/research/gaps/camera.ko.md) 6.6 |
| 0035 | media: ipu-bridge: Set the dw9800k prescale for SSDB VCM type 0x11 | Joonhoe Kim | local, 확인됨: 이 패치로 드라이버가 레지스터 0x07에 0x60을 쓰고, 렌즈 소음은 점프 30 dB, 50 걸음 3 dB로 레지스터를 손으로 썼을 때와 같다. 0x60은 윈도우 카메라 드라이버가 VCM을 초기화하는 값이다. 내장 마이크로 녹음하면서 레지스터를 직접 써서 비교했다(점프 45–47 → 31 dB, 50 걸음 32–35 → 3–4 dB) | [camera.md](../docs/research/gaps/camera.ko.md) 6.6 |
| 0036 | media: i2c: dw9719: Move the lens slowly on suspend and resume | Joonhoe Kim | local, 확인. 렌즈를 16씩 1 ms 간격으로 쉼 위치로 내리면 끝에서 부딪혀 내장 마이크에서 실내 잡음보다 40 dB 크다(0035와 함께 측정). 간격을 10 ms로 하면 내리는 소리는 10–17 dB다 | [camera.md](../docs/research/gaps/camera.ko.md) |
| 0037 | media: i2c: dw9719: Start the resume ramp at the lens position | Joonhoe Kim | local, 확인. 전원이 켜진 직후 dw9800k 전류 레지스터는 0x200인데 깨어날 때의 램프가 0 근처에서 시작했으므로, 카메라가 켜질 때마다 렌즈가 실내 잡음보다 45 dB 크게 부딪혔다. 레지스터 값에서부터 걸어가면 켜질 때 소리는 3–20 dB다(23번 중 한 번은 31 dB, 원인 모름) | [camera.md](../docs/research/gaps/camera.ko.md) |
| 0038 | iio: hid-sensor-trigger: Power active sensors back up after resume | Joonhoe Kim | local, 모듈로 시험. runtime PM 참조를 잡는 수정은 linux-next에서, 이전 버전은 7.3.4에서 시험했다. 0038을 포함해 빌드한 전체 커널은 미확인 | [test-results.md](../docs/test-results.ko.md) SAM-7 |

## DKMS

linux-surface가 패키지로 내는 커널용 DKMS 모듈로 어느 패치를 내보내는지([dkms/](../dkms/README.ko.md)), 무엇을
확인했는지. 0007은 내보내지 않는다(필요 없음: `ucsi_surface_hid`가 generic HID 그룹에 매치된다). 0014는 내보내지
않는다(i915를 다시 빌드하게 된다. NixOS 밖에서는 플랫폼 구성요소 `psr`가 대신한다). 0023과 0024는
별도 패키지 `sp9-dkms-bluetooth`이고, 0027–0031(IR 카메라, IPU6 캡처 경로)은 아직 내보내지 않으며(IR 카메라는 이 저장소의 커널이 필요하다), 0032는 내보내지 않고(debugfs 파일뿐), 0034–0037은 아직 내보내지 않는다. 0038은 HID 센서 드라이버가 공유하는 구조체를 바꾸므로 제외한다. 나머지는 모두 `sp9-dkms`에 있다. `ithc` 모듈의 0033은 컨테이너에서만 시험했고 실기에서 `sp9-dkms`로 올리지 않았다. linux-surface `debian-7.3.4-2`
(`7.3.4-2-surface`)와 `arch-7.3.4-2`(`7.3.4-arch1-2-surface`)에서 생성했고, 모든 패치가 그 릴리스들의
파일에 fuzz 없이 적용되었다. 7.3.5부터의 linux-surface 릴리스(`debian-7.3.5-1`, `debian-7.3.6-1`, `arch-7.3.5-1`)는 어댑터 정격을 스스로 읽고(`dptf/adapter_rating_mw`, `has_dptf` 속성이 있는 기기에서) Surface Pro 9에 고유한 레지스트리 그룹을 준다: 거기서는 0010을 건너뛰고 0012를 `dkms/patches/0012-registry-sp9-dptf.patch`로 적용한다. 그 릴리스들은 CI에서 생성하고 컨테이너에서 시험만 했으며 실기에서 올리지 않았다. 그 릴리스들의 linux-surface 자체 헤더와 커널
패키지에 대해 rootless 컨테이너에서 빌드하고 확인했다. 실기에서는 Ubuntu 26.04, `7.3.4-2-surface`, Secure Boot 꺼짐 상태에서 DKMS가 빌드한 모듈 12개가
모두 기본 모듈 대신 `updates/dkms`에서 올라왔다
([docs/test-results.md](../docs/test-results.ko.md#ubuntu-2604-패키지-경로)). Arch 빌드는 어디에서도 올리지 않았다.

| 확인 | Debian/Ubuntu (`7.3.4-2-surface`, `CONFIG_MODVERSIONS=y`, gcc 11로 빌드됨) | Arch (`7.3.4-arch1-2-surface`, MODVERSIONS 없음, gcc 16) |
|---|---|---|
| 모듈 12개 전부의 트리 밖 빌드, modpost 오류 없음 | Ubuntu 24.04 (gcc 13), Ubuntu 26.04 (gcc 15), Debian 13 (gcc 14) | Arch (gcc 16) |
| vermagic이 같은 이름의 기본 모듈과 같음(`ucsi_surface_hid`는 기본 모듈이 없음) | 예, 전부 | 예, 전부 |
| export된 심볼의 CRC가 커널의 `Module.symvers`와 같음 | 셋 모두에서 `ipu-bridge` 3개 중 3개, `bluetooth` 93개 중 93개. `dkms/patches/ipu-bridge-genksyms.patch`가 없으면 3개 중 1개. 생성된 `genksyms-compat` 헤더가 없으면 gcc 14나 15에서 `ipu-bridge` 3개 중 0개, `bluetooth` 93개 중 10개 | 해당 없음 |
| 기본 모듈 중 이를 import하는 모듈이 그 CRC를 기록함 | `intel-ipu6`, `intel-ipu7`, `ipu3-cio2`, `ivsc-csi`, `intel_cvs`가 `ipu_bridge_init` 0x77aff309와 `ipu_bridge_parse_ssdb` 0xfd4daa48을 import한다(`modprobe --dump-modversions`) | |
| 패키지 설치가 dkms를 돌리고 `updates/dkms`에 설치함 | 예(dkms 3.0.11, 3.2.2) | 예(dkms 3.4.5, pacman hook) |
| `modinfo -k`와 `modprobe --dry-run --show-depends`가 모든 모듈을 `updates/dkms`로 찾고, 의존성은 기본 모듈 | 예 | 예(`.ko.zst`) |
| dkms가 모듈에 서명함 | Ubuntu: shim-signed MOK(`/var/lib/shim-signed/mok/`). Debian: `/var/lib/dkms/mok.key` | `/var/lib/dkms/mok.key` |
| 변형이 없는 같은 계열의 릴리스(`7.3.999`)는 건너뜀 | 예: exit 77, `dkms autoinstall`은 0으로 끝남 | 예 |
| 리뷰 관문 | 이전 `surface_platform_profile.c`를 가진 대상(`debian-7.3.4-1`, linux-surface의 `pm_prepare` 수정 없음)은 diff와 함께 생성기를 멈춘다 | |

확인하지 않은 것. 이 배포판 중 하나를 linux-surface 커널로 돌리는 Surface Pro 9에서만 할 수 있다:
모듈이 올라가 동작하는지(패치마다의 근거는 위 표에 있다), 0007 없이 UCSI 장치가 `hid-generic`에서
`ucsi_surface_hid`로 넘어가는지(7.3.4 HID 코어에서 읽기만 함), MOK 등록 뒤 Secure Boot에서 서명된 모듈 올리기,
`surface_aggregator_registry`의 initramfs 복사본, 한 커널 릴리스에서 다음 릴리스로의 갱신.
