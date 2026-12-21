<!-- source-blob: f088ce23e15d -->
# 설치 후 문제 해결

## 설정 페이지가 없거나 변경한 설정이 유지되지 않는다

활성 로컬 세션에서 `sp9-ctl status`를 실행한다.

- `Device`가 `surface-pro-9`과 다르면 다른 기기용 도우미가 실행 중일 수 있다. 일치하면
  `Features`를 확인한다. [설정 앱](helper-reference.ko.md#설정-앱)은 사용할 수 없는 기능의 페이지를 숨긴다.
- 변경할 때 암호를 물으면 [관리자 인증이 필요한 작업](helper.ko.md#권한)을 확인한다.
- 직접 편집한 뒤 설정이 초기화됐다면 **다른 설정을 변경하기 전에** `/etc/sp9/helper.toml`을 확인한다.
  구문이나 타입에 오류가 있으면 도우미는 기본값을 쓴다. 다음에 설정을 변경하면
  [원본을 `helper.toml.bad`로 저장하고 파일을 덮어쓴다](helper.ko.md#설정과-상태).

## 커널 업데이트 후 여러 장치가 작동하지 않는다

`uname -r`의 출력을 [설치 방식별 커널](install.ko.md#설치-점검)과 비교한다.
Debian, Ubuntu, Arch에서 도우미를 쓴다면 `sp9-ctl packages`를 실행한다.

- `not covered`는 DKMS가 해당 빌드를 건너뛰었다는 뜻이다. [빠진 수정 사항](install-reference.ko.md#커널-업데이트)을 확인한다.
- `failed`면 표시된 경로의 빌드 로그를 읽는다. `installed`인데 `not loaded`라면 Secure Boot를 확인한다.
  [Debian과 Ubuntu](install-debian-ubuntu.ko.md#4-커널-모듈sp9-dkms과-secure-boot)는
  [Arch](install-arch.ko.md#4-커널-모듈sp9-dkms과-secure-boot)와 Secure Boot 요구 사항이 다르다.

## 터치와 펜이 함께 멈췄다

iptsd를 쓴다면 [데몬 하나만 디지타이저를 읽는지](digitizerd.ko.md#설치와-운영) 확인한다.
`sp9-digitizerd`를 쓴다면 `systemctl status sp9-digitizerd.service`를 실행한다.

- 실행 중이면 [절전 모드로 들어가거나 재부팅하기 전에 멈춘 상태를 기록한다](digitizerd.ko.md#터치와-펜이-같이-멈출-때).
  로그에 펜의 Bluetooth 주소가 들어갈 수 있으니 공유하기 전에 검토한다.
- 서비스가 실패했다면 [저널에서 hidraw나 uinput 오류를 확인한다](digitizerd.ko.md#문제-해결).

## 펜으로 쓸 수 있지만 진동이 없다

필기는 Bluetooth 없이도 된다. 진동에는 페어링이 필요하다. 도우미를 쓴다면 `sp9-ctl pen status`를 실행한다.

- 커버를 통해 펜이 연결되지 않았다면 [`CoupleResult`](helper-reference.ko.md#결합-결과)를 찾아본다.
- 연결됐다면 `InkFeedback`을 확인한다. [필기 진동](helper.ko.md#필기-햅틱)은 기본적으로 꺼져 있다.
  **속도 피드백과 `surface-pen-feedback`을 동시에 실행하지 않는다.**

## 앱이 전면 또는 후면 카메라를 찾지 못한다

Ubuntu 24.04에서는 [카메라가 작동하지 않는다](install-debian-ubuntu.ko.md#5-카메라실험적).
`sp9-libcamera`를 쓴다면 `/usr/lib/sp9-libcamera/bin/cam -l`을 실행한다. NixOS나 소스 설치 환경에서
패치된 libcamera를 쓴다면 `cam -l`을 실행한다.

- 목록에 카메라가 빠져 있다면 [Debian과 Ubuntu](install-debian-ubuntu.ko.md#5-카메라실험적)
  또는 [Arch](install-arch.ko.md#5-카메라실험적)의 선택 패키지를 확인한다. NixOS에서는
  [모듈 기본값](install-nixos.ko.md#4-이-저장소의-모듈과-커널-켜기)을 확인한다.
- 둘 다 보이면 앱이 PipeWire를 쓰는지 확인한다. `sp9-libcamera`를 설치해도
  [배포판의 `cam`은 기존 라이브러리를 쓴다](../packaging/libcamera/README.ko.md#위험과-한계).

## 원인을 찾지 못했다면

[설치 후 검사](install.ko.md#진단)를 실행하고 `summary.txt`를 읽는다.
**[결과를 공유하기](install.ko.md#본-것-보고하기) 전에 보고서를 검토한다.** 커널 로그와 ACPI 테이블에
기기 정보가 남아 있다.
