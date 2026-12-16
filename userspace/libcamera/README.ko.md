<!-- source-blob: 7842ef3b3004 -->
# userspace/libcamera

[libcamera](https://libcamera.org) 0.8.0용 패치: Surface Pro 9의 두 카메라가 simple 파이프라인 핸들러와 그 소프트웨어 ISP(SoftISP)에 필요로 하는 것이다. 패치하지 않은 libcamera에서는 처리된 영상에 일정한 간격으로 보라색 줄이 생기고, 노출이 맞지 않거나 출렁이고, 후면 카메라에 초점 조절이 없으며, 0.8.0은 이 기기에서 프레임을 전혀 내보내지 않는다. 각 패치의 근거가 된 측정은 [docs/research/gaps/camera.md](../../docs/research/gaps/camera.ko.md) 6절과 패치 헤더에 있다.

NixOS 모듈(`hardware.surface-pro-9.camera.libcamera`, 기본으로 켜짐)은 이 패치들로 libcamera 0.8.0을 빌드하고 PipeWire와 WirePlumber를 그것에 맞춰 빌드한다([`nix/libcamera.nix`](../../nix/libcamera.nix), [`nix/pipewire-libcamera.nix`](../../nix/pipewire-libcamera.nix)). `camera.mainsFrequency`는 50 Hz 깜빡임 주기를 고른다. 다른 배포판에서는 libcamera 0.8.0 소스에 번호 순서대로 적용한다(`git am` 또는 `patch -p1`). 센서 게인 범위는 커널에서도 고쳐져 있다([`kernel/`](../../kernel/README.ko.md)의 패치 0025와 0026). 0010의 튜닝 파일에도 같은 한계가 들어 있으므로, 패치한 libcamera는 그 패치가 없는 커널에서도 똑같이 동작한다.

패치는 libcamera에 대한 변경이며 건드리는 파일의 라이선스를 따른다: 라이브러리와 IPA 모듈은 LGPL-2.1-or-later, 디베이어 셰이더 `bayer_unpacked.frag`는 BSD-2-Clause, meson 빌드 파일과 튜닝 파일은 CC0-1.0이다(패치별로는 [REUSE.toml](../../REUSE.toml)에 있다).

| 패치 | 하는 일 |
|---|---|
| `0001` Revert "libcamera: pipeline: simple: Prefer CSI2 packed bayer formats over unpacket formats" | 0.8.0이 도입한 CSI-2 packed 베이어 형식 우선을 되돌린다. 이 기기에서는 IPU6 ISYS가 두 센서 모두에서 packed 버퍼를 전부 오류 플래그와 함께 돌려주어, 애플리케이션에 프레임이 하나도 도달하지 않는다. unpacked 형식은 동작한다 |
| `0002` libcamera: software_isp: debayer_egl: Debayer pixel for pixel and scale in a second pass | GPU 디베이어는 입력 전체를 nearest-texel 조회로 출력에 맞춰 늘이고 줄였다. 조회가 텍셀 경계에 떨어지면 그 픽셀은 엉뚱한 베이어 자리의 색을 받았다: 1920x1080에서 480픽셀마다 마젠타 줄. 이제 출력의 종횡비를 가진 가운데 영역을 픽셀 대 픽셀로 디베이어하고 두 번째 패스에서 크기를 바꾼다(쌍선형, 70 % 아래에서는 밉맵). 입력의 왼쪽 위 모서리에서 가져오던 통계도 같은 영역에서 가져오므로, 노출과 화이트 밸런스가 출력에 보이는 것을 따른다 |
| `0003` libcamera: sensor: Add control delays for ov5693 and ov13858 and the ov13858 black level | 두 센서의 노출과 아날로그 게인에 두 프레임의 컨트롤 지연(측정. 기본값은 게인에 한 프레임을 가정했다), 그리고 OV13858의 블랙 레벨 |
| `0004` libipa: agc: Take analogue gain limits and a flicker period from the tuning data | 튜닝 데이터의 `minAnalogueGain`과 `maxAnalogueGain`이 게인 범위를 센서가 따라오는 범위로 좁힌다. `flickerPeriod`는 전원 깜빡임 주기에 이르는 노출 시간을 주기의 정수배로 유지한다 |
| `0005` ipa: softisp: agc: Fix the luminance estimate of dark frames and the loop delay | 시작이나 빛의 변화 뒤에 노출을 진동하게 만든 세 결함: 어두운 프레임의 휘도 추정(요구하는 게인이 끝없이 커졌다), 조절을 번갈아 도는 두 루프로 나눈 한 프레임의 루프 지연, 그리고 스트림의 검은 첫 프레임이 노출을 최대로 보내는 것 |
| `0006` libcamera: software_isp: swstats_cpu: Keep the histogram index in range | 히스토그램 인덱스를 범위 안으로 자른다: 깨진 프레임은 비트 깊이를 넘는 값을 가질 수 있다 |
| `0007` libcamera: software_isp: Add focus statistics | SoftISP 통계에 자동 초점용 대비 수치를 더한다: 영상 가운데 절반에서 이웃한 녹색 쌍의 차이 제곱을 밝기에 대해 상대적으로 |
| `0008` libcamera: software_isp: Let the IPA move the focus lens | IPA 모듈이 초점 렌즈의 컨트롤을 받아 렌즈를 움직일 수 있다. 카메라가 스트리밍하지 않는 동안에는 렌즈 장치를 닫아, 유휴 세션(WirePlumber)이 렌즈와 후면 센서의 전원을 켜 두지 않게 한다 |
| `0009` ipa: softisp: Add a contrast detection autofocus | `Af` 알고리즘: 먼 끝에서 시작하는 거친 스캔, 피크 주변의 세밀한 스캔, 결과로 보간한 최댓값. 연속 모드는 장면이 바뀌면 다시 스캔한다. 컨트롤 `AfMode`, `AfTrigger`, `LensPosition`; 메타데이터 `AfState`, `LensPosition`, `FocusFoM` |
| `0010` ipa: softisp: Add tuning files for ov5693 and ov13858 | 두 센서의 튜닝 파일: 게인 한계(OV5693 1x–62x, OV13858 1x–15.5x), 후면 카메라의 렌즈 범위(400–800), 60 Hz 전원의 깜빡임 주기 |
| `0011` libcamera: software_isp: Allow lens shading gains up to 8 | 렌즈 음영 이득을 UQ2.6 대신 UQ3.5로 둔다. 후면 모듈의 모서리는 최대 7.5배가 필요하다 |
| `0012` ipa: softisp: agc: Account for the lens shading gain | 통계는 렌즈 음영 보정 전에 잡힌다. 노출 제어가 표의 평균 이득만큼 히스토그램을 늘려, 영상이 너무 밝아지지 않게 한다 |
| `0013` ipa: softisp: blc: Subtract veiling flare | 튜닝 데이터의 `flareQuantile`: 가장 어두운 화소 중 그 비율에 해당하는 수준을 블랙 레벨 위의 플레어로 보고 뺀다 |
| `0014` libcamera: shaders: Apply the contrast curve after the gamma | 대비 S 곡선의 중심을 선형 값이 아니라 인코딩된 출력의 중간 회색에 둔다 |
| `0015` ipa: softisp: adjust: Take default contrast and saturation from tuning | 튜닝 데이터의 `contrast`와 `saturation`이 카메라의 시작 값을 정한다 |
| `0016` libcamera: software_isp: Add noise reduction and sharpening | 출력 크기에서 도는 마지막 GPU 단계: 휘도에 bilateral 필터, 색차에 휘도를 따르는 필터, 잡음 위의 디테일만 남기는 언샤프 마스크. `Denoise` 알고리즘이 총 이득과 튜닝 데이터로 세기를 정하고, 화소마다의 렌즈 음영 이득이 그 자리의 세기를 올린다 |
| `0017` ipa: softisp: af: Climb the contrast from the current position | 자동초점이 전 구간을 훑지 않고 지금 렌즈 위치에서 오른다: 후면 카메라에서 2.3 s 대신 약 0.7 s, 렌즈 이동도 짧다. 노출이 자리 잡은 뒤 시작하고 8 % 안의 대비 변화는 잡음으로 본다 |
| `0018` ipa: softisp: awb: Account for the lens shading gains | 화이트밸런스가 색 평균에 렌즈 음영 표의 채널별 평균 이득을 곱한다. 이 이득은 채널마다 다르다 |
| `0019` ipa: softisp: Allow exposures longer than the default frame | Agc 튜닝 데이터에 `maxFrameDuration`이 있으면 기본 프레임(두 센서 모두 33 ms)보다 긴 노출에 맞춰 수직 블랭킹을 늘린다 |
| `0020` ipa: softisp: agc: Apply the digital gain | 노출 제어가 센서의 아날로그 이득을 넘어 요구하는 이득을 색 이득과 함께 건다 |
| `0021` ipa: softisp: Calibrate ov5693 and ov13858 for the Surface Pro 9 | 윈도우 드라이버의 모듈 보정에서 가져온 색 이득, 렌즈 음영 표, 색 보정 행렬과 잡음 제거, 플레어, 대비, 가장 높은 이득 전에 50 ms(20 fps)까지 노출 |
| `0022` libcamera: software_isp: Filter the chroma on a mipmap level | 색 보정 뒤에 남는 색차 잡음은 몇 화소에서 16화소 너비의 얼룩이다. 잡음 제거 입력의 밉맵 2단계에서 출력 화소의 휘도를 길잡이로 색차를 거른다. 후면 카메라의 거친 색차 잡음이 0.05에서 윈도우 출력과 같은 0.004로 |
| `0023` ipa: softisp: Correct the statistics for the flare and the lens shading | 노출과 화이트 밸런스 통계에서 셰이더가 빼는 플레어를 빼고, 렌즈 음영 보정은 게인의 조화 평균으로 센다 |
| `0024` libcamera: software_isp: Add a temporal noise filter | 출력 화소마다 이전 출력과의 차이가 잡음 이하인 곳에서 둘을 평균한다. 움직이는 부분은 새 프레임을 둔다. 튜닝이 `temporal`을 정하지 않으면 꺼져 있다 |
| `0025` ipa: softisp: Turn on the temporal noise filter for the Surface Pro 9 | 새 프레임 가중치 0.35: 정지 장면의 프레임 사이 잡음이 약 35% 낮다 |
| `0026` libcamera: shaders: Remove isolated pixels in the denoise pass | 화소의 휘도를 이웃 8개의 범위 안에, 샤프닝 오버슈트를 그 범위의 30% 안에 둔다. 결함 화소와 샤프닝된 잡음이 만드는 점이 없다 |
| `0027` pipeline: simple: Capture the full sensor resolution for the GPU ISP | GPU 소프트웨어 ISP에서는 가장 큰 센서 모드를 쓰므로, 후면 카메라의 1920x1080이 화소를 건너뛰는 모드 대신 전체 해상도에서 나온다. 같은 프레임 속도에서 세부가 약 1.6배 |
| `0028` ipa: awb: Take the first white balance result of a session at once | 첫 결과는 그대로 적용하고 다음 결과부터 평균한다. 전에는 5000 K의 시작값에서 네 프레임마다 차이의 5분의 1씩 움직였다. 검을 수 있는 첫 프레임은 뺀다 |
| `0029` ipa: softisp: Compute parameters before the first frame | 카메라를 연 뒤의 첫 프레임에도 블랙 레벨, 화이트 밸런스, 색 보정, 렌즈 음영 보정, 잡음 제거가 들어간다 |
| `0030` ipa: softisp: lsc: Load the table again in each session | 이전 세션이 끝난 색온도와 100 K 안에서 시작한 세션은 이전 렌즈 음영 표를 그대로 쓰고, 노출과 화이트 밸런스를 표가 없는 것처럼 조절했다 |
| `0031` libcamera: software_isp: Gather focus statistics of every frame on request | 자동 초점이 스캔하는 동안 네 프레임마다가 아니라 모든 프레임의 대비를 받을 수 있다 |
| `0032` ipa: softisp: Order the autofocus after Agc for the Surface Pro 9 | 후면 카메라 튜닝 파일에서 `0033`에 필요한 순서와 세밀한 초점 단계 |
| `0033` ipa: softisp: af: Check the result and allow a lens that moves each frame | 자동 초점이 마지막 위치의 대비를 피크와 비교해 낮으면 한 번 더 스캔하고, 노출이 노출 제어가 요구하는 값에 이를 때까지 기다리며, 이전 세션이 초점을 맞춘 위치에서 시작한다. 튜닝 데이터에 `lensDelay`가 있으면 위치마다 네 프레임을 기다리지 않고 프레임마다 렌즈를 움직인다. 여기서는 꺼져 있다: 이 렌즈의 지연을 측정하지 않았다 |

**패치 0028–0033은 Surface Pro 9에서 시험하지 않았다.** 다른 태블릿의 카메라 작업([tb323fu-linux](https://github.com/joonhoekim/tb323fu-linux))과 코드 검토에서 나온 것이다. 지금까지 확인한 것: 전체 시리즈가 0.8.0에 적용되고 빌드되며, 화이트 밸런스, 렌즈 음영, 자동 초점 코드를 모의 통계로 돌려 보았다. 아래와 camera.md의 측정은 이 패치들 없이 한 것이다.

기기에서: 0027까지의 패치로 줄이 사라지고 노출이 몇 프레임 안에 자리를 잡는다(`cam`과 PipeWire를 통해 측정, 카메라 애플리케이션에서 관찰). 자동 초점은 렌즈를 훑고 상태를 보고한다(측정). 이것으로 후면 카메라가 초점을 맞춘다(관찰). 렌즈 범위의 디옵터 눈금은 측정하지 않았다. 색은 보정되지 않았다(grey-world 화이트 밸런스, 색 보정 행렬 없음).
상태는 [docs/hardware-status.md](../../docs/hardware-status.ko.md)에, CAM-2, CAM-4, CAM-7 행은 [docs/test-results.md](../../docs/test-results.ko.md)에 있다. 측정에 쓴 캡처 도구는 [`tools/linux/`](../../tools/README.ko.md)의 `cam-raw.sh`, `cam-raw-stats.py`, `cam-ctrl-delay.c`, `cam-focus-sweep.c`, `cam-af-check.sh`다.
