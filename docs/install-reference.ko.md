<!-- source-blob: 535aa3a35615 -->
# 설치 참고 자료

처음 설치한다면 [배포판별 안내](install.ko.md#단계)를 따른다.

- **설치 전** — [구성 요소 비교](#설치를-이루는-것) · [패키지 목록](#패키지)
- **설치 후** — [커널 업데이트](#커널-업데이트) · [기능별 제약](#먼저-마주칠-알려진-한계) · [시험 범위](#확인한-것)

## 설치를 이루는 것

설치 방법에 따라 각 구성 요소를 어디서 가져오는지 비교한다.

| 구성 요소 | NixOS | Debian, Ubuntu, Arch(패키지) | 소스에서 |
|---|---|---|---|
| **커널** | 이 저장소의 커널: v7.3.4 + linux-surface의 7.3 시리즈 + [kernel/](../kernel/README.ko.md)의 패치, 기기에서 빌드 | linux-surface의 커널, linux-surface 저장소에서[^ls-kernel] | 이 저장소의 커널, `tools/linux/build-kernel.sh`로 빌드 |
| **모듈로 만든 커널 패치**(DKMS 오버레이) | 필요 없음: 패치가 커널에 들어 있다 | `sp9-dkms`와 `sp9-dkms-bluetooth`, 설치된 linux-surface 커널마다 DKMS가 빌드([dkms/README.md](../dkms/README.ko.md)) | 필요 없음 |
| **플랫폼 파일**([userspace/platform](../userspace/platform/README.ko.md)) | 모듈 옵션 | `sp9-platform` | `userspace/platform/install.sh` |
| **터치·펜 데몬** | `touch.daemon`: `sp9-digitizerd` 또는 이 저장소의 펜 패치를 얹은 iptsd | iptsd를 대체하는 `sp9-digitizerd` | `helper/install.sh`, 또는 패치를 얹어 빌드한 iptsd |
| **기기 도우미**와 설정 앱([helper.md](helper.ko.md)) | `helper.enable` | `sp9-helper`, `sp9-settings` | `helper/install.sh` |
| **카메라 스택**: [이 저장소의 패치](../userspace/libcamera/README.ko.md)를 얹은 libcamera 0.8.0 | `camera.libcamera`, 기본으로 켜짐 | `sp9-libcamera`, 실험적이고 직접 골라 설치 | 직접 빌드 |
| **펌웨어** | `hardware.enableRedistributableFirmware`, 모듈이 설정 | Ubuntu `linux-firmware`; Debian `non-free-firmware`; Arch `linux-firmware-intel` | 배포판의 패키지 |
| **커널 명령줄** | 이 커널에서는 필요한 것 없음[^cmdline] | `sp9-cmdline`: Debian과 Ubuntu에서는 GRUB, Arch에서는 unified kernel image | 이 커널에서는 필요 없음 |
| **업데이트** | `nix flake update` 후 다시 빌드 | apt 또는 pacman, 배포판의 업데이트와 함께 | 직접 |

[^ls-kernel]: [kernel/](../kernel/README.ko.md)의 패치가 없다. DKMS 오버레이가 그중 모듈로 빌드할 수 있는 것을
    가져온다(IR 카메라의 패치는 아님). 각 패치가 무엇을 바꾸는지는 [kernel/PROVENANCE.md](../kernel/PROVENANCE.ko.md)에 있다.

[^cmdline]: 이 저장소의 커널에서는 `pci=hpiosize=0`과 `i915.enable_psr=1`이 필요 없다고 측정했다.
    배포판 커널이나 linux-surface 커널은 `pci=hpiosize=0`이 필요하다. PSR1은 debugfs에 쓸 수 있는 곳에서는
    매개변수 대신 플랫폼 파일의 debugfs 쓰기로 얻는다.

이 프로젝트의 어떤 것도 스스로 무언가를 내려받거나 설치하지 않는다. 그 일은 패키지 관리자(또는 Nix)가 한다.

### 패키지

| 패키지 | 무엇인가 | `sp9`가 끌어오는가 |
|---|---|---|
| `sp9-platform` | [userspace/platform](../userspace/platform/README.ko.md)의 파일[^platform-files] | 예 |
| `sp9-helper` | 기기 도우미 `sp9-helperd`와 `sp9-ctl`([helper.md](helper.ko.md)). 이 모델에서만 시작한다 | 예 |
| `sp9-digitizerd` | 터치·펜 데몬([digitizerd.md](digitizerd.ko.md)). iptsd를 대체한다: 이것을 설치하면 iptsd가 제거된다 | 예 |
| `sp9-settings` | 설정 앱 | 권장 |
| `sp9-dkms` | linux-surface 커널용 모듈로 만든 커널 패치([Debian, Ubuntu](install-debian-ubuntu.ko.md#4-커널-모듈sp9-dkms과-secure-boot), [Arch](install-arch.ko.md#4-커널-모듈sp9-dkms과-secure-boot)) | 권장 |
| `sp9-dkms-bluetooth` | 커버 결합 패치를 얹은 Bluetooth 코어. `sp9-ctl pen couple`에 필요하다 | 아니요 |
| `sp9-cmdline` | 커널 명령줄의 `pci=hpiosize=0`[^sp9-cmdline] | 권장 |
| `sp9-libcamera` | 카메라용 패치한 libcamera, 실험적 | 아니요 |

"권장"은 apt의 recommends다: recommends를 끄지 않았다면 `sp9`와 함께 설치된다. Arch에서는 이것들이 선택적 의존성이고,
pacman은 이를 스스로 설치하지 않는다. 이름을 적어 설치한다([install-arch.md](install-arch.ko.md#3-패키지-설치)).
이렇게 나눈 이유는 [packaging/README.md](../packaging/README.ko.md)에 있다.

[^platform-files]: iptsd 프리셋과 펜 quirk, 가속도계 규칙(`iio-sensor-proxy`와 함께), debugfs를 통한 PSR1,
    initramfs의 `pinctrl_tigerlake`, 스피커 보호, 마이크 이득, 반향 제거 마이크.

[^sp9-cmdline]: Debian과 Ubuntu에서는 GRUB으로(`/etc/default/grub.d`, 그다음 `update-grub`), Arch에서는
    `/etc/cmdline.d`로, unified kernel image에서만 적용된다([install-arch.md](install-arch.ko.md#커널-명령줄sp9-cmdline)).
    다른 부트 로더는 직접 한다([userspace/platform/README.md](../userspace/platform/README.ko.md)).

## 커널 업데이트

- **NixOS.** flake가 커널(linux-surface의 시리즈와 이 저장소의 패치를 얹은 v7.3.4)을 고정한다. nixpkgs를
  업데이트해도 커널은 바뀌지 않는다. 새 커널은 이 flake의 업데이트로 들어온다.
- **Debian, Ubuntu, Arch.** 각 `sp9-dkms` 릴리스는 자기가 나열한 linux-surface 커널 릴리스를 지원한다
  (`/usr/src/sp9-*/kernels`). 그 밖의 릴리스에서는 DKMS가 커널 업데이트를 실패시키지 않고 빌드를 건너뛰고
  (생성된 `dkms.conf`의 `BUILD_EXCLUSIVE_KERNEL`, [dkms/README.md](../dkms/README.ko.md#소스를-만드는-방법);
  컨테이너에서 관찰), `sp9-ctl packages`는 "not covered"라고 하며, 커널은 linux-surface의 기본 모듈로 돈다.
  지원 범위 안에 머무르려면 `sp9-dkms` 업데이트가 새 릴리스를 나열할 때까지 linux-surface의 커널을 고정한다
  ([Debian과 Ubuntu](install-debian-ubuntu.ko.md#4-커널-모듈sp9-dkms과-secure-boot),
  [Arch](install-arch.ko.md#4-커널-모듈sp9-dkms과-secure-boot)).

지원 범위 밖의 커널에서는 다음 수정 사항이 적용되지 않을 것으로 예상한다.[^stock-modules]

- 카메라 수정: 패치 0006이 없으면 전면 카메라가 프레임을 내지 않을 것으로 예상되고, 0011이 없으면 후면 카메라에
  초점 모터가 없다.
- USB-C 포트와 충전기 정보.
- SAM RTC 노드와 팬 하한.
- Type Cover의 마이크 음소거 키와 백라이트 LED.
- 터치 컨트롤러의 feature-response 수정.
- 펜의 커버 결합(`sp9-dkms-bluetooth`).

[^stock-modules]: 패치에서 읽은 것이고([kernel/PROVENANCE.md](../kernel/PROVENANCE.ko.md)) 기기에서 돌려 보지는 않았다.
    패키지 경로는 지원 범위 안의 커널에서만 돌려 보았다. 터치와 펜은 어느 쪽이든 linux-surface 자체의
    `ithc`와 `sp9-digitizerd`가 구동하고, LED가 없으면 도우미가 hidraw로 키보드 백라이트를 설정한다. 둘 다
    추정이다. Secure Boot에서 지원 범위 밖의 커널은 DKMS 키가 필요 없다. 그 커널에는
    `sp9-dkms`의 어떤 것도 설치되지 않으므로 기본 모듈이 올라온다.

## 먼저 마주칠 알려진 한계

전체 목록은 [hardware-status.md](hardware-status.ko.md)다.

- **펜.** 그리기는 Bluetooth 없이 동작한다. Bluetooth 기능(꼬리 버튼, 배터리 잔량, 햅틱)은 펜을
  페어링해야 쓸 수 있다.[^pen-pairing] 도우미가 있으면 `sp9-ctl pen auto-couple on`이 윈도우에서처럼 펜을 커버의
  펜 슬롯에 넣을 때 본딩하고, 그렇게 본딩한 펜은 집어 들면 재연결된다.
  `sp9-ctl pen ink on`은 연속 파형을 포함한 필기 햅틱을 준다([helper.md](helper.ko.md#펜)).
  도우미가 없으면 연속 햅틱에는 `surface-pen-feedback`이 필요하고[^pen-feedback] 커버 결합은
  직접 해야 한다([research/gaps/pen-vendor-exchange.md](research/gaps/pen-vendor-exchange.ko.md)).
- **그리기 프로그램에서의 펜.** 쓰기, 측면 버튼, 지우개 끝이 동작한다. 지운 뒤 펜을 떼면
  프로그램이 지우개 커서를 계속 보여 줄 수 있다. 그 커서는 아무것도 하지 않는다.
- **카메라.** 둘 다 패치한 libcamera로 동작하고, 후면은 자동 초점도 된다. 전면 센서는 항상
  전체 해상도 모드로 약 28.6 fps로 돈다. 색은 보정되지 않았다(채도가 낮다). Ubuntu 24.04에는 동작하는
  카메라 스택이 없다.
- **IR 카메라.** 이 저장소의 커널(NixOS, 또는 소스에서 빌드)에서만 된다: IR 조명이 딸린 10비트 흑백
  카메라다. `sp9-dkms`에 없으므로 패키지 경로에서는 안 된다. 얼굴 인식 잠금 해제는 설정되어 있지 않다.
- **스피커.** 사용자가 움직이는 볼륨 조절은 "Speakers" 필터 싱크이고, 플랫폼 파일이 이것을
  기본으로 만든다. 그 뒤의 원시 싱크는 100 %로 유지된다. 그대로 둔다.
- **마이크.** PipeWire 기본값(+60 dB)은 클리핑되므로 플랫폼 파일이 첫 사용 이득을 +30 dB로 설정한다.[^mic-gain]
  통화용으로 별도의 소스 "Microphone (echo cancelled)"가 있고, 프로그램에서 직접 골라야 한다.
  반향은 없애지만, 스피커가 소리를 내는 동안에는 자기 목소리도 대부분 깎는다
  (관찰). 통화 품질은 미확인이다.
- **회전.** iio-sensor-proxy를 읽는 컴포지터에서 화면이 기기를 따라 돈다(관찰). 커버를 붙인 동안
  데스크톱이 방향을 유지하는지는 데스크톱의 몫이다.
  절전 뒤 회전이 멈추면 커널에 패치 0038이 있는지 확인한다.
  [전체 커널](../kernel/README.ko.md)에는 들어 있고 DKMS 패키지에는 없다.
- **터치.** `sp9-digitizerd`로 일상 사용에서 동작한다(관찰). 그 임계값으로 가벼운 탭과
  세 손가락 스와이프가 모두 잡히고, 펜이 호버하는 동안 손바닥은 무시되며, 복귀 후 터치가 돌아온다
  (측정). 터치는 기기를 절전에서 깨우지 않는다.
- **Type Cover.** 키, 터치패드, 기능 키 줄, 떼었다 다시 붙이기가 Ubuntu 26.04에서 한 번 동작했다
  (관찰). 떼기를 되풀이하는 시험은 기록 없음이다.
- **버튼, 외부 모니터.** Type Cover를 뗀 상태(태블릿 사용)에서 전원 버튼과 볼륨 버튼이 동작한다
  (관찰). 외부 모니터는 어느 USB-C 포트에서든 화면이 나온다(관찰). DP MST로 두 화면, 모니터를 통한
  오디오가 동작한다(측정 + 관찰). 외부 모니터를 꽂은 채 덮개를 닫으면
  절전하지 않는다: logind가 기기를 도킹 상태로 본다.
- **대기 전력.** 배터리에서 s2idle은 약 190 mW를 쓰는데, 윈도우 대기의 2–4배다(측정).
  차이가 어디로 가는지는 아직 모른다.
- **최대 절전.** zram 스왑만 있는 구성, 곧 여기서 시험한 레이아웃에서는 쓸 수 없다.
- **발열.** 지속 부하에서 표면이 윈도우에서보다 더 뜨거워지는데, 윈도우는 더 낮은 표면 온도에서
  전력 한도를 낮춘다.
- **펌웨어 업데이트**는 윈도우를 남겼다면 Windows Update로 들어온다. 펌웨어 업데이트가 Windows Boot Manager를 부팅 순서의
  맨 앞에 다시 둘 수 있다.[^boot-order] `efibootmgr -o`나 UEFI 부팅 구성으로 되돌린다.

[^pen-pairing]: 직접 할 때: 펜이 페어링 모드가 될 때까지 꼬리 버튼을 누르고 있다가
    `NoInputNoOutput` 에이전트로 페어링한다. 펜은 쓰지 않으면 약 80 s 뒤 연결을 끊고, 이렇게 페어링한 펜은
    재연결되지 않는다. 다시 페어링 모드로 만들어야 한다.

[^pen-feedback]: [userspace/pen](../userspace/pen/README.ko.md)에서 온다. NixOS에서는 옵션
    `hardware.surface-pro-9.pen.feedbackService`.

[^mic-gain]: 저장된 볼륨이 없는 계정에만 적용된다. 이미 100 %로 녹음한 계정에서는
    `wpctl set-volume @DEFAULT_AUDIO_SOURCE@ 32%`를 실행한다.

[^boot-order]: 시험 기기에서는 관찰하지 않았다.

## 확인한 것

- **컨테이너:** 모든 패키지가 배포판의 공식 컨테이너에서 빌드되고,[^containers] lintian 또는
  namcap을 통과하고, 설치되고, 파일이 점검되고, 하드웨어 없이 데몬이 돌고, 파일을 남기지 않고
  제거된다. 저장소는 서명되고 apt와 pacman이 다시 읽어 들인다. `sp9-dkms`는 linux-surface의 실제 커널과 헤더 패키지에 대해
  빌드·설치했고([dkms/README.md](../dkms/README.ko.md)), `sp9-libcamera`는 Ubuntu 24.04를 뺀 각 배포판의 PipeWire에 대해
  빌드·설치했다([packaging/libcamera/README.md](../packaging/libcamera/README.ko.md)).
- **기기:** NixOS는 [하드웨어별로 상세히 시험했다](hardware-status.ko.md). 다른 배포판은
  [지원 표](install.ko.md#지원)에서 “한 번”으로 표시한 릴리스만 기기에서 한 번씩 시험했다.
- **미확인:** 기기에서의 Ubuntu 26.10과 Debian testing. 패키지를 내는 어느 릴리스에서든, MokManager로 DKMS
  키를 등록한 Secure Boot, 서명된 저장소에서의 설치, 새 linux-surface 커널 릴리스로의 이동. 그 릴리스들에서
  파일이 NixOS에서처럼 동작한다는 것은 추정이다. 소스 경로는 한 번도 따라가 보지 않았고,
  그 커널 빌드 스크립트는 끝까지 돌려 보지 않았다.

[^containers]: Ubuntu 24.04, 26.04, 26.10, Debian 13, Debian testing, Arch. 점검은 유닛, 규칙,
    D-Bus, polkit, 데스크톱 파일, AppStream 파일을 다룬다. 도우미는 가짜 백엔드로 돌고, 터치 데몬은 자기
    장치를 기다린다.
