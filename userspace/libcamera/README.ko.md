<!-- source-blob: d9f129ac321f -->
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

기기에서: 이 패치들로 줄이 사라지고 노출이 몇 프레임 안에 자리를 잡는다(`cam`과 PipeWire를 통해 측정, 카메라 애플리케이션에서 관찰). 자동 초점은 렌즈를 훑고 상태를 보고한다(측정). 이것으로 후면 카메라가 초점을 맞춘다(관찰). 렌즈 범위의 디옵터 눈금은 측정하지 않았다. 색은 보정되지 않았다(grey-world 화이트 밸런스, 색 보정 행렬 없음).
상태는 [docs/hardware-status.md](../../docs/hardware-status.ko.md)에, CAM-2, CAM-4, CAM-7 행은 [docs/test-results.md](../../docs/test-results.ko.md)에 있다. 측정에 쓴 캡처 도구는 [`tools/linux/`](../../tools/README.ko.md)의 `cam-raw.sh`, `cam-raw-stats.py`, `cam-ctrl-delay.c`, `cam-focus-sweep.c`, `cam-af-check.sh`다.
