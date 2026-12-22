<!-- source-blob: 54ada0fac68f -->
# 변경 기록

이 프로젝트의 주목할 만한 변경을 모두 여기 기록한다. 형식은
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/)를 따르고, 프로젝트는
[Semantic Versioning](https://semver.org/spec/v2.0.0.html)을 쓴다: 저장소 전체에 버전 하나를 두고
`vX.Y.Z`로 태그를 단다([docs/releasing.md](docs/releasing.ko.md)). 커널과 libcamera는 업스트림 버전을 그대로 쓴다; 릴리스가
고치는 것은 그 위에 얹는 패치의 집합이다.

## [Unreleased]

### 수정

- 데스크톱이 절전 직전에 가속도계 사용을 중단하면 복귀 후 자동 회전이 멈출 수 있었다.
  커널 패치 0038이 복귀할 때 가속도계를 다시 켠다. 이 패치는 전체 커널에 적용하며
  `sp9-dkms`에는 포함하지 않는다.

## [0.2.2] - 2026-12-20

`0.2.1`의 디지타이저 수정도 배포한다. 오래된 힘 확인 횟수를 만료시키고 호버를 필기와 분리해 평활한다
([상세](https://joonhoekim.github.io/surface-pro-9-linux/ko/docs/digitizerd/#15-호버-잡음과-오래된-힘-확인-횟수)). `0.2.1` 태그에서는 패키지가 게시되지 않았다.

### 추가

- linux-surface 7.3.9의 검토한 DKMS 입력(Debian과 Arch, 리비전 1–3). Ubuntu 24.04·26.04, Debian 13, Arch에서
  CI 컨테이너 빌드·설치 검사를 통과했다. 이 커널들의 기기 동작은 시험하지 않았다.

### 수정

- 릴리스 DKMS 검사는 고정된 검토 대상만 사용한다. 일일·명시적 수동 실행은 새 업스트림 커널을 계속 추적하고,
  검토하지 않은 변경에서 실패한다. 거부된 후보가 다른 후보의 시험을 막지 않으며, 태그 릴리스의 별도 중복 DKMS 실행을 없앴다.
- DKMS rebase가 새 커널의 카메라 설정, registry 그룹, Bluetooth 잠금을 보존한다. 커널별 모듈 목록을 써서
  충전기 수정 둘이 업스트림에 있으면 기본 모듈을 쓰고, 같은 패키지가 이전 커널용 대체 모듈만 빌드하게 한다.
  소스 검토, 정확한 릴리스 매칭, 빌드·설치 검사는 유지한다.


## [0.2.1] - 2026-12-20

### 수정

- `sp9-digitizerd`: 오래된 힘 확인 횟수를 만료시켜 떨어진 신호가 눌림으로 누적되거나 해제 뒤 접촉을 다시 켜지 않게 했다.
  호버와 손가락 터치 재생에서 가짜 접촉 표본은 1238개에서 3개로 줄었다. 원시 신호의 잔여 오류는 남는다
  ([디지타이저 데몬](docs/digitizerd.ko.md#호버-잡음과-오래된-힘-확인-횟수)).
- `sp9-digitizerd`: 적응형 필터와 정지 고정으로 호버를 따로 평활하고 호버 잡음을 외삽하지 않는다. 접촉 중에는 호버 필터를
  우회하고 잉크 예측은 그대로다. 고정 호버 재생의 표본 간 이동 95백분위가 0.482 mm에서 0.020 mm로 줄었다.
  실제 포인팅 감각은 아직 확인하지 않았다.

## [0.2.0] - 2026-12-16

### 추가

- **linux-surface 7.3.5와 7.3.6용 DKMS**(`debian-7.3.5-1`, `debian-7.3.6-1`, `arch-7.3.5-1`,
  `arch-7.3.6-1`; 컨테이너에서만 시험). 이 릴리스들은 어댑터 정격을 스스로 읽으므로
  (`dptf/adapter_rating_mw`), 그곳에서 `sp9-dkms`는 패치 0010을 빼고, 패치 0012는 그 릴리스들의 레지스트리에 맞게
  리베이스한 형태로 적용한다. 생성기에 `ALT_PATCHES`, `SUPERSEDED`와 `LS_PATCHES`의 대안이 생겼다. 도우미는 어느 쪽 어댑터
  정격 파일이든 읽는다.

- **IR 카메라**(ST VD55G0), 이 저장소의 커널에서만(NixOS 모듈이나 소스 빌드; `sp9-dkms`에는 없음): 커널 패치
  0027(ipu-bridge 항목), 0028(linux-surface/kernel#164에서 손본 ST의 드라이버에 Surface Pro 9용 변경을 더한 것),
  0029(센서 GPIO 1의 IR 조명, 10비트 출력), 그리고 `sp9.config`의 `CONFIG_VIDEO_VD55G0=m`. libcamera를 통해 10비트 흑백
  프레임을 내고 조명이 어두운 방을 밝힌다; 얼굴 로그인은 제공하지 않는다. 시험 CAM-8.
- 커널 패치 0030: 이 기기에서 IPU6가 packed와 8비트 형식을 온전히 캡처한다(두 카메라 포트 모두에서 잘렸었다); 0031은
  IR 카메라의 8비트 출력을 다시 제공한다.
- 커널 패치 0032: `intel_pmc_core`의 `substate_requirements` debugfs 파일이 Alder Lake-L에서 값을 읽어 준다(비어 있었다).
  `sp9-dkms`에는 없다.
- 커널 패치 0033(`sp9-dkms`에도 있음): ithc가 RX 인터럽트를 하나 놓쳐도 터치와 펜이 영영 멈추지 않는다. 드라이버는
  인터럽트 뒤에도 남아 있는 데이터를 처리하고, 인터럽트 없이도 500 ms마다 남은 데이터를 확인한다. 새 도구:
  `tools/linux/digitizer-snapshot.sh`(터치와 펜 입력이 어디서 멈추는지), `tools/linux/ithc-rearm.sh`(0033이 없는 커널에서
  입력을 되살린다), `tools/linux/ithc-miss-test.sh`(THC가 일부러 인터럽트를 놓치게 한다).
- `tools/linux/kmod-dev.sh prepare`가 MODVERSIONS와 RANDSTRUCT가 꺼져 있으면 `/proc/config.gz`를 써서 커널의 `dev` 출력
  없이도 동작한다.
- 대기 전력 조사([docs/research/control/standby.md](docs/research/control/standby.ko.md) 12절): S0i3.0 진입을 막는 것
  (MainPLL과 Fast XTAL이 켜진 채로 남는다)과 배제한 원인 17가지.
- 스피커 볼륨 조사([audio.md](docs/research/gaps/audio.ko.md) G9): 백분율마다 읽고 음향으로 녹음한 윈도우 슬라이더 눈금, 그리고
  새 눈금의 리눅스 측정. 새 도구: `tools/windows/volume-curve.ps1`, `tools/windows/volume-acoustic.py`,
  `tools/linux/volume-curve.py`. 시험 AUD-7.
- 카메라 조사([camera.md](docs/research/gaps/camera.ko.md) 6.5, 6.6): 윈도우의 후면 자동 초점과 윈도우가 장면에 맞춰 고르는
  노출, ISO, 화이트 밸런스; 리눅스의 같은 장면(후면 밝기가 절반, 잡음이 훨씬 많음, 렌즈 음영 보정 없음); 두 카메라의 영상
  방향; VCM 타이밍에 따른 렌즈 소음; 그리고 윈도우 튜닝 파일의 색 보정과 렌즈 음영 데이터.
  새 도구: `tools/windows/camera-trace.ps1`, `tools/linux/cam-ref.sh`, `cam-ref-compare.py`, `aiqb-dump.py`,
  `aiqb-tuning.py`, `vcm-noise.py`.
- 커널 패치 0034(ov5693 좌우 flip 극성, linux-media 리스트에서 가져옴), 0035(렌즈 울림을 막는 dw9800k VCM 타이밍),
  0036(카메라가 켜지고 꺼질 때 렌즈를 더 천천히 움직임), 0037(카메라가 켜질 때 렌즈가 지금 있는 자리에서 움직임).
  `sp9-dkms`에는 아직 없다.
- libcamera 패치 0011–0021: 최대 8배의 렌즈 음영 게인, 렌즈 음영 표를 반영하는 노출과 화이트 밸런스, 플레어 빼기,
  감마 뒤의 대비, 잡음 제거와 샤프닝, 오르막 탐색 자동 초점, 디지털 게인을 쓰는 최대 50 ms 노출, 그리고 윈도우
  드라이버의 모듈 보정값을 넣은 튜닝 파일([camera.md](docs/research/gaps/camera.ko.md) 6.7).
- libcamera 패치 0022–0027: 밉맵 단계에서 거르는 색차 잡음, 노출과 화이트 밸런스 통계에서 빼는 플레어와 렌즈 음영,
  시간 잡음 필터, 결함 화소와 샤프닝이 만드는 점 제거, 그리고 GPU 소프트웨어 ISP의 센서 전체 해상도
  ([camera.md](docs/research/gaps/camera.ko.md) 6.8).
- libcamera 패치 0028–0033, Surface Pro 9에서는 아직 시험하지 않음: 첫 화이트 밸런스 결과를 바로 적용하고, 첫 프레임도
  파라미터를 갖춰 처리하고, 렌즈 음영 표를 세션마다 다시 불러오고, 자동 초점이 결과를 확인하고 노출을 기다리며 이전
  세션이 초점을 맞춘 위치에서 시작한다([userspace/libcamera](userspace/libcamera/README.ko.md)).

### 변경

- 스피커 필터 싱크가 PipeWire의 세제곱 눈금 대신 윈도우 볼륨 눈금(이득 = slider^1.7)을 적용하므로, 슬라이더의 아래쪽 절반이
  더 이상 거의 무음이 아니다. 디지털 경로에서, 그리고 내장 마이크로 1 kHz에서 측정했다; 슬라이더의 낮은 쪽은 아직 귀로 들어 확인하지 않았다. 저장된
  볼륨은 같은 백분율로 읽히므로 처음에는 더 크다(50 %에서 +7.8 dB).

### 수정

- `sp9-digitizerd`: 짧은 스와이프가 중간에 잘리거나 탭으로 처리되지 않고 손가락이 움직인 만큼 스크롤한다. 이미 닿은 접촉은 활성
  문턱 아래에서도 따라가고(`touch.contacts.hold_threshold`), 각도가 튀어도 위치를 붙잡지 않는다.

## [0.1.0] - 2026-11-21

첫 릴리스. 하드웨어 상태는 [README.md](README.ko.md)와
[docs/hardware-status.md](docs/hardware-status.ko.md)에 있다; 기기에서 측정하거나 관찰한 경우에만 부품을 동작한다고
적었다. README 표의 부품 20개 가운데 16개가 동작하고, 3개는 단서를 달고 동작하며(최대 볼륨의 스피커, 지속 부하에서의 발열,
대기), IR 카메라는 동작하지 않는다.

### 추가

#### 커널과 드라이버

- **커널**: stable v7.3.4 + linux-surface의 7.3 시리즈 + [`kernel/patches`](kernel/README.ko.md)의 패치 26개
  (업스트림 백포트 6개, 검토 중인 linux-surface 풀 리퀘스트에서 온 것 4개, 로컬 16개), 그리고 설정 조각과
  [PROVENANCE.md](kernel/PROVENANCE.ko.md). 카메라(IPU6 브리지, OV5693, OV13858, DW9719 초점 모터, INT3472 클록), Surface UCSI
  HID 전송을 통한 USB-C, 충전기의 어댑터 정격, SAM RTC 노드와 팬 하한, Type Cover의 Fn usage, 마이크 음소거 키와 키보드
  백라이트, 터치 컨트롤러의 피처 응답, 이 패널의 PSR2 끄기, 그리고 펜의 LE legacy OOB 페어링(상대가 OOB 플래그로 답하지 않으면
  Just Works로 물러서지 않고 거절한다)과 재연결을 다룬다.
- **DKMS 패키지** `sp9-dkms`와 `sp9-dkms-bluetooth`: linux-surface의 패키지 커널용으로 패치한 모듈을 빌드한다
  ([dkms/README.md](dkms/README.ko.md)).

#### 사용자 공간

- **기기 도우미** `sp9-helperd`와 `sp9-ctl`, 설정 앱 `sp9-settings`: 프로필별 전력 한도, 팬, 배터리, 키보드 백라이트,
  PSR 정책, 터치와 펜 설정, 펜 햅틱, 펜의 커버 결합, 진단([docs/helper.md](docs/helper.ko.md)). `--version`은 프로젝트 버전을
  알리며, 개발 빌드에서는 `git describe` 접미사가 붙는다.
- **sp9-digitizerd**: iptsd에서 파생한 이 디지타이저용 터치·펜 데몬으로, 절전을 거쳐도 입력 장치를 유지한다
  ([docs/digitizerd.md](docs/digitizerd.ko.md)).
- **iptsd 패치** 0001–0017: Slim Pen 2의 위치, 기울기, 접촉, 압력, 필터링
  ([userspace/iptsd](userspace/iptsd/README.ko.md)).
- **libcamera 패치** 0001–0010(libcamera 0.8.0용): 이 기기에서 프레임, 보라색 줄 없음, 자리 잡는 노출, 후면 자동 초점
  ([userspace/libcamera](userspace/libcamera/README.ko.md)).
- **플랫폼 파일**: iptsd 프리셋, libinput quirk, 센서 udev 규칙, initramfs 모듈 목록, 커널 명령줄, i915 debugfs를 통한
  PSR1(커널을 tainted시키는 매개변수 없이), 스피커 필터 체인과 마이크 설정, 선택형 코덱 핀 패치
  ([userspace/platform](userspace/platform/README.ko.md)).
- **펜 도구** `pen-haptic`, `surface-pen-connect`, `surface-pen-feedback`([userspace/pen](userspace/pen/README.ko.md)).

#### 배포판

- **NixOS**: 모듈 `nixosModules.default`(`hardware.surface-pro-9.*`)와 flake 패키지 `kernel`,
  `surface-pen-tools`, `sp9-helper`, `sp9-digitizerd`, `libcamera`, `pipewire`, `wireplumber`
  ([docs/nixos.md](docs/nixos.ko.md)).
- **Debian, Ubuntu, Arch 패키지**(`sp9`와 그 구성 요소, `sp9-cmdline`, `sp9-libcamera`, 키링): 릴리스마다 서명된 apt와
  pacman 저장소로 공개한다([packaging/README.md](packaging/README.ko.md)).

#### 문서

- 설치 페이지: [docs/install.md](docs/install.ko.md)(설치가 무엇으로 이루어지는지, 지원 표, 설치 뒤 확인), 공통 준비
  ([docs/install-prepare.md](docs/install-prepare.ko.md)), 그리고 [Debian과 Ubuntu](docs/install-debian-ubuntu.ko.md),
  [Arch Linux](docs/install-arch.ko.md), [NixOS](docs/install-nixos.ko.md), [소스에서 설치](docs/install-from-source.ko.md)
  각각의 페이지.
- 시험 계획과 결과, 윈도우에서 기기가 어떻게 동작하고 리눅스가 어디서 다른지에 관한 조사 기록, 그리고
  [`tools/`](tools/README.ko.md)의 측정 도구. 웹사이트는 문서를 각주를 옆 패널에 띄워 보여 준다.

### 알려진 문제

- 지원 배포판: NixOS, Ubuntu 26.04, Debian 13; Arch는 기기에서 동작하며 가능한 범위에서 지원한다. Debian testing과
  Ubuntu 26.10은 컨테이너에서만 빌드하고 설치 시험했다.
- `sp9-dkms`가 목록에 두지 않은 linux-surface 커널 릴리스는 기본 모듈로 돈다; 목록에 오를 때까지 커널을 붙잡아 둔다
  ([docs/install.md](docs/install.ko.md#커널-업데이트)).
- 패키지 경로는 기기에서 Ubuntu 26.04, Debian 13(`sp9-libcamera`와 trixie-backports의 PipeWire 1.6), Arch(mkinitcpio
  통합 커널 이미지, systemd-boot)에서 각각 한 번씩, 모두 Secure Boot를 끈 채 실행했다
  ([docs/test-results.md](docs/test-results.ko.md#ubuntu-2604-패키지-경로)). DKMS 키를 등록한 Secure Boot, 서명된
  저장소에서 설치, 소스 경로는 기기에서 시험하지 않았다.
- Ubuntu 24.04는 지원 대상이 아니다: 카메라 없이 동작하고(그 배포판용 `sp9-libcamera`가 없다; 그 배포판의 libcamera 0.2는
  카메라를 찾지 못한다), WirePlumber 0.4가 스피커와 마이크 규칙을 무시하므로 스피커 보호 필터가 기본 싱크가 아니다
  ([그 표](docs/test-results.ko.md#ubuntu-2404-패키지-경로)).
- Debian과 Ubuntu: dkms는 배포판 커널의 헤더를 권장하는데 `linux-headers-surface`는 이를 제공하지 않으므로, recommends를
  켠 apt는 아무도 쓰지 않는 헤더를 설치한다. [docs/install-debian-ubuntu.md](docs/install-debian-ubuntu.ko.md)의 1절에
  이를 피하거나 지우는 방법이 있다.
- 펜은 호스트 주소마다 본드 하나를 유지하고, 기기의 모든 시스템은 블루투스 컨트롤러를 공유한다: 설치된 다른 시스템
  (윈도우나 다른 리눅스)에서 펜을 결합하면 이 시스템의 본드가 깨지며, 도우미는 이를 감지하지 못한다. 펜을 커버에 넣고
  `sp9-ctl pen couple --force`를 실행한다([docs/helper.md](docs/helper.ko.md), 펜에 관한 절).
- 펜의 사설 주소를 거쳐 올라오는 결합 링크에 대한 도우미의 가드는 가짜로만 시험했다
  ([docs/research/gaps/pen-vendor-exchange.md](docs/research/gaps/pen-vendor-exchange.ko.md) 2.5절).
  OOB 플래그 없는 페어링을 패치 0023이 거절하는 것은 기기에서 확인했다.
- 대부분의 로컬 커널 패치는 [PROVENANCE.md](kernel/PROVENANCE.ko.md)에서 미확인으로 표시되어 있다; IR 카메라에는 드라이버가
  없다; 사람이나 두 번째 기기가 필요한 시험은 남아 있다([docs/test-results.md](docs/test-results.ko.md)).

[Unreleased]: https://github.com/joonhoekim/surface-pro-9-linux/compare/v0.2.2...HEAD
[0.2.2]: https://github.com/joonhoekim/surface-pro-9-linux/compare/v0.2.1...v0.2.2
[0.2.1]: https://github.com/joonhoekim/surface-pro-9-linux/compare/v0.2.0...v0.2.1
[0.2.0]: https://github.com/joonhoekim/surface-pro-9-linux/compare/v0.1.0...v0.2.0
[0.1.0]: https://github.com/joonhoekim/surface-pro-9-linux/releases/tag/v0.1.0
