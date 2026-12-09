<!-- source-blob: 7d7954ec7e47 -->
# 오디오: 윈도우 기준과 리눅스 차이

요약: 이 기기는 코덱 fixup 없이 레거시 `snd_hda_intel` 경로로 올라오고, BIOS의 핀 값이 이미 맞으므로
스피커와 마이크는 핀 패치 없이 동작한다. 리눅스에 없는 것은 윈도우의 소프트웨어 처리다:
스피커 처리(이 기기를 직접 측정해 만든 PipeWire 필터 체인이 대신한다, G4)와 녹음 처리(반향 제거 소스를 제공한다, G5).

대상은 Realtek ALC274 HDA 코덱(`10ec:0274`, 코덱 SSID `10ec:1284`)과 Intel SST 컨트롤러(`8086:51c8`, PCI SSID `8086:7270`)다.
리눅스 쪽 기준은 v7.3.4와 linux-surface `patches/7.3`이다. 윈도우 드라이버 파일은 드라이버 패키지 이름으로 적는다. 파일은
`C:\Windows\System32\DriverStore\FileRepository\` 아래에 있다.

리눅스 7.3.4에서 측정한 결과는 2.1, 3장의 "리눅스에서" 열, 4장에 있다. 음향 수치는 내장 스피커를 내장 마이크로 녹음한 것이라
거칠고, 청감 판정은 하나도 없다.

ACPI 객체는 경로로 적는다. 모두 DSDT에 있다. ACPI 테이블은 이 저장소에 없다: 자기 기기에서
[`tools/windows/dump-acpi.ps1`](../../../tools/windows/dump-acpi.ps1)로 덤프해 디컴파일하거나, <https://github.com/linux-surface/acpidumps>(디렉터리 `surface_pro_9_intel`)에서 가져온다.
`#N`은 linux-surface/linux-surface의 이슈다.

## 1. 윈도우 기준

### 1.1 장치와 드라이버 경로

| 항목 | 값 | 근거 |
|---|---|---|
| 컨트롤러 | `PCI\VEN_8086&DEV_51C8&SUBSYS_72708086`, class `0x040380`(DSP 또는 레거시 모드) | `pnp-devices.csv`의 CompatIds `CC_040380` |
| 버스/DSP 드라이버 | IntcAudioBus(SST 버스) + IntcOED(SST DSP, `DSP_CTLR_DEV_51C8&DEV_0222`) | `driver-packages.txt` |
| DSP 펌웨어 | `Fw\dsp_fw_adl_release.bin`(653444 B), 라이브러리 `dsp_lib_intel_wov_adl`, `dsp_lib_whm_adl`, 토폴로지 `IntcOEDTopology.xml/.oec`, WoV 모델 여러 개 | 같은 파일. 이름과 크기만 |
| 코덱 드라이버 | Realtek 6.0.9681.3, `ehdxsstmd3a4.inf`, 이름 "Surface High Definition Audio" | INF |
| 스트림 경로 | 코덱 스트림이 SST DSP를 거친다(엔드포인트 토폴로지 `RearLineOutWaveSST`, `RtMicInSSTTopo`, 오프로드 지원) | 엔드포인트 이름, `SSTCus` 드라이버 키 |
| DSP 부가 기능 | BT 오디오 오프로드(IntcBTAu, `LINKTYPE_03`, `DEV_AE30`), USB 오디오 오프로드(IntcUSB, `LINKTYPE_06`, `DEV_AE50`), 음성 호출어(WoV) | `pnp-devices.csv` |
| 스피커 앰프 | ACPI에 I2C/SPI 앰프(`CSC`, `TIAS`, `MX98`, `ESSX` 등)가 없다. 스마트 앰프(피드백 IV 센싱) 없음 | `acpi-devices.txt`. 디컴파일한 ACPI 테이블에서 일치 없음 |

`pnp-devices.csv`, `driver-packages.txt`, `acpi-devices.txt`는 이 기기의 윈도우 쪽 목록이다(`docs/reference/`).

### 1.2 코덱 핀 설정(SSID `10ec:1284`)

기기에서 읽은 핀 기본 설정이다(`/sys/class/sound/hwC0D0/init_pin_configs`, 차이 G2). 펌웨어가 남긴 하드웨어 상태를 나타내며, 1.3의 윈도우 엔드포인트도 이와 맞는다:

| NID | 값 | 뜻 |
|---|---|---|
| `0x12` | `0xb7a60120` | Fixed, 위치 `0x37`(other/inside mobile lid), Mic In, 연결 Other Digital, assoc 2 seq 0. **코덱 DMIC 입력** |
| `0x13` | `0x40000000` | Port connectivity 01(물리 연결 없음) |
| `0x14`~`0x1a` | `0x411111f0` | 연결 안 됨 |
| `0x1b` | `0x90170110` | Fixed, internal, Speaker, Other Analog, assoc 1 seq 0. **스피커는 0x14/0x17이 아니라 0x1b에 있다** |
| `0x1d` | `0x4063002d` | Realtek 사용자 설정 값(체크섬 유효, 하위 바이트 `0x2d`) |
| `0x1e`, `0x1f`, `0x21` | `0x411111f0` | 연결 안 됨. **헤드폰 핀(0x21)도 헤드셋 마이크(0x19)도 없다** |

핀 말고도 레지스트리에 `0x53`/`0x54`의 저장된 계수가 있다. 리눅스는 자체 코덱 계수를 쓰지 않는다(2.4, G3).

### 1.3 엔드포인트

`MMDevices\Audio`에서 활성(DeviceState 1)인 엔드포인트는 둘뿐이다. 나머지 둘은 Intel 디스플레이 오디오다(모니터 연결 없음, 상태 4).
잭 설명은 Core Audio `IKsJackDescription`/`IKsJackDescription2`로 읽었다.

| 엔드포인트 | 형태 | 장치 포맷 | 잭 설명 |
|---|---|---|---|
| Surface Omnisonic 스피커(`RearLineOutWaveSST`) | FormFactor 1(Speakers), `KSNODETYPE_SPEAKER` | 2ch 48 kHz 16-bit, 채널 마스크 `0x3`(FL+FR). 엔진 믹스 포맷 float32 2ch | ChannelMapping `0x3`, ConnType 7(Other Analog), GeoLoc 14(N/A), GenLoc 0, PortConn 1(integrated) |
| Surface 스테레오 마이크(`RtMicInWave`, KS 핀 "Microphone Array") | FormFactor 4, `KSNODETYPE_MICROPHONE_ARRAY` | 2ch 48 kHz 16-bit. 통신 모드 처리 포맷 1ch float 48 kHz/16 kHz | ConnType 6(Other Digital), GeoLoc 9(inside mobile lid), GenLoc 3(other), PortConn 1 |

헤드폰이나 헤드셋 엔드포인트는 뽑힌 상태로도 없다. SP9에 3.5 mm 잭이 없다는 것, 핀 표(0x19/0x21 N/A)와 맞는다.

마이크 배열 기하(`KSPROPSETID_Audio`의 마이크 배열 기하 속성, 토폴로지 필터 `rtmicintopo` 핀 1):
버전 `0x100`, 선형 배열, 마이크 2개(type 1, subcardioid), 좌표 x=0, y=±21 mm, z=98 mm(간격 42 mm),
수직·수평 각도 범위 각각 ±0.7853 rad(±45도), 주파수 300–8000 Hz.

### 1.4 NHLT

NHLT ACPI 테이블은 753 B다. iasl은 본문을 해석하지 못하므로(원시 덤프만 낸다) 아래 표는 손으로 해석했다.

| EP | 링크 | 장치 | 방향 | 가상 버스 | 포맷 |
|---|---|---|---|---|---|
| 0 | SSP(3) | `8086:AE30`, device type 0(BT) | render | 2 | 8 kHz/16 kHz mono 16-bit, 48 kHz stereo 16-bit |
| 1 | SSP(3) | `8086:AE30`, device type 0(BT) | capture | 2 | 8 kHz/16 kHz mono 16-bit |

**PDM(DMIC) 엔드포인트가 없다.** 마이크는 DSP의 DMIC 링크가 아니라 코덱의 DMIC 핀(0x12)에 붙어 있다. NHLT 끝에 4 B짜리 OED 설정이 이어진다.
DSDT 장치 `HDAS`에는 `_DSD "nhlt-version" = "1.8-0"`이 있고, NHLT 위치(`NHLA`/`NHLL`)를 `_DSM`(UUID `a69f886e-...`)으로 넘긴다.
`HDAS.IDA.SNDW`가 있고, 그 `_INI`는 NVS의 `SWMC`로 `mipi-sdw-master-count`를, `SWQ0`~`SWQ3`로 링크별 `intel-quirk-mask`를 채운다. 이것은 런타임 NVS 값이라 정적 덤프로는 알 수 없다.

### 1.5 APO(소프트웨어 처리)

엔드포인트별 실제 체인은 `MMDevices\Audio\...\FxProperties`에서 읽었다.

| 엔드포인트 | 단계 | APO | 파일 |
|---|---|---|---|
| 스피커 | SFX, OSFX | Dolby DAX3 래퍼 `{0EBD8505-...}`, `{0EBD8511-...}` | `DolbyDax3Apo.dll`(패키지 `dax3_swc_aposvc`) |
| 스피커 | MFX, OMFX | Microsoft Surface Render APO - MFX `{34D30CD8-...}` | `SurfaceAPO.dll`(패키지 `surfaceaposwcinstaller`) |
| 스피커 | EFX | Microsoft Surface Render APO - EFX `{501c3309-...}` | 같은 DLL |
| 마이크 | MFX | Surface Capture APO - MFX `{25C32FEE-...}`(AEC 포함) | `SurfaceCaptureAPO.dll`(패키지 `surfacecaptureaposwcinstaller`) |
| 마이크 | EFX | Realtek RtkRecEFX `{AB3B404A-...}` | `RltkAPOU64.dll`(패키지 `realtekapo`) |

Voice Clarity(`voiceclaritycpuapo.dll`)는 설치되어 있지만 위 체인에는 없다.

이 단계들이 안에서 하는 일은 여기서 재현하지 않는다. 이 저장소가 리눅스에서 쓰는 체인은 이 기기의 측정만으로
만들었다. G4와 [플랫폼 파일](../../../userspace/platform/README.ko.md)(스피커 처리)에 있다.

## 2. 리눅스 상태

### 2.1 드라이버 선택(`snd_intel_dspcfg`)

`sound/hda/core/intel-dsp-config.c`에는 `0x51c8`(ADL-P) 항목이 셋 있다(423-446행).
Chromebook DMI가 아니고(425), ES83x6 코덱 HID도 없으며(438), 셋째(443)는 `FLAG_SOF | FLAG_SOF_ONLY_IF_DMIC_OR_SOUNDWIRE`다.

- DMIC 조건: NHLT에 PDM 엔드포인트가 없으므로 거짓이다(`snd_intel_dsp_check_dmic`, 643행).
- SoundWire 조건: `sound/hda/core/intel-sdw-acpi.c`가 `SNDW`(`_ADR 0x40000000`)를 찾고, `mipi-sdw-master-count`로 링크를 만들며(86행),
  `intel-quirk-mask`에 bit1(BUS_DISABLE)이 없는 링크를 켠다(49, 128행). `SWMC > 0`이고 `SWQx`에 bit1이 없으면 SOF(731행), 아니면 레거시(755행)다.
  이것은 NVS 값이라 윈도우에서 정할 수 없었다. 같은 ADL `8086:51c8`인 Surface Laptop 5는 `sof-audio-pci-intel-tgl`로 올라오고
  ([linux-surface#1010](https://github.com/linux-surface/linux-surface/issues/1010)), RPL인 Surface Laptop Studio 2(ALC274)도 SOF + `skl_hda_dsp_generic`이다
  ([#2203](https://github.com/linux-surface/linux-surface/issues/2203)).

**이 기기는 레거시 `snd_hda_intel`로 올라온다(측정).** `lspci -nnk -s 00:1f.3`의 드라이버는 `snd_hda_intel`, `dsp_driver=0`(자동)이고, 커널 명령줄에
`dsp_driver`가 없다. 카드는 `HDA Intel PCH`(ALC274 Analog + HDMI 4개) 하나이고, 커널 로그에 SoundWire, DMIC, sof-audio 줄이 없다.
SOF 펌웨어나 토폴로지는 로드되지 않는다. 같은 PCI ID의 다른 Surface 기기가 SOF로 올라온다는 것은 SP9에 그대로 옮겨지지 않는다.
원인은 추정이다: 링크 수가 0이거나 속성이 없을 때 `sdw_intel_scan_controller`가 찍는 줄이 로그에 하나도 없으므로, 링크 수는 0보다 크지만 모든 링크의
`intel-quirk-mask`에 BUS_DISABLE(bit1)이 켜져 `link_mask = 0`이 되는 경우가 남는다. NVS 값 `SWMC`와 `SWQx`는 읽지 않았다
(`/dev/mem`을 `CONFIG_STRICT_DEVMEM`이 막는다).

### 2.2 경로가 SOF일 때

이 기기에는 해당하지 않는다(2.1). SOF로 올라오는 펌웨어를 위해 남겨 둔다.

`sound/soc/sof/intel/hda.c`의 `hda_generic_machine_select`(1039행)가
`skl_hda_dsp_generic`과 `sof-hda-generic`을 고른다(`sound/soc/intel/common/soc-acpi-intel-hda-match.c` 15-17행).
코덱은 ALC274 + HDMI 2개이므로 SoundWire 링크는 켜지지 않는다(1110-1115행). `check_dmic_num`(560행)이 0이므로 `-Nch` 접미사는 붙지 않는다.
펌웨어는 `intel/sof/sof-adl.ri`, 토폴로지는 `intel/sof-tplg/sof-hda-generic.tplg`다(기본 IPC3, `pci-tgl.c` 163-177행).
NHLT의 BT SSP2 때문에 머신 드라이버에 `bt_link_mask = 0x4`가 넘어가고(`hda.c` 1544행, `skl_hda_dsp_generic.c` 77-82행)
BT 오프로드 DAI 링크가 만들어지지만, 범용 토폴로지에는 그 파이프라인이 없다(영향 추정: 경고 수준). 리눅스 BT 오디오는 HCI(btusb) 경로를 타며 오프로드 없이 동작한다.
UCM은 `ucm2/Intel/sof-hda-dsp/HiFi.conf` → `HDA/HiFi-analog.conf`, `HDA/HiFi-mic.conf`다.

### 2.3 경로가 레거시(`snd_hda_intel`)일 때

DSP를 쓰지 않고 HDA 링크로 코덱을 직접 구동한다. NHLT에 DMIC가 없으므로 잃는 입력은 없다. UCM은 `HDA-Intel` 프로필이다.
이 기기의 경로가 이것이다. `snd_hda_intel patch=`가 바로 적용되는 경로이기도 하다(패치 파일 로드는 시험하지 않음).

### 2.4 코덱 드라이버(두 경로 공통)

`sound/hda/codecs/realtek/alc269.c`:

- `alc269_probe`(9195행)에서 `0x10ec0274`는 `ALC269_TYPE_ALC294`, `mixer_nid = 0`, 계수 `0x6b` 갱신, `init_hook = alc294_init`이다(9325-9331행).
- `snd_hda_pick_fixup`(9361행. 구현은 `sound/hda/common/auto_parser.c` 962-1050행)은 PCI SSID `8086:7270`을 먼저 보고(1022행) 다음에 코덱 SSID `10ec:1284`를 본다(1038행).
  `alc269_fixup_tbl`(7213행)에는 `8086:7270`도 `10ec:1284`도 없다. `10ec:` 항목은 `10f2`, `111e`, `118c`, `119e`, `11bc`, `1230`, `124c`, `1252`, `1254`, `12cc`, `12f6`뿐이다(8033-8043행).
  `8086:7270`은 `alc262.c` 110행(BayleyBay)과 Cirrus 테이블(MacBookAir7,2)에만 나온다.
- 핀 quirk 테이블의 ALC274 항목은 HP(`0x103c`, 8888행)와 Dell(`0x1028`, 9133행)뿐이고, 벤더 테이블(8535행)에도 `10ec`/`8086`/`1414`가 없다.
- 결과: **fixup 없음**. 범용 파서가 BIOS가 남긴 핀 기본값으로 경로를 만들고, 코덱 계수는 쓰지 않는다(1.2).
- linux-surface `patches/7.3`의 오디오 패치는 `0002-surface3.patch`(Surface 3 RT5645) 하나뿐이다.

## 3. 차이

"리눅스에서" 열에서 "확인"은 명령이나 절차이고 "측정"은 이 기기에서 나온 결과다.

| # | 차이 | 근거 | 영향 | 메우는 방법 | 확신도 | 리눅스에서 |
|---|---|---|---|---|---|---|
| G1 | DSP 경로를 윈도우 쪽에서 정할 수 없다. SOF에서 형제 기종 SL5는 두 번째 s2idle 진입에서 멈춘다(1f.3이 D0에 머묾) | 2.1. #1010 | 소리는 나도 절전이 멈출 수 있다 | SOF로 올라오고 절전 문제가 재현되면 `snd_intel_dspcfg.dsp_driver=1`(레거시). NHLT에 DMIC가 없으므로 잃는 기능은 없다(BT·USB 오프로드와 WoV는 어차피 리눅스에 없다) | 경로: 추정. 레거시에서 잃는 것 없음: 확인됨(NHLT) | 확인: `dmesg \| grep -iE 'dspcfg\|SoundWire enabled\|Digital mics\|sof-audio'`, `lspci -k -s 00:1f.3`, `rtcwake -m freeze -s 20` 두 번. 측정: 레거시 `snd_hda_intel`(2.1). 이 문제는 SOF에서만 생기며 이 기기에는 해당하지 않는다. 유휴일 때 `00:1f.3`은 `runtime_status: suspended`, `D3hot`이다. 재생 후 `rtcwake -m freeze -s 20`을 연속 3회 돌려 3/3 진입·복귀했고 그 뒤 재생도 정상이다(PWR-3) |
| G2 | 코덱 SSID `10ec:1284`의 quirk가 없다. 핀 설정이 BIOS 기본값에 달려 있다 | 2.4, 1.2 | BIOS 값이 1.2의 표와 다르면 있지도 않은 헤드폰/헤드셋 포트가 나타나거나(0x19/0x21) 스피커와 DMIC가 잘못 감지된다 | 차이가 있으면 `/lib/firmware/sp9-alc274.fw`에 `[codec] 0x10ec0274 0x10ec1284 0` + `[pincfg]`(1.2의 표)를 넣고 `options snd-hda-intel patch=sp9-alc274.fw`를 설정한다(레거시 경로). 커널 쪽은 `HDA_CODEC_QUIRK(0x10ec, 0x1284, "Microsoft Surface Pro 9", ALC274_FIXUP_SURFACE_PRO_9)`(코덱 SSID로 맞춰야 한다: PCI SSID `8086:7270`은 Intel 범용 값이다) + `HDA_FIXUP_PINS` 테이블 | 측정 | 확인: `cat /sys/class/sound/hwC*D0/init_pin_configs`. `dmesg \| grep -i 'ALC274\|autoconfig\|picked fixup'`. 측정: `init_pin_configs` 14개가 1.2의 표와 같다(0x12 `b7a60120`, 0x13 `40000000`, 0x1b `90170110`, 0x1d `4063002d`, 나머지 `411111f0`). `driver_pin_configs`와 `user_pin_configs`는 비어 있고 fixup도 없다. autoconfig 결과는 `line_outs=1 (0x1b) type:speaker`, `Mic=0x12`다. 핀 패치는 필요 없다 |
| G3 | 레지스트리가 `0x53`/`0x54`에 대해 가진 코덱 계수를 리눅스는 쓰지 않는다(1.2) | 1.2, 2.4 | 알 수 없다. 이 노드들이 중요하다면 좌우 레벨이나 음색이 윈도우와 다를 수 있다 | 윈도우가 구동하는 동안 코덱이 가진 값을 읽고, 그 값을 패치 파일의 `[verb]` 아래에 `SET_COEF_INDEX`/`SET_PROC_COEF` 쌍으로 쓴 뒤(커널에서는 `HDA_FIXUP_ACT_INIT`의 `struct coef_fw` 배열) A/B 비교한다 | 효과 미확인 | 확인: `hda-verb /dev/snd/hwC0D0 0x53 SET_COEF_INDEX 0x1e` 다음 `hda-verb ... 0x53 GET_PROC_COEF 0`으로 현재 값을 기록한다. 0x54도 같다. 하지 않음: 계수를 읽으려면 먼저 `SET_COEF_INDEX` 쓰기가 필요하다 |
| G4 | 스피커 보호 처리가 없다. 윈도우는 스피커에 항상 소프트웨어 처리를 건다(1.5). 스마트 앰프가 없으므로 보호는 소프트웨어가 전부다 | 1.5, 1.1의 앰프 행 | 원본 싱크에서 측정(내장 마이크, −12 dBFS 톤, 볼륨 100 %): 약 60 Hz 아래에서 스피커가 내는 기본파는 400 Hz 레벨보다 41–55 dB 낮고 THD는 8–60 %다. 스피커 하나씩(−6 dBFS, 1/24 옥타브)은 3.4–4.2 kHz 사이에 2.7 kHz 레벨보다 7–8 dB 높은 솟음이 있고(왼쪽 3.6 kHz, 오른쪽 4.0 kHz), 그곳의 THD는 2.7 kHz의 1–2 %에 비해 5–9 %(왼쪽), 3.5–6 %(오른쪽)다. 최대 음량에서 3.7 kHz THD는 16.9 %, 100 Hz THD는 72 %였다(AUD-2) | PipeWire filter-chain으로 스피커 전용 싱크를 만든다. 각 단계와 그 근거가 된 측정: `bq_highpass` 50 Hz Q 0.707 2단(4차, 50 Hz에서 −6 dB. 스피커는 60 Hz 아래를 거의 재생하지 못한다), `bq_peaking` 3700 Hz −6 dB Q 2.5(3.4–4.2 kHz 솟음과 그 왜곡. 중심은 왼쪽 피크 3.6 kHz와 오른쪽 4.0 kHz 사이에 두고, 깊이는 7–8 dB 솟음보다 얕게 둔다), 출력 리미터 −1 dBFS(샘플 사이 피크를 위한 1 dB 여유) | 측정(내장 마이크. 마이크 자체의 응답이 더해진다). 청감: 미확인 | 확인: 필터 싱크와 원본 싱크로 톤을 내 내장 마이크로 녹음하고, 디지털 전달 특성은 원본 싱크의 모니터로 본다. 측정(이 설정을 별도 filter-chain 인스턴스로 올려서): 디지털 전달 30 Hz −18.8, 40 Hz −10.7, 50 Hz −5.9, 100 Hz −0.5, 1 kHz −0.1, 3.6–3.8 kHz −5.9, 5 kHz −1.5, 10 kHz −0.1 dB. 음향, 스피커 하나씩 −6 dBFS: 3.6 kHz 왼쪽 −15.0 → −20.4 dBFS. 3.2–4.2 kHz THD 왼쪽 4.7–8.9 → 2.3–4.3 %, 오른쪽 1.8–6.2 → 0.8–3.2 %. 두 스피커 −12 dBFS: 30–50 Hz 기본파가 3–24 dB 낮아져(중앙값 11 dB) 잡음 바닥에 가깝다. **100 Hz–1 kHz 대역은 억제하지 않는다**: 최대 음량 100 Hz는 원본 싱크에서 THD 72 %였고(AUD-2) 이 체인은 그 대역을 바꾸지 않는다. 원본 싱크는 100 %여야 한다: WirePlumber 기본값 40 %로 두면 필터 싱크가 100 %여도 앰프가 −23.9 dB에 머문다(측정). 플랫폼 파일은 WirePlumber가 시작할 때마다 원본 싱크를 100 %로 올린다([플랫폼 파일](../../../userspace/platform/README.ko.md)의 스피커 처리 절). 청감은 이 체인으로 다시 확인해야 한다(AUD-1, AUD-2) |
| G5 | 마이크는 원시 2채널 DMIC 신호만 낸다. 윈도우는 Surface Capture APO(AEC/빔포밍)와 Realtek 녹음 EFX를 건다 | 1.3, 1.5 | 통화에서 반향과 잡음. SLS2(같은 코덱, 같은 0x12 DMIC)에서는 스테레오 위상 상쇄와 Mic Boost 클리핑이 보고되었다(#2203) | 먼저 위상을 확인한다. 한쪽이 반전되어 있으면 `options snd-hda-intel model=inv-dmic`(레거시, 카드 0), 패치 파일의 `[model]`, 또는 `ALC269_FIXUP_INV_DMIC` 체인. Mic Boost 기본 0 dB. PipeWire `module-echo-cancel`(webrtc, AEC+NS)로 가상 소스를 만들고 모노로 다운믹스한다. 빔포밍 기하가 필요하면 1.3의 좌표(y=±21 mm)를 쓴다 | 처리 없음: 확인됨. 위상 반전: 없음(윈도우에서 주변 잡음을 녹음했을 때 같은 극성, 합−차 +9–11 dB. 이 값은 APO 경로를 거쳤다. 리눅스의 원시 신호는 다음 열) | 확인: `arecord -D hw:0,0 -c2 -r48000 -f S16_LE -d 5 m.wav`, `sox m.wav -n remix 1,2 stat`과 `remix 1,2v-1 stat`의 RMS 비교(정면에서 말할 때 차 신호가 합보다 크면 반전), `amixer -c0 contents \| grep -i boost`. 측정: 두 채널 모두 신호가 있고 레벨 차는 0.6~0.8 dB다. 극성은 같다(두 스피커를 함께 재생할 때 합−차 +10.9 dB, 상관 +0.88. sox 방법으로는 합 RMS 0.0336 > 차 0.0235). `model=inv-dmic`은 필요 없다. 정면 발화로는 측정하지 않았다. 기본 상태는 `Capture` +30 dB + `Mic Boost` +30 dB(소스 볼륨 100 %)이고, 이 상태에서 클리핑된다(1 kHz 톤 2초에 ch0 155 샘플, ch1 96 샘플). `Mic Boost` 0–2단에서는 0개다. 코덱이 런타임 절전에서 깨어나면서 녹음을 열면 처음 1.0초가 최대값에 붙어 있다. 이 과도 현상의 원인은 미확인이다(AUD-3). 플랫폼 파일에는 기본 이득을 +30 dB(`Capture` +30 dB, `Mic Boost` 0 dB)로 두는 WirePlumber 규칙이 있다. 저장된 값이 없는 계정에만 적용된다. 반향 제거 소스 `sp9_echo_cancel`도 들어 있다: 소스가 나타나고, 쓰지 않을 때는 모든 노드가 suspended 상태다(측정). 스피커로 합성 음성을 재생할 때 반향을 잡음 바닥까지, 원시 반향보다 약 60 dB 아래로 없앤다(측정, AUD-4). 재생 중 근단 발화와 실제 통화는 미확인이다 |
| G6 | 잭이 없는 기기에서 BIOS의 핀 0x19/0x21이 N/A가 아니면 UCM이 헤드폰·헤드셋 포트를 만든다. 반대로 내장 마이크가 잭 컨트롤에 묶이면 "unavailable"로 숨는다(SLS2 사례) | 1.2, 1.3, #2203 | 자동 출력 전환이 오동작하고, 응용 프로그램에서 마이크가 보이지 않는다 | G2의 핀 패치(0x19/0x21 = `0x411111f0`)로 해결된다. 그래도 남으면 UCM을 고친다 | 추정 | 확인: `wpctl status`, `pactl list sinks/sources`의 포트와 `available` 값, `amixer -c0 controls \| grep -i jack`. 측정: 헤드폰·헤드셋 포트 없음. 싱크 포트 `analog-output-speaker`, 소스 포트 `analog-input-mic`, 둘 다 가용성 unknown(선택 가능). 잭 컨트롤은 `Speaker Phantom Jack`과 HDMI 4개뿐이다 |
| G7 | SOF 경로에서는 BT 오프로드 DAI가 만들어지지만 범용 토폴로지에 없다 | 2.2 | 로그에 경고나 DAI 링크 실패(추정). BT 오디오 자체는 btusb 경로를 탄다 | 로그에 문제가 보이면 `snd_sof_intel_hda_generic.bt_link_mask=0`(모듈 매개변수 `bt_link_mask`, `hda.c` 499-501행) | 추정 | 확인: `dmesg \| grep -i 'BT link\|ssp2\|BT_OFFLOAD'`. 해당 없음(레거시 경로, 2.1) |
| G8 | DSP 부가 기능(USB 오디오 오프로드, WoV 호출어 감지, DSP 쪽 AEC)은 리눅스에 없다 | 1.1 | 기능 차이일 뿐이다. 쓰는 경로는 있다(USB 오디오 = snd-usb-audio, 음성 = 소프트웨어) | 할 일 없음 | 확인됨(드라이버 구성) | 해당 없음 |
| G9 | 볼륨 눈금이 다르다. 윈도우 스피커 엔드포인트는 −65.25에서 0 dB까지이고, 슬라이더 50 % = −10.33 dB, 25 % = −20.46 dB, 10 % = −33.24 dB다(진폭이 대략 슬라이더 위치의 1.7제곱). PipeWire와 WirePlumber가 보여 주는 볼륨은 세제곱이다: 50 % = −18.06 dB, 25 % = −36.12 dB, 10 % = −60 dB | [windows-volume-curve.txt](../../reference/audio/windows-volume-curve.txt)(1 % 간격, [`tools/windows/volume-curve.ps1`](../../../tools/windows/volume-curve.ps1)) | 같은 슬라이더 위치에서 리눅스가 더 작았다: 50 %에서 7.7 dB, 25 %에서 15.7 dB. 슬라이더 아래쪽 절반은 거의 들리지 않았고 쓸 만한 범위가 위쪽에 몰렸다(관찰: 윈도우 눈금이 낫다) | 스피커 필터 싱크가 볼륨을 직접 받는다(`capture.volumes`): 스트림의 소프트웨어 볼륨 대신 필터 그래프의 첫 단계가 s^1.7의 이득을 건다. s는 슬라이더 값이다(채널 볼륨의 세제곱근, 모든 볼륨 컨트롤이 보여 주는 백분율. [`60-sp9-speakers.conf`](../../../userspace/platform/pipewire/pipewire.conf.d/60-sp9-speakers.conf)). 그러면 볼륨 키, 데스크톱 슬라이더, pavucontrol, `wpctl`이 모두 같은 백분율에서 같은 dB를 낸다. 20에서 100 %까지 윈도우 표와 0.1 dB 안이고, 5 %에서 2.2 dB 낮으며, 0 %는 무음이다(윈도우: −65 dB). 고르지 않은 것: 키와 슬라이더를 받는 쪽(컴포지터나 도우미)에서 표로 바꾸는 방법은 그 컨트롤만 고치고, 다른 컨트롤은 여전히 세제곱 백분율을 보여 준다. 저장된 필터 싱크 볼륨은 같은 백분율로 읽히므로, 바꾼 직후에는 같은 백분율이 더 크다(50 %에서 +7.8 dB) | 윈도우 값: 확인됨(측정). 리눅스 눈금: 측정(디지털과 음향). 청감: 미확인 | 확인: 슬라이더 위치마다 같은 톤을 녹음해 윈도우 기준과 비교한다. 윈도우 기준은 [windows-volume-acoustic.tsv](../../reference/audio/windows-volume-acoustic.tsv)다([`tools/windows/volume-acoustic.py`](../../../tools/windows/volume-acoustic.py): 슬라이더 5–100 %에서 200, 1000, 4000 Hz 톤을 내장 마이크로 녹음). 1 kHz 작은 신호(−30 dBFS)는 5 %에서 100 %까지 45.5 dB 바뀌어 대략 dB 표(42 dB)를 따른다. 큰 신호(−12 dBFS)는 위쪽에서 압축된다: 1 kHz는 60 % 위에서 −11에서 −5 dB 사이에 머물고, 200 Hz는 40 % 위에서 5 dB 안에 머문다. 이웃한 위치끼리 몇 dB씩 흩어지므로(APO를 거치지 않는 기준 톤도 그렇다) 한 점은 약 ±3 dB까지만 믿을 수 있다: 녹음 쪽 처리를 끄지 않았다. 측정(이 볼륨 단계가 있는 필터를 별도 `pipewire -c` 인스턴스로 돌려서, [`tools/linux/volume-curve.py`](../../../tools/linux/volume-curve.py)): 디지털(1 kHz −20 dBFS, null 싱크 모니터, 100 % 기준) 1/2/5/10/25/50/75 % = −68.0/−57.8/−44.2/−34.0/−20.5/−10.2/−4.2 dB, 윈도우 −57.0/−51.7/−42.0/−33.2/−20.5/−10.3/−4.3 dB. 음소거와 0 %는 무음이고, 0 %에서 볼륨을 다시 올려도 정상이다. 볼륨 단계는 필터의 주파수 응답을 바꾸지 않는다. 음향(내장 마이크, SNR을 위해 톤마다 앞에 무음 녹음, 팬이 도는 상태): 1 kHz −12 dBFS(SNR 19–64 dB), 100 % 기준 5/10/25/50/75 % = −43.6/−33.0/−20.5/−10.0/−4.2 dB로 디지털 표를 따른다. −30 dBFS와 200 Hz는 낮은 위치에서 SNR이 10 dB 아래라 쓸 수 없고, 측정 중 배경 잡음이 약 20 dB 올라가 25–50 %의 4 kHz 점은 일관되지 않는다. 원시 데이터: [linux-volume-digital.tsv](../../reference/audio/linux-volume-digital.tsv), [linux-volume-acoustic.tsv](../../reference/audio/linux-volume-acoustic.tsv) |

## 4. 리눅스에서의 확인과 결과

각 항목은 확인 방법 다음에 리눅스 7.3.4에서의 결과를 적었다.

1. 경로: `dmesg | grep -iE 'snd_intel_dspcfg|SoundWire|DMICs detected|BT link|hda codecs found|sof-audio|skl_hda|ALC274|autoconfig|picked fixup'`,
   `cat /sys/module/snd_intel_dspcfg/parameters/dsp_driver`, `aplay -l`, `arecord -l`. SOF이면 펌웨어와 토폴로지 파일 이름이 로그에 찍힌다.
   결과(측정): 레거시 HDA(2.1). PCM `0,0`(ALC274 Analog 재생·녹음) + HDMI 4개. 오디오 관련 error/warn 줄 0개.
2. 코덱 덤프 보관: `cat /proc/asound/card*/codec#0 > codec-alc274.txt`(개체 고유 값은 없다), `init_pin_configs`, `driver_pin_configs`, `subsystem_id`(`0x10ec1284` 예상).
   핀 값을 1.2의 표와 비교해 G2/G6을 판정한다.
   결과(측정): vendor `0x10ec0274`, subsystem `0x10ec1284`, PCI SSID `8086:7270`. 핀 값은 G2 참고.
3. 계수(G3): 1.2의 처리 노드 색인을 `hda-verb`(`alsa-tools`)로 읽어 기록한다.
   결과: 하지 않음(G3).
4. 스피커: `speaker-test -c2 -t wav`로 좌우 위치, EAPD 상태(`codec#0`에서 Node 0x1b의 `EAPD`), 볼륨 0–100% 단계별 왜곡. 소리가 나지 않으면 먼저 0x1b EAPD와 G3 계수를 본다.
   결과(측정): 0x1b `EAPD 0x2`, `Pin-ctls 0x40 OUT`. 왼쪽과 오른쪽 채널이 각각 소리를 내고, 서로 반대편에 있으며, 극성이 같다. 다만 재생 L이 녹음 ch1에 먼저, 더 크게 들어온다.
   스피커가 바뀌었는지 마이크 채널이 바뀌었는지는 미확인이다. 현재 필터 체인에서 볼륨 단계별 왜곡은 다시 측정할 예정이다(AUD-1).
5. 필터 체인(G4) 전후로 같은 소재를 비교해 60 Hz 아래와 3.7 kHz 부근의 왜곡이 줄었는지 본다.
   결과(측정): G4 참고.
6. 마이크: 2채널 녹음, 채널별 레벨, 위상(G5의 sox 비교), Mic Boost 단계별 클리핑, 반향 제거 소스로 통화 응용 프로그램.
   결과(측정): G5 참고.
7. 포트 표시(G6): `wpctl status`에 헤드폰·헤드셋 포트가 없어야 하고 내장 마이크는 `available`이어야 한다.
   결과(측정): G6 참고.
8. 절전(G1): `rtcwake -m freeze -s 20`을 연속 2회 이상, 매번 전에 `cat /sys/bus/pci/devices/0000:00:1f.3/power/runtime_status`. SOF에서 멈추면 `dsp_driver=1`로 같은 시험.
   결과(측정): G1 참고(PWR-3 통과).
9. BT 오디오(A2DP 재생, HFP 마이크), USB-C/DP 모니터로 HDMI 오디오 재생.
   결과: 미확인(AUD-5, AUD-6). A2DP와 HFP 엔드포인트가 BlueZ에 등록되어 있고 HDMI/DP PCM이 4개 있다. 블루투스 오디오 장치를 페어링한 적이 없고, 외부 모니터로 소리를 내 보지 않았다.
10. 경로 판정 근거 보관: `SNDW`의 master-count와 quirk-mask는 런타임 NVS 값이므로, `dmesg`의 SoundWire 줄과 `/sys/bus/acpi/devices/` 아래 SNDW 장치가 있는지를 기록한다.
    결과(측정): ACPI `\_SB_.PC00.HDAS.IDA_.SNDW`가 있다(status 15). `SWMC`와 `SWQ0-3` 값은 읽지 않았다(2.1).
