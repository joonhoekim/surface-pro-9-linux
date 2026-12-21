<!-- source-blob: 128cc16641a3 -->
# 설치

이미 리눅스를 쓴다면 [배포판을 고른다](#지원). 기기용 패키지까지 설치했다면
[설치 점검](#설치-점검)이나 [증상별 문제 해결](troubleshooting.ko.md)을 참고한다.

## 단계

1. [기기를 준비한다](install-prepare.ko.md). 파티션이나 UEFI 설정을 바꾸기 전에 파일을 백업하고
   BitLocker 복구 키를 따로 적어 둔다.
2. 배포판의 설치 프로그램으로 빈 공간에 리눅스를 설치한다. EFI 시스템 파티션은 그대로 둔다.
   NixOS 안내에는 이 단계도 포함되어 있다.
3. 아래 표에서 **안내 하나를 골라** 커널과 기기에 필요한 구성 요소를 설치한다.
4. 안내에 따라 재부팅한 뒤 [설치를 점검한다](#설치-점검). 커널 명령줄, initramfs, PSR, 커널 모듈은 부팅 때 적용된다.

## 지원

배포판 이름을 누르면 설치 안내가 열린다. Debian, Ubuntu, Arch에서는 linux-surface 커널과 이 프로젝트의 패키지를 쓴다.
NixOS와 소스 설치에서는 이 저장소의 커널을 쓴다. [구성 요소 비교](install-reference.ko.md#설치를-이루는-것)에서 차이를 확인할 수 있다.

| 설치 안내 | 지원 범위 | 기기 시험 | 카메라 |
|---|---|---|---|
| [NixOS](install-nixos.ko.md) | 지원 | 내장 디스크에서 듀얼 부트로 상세히 시험[^nixos] | 모듈로 지원 |
| [Ubuntu 26.04](install-debian-ubuntu.ko.md) | 지원 | 한 번[^once] | 지원 |
| [Debian 13](install-debian-ubuntu.ko.md) | 지원 | 한 번[^once] | trixie-backports(PipeWire 1.6) 필요 |
| [Arch Linux](install-arch.ko.md) | 가능한 범위에서 지원[^arch] | 한 번[^once] | 지원 |
| [Ubuntu 24.04](install-debian-ubuntu.ko.md) | 지원 대상 아님 | 한 번[^once] | 미지원[^ubuntu-2404] |
| [Ubuntu 26.10, Debian testing](install-debian-ubuntu.ko.md) | 가능한 범위에서 지원 | 컨테이너에서만 | 지원 |
| [그 밖의 배포판(소스에서 설치)](install-from-source.ko.md) | 가능한 범위에서 지원 | 없음 | 직접 빌드 |

Debian, Ubuntu, Arch에서 카메라를 지원하는 버전은 실험 단계인 `sp9-libcamera` 패키지를 따로 설치해야 한다.
릴리스마다 해당 릴리스용 패키지를 모두 빌드한다. 어느 배포판이든 [시험 결과를 받는다](#본-것-보고하기).

[^nixos]: 이 프로젝트를 개발하는 기기가 NixOS를 쓴다. [hardware-status.md](hardware-status.ko.md)의 측정은
    그 기기에서 했다.

[^once]: USB 카드 리더에 꽂은 SD 카드에서 한 번 진행했다. Secure Boot는 껐고 패키지는 로컬에서 빌드했다. 다루지 않은 것:
    내장 NVMe 디스크에 설치, 듀얼 부트, 디스크 암호화, NVMe 디스크를 쓸 때의 대기 전력. 결과:
    [Ubuntu 26.04](test-results.ko.md#ubuntu-2604-패키지-경로), [Debian 13](test-results.ko.md#debian-13-패키지-경로),
    [Arch](test-results.ko.md#arch-linux-패키지-경로), [Ubuntu 24.04](test-results.ko.md#ubuntu-2404-패키지-경로).

[^arch]: 롤링 릴리스다. `sp9-dkms`는 정확한 linux-surface 커널 릴리스에 맞춰 빌드되는데, linux-surface의 Arch
    커널은 새 릴리스로 자주 넘어간다([커널 업데이트](#커널-업데이트)).

[^ubuntu-2404]: Ubuntu 24.04용 `sp9-libcamera`가 없고 기본 libcamera 0.2는 두 카메라 모두 찾지 못한다.
    WirePlumber 0.4가 스피커와 마이크 규칙을 무시해 스피커 보호 필터도 적용되지 않는다.

### 확인한 것

패키지를 제공하는 릴리스는 모두 컨테이너에서 점검했다. 기기에서는 Secure Boot를 끄고 SD 카드에 로컬에서 빌드한
패키지를 설치해 시험했다. 소스 빌드를 비롯해 아직 시험하지 않은 부분은 [시험 범위](install-reference.ko.md#확인한-것)에 정리했다.

## 설치 점검

재부팅한 뒤 어떤 커널로 부팅했는지 확인한다.

```sh
uname -r
cat /proc/cmdline
```

| 설치 방법 | `uname -r` | 커널 명령줄 |
|---|---|---|
| NixOS | 7.3.4 | `pci=hpiosize=0`과 `i915.enable_psr`이 모두 없음 |
| 소스에서 설치 | 7.3.4-sp9 | NixOS와 같음 |
| Debian, Ubuntu, Arch | `surface` 포함 | `sp9-cmdline`이 적용됐다면 `pci=hpiosize=0` 포함 |

도우미를 설치했다면 `sp9-ctl status`로 데몬의 모든 속성을 볼 수 있다. `Device`가 `surface-pro-9`인지 확인한다.
패키지로 설치했다면 `sp9-ctl packages`로 패키지 버전, 실행 중인 커널의 DKMS 모듈, 업데이트 명령을 확인한다.
"not covered"가 나오면 [커널 업데이트](#커널-업데이트)를 본다.

PSR, 회전, 카메라를 확인하거나 전체 보고서를 만들려면 [진단](#진단)을 따른다.
하드웨어가 실제로 동작하는지는 [시험 계획](test-plan.ko.md)에 따라 확인한다.

## 먼저 마주칠 알려진 한계

펜은 Bluetooth 없이도 그릴 수 있다. 꼬리 버튼, 배터리 잔량 표시, 햅틱을 쓰려면 페어링한다.
볼륨은 "Speakers" 필터로 조절하고 원시 싱크는 100 %로 둔다. 터치로는 절전 상태에서 기기를 깨울 수 없다.
카메라, 오디오, 전력, 펌웨어 등은 [기능별 동작과 한계](install-reference.ko.md#먼저-마주칠-알려진-한계)를 본다.

## 설치를 이루는 것

[구성 요소 비교표](install-reference.ko.md#설치를-이루는-것)에서 설치 방법별 차이를 확인한다.
다운로드와 설치는 패키지 관리자나 Nix가 맡는다.

### 패키지

`sp9`는 플랫폼 파일, 도우미, 터치 데몬을 설치하고 iptsd를 교체한다. apt는 기본적으로 권장 패키지까지 설치한다.
Arch에서는 이름을 명시해야 한다. 선택 기능과 의존성은 [패키지 목록](install-reference.ko.md#패키지)을 본다.

### 커널 업데이트

NixOS는 flake에서 커널 버전을 고정한다. Debian, Ubuntu, Arch에서는 업데이트 전에 `/usr/src/sp9-*/kernels`를 확인한다.
패치를 유지하려면 `sp9-dkms` 목록에 새 릴리스가 들어갈 때까지 커널 버전을 고정한다. 지원 범위 밖의 커널에서는
DKMS가 빌드를 건너뛰고 기본 모듈이 로드된다. [커널 고정 방법과 적용되지 않는 패치](install-reference.ko.md#커널-업데이트)를 참고한다.

## 진단

PSR과 가속도계 규칙을 확인한다.

```sh
sudo cat /sys/kernel/debug/dri/0000:00:02.0/i915_edp_psr_status    # "PSR mode: PSR1 enabled"
cat /sys/bus/iio/devices/iio:device*/in_accel_hysteresis 2>/dev/null   # 0: the sensor rule applied
```

**카메라.** `sp9-libcamera` 패키지를 설치했다면 `/usr/lib/sp9-libcamera/bin/cam -l`로 패키지에 포함된 라이브러리를
확인한다. NixOS나 소스 설치에서 패치한 libcamera를 쓴다면 `cam -l`을 실행한다.
전면이나 후면 카메라가 목록에 없으면 [카메라 설정을 확인한다](troubleshooting.ko.md#앱이-전면-또는-후면-카메라를-찾지-못한다).

**설치 후 점검**은 시스템 설정을 바꾸지 않는다. 아래에서 설치 방법에 맞는 명령 하나를 실행한다.[^check-path]
어느 배포판에서든 자동으로 점검할 수 있는 항목을 모두 수집한다. 실행할 때마다
`~/sp9-check-<host>-<id>/` 디렉터리를 새로 만들고 마지막에 경로를 출력한다.

| 시스템 | 명령 |
|---|---|
| Debian, Ubuntu | `sudo /usr/libexec/sp9-helper/post-install-check.sh` |
| Arch | `sudo /usr/lib/sp9-helper/post-install-check.sh` |
| NixOS, 소스에서 설치 | 저장소 루트에서 `sudo tools/linux/post-install-check.sh` |

출력된 경로에서 `summary.txt`를 먼저 읽고 항목별 파일을 살펴본다. 저장 위치를 지정하려면
스크립트의 첫 인자로 새 디렉터리 경로나 비어 있는 디렉터리 경로를 넘긴다.

도우미가 있으면 `sp9-ctl diagnostics`로 같은 결과를 tar.gz 보고서로 받을 수 있다.

요약에는 항목마다 `MATCH`, `DIFF`, `MISSING`, `INFO`, `SKIP` 중 하나가 표시된다. `SKIP`은 root 권한이나
필요한 도구가 없어 건너뛴 항목이다. `MATCH`는 값이 조사 기록과 일치한다는 뜻이다.
실제 동작은 [시험 계획](test-plan.ko.md)에 따라 확인한다.

**공유하기 전에 보고서를 읽어 본다.** 수집기는 MAC 주소, UUID, 시리얼 번호, Wi-Fi 네트워크 이름을 가린다.
페어링된 Bluetooth 장치 중 펜을 제외한 장치의 이름도 뺀다. 커널 로그, ACPI 테이블, 펌웨어 버전 등
기기 정보는 보고서에 남는다.

[^check-path]: `sp9-helper` 패키지가 점검 스크립트를 설치한다. NixOS나 소스에서 설치한 경우에는
    저장소를 복제한 디렉터리에서 실행한다(`git clone https://github.com/joonhoekim/surface-pro-9-linux`).

## 본 것 보고하기

기기에서 직접 시험한 결과가 있으면 미확인 항목을 검증할 수 있다. Debian testing과 Ubuntu 26.10은 아직 기기에서 시험한 결과가 없다.

- [시험 계획](test-plan.ko.md)의 한 항목을 시험했다면
  [Test result](https://github.com/joonhoekim/surface-pro-9-linux/issues/new?template=test-result.yml) 이슈 양식을 쓴다.
- 내 기기에서 동작하는 기능을 종합해서 보고하려면
  [Device reports](https://github.com/joonhoekim/surface-pro-9-linux/discussions/categories/device-reports) 토론에 올린다.

배포판과 릴리스, `uname -r`과 `sp9-ctl packages`의 출력,[^packages-output] Secure Boot 사용 여부,
DKMS 키 등록 여부, 실행 중인 터치 데몬(`sp9-digitizerd` 또는 iptsd)을 적는다.
카메라를 시험했다면 `sp9-libcamera` 설치 여부도 적는다. 측정하거나 관찰한 내용은 시험 계획에 따라 기록한다.

[진단](#진단)으로 대부분의 정보를 수집할 수 있다. 게시하기 전에 [출력을 검토한다](../CONTRIBUTING.ko.md).

[^packages-output]: 패키지 버전과 로드된 `sp9-dkms` 모듈을 보여 주며, 필요하면 Secure Boot 안내도 표시한다.
