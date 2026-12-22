<!-- source-blob: d7863590036d -->
# NixOS 모듈 참조

처음 설치할 때는 [NixOS 설치 안내](install-nixos.ko.md)를 따른다. 이미 쓰는 호스트에 적용하려면 이 flake에서
`nixosModules.default`를 가져온다. 사용자, 데스크톱, 디스크, 부트 로더는 호스트 flake에서 설정한다.

- [모듈 옵션](#모듈-옵션) · [호스트 예시](#22-입력으로서의-이-저장소) · [Secure Boot](#3-secure-boot)
- [시험한 설정](#4-상태) · [모듈 개발](#51-모듈-개발-루프) · [남은 검사](#6-남은-검사)

## 1. 이 저장소의 flake

| 출력 | 내용 |
|---|---|
| `nixosModules.default` (= `nixosModules.surface-pro-9`) | [`nix/module.nix`](../nix/module.nix). 옵션은 `hardware.surface-pro-9.*`다 |
| `packages.x86_64-linux.kernel` | [`nix/kernel.nix`](../nix/kernel.nix): v7.3.4 + linux-surface `patches/7.3` + `kernel/patches` |
| `packages.x86_64-linux.surface-pen-tools` | [`nix/pen-tools.nix`](../nix/pen-tools.nix): `userspace/pen` 그대로. `pen-haptic`, `surface-pen-connect`, `surface-pen-feedback`과 그 유닛 |
| `packages.x86_64-linux.sp9-helper` | [`nix/helper.nix`](../nix/helper.nix): `helper/`의 `sp9-helperd`, `sp9-ctl`, 설정 앱 `sp9-settings`, 그리고 데몬에 필요한 파일과 스크립트[^helper-package] |
| `packages.x86_64-linux.sp9-digitizerd` | [`nix/digitizerd.nix`](../nix/digitizerd.nix): `helper/crates/sp9-digitizer`와 `sp9-digitizerd`의 터치·펜 데몬, 그 재생 도구 `sp9-digitizer-replay`, 유닛 `sp9-digitizerd.service`, D-Bus 정책([digitizerd.md](digitizerd.ko.md)) |
| `packages.x86_64-linux.libcamera`, `pipewire`, `wireplumber` | [`userspace/libcamera`](../userspace/libcamera/README.ko.md)의 패치를 넣은 libcamera 0.8.0과, 그것에 맞춰 빌드한 PipeWire와 WirePlumber.[^libcamera-packages] `camera.libcamera`가 설치하는 것 |
| `devShells.x86_64-linux.kernel-dev` | 커널 derivation의 빌드 입력(`inputsFrom`)에 `kmod-dev.sh`가 쓰는 도구를 더하고, `hardeningDisable = [ "all" ]`. 5.1 참고 |
| `checks.x86_64-linux` | `surface-pen-tools`, `sp9-helper`, `sp9-digitizerd`, 그리고 `module-eval`과 `module-eval-digitizerd`[^module-eval] |

[^helper-package]: 유닛, D-Bus·polkit 파일, 데몬이 부르는 스크립트 두 개
    (`post-install-check.sh`, `sdc-blob.py`).

[^libcamera-packages]: [`nix/libcamera.nix`](../nix/libcamera.nix)가 libcamera를 빌드한다.
    [`nix/pipewire-libcamera.nix`](../nix/pipewire-libcamera.nix)는 그 libcamera에 맞춰 빌드한 libcamera 플러그인을 가진
    PipeWire를 빌드하고, 그 PipeWire 위에 WirePlumber를 빌드한다.

[^module-eval]: 모듈과, 기본값이 꺼짐인 옵션들을 켠 최소 NixOS 시스템을 `touch.daemon`의 값마다 하나씩 만든다.
    시스템의 drvPath만 파일에 쓰므로 커널은 평가만 하고 빌드하지 않는다.

CI는 [`.github/workflows/nix.yml`](../.github/workflows/nix.yml)이다: `nix flake check --no-build`(개발 셸도
평가한다), `nix build .#surface-pen-tools`, `nix build .#sp9-helper`. `sp9-digitizerd`와 libcamera, PipeWire,
WirePlumber 패키지는 검사에서 평가만 하고 CI에서 빌드하지 않는다. 커널은 CI에서 빌드하지 않는다(호스트가 같은
derivation을 빌드한다).

입력은 `nixpkgs`(nixos-unstable)와 `linux-surface`(`flake = false`, URL에서 [kernel/README.md](../kernel/README.ko.md)에
적힌 커밋 `ea852b4e…`로 고정)뿐이다. `flake.lock`은 커밋되어 있다.
모듈은 사용하는 쪽의 `pkgs`로 빌드되므로, 이 저장소의 `nixpkgs`는 `packages` 출력에만 쓰인다.
사용하는 쪽은 `inputs.nixpkgs.follows`를 설정한다.

### 모듈 옵션

아래 옵션 이름 앞에는 모두 `hardware.surface-pro-9.`이 붙는다. 먼저 `hardware.surface-pro-9.enable = true;`로 모듈을 켠다.

#### 커널과 디스플레이

| 옵션 | 기본값 | 하는 일 | 원본 파일(복사하지 않고 참조) |
|---|---|---|---|
| `enable` | false | 아래 모든 것의 스위치. 켜면 `hardware.enableRedistributableFirmware`(mkDefault)를 설정하고 `pinctrl_tigerlake`를 initrd에 넣는다[^pinctrl-initrd] | `userspace/platform/initramfs/`의 의도 |
| `kernel.enable` | true | `boot.kernelPackages = mkOverride 90 (linuxPackagesFor kernel)`.[^kernel-priority] 끄면 호스트 자신의 `boot.kernelPackages`가 남는다 | `kernel/` |
| `kernel.ignoreConfigErrors` | false | 설정 조각의 옵션이 `.config`에 없거나 다른 값이면 빌드가 멈춘다. true는 그것을 경고로 바꾼다[^strict-config] | `kernel/config/sp9.config` |
| `kernel.ccacheDir` | null | 경로를 주면 커널을 ccache를 거쳐 컴파일하므로, 패치를 바꾼 뒤 재빌드할 때 바뀐 오브젝트만 컴파일한다.[^ccache-wrapper] 이 옵션으로 하는 첫 빌드에는 디렉터리를 손으로 만들어야 한다(2.2).[^ccache-directory] `kernel.enable`과 함께일 때만 효과가 있다 | 옵션 설명 |
| `kernelParams.enable` | true | 플랫폼 파일의 매개변수(`pci=hpiosize=0`)를 `boot.kernelParams`에 더하고, `kernelParams.psr`가 설정되면 `i915.enable_psr=1`도 더한다. 배포판 커널용이다. 이 저장소의 커널에서는 둘 다 필요 없다(측정)[^params-not-needed] | `cmdline/sp9-platform.cmdline` |
| `display.psr1` | `!kernel.enable` | 커널 매개변수 없이 debugfs로 내장 패널에서만 PSR1을 쓴다:[^psr1-debugfs] `i915.enable_psr=1`이 하는 일을 매개변수의 taint 없이 한다. 이 저장소의 커널에서는 필요 없다(패치 0014). 기기에서: 미확인 | `psr/`, `udev/rules.d/61-sp9-psr1.rules` |
| `kernelParams.psr` | false | 안전하지 않은 i915 옵션인 `i915.enable_psr=1`을 더하므로, 부팅할 때마다 커널이 tainted가 된다.[^psr-taint] 패치 0014가 PSR2를 끄는 이 저장소의 커널에서는 필요 없다(부팅 측정. 깜빡임을 느끼지 못함, 관찰).[^psr-boot] 배포판 커널에서는 `display.psr1`이 taint 없이 같은 일을 한다. 이 옵션은 debugfs에 쓸 수 없는 커널(lockdown)용이다 | 옵션 설명 |
| `kernelParams.hpiosize` | true | false는 `pci=hpiosize=0`만 뺀다. 7.3.4는 `PCHRESV`로 0x1800 범위를 예약하므로 이 커널에서는 이 매개변수가 필요 없다(false로 부팅 측정).[^hpiosize-boot] USB-C 연결 시의 GPE는 미확인(DSP-5) | 옵션 설명 |

#### 터치, 펜, 센서

| 옵션 | 기본값 | 하는 일 | 원본 파일(복사하지 않고 참조) |
|---|---|---|---|
| `touch.enable` | true | 디지타이저의 원시 데이터로 하는 터치와 펜(`touch.daemon`이 가리키는 데몬이 한다), 그리고 펜 끝 문턱값용 libinput quirk를 `/etc/libinput/local-overrides.quirks`로[^quirk] | `libinput/sp9-stylus.quirks` |
| `touch.daemon` | `"iptsd"` | `"iptsd"`: [`userspace/iptsd`](../userspace/iptsd/README.ko.md)로 패치한 `pkgs.iptsd`와 함께 `services.iptsd.enable`, 그리고 프리셋을 `/etc/iptsd.d/surface-pro-9.conf`로.[^iptsd-preset] `"digitizerd"`: 단일 서비스 `sp9-digitizerd.service`(`multi-user.target`), 그 D-Bus 정책, `uinput` 모듈. 이때 iptsd는 빌드도 설치도 하지 않는다.[^digitizerd-mode] 입력 장치 이름은 두 경우 모두 같다 | `iptsd/surface-pro-9.conf`; `helper/crates/sp9-digitizerd`, [데몬 설정](digitizerd.ko.md) |
| `digitizerd.package` | false | `touch.daemon = "iptsd"`일 때: `sp9-digitizerd` 패키지(데몬, 재생 도구, 유닛)를 iptsd 옆에 설치한다. 유닛을 시작하는 것은 없다 | [digitizerd.md](digitizerd.ko.md) |
| `sensors.enable` | true | `hardware.sensor.iio.enable`(mkDefault; iio-sensor-proxy)과, 가속도계의 변화 감도를 0으로 쓰는 udev 규칙(`services.udev.packages`). 규칙이 없으면 프록시는 이 센서 허브에서 0만 받는다.[^sensors-why] 기기에서: 부팅 뒤 감도가 0으로 읽히고(측정) 화면이 기기 방향을 따른다(관찰, SAM-7).[^sensors-device] `kernel.enable`에 포함된 패치 0038은 절전 뒤 센서 전원을 복구한다. | `udev/rules.d/61-sp9-sensors.rules` |
| `pen.enable` | false | PATH의 펜 도구(`pen-haptic`, `surface-pen-connect`, `surface-pen-feedback`) | `userspace/pen/` |
| `pen.connectService` | false | `systemd.packages`로 넣는 유닛(ExecStart만 store 경로로 바꾼다), `wantedBy = multi-user.target`, `hardware.bluetooth.enable`(mkDefault). `pen.enable`을 포함한다 | `userspace/pen/systemd/surface-pen-connect.service` |
| `pen.feedbackService` | false | `systemd.packages`로 넣는 유닛 `surface-pen-feedback`(ExecStart를 store 경로로 바꾼다), `wantedBy = multi-user.target`. 펜의 속도를 디지타이저에 되돌려 주는데, Slim Pen 2는 연속 햅틱 파형에 이것이 필요하다.[^feedback-unit] `helper.enable`과 함께면 유닛은 설치만 되고 부팅 때 시작하지 않으며, 경고가 출력된다.[^feedback-helper] `pen.enable`을 포함한다 | `userspace/pen/systemd/surface-pen-feedback.service` |

#### 오디오와 카메라

| 옵션 | 기본값 | 하는 일 | 원본 파일(복사하지 않고 참조) |
|---|---|---|---|
| `speakers.enable` | true | `services.pipewire.configPackages`, `services.pipewire.wireplumber.configPackages`.[^speakers-plumbing] 필터 싱크 "Speakers"와 `sp9_speaker_raw`가 나타난다. 사용자 유닛 `sp9-speaker-raw-volume`이 WirePlumber가 시작할 때마다 원시 싱크를 100 %로 둔다 | `pipewire/…/60-sp9-speakers.conf`, `wireplumber/…/60-sp9-speaker-raw.conf`, `pipewire/sp9-speaker-raw-volume` |
| `microphone.enable` | true | WirePlumber 규칙이 내장 마이크의 첫 사용 이득을 +30 dB로 설정한다(`Capture` +30 dB, `Mic Boost` 0 dB). WirePlumber 기본값 100 %는 +60 dB이고 클리핑된다(측정, AUD-3). 저장된 값이 없는 계정에만 적용된다 | `wireplumber/…/60-sp9-mic.conf` |
| `audio.codecPatch` | `"none"` | `"pins"`: 펌웨어(윈도우 드라이버의 핀 기본값)를 `hardware.firmware`에(압축하지 않고), modprobe 줄을 `boot.extraModprobeConfig`에 넣는다. 이 기기에서 `"pins"`는 아무것도 바꾸지 않는다[^pins-noop] | `optional/firmware/sp9-alc274-pins.fw`, `optional/modprobe.d/sp9-alc274-pins.conf` |
| `audio.legacy` | false | `snd_intel_dspcfg dsp_driver=1`. SOF로 올라오는 펌웨어에서만 의미가 있다. 이 기기는 기본이 legacy다([research/gaps/audio.md](research/gaps/audio.ko.md) 2.1절) | `optional/modprobe.d/sp9-audio-legacy.conf` |
| `audio.echoCancel` | true | PipeWire 반향 제거 소스 `sp9_echo_cancel`(내장 마이크에서 스피커가 재생하는 것을 뺀 것). 애플리케이션마다 고른다.[^echo-details] `speakers.enable`이 필요하다. 확인됨: 임시 인스턴스가 소스를 만들고, 유휴 시 모두 일시 중지된다. 통화 품질은 미확인(AUD-4) | `userspace/platform/pipewire/` |
| `camera.pipewire` | true | false는 WirePlumber의 libcamera 모니터를 끈다. 이것은 켜져 있으면 후면 센서에 전원이 계속 들어가게 한다. 대기 전력 측정용[^camera-pipewire] | 옵션 설명 |
| `camera.libcamera` | true | [`userspace/libcamera`](../userspace/libcamera/README.ko.md)의 패치를 넣은 libcamera 0.8.0에 맞춰 PipeWire와 WirePlumber를 빌드하고 세션에 쓴다.[^libcamera-session] 바뀌는 것: 보라색 줄 없음, 자리 잡는 노출, 후면 카메라 자동 초점, 스트리밍 중에만 전원이 들어가는 후면 렌즈([research/gaps/camera.md](research/gaps/camera.ko.md) 6절). 기기에서 쓰고 있다(카메라 애플리케이션에서 관찰, CAM-2). 후면 초점은 미확인 | `userspace/libcamera/` |
| `camera.mainsFrequency` | 60 | 조명의 상용 전원 주파수, 50 또는 60. `camera.libcamera`와 함께 쓰면 노출 시간이 깜빡임 주기(10 ms 또는 8.33 ms)의 배수에 한 번 닿은 뒤로는 그 배수에 머문다 | 옵션 설명 |

#### 도우미, 진단, 최대 절전

| 옵션 | 기본값 | 하는 일 | 원본 파일(복사하지 않고 참조) |
|---|---|---|---|
| `helper.enable` | false | `sp9-helperd`(`multi-user.target`과 함께 시작), PATH의 패키지(`sp9-ctl`, `sp9-settings`), polkit, `surface_aggregator_cdev`.[^helper-wiring] 펜도 맡는다: 필기 햅틱과 디지타이저로 보내는 펜 속도(`pen.feedbackService` 대신), 그리고 커버의 펜 슬롯에 넣은 펜의 결합. 결합에는 블루투스와 이 저장소의 커널(패치 0023)이 필요하다.[^helper-pen] 기기에서 돈다. 기능별 상태는 [helper-reference.md](helper-reference.ko.md)에 있다 | `helper/`, [helper.md](helper.ko.md) |
| `diagnostics.enable` | true | 시험 계획과 수집기가 부르는 도구를 시스템 PATH에 넣는다.[^diagnostics-tools] 이것이 없으면 수집기의 해당 절이 비어 있다 | [test-plan.md](test-plan.ko.md)의 도구 절 |
| `hibernateReboot` | false | `/etc/systemd/sleep.conf.d/sp9-hibernate-reboot.conf` | `optional/sleep.conf.d/` |

[^pinctrl-initrd]: 이 커널은 `PINCTRL_TIGERLAKE=m`이므로 initrd 항목이 유효하고 모듈이 거기서 로드된다.

[^kernel-priority]: 우선순위 없는 정의(호스트의 평범한
    `boot.kernelPackages = pkgs.linuxPackages_latest`)보다 우선하고 `mkForce`에는 양보한다.

[^strict-config]: 이 검사는 `build-kernel.sh`만큼 엄격하다. 실행 중인 커널은 엄격한 검사로 빌드했고,
    두 설정 조각의 옵션 49개(linux-surface 41개, `sp9.config` 8개)가 모두 그 설정에 있다.

[^ccache-wrapper]: 래퍼는 make 명령줄에서 `CC=`를 덮어쓴다(`nix/kernel.nix`). 설정을 바꾸면 여전히 거의 모든 것이
    캐시에 없다. 디렉터리가 샌드박스에 없으면 래퍼는 컴파일러를 직접 부른다. 그러면 커널 출력이 캐시에 든 것에 따라
    달라지는데, Nix는 이를 검사할 수 없다.

[^ccache-directory]: 모듈은 tmpfiles로 디렉터리를 만들고(root:nixbld 2770) `nix.settings.extra-sandbox-paths`에
    더한다. 이 옵션을 가진 첫 빌드에는 디렉터리가 아직 없다. 한 번 손으로 만들고 `--option extra-sandbox-paths <dir>`를
    넘긴다.

[^params-not-needed]: 다음 두 행과 [research/gaps/display-power.md](research/gaps/display-power.ko.md)의
    차이 1과 7 참고.

[^psr1-debugfs]: udev 규칙 `61-sp9-psr1.rules`는 i915 카드가 나타날 때 `sp9-psr1.service`를 시작하고, 이 서비스는
    값이 이미 설정되어 있지 않으면(도우미의 PSR 정책) debugfs `i915_edp_psr_debug`에 3(`FORCE_PSR1`)을 쓴다.
    debugfs 쓰기는 taint를 남기지 않는다. 매개변수는 안전하지 않은 모듈 옵션이다. 커널 lockdown에서는 debugfs가
    읽기 전용이고 유닛은 그것을 로그로 남기기만 한다.

[^psr-taint]: Taint 플래그 64, `U`, "Setting dangerous option enable_psr - tainting kernel".

[^psr-boot]: 부팅 측정(7.3.4, 패치 0001–0022, 매개변수 없음): `tainted` 0,
    `PSR mode: PSR1 enabled` 그대로, 부팅 로그에 "applying disable PSR2 quirk". 매개변수가 있는 부팅에서는
    `tainted`가 4160으로 읽혔다: 매개변수가 설정하는 64에, 그 부팅에서 로드한 트리 밖 시험 모듈의 4096을 더한 값이다.
    그 상태로 기기를 쓰는 동안 깜빡임을 느끼지 못했다(관찰, DSP-1).

[^hpiosize-boot]: [research/gaps/display-power.md](research/gaps/display-power.ko.md) 차이 7. 부팅 측정
    (false): `1800-18fe`는 `PNP0C02:01`이 예약하고, Thunderbolt 루트 포트 `00:07.0`과 `00:07.3`의 I/O 창은
    `0x3000-0x3fff`과 `0x4000-0x4fff`로 그 밖에 있다. 부팅과 s2idle 3회 뒤 `gpe_all`과 `gpe52`는 0이고
    "No handler or method for GPE" 줄은 0개다. 덮개를 4번 닫았다 열어도 GPE 오류 줄은 0개였다(PWR-2).

[^quirk]: 두 데몬에서 같다. 컴포지터를 다시 시작하면 적용된다.

[^iptsd-preset]: iptsd 3.1.0은 `/etc/iptsd.conf` 다음에 이 파일을 읽는다(journal). 프리셋만 바꾸면
    `iptsd@`가 다시 시작하지 않는다(NixOS 모듈은 `/etc/iptsd.conf`만 재시작 트리거로 쓴다).

[^digitizerd-mode]: 프리셋 파일을 두지 않는다(값이 데몬에 들어 있다). `/etc/iptsd.d`의 도우미 drop-in은 여전히
    읽힌다.

[^sensors-why]: 규칙이 없으면 프록시는 버퍼가 비어 있다고 보고 폴링으로 넘어가는데, 이 센서 허브에서 폴링은
    5 s 뒤 0을 돌려준다([research/gaps/sam-platform.md](research/gaps/sam-platform.ko.md) 시험 12).

[^sensors-device]: iio-sensor-proxy를 읽는 컴포지터에서, 기기를 돌리면 화면이 따라 돈다.
    데스크톱이 절전 직전에 가속도계 사용을 중단하면 udev 규칙만으로는 센서 전원을 복구할 수 없다.
    모듈 시험의 결과와 한계는 [SAM-7](test-results.ko.md#nixos)에 있다.

[^speakers-plumbing]: LADSPA 플러그인(`ladspaPlugins` = swh-plugins)은 `passthru.requiredLadspaPackages`를 거쳐
    PipeWire의 `LADSPA_PATH`에 닿는다. WirePlumber 규칙은 `/etc/wireplumber/`가 아니라 서비스의 `XDG_DATA_DIRS`로
    들어온다.

[^pins-noop]: 이 기기는 `audio.legacy` 없이도 legacy `snd_hda_intel`로 올라오므로, 패치가 그대로 읽히는 경로다.
    `"pins"`가 아무것도 바꾸지 않는 것은 BIOS 핀 값이 이미 윈도우 표와 같기 때문이다
    ([research/gaps/audio.md](research/gaps/audio.ko.md) G2).

[^echo-details]: 기본 싱크와 소스는 바뀌지 않는다. 참조 신호를 가져올 싱크는 `speakers.enable`이 정한다.

[^camera-pipewire]: 켜져 있는 동안 libcamera는 세션 내내 후면 렌즈(VCM) 노드를 열어 두므로, 후면 센서의
    전원 레일과 클록이 켜진 채로 있다([research/gaps/camera.md](research/gaps/camera.ko.md)). 끄면 PipeWire
    애플리케이션에서 카메라가 사라진다(libcamera를 직접 쓰는 프로그램에는 남는다).

[^libcamera-session]: [`nix/libcamera.nix`](../nix/libcamera.nix)가 빌드한다. `services.pipewire.package`와
    `services.pipewire.wireplumber.package`로 설정한다(mkDefault). `diagnostics.enable`의 `cam`도 같은 빌드다. 다른
    패키지는 다시 빌드하지 않는다. libcamera를 직접 링크하는 프로그램(GStreamer의 `libcamerasrc`)은 nixpkgs의 것을
    그대로 쓴다.

[^diagnostics-tools]: `cam`, `v4l2-ctl`, `amixer`, `libinput`, `hid-decode`, `drm_info`, iptsd 도구 등.

[^feedback-unit]: 접촉할 때 필기 파형을 시작하고 멈추는 일도 한다
    ([research/gaps/pen-vendor-exchange.md](research/gaps/pen-vendor-exchange.ko.md) 1절).

[^feedback-helper]: 도우미(`sp9-ctl pen ink on`)가 같은 디지타이저 리포트를 쓴다.

[^helper-wiring]: `systemd.packages`와 `services.dbus.packages`로 넣는 `sp9-helperd`; `security.polkit.enable`;
    `boot.kernelModules`의 `surface_aggregator_cdev`. 진단 스크립트가 쓰는 도구는 유닛의 `path`에 들어가고,
    `SP9_PYTHON`이 설정된다(ICC 생성).

[^helper-pen]: 햅틱과 속도 피드백은 `sp9-ctl pen ink on`(`pen.feedbackService`를 대신한다), 결합은
    `sp9-ctl pen auto-couple on` 또는 한 번만 `pen couple`.

대부분의 옵션에는 플랫폼 [`install.sh`](../userspace/platform/install.sh)의 구성 요소가 대응한다(`iptsd` →
`touch`, `cmdline` → `kernelParams`, `psr` → `display.psr1`, `psr-param` → `kernelParams.psr`, `speakers`, `sensors`, `initramfs`는 항상, `hda-pins` → `audio.codecPatch`,
`audio-legacy`, `hibernate-reboot`). `helper.enable`과 `touch.daemon = "digitizerd"`(또는 `--keep-iptsd`와 함께
`digitizerd.package`)는 [`helper/install.sh`](../helper/install.sh)에 대응한다. 두 스크립트 어디에도 대응하는 것이 없는 것:
`microphone.enable`, `audio.echoCancel`, 원시 스피커 싱크의 볼륨, `camera.libcamera`(손으로 복사하거나 빌드한다,
[install-from-source.md](install-from-source.ko.md) 3절). 파일 내용은 중복하지 않는다. 모듈은 경로로 그것들을 참조한다.

### 1.1 커널: 왜 nixos-hardware가 아닌가

nixos-hardware(`microsoft/surface/common`, 마지막 변경 `ecdce73e`)는 이 저장소와 같은 방식으로 동작한다:
kernel.org tarball에 `buildLinux`를 쓰고, linux-surface `patches/<version>`을 `kernelPatches`로 넣는다. 그쪽도
바이너리 캐시가 없으므로 둘 다 로컬 빌드다. 그래도 이 저장소는 자체 derivation(`nix/kernel.nix`)을 쓴다.

| | nixos-hardware | 이 저장소 |
|---|---|---|
| 버전 | `hardware.microsoft-surface.kernelVersion` enum: `longterm` = 6.18.60, `stable` = 7.3.1 | 7.3.4 |
| linux-surface | `668a0208…` | `ea852b4e…` (`patches/7.3/BASE` = v7.3.4). 이 저장소의 패치가 적용되는 조합 |
| 설정 조각 | `patches.nix`의 `structuredExtraConfig`가 키 앞에 `CONFIG_`를 붙이므로 모두 "unused option"이 되고, `ignoreConfigErrors = true`가 그 오류를 숨긴다(미확인).[^nixos-hardware-config] 남는 것은 nixpkgs `common-config.nix`와 autoModules가 켜는 것뿐이다 | linux-surface `configs/surface-7.3.config`와 `sp9.config`를 평가 시점에 파싱해 접두사 없이 넘기고, 엄격한 검사를 켠다[^not-set] |
| `boot.kernelPackages` | 우선순위 없는 정의. 마찬가지로 우선순위 없이 `boot.kernelPackages`를 설정하는 호스트와 충돌한다. 그런 호스트는 `mkForce`가 필요하다 | `mkOverride 90` |
| 그 밖의 것 | surface-pro-intel은 `iptsd`, `surface-control`, 다른 모델용으로 만든 thermald `thermal-conf.xml`, `mem_sleep_default=deep`(mkDefault)을 켠다 | SP9에서 근거가 있는 것만(`userspace/platform/README.md`). thermald는 호스트가 고른다 |

[^nixos-hardware-config]: 코드를 읽고 판단했다. 빌드 로그와 대조하지 않았다. `generate-config.pl`은
    접두사 없는 이름으로 맞춘다.

[^not-set]: `# … is not set`은 선택 사항이 된다. 의존성이 꺼져 있어 `.config`에 없는 심볼도 같은 뜻이다.

nixos-hardware의 `surface-pro-intel`을 이 모듈과 함께 **가져오지 않는다**. 커널 정의가
겹친다.[^overlap]
`surface-control`이 필요하면 호스트에 `pkgs.surface-control`만 더한다.

[^overlap]: 우선순위 때문에 이 저장소의 것이 이기지만, 의도가 불분명해진다.

차이 하나가 남는데, 시작 설정이다: `build-kernel.sh`는 Ubuntu의 mainline 설정에서 시작하고 Nix 빌드는 nixpkgs
`common-config.nix`에서 시작한다. 설정 조각이 요구하는 옵션은 같고, 나머지 드라이버 선택(내장 또는 모듈)은 다르다.
이 기기의 기준은 Nix 빌드이고, `build-kernel.sh`(.deb)는 다른 배포판에서만 의미가 있다.
`LOCALVERSION`을 설정하지 않으므로 릴리스 문자열에 `surface`가 들어가지 않는다.[^localversion] Secure Boot가 꺼져 있으므로
모듈 서명 설정도 없다.

[^localversion]: `modDirVersion` = `7.3.4`이고, `uname -r`은 `7.3.4`다.

`boot.kernelPatches`는 이 커널 위에도 여전히 적용된다(NixOS가 `kernel.override`로 덧붙인다). 호스트는 그 방법으로
시험 패치를 더한다.

## 2. 호스트

호스트는 이 모듈을 가져오는 독자 자신의 flake 안의 NixOS 구성이다. 아래 조각은 고쳐 쓸 예시이지 그대로 복사할 배치가
아니다. 저자의 공개 `nixos-config` 저장소에 이렇게 만든 호스트가 있다.

### 2.1 디스크와 부트 로더(예시: 공장 ESP에서 듀얼 부팅)

윈도우를 유지한 한 설치의 배치다. XBOOTLDR 파티션은 없다. `/boot`는 윈도우가 만든 EFI 시스템
파티션이다.

| 파티션 | 크기 | 용도 |
|---|---|---|
| p1 EFI System (vfat) | 260 MiB (파일 시스템 256 MiB) | `/boot`. 윈도우와 함께 쓴다. systemd-boot와 NixOS 커널, initrd가 여기 있다 |
| p2 MSR | 16 MiB | |
| p3 NTFS | 64 GiB | 윈도우 C: |
| p4 WinRE | 1.4 GiB | |
| p5 ext4 (파티션 이름 `root`) | 172.8 GiB | `/`. 암호화하지 않음 |

스왑은 zram만 쓴다(7.7 GiB). `hardware-configuration.nix`에는 `fileSystems` 두 개, `/`와 `/boot`가 있고
`swapDevices`는 비어 있다.

`/boot`가 260 MiB ESP에 있으면 세대마다의 커널과 initrd를 둘 자리가 적다. 이 호스트는
`boot.loader.systemd-boot.configurationLimit`를 2로 강제한다.[^esp-space] 그러면 부트 메뉴에도 두 세대만
남는다. 이 저장소의 커널을 바꾸는 재빌드 전에 현재 세대가 부팅되는지 확인한다.

[^esp-space]: systemd-boot는 오래된 것을 지우기 전에 새 세대의 커널과 initrd를 먼저 쓰므로, 한도 + 1벌이
    들어가야 한다. 들어가지 않으면 `switch`가 "No space left"로 실패한다. 2세대일 때 ESP는 57 % 찬다(146 MiB).

부트 로더는 systemd-boot 261.2(`\EFI\systemd\systemd-bootx64.efi`)다.

### 2.2 입력으로서의 이 저장소

최소 호스트 flake:

```nix
{
  inputs = {
    nixpkgs.url = "github:nixos/nixpkgs/nixos-unstable";
    # The module builds with this flake's pkgs; following nixpkgs avoids locking a second copy.
    surface-pro-9-linux = {
      url = "github:joonhoekim/surface-pro-9-linux";
      inputs.nixpkgs.follows = "nixpkgs";
    };
  };

  outputs = { nixpkgs, surface-pro-9-linux, ... }: {
    nixosConfigurations.sp9 = nixpkgs.lib.nixosSystem {
      system = "x86_64-linux";
      modules = [
        surface-pro-9-linux.nixosModules.default
        ./configuration.nix
      ];
    };
  };
}
```

flake 입력을 `specialArgs`로 넘기면 호스트 모듈의 `imports`에서도 모듈을 가져올 수 있다.[^special-args]

[^special-args]: `specialArgs`의 인자는 `imports`에서 무한 재귀 없이 쓸 수 있다. `_module.args`의 인자는 그렇지
    않다.

`configuration.nix`의 기기 부분. 저자의 호스트가 설정하는 옵션이다:

```nix
{ lib, ... }:
{
  imports = [ ./hardware-configuration.nix ];

  hardware.surface-pro-9.enable = true;
  # Compile the kernel through ccache: a patch change recompiles only the changed objects.
  hardware.surface-pro-9.kernel.ccacheDir = "/var/cache/ccache";
  # Not needed with this repository's kernel: 7.3.4 reserves the 0x1800 I/O range itself.
  hardware.surface-pro-9.kernelParams.hpiosize = false;
  # The device helper: sp9-helperd, sp9-ctl, sp9-settings (docs/helper.md).
  hardware.surface-pro-9.helper.enable = true;

  # Only when /boot is the 260 MiB factory ESP (2.1). mkForce is needed only when another module of the host
  # also sets the limit (the author's host shares modules with other machines); otherwise a plain `= 2` does.
  boot.loader.systemd-boot.configurationLimit = lib.mkForce 2;
}
```

[install-nixos.md](install-nixos.ko.md)는 같은 구성을 단계별로 만들고(3절은 배포판 커널로, 4절은 이 모듈로) 같은 호스트
이름 `sp9`를 쓴다.

`kernel.ccacheDir`으로 하는 첫 빌드에는 디렉터리가 이미 있고 샌드박스에서 보여야 한다
(1절의 옵션 표):

```sh
sudo install -d -m 2770 -o root -g nixbld /var/cache/ccache
sudo nixos-rebuild switch --flake .#sp9 --option extra-sandbox-paths /var/cache/ccache
```

배포판 커널(`kernel.enable = false`)에서는 `kernelParams.hpiosize`를 기본값(true)으로 둔다. 그러면
`display.psr1`이 기본으로 켜져 커널 매개변수 없이 PSR1을 준다.

고정되는 것은 커밋이다. 이 저장소의 새 리비전을 받으려면 호스트 flake에서 `nix flake update surface-pro-9-linux`를
실행한 뒤 `nixos-rebuild switch --flake .#sp9`를 실행한다.
`kernel/`이나 `nix/kernel.nix`가 바뀌었으면 커널 derivation을 다시 빌드한다.[^rebuild-cost] 다른 기기에서 빌드하는 형태는
`nixos-rebuild switch --flake .#sp9 --build-host <x86_64 NixOS host> --target-host <SP9>`이다(실행한 적 없음).
문제가 생기면 이전 세대로 부팅하거나 `hardware.surface-pro-9.kernel.enable = false`를 설정한다.

[^rebuild-cost]: 바이너리 캐시가 없다. `kernel.ccacheDir`을 쓰면 바뀐 오브젝트만 다시 컴파일한다.

**푸시하지 않은 커밋 시험.** 당분간 입력을 로컬 클론으로 가리킨다:

```nix
      url = "git+file:///path/to/surface-pro-9-linux";
```

- `git+file`은 git이 추적하는 파일만 본다. 클론 안의 무시된 파일과 추적되지 않는 파일(예를 들어 커널 빌드 트리)은
  store로 복사되지 않는다. `path:` 입력은 디렉터리 전체를 복사하므로 쓰지 않는다.
- 이 경로가 없는 기기는 입력을 가져올 수 없고, 거기서 `nix flake lock`/`update`가 실패한다. 다른 기기가 쓰는 flake에
  `git+file` 입력을 커밋하지 않는다.

## 3. Secure Boot

이 저장소는 Secure Boot가 **꺼져** 있다고 가정한다. NixOS systemd-boot와 이 저장소의 커널은 서명되지
않았으므로 SP9의 UEFI Secure Boot는 "None"으로 설정한다. 모듈은 lanzaboote를 설정하지 않는다. Secure Core도
UEFI에서 꺼져 있다.
기기의 상태(측정): `bootctl status`가 `Secure Boot: disabled (setup)`를 출력하고, EFI 변수
`SecureBoot` = 0, `SetupMode` = 1이며, lockdown LSM은 들어 있지 않다.

- 윈도우는 Secure Boot가 꺼진 채로 부팅한다. 측정한 기기에서 BitLocker는 꺼져 있었다. 켜져 있었다면 Secure Boot
  변경이 TPM 측정값을 바꿔 윈도우가 복구 키를 요구했을 것이다.
- Secure Boot가 꺼져 있으면 lockdown이 없으므로 최대 절전, debugfs 쓰기, 서명되지 않은 모듈(5.1의 모듈 개발 루프)이
  가능하다.
- lanzaboote는 자체 키를 펌웨어 db에 등록한다(sbctl, Setup Mode). Surface UEFI의 Secure Boot 화면은
  "Microsoft Only", "Microsoft & 3rd party CA", "None"을 제공한다. 사용자 키를 등록하는 메뉴는 확인하지
  않았다. "None"에서는 펌웨어가 `SetupMode` = 1을 보고하므로 OS에서 키를 등록할 수 있을지도 모른다
  (추정. 등록은 시도하지 않았다).
  shim과 MOK를 거치는 것(Ubuntu 방식)은 lanzaboote의 기본 경로가 아니다.

## 4. 상태

여기의 Nix 코드는 리눅스에서 평가하고 빌드했으며, 기기는 그 결과로 나온 커널(7.3.4)로 부팅한다.
`nix flake check`가 통과하고 `flake.lock`은 커밋되어 있다. 기기에서는 옵션 `enable`, `helper.enable`,
`kernel.ccacheDir`을 켜고, `kernelParams.psr`와 `kernelParams.hpiosize`를 끈 채로 썼다
(2.2).[^device-helper] `touch.daemon`은 두 값 모두로 썼다.[^touch-daemon-history] 기본값인
`sensors.enable`과 `camera.libcamera`는 기기에서 쓰고 있다(관찰).[^observed-defaults] 기본값이 꺼짐인 나머지 옵션
(`audio.codecPatch`, `audio.legacy`, `hibernateReboot`, `pen.*`, `digitizerd.package`)은 리눅스에서 실행한 적이
없다. 6절에 올라 있다.

[^device-helper]: 거기서는 도우미가 펜의 햅틱, 속도 피드백, 커버 결합도 맡는다
    ([helper.md](helper.ko.md)).

[^touch-daemon-history]: 처음에는 `"iptsd"`, 그 뒤로는 `"digitizerd"`([digitizerd.md](digitizerd.ko.md)).

[^observed-defaults]: 화면이 기기 방향을 따르고, 카메라 애플리케이션에 보라색 줄이 없다
    ([test-results.md](test-results.ko.md) SAM-7과 CAM-2).

이 구성에서 실행한 시험은 [시험 결과](test-results.ko.md)에 있다.

부트 세대가 둘뿐이므로(2.1), 비교를 위해 이 커널 옆에 nixpkgs 커널 세대를 두려면
`hardware.surface-pro-9.kernel.enable = false`로 빌드한 세대 하나가 필요하다.

## 5. 이 저장소에서 바꾸기

- 커널 고정(v7.3.4, linux-surface 커밋)이 바뀌면 `kernel/README.md`,
  `tools/linux/build-kernel.sh`, `flake.nix`의 `linux-surface` URL, `nix/kernel.nix`의 `version`과 `hash`를
  함께 바꾼다. hash는 kernel.org `sha256sums.asc`의 16진 값을 SRI(base64)로 바꾼 것이다.
- `userspace/platform/`에 파일을 추가하면 `install.sh`와 `nix/module.nix`에 같은 구성 요소를 준다.

### 5.1 모듈 개발 루프

커널 derivation을 다시 빌드하는 데 i5-1235U에서 1–2시간이 걸린다. 이 저장소의 패치 대부분은 모듈
(`ov5693`, `ipu-bridge`, `dw9719`, `int3472`, `surface_*`, `i915`, `ucsi`)만 건드리므로, 루프는 이렇다: 부팅한
커널과 똑같은 트리에서 그 디렉터리만 다시 빌드하고 결과를 `insmod`한다.
[`tools/linux/kmod-dev.sh`](../tools/linux/kmod-dev.sh)가 이 일을 한다. 패치 0018–0022는 이 루프로 만들고 내보냈다
([kernel/README.md](../kernel/README.ko.md)). 0023은 처음에 이것으로 빌드하고 로드했으며, 그 뒤로 이것을 넣어 빌드한
커널로 부팅해 왔다.

```sh
cd ~/git/surface-pro-9-linux
nix develop .#kernel-dev
tools/linux/kmod-dev.sh prepare              # once (unpack the tree, patch, git commit, modules_prepare)
$EDITOR ~/.cache/sp9-kdev/src/drivers/media/i2c/ov5693.c
tools/linux/kmod-dev.sh build ov5693         # = make M=drivers/media/i2c modules; prints the .ko paths and vermagic
tools/linux/kmod-dev.sh load ov5693          # rmmod (holders included) → insmod → kernel log
tools/linux/kmod-dev.sh git commit -as       # author, subject and body in upstream form
tools/linux/kmod-dev.sh patch                # kernel/patches/<next number>-….patch
```

기준은 저장소가 아니라 **부팅한 커널의 derivation**이다
(`nix-store -q --deriver /run/booted-system/kernel`; `--drv`로 다른 것을 고른다).

- 소스: derivation의 `src`(v7.3.4 tarball)와 그 `patches` 목록(linux-surface, `kernel/patches`, 호스트의
  `boot.kernelPatches`)을 derivation의 순서대로 `patch -p1`로 적용한다.
  셔뱅(`/bin/bash` 등)은 `/usr/bin/env`로 바꾸고, 모두 커밋 하나로 커밋해 `kdev-base` 태그를 단다. 작업 디렉터리는
  `$KDEV`(기본값 `~/.cache/sp9-kdev`)이고, git 디렉터리는 트리 밖의 `$KDEV/git`이다. 그래서 커밋은
  `kmod-dev.sh git`으로 한다.
- 설정과 심볼: `.config`와 `Module.symvers`는 derivation의 `dev` 출력에 있는 `lib/modules/7.3.4/build`에서 가져온다.
  RANDSTRUCT가 켜져 있으면 시드(nixpkgs가 derivation마다 고정한다)도 쓰고, `dev`에 `vmlinux`가 있으면 그것도 쓴다
  (모듈 BTF용). `dev`는 커널과 함께 빌드되지만 시스템 클로저에 들어 있지 않으므로 가비지 컬렉션이 지울 수 있다.
  `$KDEV/kernel-dev`가 GC 루트다. 처음부터 보존하려면 호스트에
  `system.extraDependencies = [ config.boot.kernelPackages.kernel.dev ];`를 더한다.
  지워졌으면 트리를 `/proc/config.gz`로 만들며, `Module.symvers`와 `vmlinux`가 없다: modpost는 정의되지 않은 심볼에
  경고만 하고(`KBUILD_MODPOST_WARN=1`), `.ko`는 의존성을 나열하지 않고 BTF를 담지 않는다. MODVERSIONS나 RANDSTRUCT가
  켜진 커널에서는 그렇게 만든 모듈이 맞지 않으므로 스크립트가 멈춘다. 그때 `dev`를 다시 만드는 것은 커널 전체 빌드이고
  `KDEV_REBUILD_DEV=1`이 필요하다.
- 검사(하나라도 맞지 않으면 스크립트가 멈춘다): derivation의 `out` = `/run/booted-system/kernel`, `uname -r`,
  `/proc/config.gz` = `dev`의 `.config`, `CONFIG_CC_VERSION_TEXT` = 셸의 `gcc --version`, `modules_prepare` 뒤에도
  `.config` 변경 없음, `kernel.release` = `uname -r`.
  `make`에는 항상 `LOCALVERSION=`(빈 값)을 준다. 이것이 없으면 git 트리에서 `setlocalversion`이 `+`를 덧붙여
  vermagic이 더는 맞지 않는다.
- 컴파일러: 개발 셸의 `nixpkgs`는 이 저장소의 `flake.lock`에 있는 것이고, 호스트 커널은 호스트의 `nixpkgs`(follows)로
  빌드된다. 둘이 다르면 gcc 검사가 스크립트를 멈춘다. 그때는
  `nix develop .#kernel-dev --override-input nixpkgs github:nixos/nixpkgs/<rev in the host's flake.lock>`을 쓴다.

`build`는 트리 디렉터리(`drivers/media/pci/intel`)나 모듈 이름을 받는다. 이름은 설치된 모듈의 경로를 거쳐 그 디렉터리로
해석된다(내장, `=y`이면 멈춘다).
디렉터리 전체를 `M=`으로 빌드하므로 `i915`는 몇 분 걸린다. 다른 디렉터리의 모듈이 쓰는 export된 심볼의 시그니처를
바꾸면 그 모듈들도 빌드한다
(`Module.symvers`는 부팅한 커널의 것이다).

`load`에는 root가 필요하다(아니면 `sudo`를 쓴다). `/sys/module/<m>/holders`를 따라가 holder를 먼저 내리고
(예를 들어 `ipu-bridge` → `intel-ipu6`), 새 `.ko`를 `insmod`한 뒤, 나머지를 역순으로 로드한다(트리에서 빌드한 `.ko`가
있으면 그것, 없으면 `modprobe`). 심볼 의존이 아닌 장치 관계는 holders에 없다. `int3472`를 바꿀 때는
`load int3472 ov5693 dw9719`처럼 센서와 VCM도 지정한다.
holder가 없는데도 refcount가 남아 있으면 어떤 프로세스가 장치를 열고 있다는 뜻이다(PipeWire와 WirePlumber가
`/dev/video*`를 연다). 스크립트는 `/dev/kmsg`에 표시를 쓰고 그 뒤의 커널 로그를 보여 준다.

서명: `nix/kernel.nix`는 모듈 서명 설정을 하지 않고 Secure Boot는 꺼져 있으므로(3절), 서명되지 않은
`.ko`가 그대로 로드된다.
`CONFIG_MODULE_SIG_FORCE=y`, `module.sig_enforce=1`, lockdown(`/sys/kernel/security/lockdown`이 `none`이 아님) 중
하나라도 있으면 `prepare`가 이유를 출력하고 `load`가 멈춘다. `CONFIG_MODULE_SIG=y`만 있으면 모듈이 로드되고
커널이 `E`로 tainted가 된다.

`patch`는 `kdev-base` 뒤의(또는 마지막 내보내기인 `kdev-exported` 뒤의) 커밋을 `kernel/patches/`의 다음 번호로,
기존 시리즈의 형식(`--zero-commit --no-signature`, 번호 없는 `[PATCH]`)으로 쓴다. 커밋하지 않은 변경이 있으면 멈춘다.
나머지는 손으로 한다: [PROVENANCE.md](../kernel/PROVENANCE.ko.md)에 행을 추가하고, [kernel/README.md](../kernel/README.ko.md)의
패치 범위를 고치고, `build-kernel.sh --prepare-only`로 시리즈가 적용되는지 확인하고, 커밋한 뒤, 호스트 flake에서
`nix flake update surface-pro-9-linux`를 실행하고 재빌드한다(이 단계만 커널 전체를 빌드한다). 새 커널로 부팅한 뒤에는
`prepare --force`로 트리를 다시 만든다(derivation이 바뀌었으므로 기존 트리는 거부된다).

## 6. 남은 검사

아직 리눅스에서 확인하지 않은 것들이다. 번호는 고정이다. 빠진 번호(N1, N3, N4, N6, N7, N8, N14)는
끝나서 위 본문에 반영한 검사다.

| # | 명령 | 볼 것 |
|---|---|---|
| N2 | `nix build .#surface-pen-tools` | 셔뱅이 dbus-next를 포함한 Python인지. 확인됨: 빌드, 시험, `--help`[^n2] |
| N5 | 호스트 flake에서 `boot.kernelPatches`에 시험 패치 하나를 더하고 `nixos-rebuild build --flake .#sp9` 실행 | 그것이 이 저장소의 패치 뒤에 오는지,[^n5-patches] 그리고 `config.boot.kernelPackages`에서 가져온 패키지(예를 들어 `cpupower`)가 이 커널에 맞춰 빌드되는지. 확인됨: 우선순위와 initrd 모듈[^n5-confirmed] |
| N9 | `audio.codecPatch = "pins"`, `audio.legacy = true`로 빌드 | `/run/current-system/firmware/sp9-alc274-pins.fw`(압축하지 않음), `/etc/modprobe.d/nixos.conf`의 두 줄 |
| N10 | `hibernateReboot = true` | `/etc/systemd/sleep.conf.d/`의 drop-in, `systemd-analyze cat-config systemd/sleep.conf` |
| N11 | `pen.connectService = true` | `systemctl status surface-pen-connect`의 ExecStart 경로, 유닛이 enable되었는지 |
| N15 | `helper.enable` 없이 `pen.feedbackService = true` | `systemctl status surface-pen-feedback`의 ExecStart 경로, 유닛이 enable되었는지, 상태 파일 `/var/lib/surface-pen/fast-host-id`, 펜을 연결한 채 획을 그을 때의 연속 파형 |
| N12 | `bootctl list` | 메뉴에 Windows Boot Manager가 있고 거기서 윈도우가 부팅되는지. 확인됨: systemd-boot가 ESP(`/boot`)에 있고 현재 항목이 NixOS 세대다 |
| N13 | nixpkgs를 업데이트할 때마다 `nix flake check --no-build` | 두 설정 조각의 키 49개는 현재 `common-config.nix`가 설정하지 않는다(이름으로 비교). 그중 하나를 다른 값으로 설정하게 되면 평가가 `settings.<KEY>.tristate`에 대해 "conflicting definition values"로 실패한다. 그때 `parseFragment` 값에 `lib.mkForce`를 쓸지 정한다 |

[^n2]: `tests/test_reports.py`의 시험 16개가 통과한다. 두 도구 모두 `--help`.

[^n5-patches]: linux-surface 파일, 그다음 `kernel/patches`. 이것이 검사하는 것은 `kernel.override`에서
    `nix/kernel.nix`를 거쳐 `buildLinux`에 이르는 경로다.

[^n5-confirmed]: `mkOverride 90`이 호스트의 평범한 `linuxPackages_latest` 정의보다 우선하고, `pinctrl_tigerlake`가
    initrd에 있다.
