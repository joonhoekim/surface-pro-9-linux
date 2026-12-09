<!-- source-blob: 834fd7f9c21d -->
# 카메라 제어: 윈도우가 하는 일과 리눅스의 같은 제어

이 기기의 카메라 세 개(전면 OV5693, 후면 OV13858 + DW9800K로 구동하는 VCM, IR VD55G0)가 어떻게 제어되는지를 드라이버 밖에서 윈도우가 보여 주는 만큼 정리하고,
같은 제어를 리눅스(v7.3.4 + linux-surface 7.3 + `kernel/patches`)에서 어떻게 하는지, 또는 해야 하는지를 적는다. 요약하면 전원, 클럭, 프라이버시 LED, 초점, 노출은 모두
리눅스에 대응하는 것이 있고, 남은 차이는 리눅스 드라이버가 없는 IR 카메라다.
토폴로지, SSDB, INT3472 GPIO 표는 [gaps/camera](../gaps/camera.ko.md)에 있다.

표기: `L/path:N`은 리눅스 v7.3.4 소스 트리의 경로와 줄, `LS:N`은 linux-surface
`patches/7.3/0013-cameras.patch`의 줄이다. 윈도우 쪽 사실은 이 기기의 ACPI 테이블, 레지스트리, Media Foundation(MF) 조회에서 왔다.
윈도우 드라이버가 전원, 클럭, 센서 레지스터를 어떤 순서로 다루는지는 여기서 다루지 않는다.
MF 제어 값은 [`camera-controls.ps1`](../../../tools/windows/camera-controls.ps1)로 다시 읽을 수 있다.
근거 수준: **확인됨**(이 기기에서의 레지스트리 읽기, MF 조회, ACPI 테이블, 측정)과 **추정**(이름과 구조로 판단했고 관찰하지 않음). 리눅스 결과는 [gaps/camera](../gaps/camera.ko.md)와
[hardware-status.md](../../hardware-status.ko.md)에 있다.

## 요약

- **IR 카메라의 제어 로직인 ICL2에는 Strobe/Flash/Torch 종류의 GPIO가 없다**(ACPI). 그래서 IR 조명은
  INT3472를 거쳐 켜지지 않는다. 리눅스에서는 센서 자체의 GPIO 1을 스트로브로 구동해 켠다(측정, 패치 0029). 윈도우가 이것을 어떻게 켜는지는
  추적하지 않았다.
- MF 쪽에서 IR 소스는 `IRTORCHMODE`(Off/On/AlternatingFrameIllumination, 세기는 32로 고정)와 `FACEAUTH_MODE`를 내놓는다
  (확인됨).
- **프라이버시 LED**: 전면과 후면 GPIO는 각 카메라 쪽에 있는 서로 다른 LED를 구동한다(리눅스에서 관찰, CAM-5). IR
  카메라는 리눅스 드라이버가 없어 그 LED GPIO는 써 보지 않았다.
- **이 기기 카메라 `_DSM` 표의 GPIO 타입**: 0x00 리셋, 0x08 두 번째 전원 레일(linux-surface `pwr1`), 0x0B 전원 enable,
  0x0D 프라이버시 LED, 0x10 업스트림 int3472가 `dovdd`라고 부르는 추가 전원.
- **리눅스의 방향**: linux-surface DMI quirk가 전면과 후면에 회전 180을 보고한다. 전면은 libcamera가 센서 flip 두 개를 모두 켜고
  영상이 바로 선다. ov13858에는 flip 제어가 없어 libcamera가 후면 영상을 180 돌리고 영상이 바로 선다
  (관찰, CAM-1, CAM-2).

## 1. 구성 요소

PnP 트리에서 본 바인딩된 드라이버다. 역할은 이름과 바인딩으로 추정했다.

| 구성 요소 | 역할 |
|---|---|
| `iacamera64.sys` (서비스 `camera`, `DISPLAY\INT3480`) | IPU의 AVStream 미니포트(MF 제어) |
| `IntelDeviceMFT64.dll`, 플랫폼 DMFT | 사용자 공간 MFT |
| `ov5693.sys`, `ov13858.sys`, `vd55g0.sys` | 센서 드라이버 |
| `iactrllogic64.sys` (`ACPI\INT3472`) | 제어 로직(GPIO, PCH 클럭 `_DSM`) |

## 2. 제어별

| 제어 | 윈도우 | 근거 | 리눅스의 같은 제어 | 남은 것 |
|---|---|---|---|---|
| **센서 전원 켜기** | GPIO 켜짐 레벨은 `_DSM` bit24–31에서 온다(이 기기에서는 모두 1). 윈도우가 쓰는 순서는 관찰하지 않았다 | ACPI | int3472가 0x0B/0x10/0x08(LS)을 GPIO 레귤레이터로(enable 시간 2 ms, L/include/linux/platform_data/x86/int3472.h:52), 0x00을 `reset` GPIO로 제공한다. 순서는 센서 드라이버가 정한다(3장) | - |
| **센서 전원 끄기** | 관찰하지 않음 | - | 센서 드라이버의 `power_off`가 리셋 → 레귤레이터 → 클럭 순으로 한다 | - |
| **MCLK** | `_DSM 82c0d13a` `{IMGCLK n, on, freq}` | DSDT; `freq`의 의미는 coreboot ADL `camera_clock_ctl.asl`에서(gaps 차이 9) | int3472 `_DSM` 클럭 + **패치 0015** | - |
| **프라이버시 LED** | 프라이버시 LED(0x0D) GPIO, 켜짐 값 1은 `_DSM`에서. 전면 ICL1 핀 0xA0, 후면 ICL0 0x49, IR ICL2 0x46 | ACPI | int3472가 `privacy` LED(`<sensor>::privacy_led`)로 등록한다(L/drivers/platform/x86/intel/int3472/led.c). v4l2 서브장치의 스트림 시작과 정지에 따라 켜지고 꺼진다 | 윈도우의 트리거가 스트림 시작인지 센서 전원인지. IR GPIO(0x46)가 무엇을 구동하는지 |
| **IR 조명** | INT3472 GPIO로 켜지 않는다(ICL2에는 Strobe/Flash/Torch 종류가 없다) | ACPI | 패치 0029: 센서 GPIO 1을 스트로브로, Surface Pro 9에서 기본으로 켬. 노출이 프레임의 약 65 %를 넘으면 빛나지 않으므로 스트로브가 켜진 동안 노출 범위를 60 %로 묶는다(측정; gaps 차이 8) | 윈도우가 어떻게 켜는지 |
| IR 조명 세기 | 레지스트리 `Services\vd55g0\IRFlashLedIntensity = 100`. MF `IRTORCHMODE` 세기 min=max=32 | 확인됨: 레지스트리, MF 조회 | 해당 없음(켜기/끄기만) | 세기가 하드웨어에 닿는지(32로 고정된 세기는 닿지 않음을 시사한다, 추정) |
| **IR 토치 모드 (MF)** | `KSPROPERTY_CAMERACONTROL_EXTENDED_IRTORCHMODE`(id 38): capability 0x7(Off/AlwaysOn/Alternating), 현재 flags 0x2. WinRT `InfraredTorchControl`에는 Off/On/AlternatingFrameIllumination이 있고 현재 On | 확인됨: `camera-controls.ps1` | 사용자 공간(Howdy 등)이 V4L2 flash 제어로 켠다. 한 프레임 걸러 비추기는 센서 드라이버가 지원해야 한다 | flags 0x2와 WinRT `CurrentMode=On`이 맞지 않는다 |
| Windows Hello 얼굴 인증 모드 | `FACEAUTH_MODE`(id 35); capability 0x3, 현재 flags 0x1 | 확인됨: MF 조회 | 해당 없음 | - |
| **초점 (VCM)** | I2C 0x0C의 VCM(SSDB I2C 표 `0x02000C01`) | ACPI | dw9719 `dw9800k`(패치 0011로 바인딩): 0x02=0x00, 200 µs, 0x02=0x00, 0x02=0x02, 0x06=SAC<<6 (=0x40), 0x07=0x10 (L/drivers/media/i2c/dw9719.c:71–73,190–195); `V4L2_CID_FOCUS_ABSOLUTE` 0..1023 → 0x03 (dw9719.c:22,246); 절전 시 1 ms 간격으로 16씩 0까지 내린 뒤 0x02=0x01 (dw9719.c:262–277). 측정: 쓴 값이 0x03/0x04에서 다시 읽히고, DAC 400–800에서 영상이 바뀐다(gaps 차이 4) | - |
| MF 초점 범위 | `VideoDeviceController.Focus`/`FocusControl`: 후면 min 450, max 700, 기본 450. 모드 Auto/Single/Manual/Continuous. 전면과 IR에는 없음 | 확인됨: `camera-controls.ps1` | libcamera AF 알고리즘(`userspace/libcamera`의 패치한 libcamera) 또는 수동 `focus_absolute` | 450..700이 DAC 코드인지 정규화 값인지 |
| **노출과 게인** | 레지스터 수준에서는 관찰하지 않음(MF 범위는 다음 행) | - | ov5693: 노출 0x3500 <<4, VTS 여유 8, group hold 없음(L/drivers/media/i2c/ov5693.c:43–66,407); 아날로그 게인은 업스트림 `<<4` 1..127, linux-surface는 shift 없이 1..2047(LS:1079–1108), 패치 0025가 16–992로 제한. ov13858: 노출 0x3500, VTS 0x380E, 아날로그 0x3508 0..0x1FFF, 디지털 0x5100/02/04 0..16384, group hold 없음(L/drivers/media/i2c/ov13858.c:48–77,1174–1248), 패치 0026이 아날로그를 0x80–0x7c0으로 제한. VD55G0: 드라이버 없음 | group hold가 없으면 노출과 VTS가 다른 프레임에 적용될 수 있다(관찰 필요) |
| MF 노출 범위 | `ExposureControl`: 전면과 후면 0.5 ms..500 ms(5000..5 000 000 ×100 ns), IR 0.5..33 ms. EV 보정 전면과 후면 −2..+2(1/6), IR −3..+3(1/4) | 확인됨: MF 조회 | libcamera AGC가 v4l2 `exposure`(줄)와 `analogue_gain`으로 바꾼다 | - |
| **Flip (전면)** | 레지스터 수준에서는 관찰하지 않음 | - | ov5693 기본값: 0x3820=0x00, 0x3821=0x1E; `HFLIP`/`VFLIP` 제어가 bit2·1 / bit6·1을 바꾼다(ov5693.c:88–96,317–318,356–384). linux-surface DMI quirk가 회전 180을 보고한다(LS:1040–1052). libcamera가 flip 두 개를 모두 켜고 영상이 바로 선다(관찰, CAM-2) | 영상이 좌우 반전되는지(CAM-2) |
| Flip (후면) | 레지스터 수준에서는 관찰하지 않음 | - | ov13858에는 flip 제어가 없다. libcamera가 180 회전을 적용하고 영상이 바로 선다(관찰, CAM-1) | 윈도우가 후면 180을 어디서 처리하는지 |
| MIPI 클럭 레인 (OV5693) | - | - | linux-surface#2171은 0x4800=0x2D를 쓴다. 업스트림 `0e12587945f6`은 non-continuous 클럭 링크에서 bit 5를 켠다. 패치 0001–0006(gaps 차이 1) | - |
| 튜닝 데이터 | 카메라 드라이버 패키지에 AIQB/CPF 튜닝 파일과 그래프 설정이 들어 있다(PnP 조회의 드라이버 파일) | PnP | AIQB/CPF는 인텔의 독점 `libia_*` 전용이다. libcamera는 자체 YAML 튜닝을 쓴다 | 어느 파일을 읽는지(ProcMon으로 확인 가능) |
| 확장 제어 40과 30 | 전면, 후면, IR 소스 모두 제공하지 않음(id 40 EYEGAZECORRECTION, 30 VIDEOHDR) | 확인됨: MF 조회(id 이름은 ksmedia 열거형의 기억에 기댄 것) | 해당 없음 | - |
| 플랫폼 DMFT | 클래스 키 `FD_disabled=1` | 확인됨: 레지스트리 | 해당 없음(Windows Studio Effects) | - |

## 3. 리눅스의 전원 순서

| 카메라 | 리눅스 |
|---|---|
| 전면 OV5693 (ICL1) | `reset`=1, `powerdown`=1 → **xvclk 켬** → avdd·dovdd·dvdd(int3472는 avdd만 제공, 2 ms) → reset=0 → 5–7.5 ms (ov5693.c:667–689) |
| 후면 OV13858 (ICL0) | (LS) reset=1 → **xvclk 켬** → avdd·pwr1 동시 → 5–10 ms → reset=0 → 20 ms (LS:757–784) |
| IR VD55G0 (ICL2) | 패치 0028의 vd55g0 드라이버(ST의 것, linux-surface/kernel#164에서)가 `avdd`, `dovdd`, 리셋 GPIO를 쓴다. 센서가 probe 때 응답하고 스트리밍한다(측정) |

리눅스 드라이버 두 개는 레일보다 클럭을 먼저 켜고, `regulator_bulk_enable`은 후면 레일 사이의 순서를 보장하지 않는다.
후면 카메라는 리눅스에서 프레임을 보내므로(측정, CAM-1) 이 순서로 인한 문제는 보지 못했다.

IR 카메라의 경우 업스트림 int3472는 0x0B와 0x10을 `avdd`와 `dovdd`라고 부르고, 패치 0028이 그 이름으로 요청한다.

## 4. MF가 내놓는 제어

`tools/windows/camera-controls.ps1`의 결과(읽기만). 세 카메라 모두 Flash나 Torch를 지원하지 않으므로, 결론은
**후면 플래시 LED가 없다**는 것이다.

| 항목 | 전면 | 후면 | IR |
|---|---|---|---|
| 노출 (`ExposureControl`) | 0.5–500 ms, auto | 0.5–500 ms, auto | 0.5–33 ms, auto |
| EV 보정 | −2..+2, 1/6 | −2..+2, 1/6 | −3..+3, 1/4 |
| 초점 | 없음 | 450–700, Auto/Single/Manual/Continuous | 없음 |
| 화이트 밸런스 | 2500–12500 K | 2500–12500 K | (표시만, 2500–7500) |
| 확장 (id) | 5,6,7,11,12,15,16,17,18,21,24,29,34,42,43 (record 핀에서는 +27,28) | 전면 + 19,20 (FOCUSPRIORITY/STATE) | 5,6,7,11,12,15,16,17,18,21,24,34,**35,38**,42,43 |
| MAXVIDFPS_PHOTORES | 2560x1440@30 | 3968x2232@30 | 640x600@60 |
| FIELDOFVIEW 페이로드 | 27, 24 | 29, 26 | 36, 20 |

## 5. 튜닝 데이터

카메라 드라이버 패키지에는 센서 세 개의 AIQB/CPF 튜닝 파일과 그래프 설정이 들어 있다.
리눅스에는 AIQB/CPF를 쓸 수 있는 공개 구현이 없다. 인텔 `ipu6-camera-hal` + `ipu6-camera-bins`(독점 `libia_*`,
트리 밖 PSYS)는 같은 형식을 읽지만 이 기기용 설정이 없다. libcamera(소프트웨어 ISP 또는 IPU6 파이프라인)는
자체 YAML 튜닝을 써야 한다. AIQB 파일의 색 보정 행렬과 렌즈 셰이딩 격자는 읽어 내어 SoftISP 튜닝 항목으로 바꿀 수 있다
([gaps/camera.md](../gaps/camera.ko.md) 6.6절). 이 저장소의 튜닝 파일은 그것을 쓰지 않는다.
리눅스 IPU 펌웨어는 `intel/ipu/ipu6ep_fw.bin`이다. 윈도우가 올리는 IPU 펌웨어와 같은지는 비교하지 않았다.

## 6. 리눅스 쪽 작업

1. **IR 조명**: 패치 0027–0029로 했다(센서 GPIO 1을 스트로브로, vd55g1처럼 `V4L2_CID_FLASH_LED_MODE`). MF가 제공하는
   한 프레임 걸러 비추기(`IRTORCHMODE`)는 구현하지 않았다. Howdy 같은 사용자 공간에 무엇이 필요한지는 정하지 않았다.
2. **프라이버시 LED**: 전면과 후면은 했다(CAM-5). 스트리밍하는 카메라의 LED GPIO가 high가 되고 끝나면 low가 된다
   (측정). 그 카메라 쪽의 LED가 켜진다(관찰). IR 카메라는 미확인이다.
3. **전원 순서**: 후면 레일의 순서와 클럭·레일의 순서는 문제가 관찰될 때만 바꾼다.

## 7. 남은 것

- 윈도우에서 프라이버시 LED를 켜는 것이 무엇인지(스트림 시작인지 센서 전원인지). 윈도우에서 각 카메라를 열 때
  어느 물리 LED가 켜지는지는 사람이 직접 관찰해야 한다(이를 위해 `camera-controls.ps1 -Group 'IR'`처럼 그룹 하나만
  열 수 있다).
- IR 조명을 어떻게 켜는지, 한 프레임 걸러 비추기가 어디에 구현되어 있는지.
- `IRFlashLedIntensity`가 하드웨어에 닿는지. MF 세기는 32로 고정이다.
- MF 초점 범위 450–700이 VCM에서 무엇에 해당하는지. EEPROM(0x50)의 보정 값일 수 있다.
- 윈도우가 후면 180도를 어디서 처리하는지.
- IR `IRTORCHMODE` flags 0x2와 WinRT `CurrentMode=On`의 불일치.
- 확장 제어 id 이름은 ksmedia.h 열거형의 기억으로 붙였다(SDK 헤더와 대조하지 않음). id
  번호 자체는 조회 결과다.
