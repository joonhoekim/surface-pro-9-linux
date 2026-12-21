<!-- source-blob: 511d2fd70991 -->
# 저장소 구성

설치하려면 [배포판별 안내](install.ko.md)부터 읽는다. 코드를 수정하려면 아래에서 해당 구성 요소를 찾고,
패치를 제출하기 전에 [기여 방법](../CONTRIBUTING.ko.md)을 확인한다.

## 커널과 배포판 패키지

| 작업 | 참고할 문서와 파일 |
|---|---|
| 커널 검토와 빌드 | [패치 시리즈와 설정](../kernel/README.ko.md) · [패치별 출처와 상태](../kernel/PROVENANCE.ko.md) |
| linux-surface 커널용 모듈 빌드 | [DKMS 패키지와 지원 커널](../dkms/README.ko.md) |
| 패키지 빌드, 시험, 배포 | [Debian, Ubuntu, Arch 패키징](../packaging/README.ko.md) · [libcamera 패키징](../packaging/libcamera/README.ko.md) · [릴리스 절차](releasing.ko.md) |
| NixOS 설정 변경 | [모듈 옵션과 flake 출력](nixos.ko.md) · [flake.nix](../flake.nix) · [nix/module.nix](../nix/module.nix) |

## 기기 서비스와 설정

| 구성 요소 | 파일과 문서 |
|---|---|
| 기기 도우미 | [설정 앱과 CLI](helper.ko.md) · [D-Bus 서비스와 권한](helper-reference.ko.md) |
| 터치와 펜 | [sp9-digitizerd](digitizerd.ko.md) · [디지타이저 라이브러리](../helper/crates/sp9-digitizer/README.ko.md) · [iptsd 패치](../userspace/iptsd/README.ko.md) |
| Slim Pen 2 도구 시제품 | [햅틱, 연결, 속도 피드백 도구](../userspace/pen/README.ko.md) |
| 카메라 | [노출, 영상 처리, 후면 자동 초점을 위한 libcamera 패치](../userspace/libcamera/README.ko.md) |
| 배포판 공통 설정 | [오디오 필터, 터치 프리셋, initramfs, 커널 매개변수, 설치 스크립트](../userspace/platform/README.ko.md) |

## 측정과 조사

- [하드웨어 사양](hardware.ko.md)이나 [윈도우 장치 목록](reference/README.ko.md)에서 부품을 확인한다.
- [리눅스와 윈도우의 차이](research/gaps/README.ko.md)를 비교하거나 윈도우의 항목별 제어 방식을 살펴본다.
  [전력과 냉각](research/control/power-thermal.ko.md) · [절전](research/control/standby.ko.md) ·
  [충전](research/control/battery-charging.ko.md) · [디스플레이](research/control/display.ko.md) ·
  [입력](research/control/input.ko.md) · [Type Cover](research/control/typecover.ko.md) · [카메라](research/control/camera.ko.md)
- [자료를 수집](../tools/README.ko.md)하고 [시험을 실행](test-plan.ko.md)한 뒤 [결과를 비교](test-results.ko.md)한다.
