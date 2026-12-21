<!-- source-blob: 92a72c70530e -->
# 기기 도우미(sp9-helperd)

`sp9-helperd`는 Surface Pro 9(Intel)의 기기 설정을 D-Bus로 제공한다. `sp9-ctl`이나 별도로 설치하는
[설정 앱](#설정-앱sp9-settings)으로 조작한다. 이 기기의 NixOS에서 동작을 확인했다.

- [설치 상태 확인](#사용) 또는 [도우미 설치](#설치)
- [전원 프로필, 디스플레이, 키보드, 터치 설정 변경](#기능)
- [Slim Pen 2 연결, 진동 켜기, 힘 없이 쓰기](#펜)
- [진단 보고서 내보내기](#진단) 또는 [명령 예시](helper-reference.ko.md#명령-예시)와
  [기기에서 확인한 기능](helper-reference.ko.md#기능) 찾기

## 사용

활성 로컬 세션에서 다음 명령으로 상태를 확인한다. 모두 값을 읽기만 한다.

```sh
sp9-ctl status
sp9-ctl battery
sp9-ctl fan
```

`status`는 사용 가능한 모든 객체의 속성을 보여 준다. 스크립트에서는 `sp9-ctl --json status`를 쓴다.
`battery`로 충전량, 배터리 건강 상태, 충전 사이클, 어댑터 정격, 스마트 충전, UEFI 배터리 제한(읽기 전용)을 본다.
`fan`은 팬 회전수, SAM 온도, 팬이 요청한 속도로 도는지를 보여 준다. 스마트 충전과 팬 요청을 모두 쓸 수 없으면
`surface_aggregator_cdev` 모듈이 로드됐는지 확인한다.

## 기능

**전원 프로필.** 윈도우에서 AC 전원에 쓰는 기본 프로필을 선택하고, 적용 중인 표와 RAPL 영역별 실제 한도를
확인하려면 다음 두 명령을 차례로 실행한다. 데스크톱의 전원 모드는 세 단계뿐이라 이 프로필이 없다.

```sh
sp9-ctl profile balanced-performance
sp9-ctl limits
```

기본 설정에서는 프로필이나 전원이 바뀌면 도우미가 그에 맞춰 설정을 바꾼다. power-profiles-daemon이 프로필을
바꿀 때도 마찬가지다. 커널은 SAM 온도 프로필과 팬 프로필을 설정하고 도우미는 윈도우에서 측정한
[전력 한도와 EPP](helper-reference.ko.md#프로필-표)를 적용한다. `low-power`에서는 RAPL을 그대로 둔다.
EPP를 power-profiles-daemon에 맡기려면 `sp9-ctl epp off`를 실행한다.
표면 온도 보호와 팬 요청은 실험 기능으로 기본값은 꺼짐이다.

**그 밖의 설정.** 필요한 행을 골라 실행하고 `sp9-ctl status`로 결과를 다시 확인한다.

| 할 일 | 명령과 다음 단계 |
|---|---|
| Type Cover 백라이트 조절 | 먼저 `sp9-ctl kbd`로 지원하는 단계를 본다(LED는 0–3, hidraw는 0, 3, 6, 12). 예를 들어 `sp9-ctl kbd 3`은 양쪽에서 쓸 수 있다 |
| 패널 프로필 만들기 | `sp9-ctl icc`가 공장 보정값으로 `/var/lib/sp9/display/panel-native.icc`를 만든다. 데스크톱 설정이나 `colormgr`로 이 파일을 지정한다 |
| 화면이 꺼진 동안 터치 무시 | `sp9-ctl touch-off on`은 iptsd 가상 터치스크린에 적용된다. 기본값은 꺼짐이다. 설정이 켜지고 꺼지는 것만 확인했다 |
| 이번만 100 %까지 충전 | `sp9-ctl battery release`로 스마트 충전 일시 해제를 요청한다(미확인). 다시 켜는 일은 펌웨어가 맡는다 |

도우미는 드라이버를 추가하지 않으며 UEFI 변수는 읽기만 한다. 밝기, 자동 밝기, 주사율, VRR, 색 관리는
데스크톱이 맡는다. 커널 명령줄, initramfs, iptsd 프리셋, 스피커 처리는
[플랫폼 파일](../userspace/platform/README.ko.md)과 NixOS 모듈이 맡는다. 부팅에 도우미는 필요 없다.
PSR 부팅 옵션 `i915.enable_psr=1`은 플랫폼 설정이다. 도우미는 [정책을 지정](helper-reference.ko.md#명령-예시)할
때까지 드라이버 기본값을 유지한다.

## 펜

`sp9-ctl pen status`로 설정을 확인한다. [sp9-digitizerd](digitizerd.ko.md)가 실행 중이면 펜이 인식 범위 안에 있는지,
접촉 여부, 도구, 펜 끝 신호, 기준값, 카운터도 보인다. 이미 연결된 펜은 [필기 햅틱](#필기-햅틱)부터 본다.

### 커버로 연결하기

1. 블루투스를 켜고 Type Cover의 펜 수납부에 펜을 넣는다. 커버 결합에는 커널 패치 0023과 관리자 인증이 필요하다.
2. `sp9-ctl pen couple`을 실행한다. 새 펜은 페어링하고, 본딩은 있지만 연결이 끊긴 펜은 확인해서 깨운다.
   연결된 펜은 그대로 둔다.
3. `CoupleResult`가 `coupled`, `connected`, `already-coupled` 중 하나인지 확인한다. `coupling-unavailable`,
   `coupled-no-hid` 등 다른 값이 나오면 [결합 결과](helper-reference.ko.md#결합-결과)를 본다.
4. 펜을 넣을 때마다 자동으로 연결하려면 `sp9-ctl pen auto-couple on`을 실행한다(기본값은 꺼짐).

**다른 운영체제에서 페어링한 뒤**에는 저장된 블루투스 키가 맞지 않을 수 있다. 자동 교체는 아직 검증하지
못했고, 한 번은 도우미가 이 상태를 알아보지 못했다. 기존 본딩이 무효임을 알고 있고 펜이 `no-answer`로
계속 연결되지 않으면 커버에 펜을 넣고 관리자 권한으로 `sp9-ctl pen couple --force`를 실행한다.
**연결이 끊긴 펜의 본딩을 확인 없이 지우므로 페어링에 실패하면 본딩이 남지 않는다.**
본딩이 없는 시스템에서는 `pen couple`만 쓴다. 여기서 키를 교체하면 다른 시스템의 키도 무효가 된다.

### 필기 햅틱

**속도 피드백과 `surface-pen-feedback`을 함께 실행하지 않는다.** 둘이 디지타이저의 같은 값을 덮어쓴다.
잠금으로도 막을 수 없다. NixOS에서는 `helper.enable`을 켜면 부팅 때 `pen.feedbackService`를 시작하지 않고 경고한다.

1. `sp9-ctl pen ink on`으로 햅틱을 켠다(기본값은 꺼짐). 한 획을 그어 본다. 펜 끝이 닿으면 진동하고 떼면 멈춘다.
   지우개 끝이 닿으면 한 번만 진동한다. 연속 진동에는 `sp9-ctl pen speed on`이 필요하다(기본값).
2. `sp9-ctl pen strength 150`으로 세기를 조절한다. 범위는 약 2–200 %이며 윈도우 기본 세기는 100 %다. 이 기기에서 30 %는 느껴지지
   않았고 200 %는 100 %보다 뚜렷이 강했다.
3. 햅틱과 속도 피드백을 함께 끄려면 `sp9-ctl pen ink off`를 실행한다.

필기 햅틱과 속도 피드백은 이전 프레임으로 동작을 확인했다. 바뀐 `8e a5` 프레임, 300 mm/s 속도 배율,
불감대, 파형 선택은 기기에서 아직 확인하지 않았다. 기본 파형은 `brush`로 바뀌었다.
예전 파형은 `sp9-ctl pen waveform ink`로 고른다. 자세한 값은 [펜 설정](helper-reference.ko.md#펜-설정)에 있다.

### 힘 없이 쓰기

가볍게 쓴 획이 빠지면 `sp9-ctl pen zero-force`로 설정을 확인한다. 기본값은 켜짐이다. 터치 데몬이 기준 신호를
학습할 수 있도록 힘을 주어 몇 획 쓴다. 펜 끝 신호가 기준의 85 %에 이르면 접촉이 시작되고 75 % 미만이면
끝난다. 보고하는 최소 압력은 3 %다. 획이 이어지거나 펜을 띄워도 그려지면 임계값을 높이거나
`sp9-ctl pen zero-force 85 75`로 기본 임계값을 복원한다.

`sp9-digitizerd`는 재시작 없이 값을 받는다(측정). [패치한 iptsd](../userspace/iptsd/README.ko.md)에서는
도우미를 통한 적용을 아직 확인하지 않았다. 드롭인이 바뀌면 iptsd가 다시 시작되어 터치와 펜이 잠시 멈춘다.
패치하지 않은 iptsd는 이 키를 무시한다. [위치 예측](digitizerd-internals.ko.md#13-위치-예측)은
`sp9-digitizerd`만 지원한다. 기본값은 꺼짐이며 도우미를 통한 동작은 미확인이다.

## 프런트엔드

CLI와 앱은 같은 [D-Bus API](helper-reference.ko.md#d-bus-api)와 권한을 쓴다.

### 설정 앱(sp9-settings)

앱을 설치했다면 `sp9-settings`로 열거나 `sp9-settings --page pen`으로 펜 페이지를 바로 연다.
GTK4/libadwaita로 만든 독립 앱으로 [사용 가능한 기능의 페이지](helper-reference.ko.md#설정-앱)만 보인다.
기기에서 창이 열리는 것은 확인했다. 개별 항목 조작은 미확인이다.

## 권한

데몬은 root로 실행되며 호출마다 polkit으로 권한을 확인한다. 활성 로컬 세션에서는 전력 한도, 표면 온도 보호,
스마트 충전 해제, 햅틱 등 일상 설정을 비밀번호 없이 바꿀 수 있다.
팬 요청, PSR 정책(debugfs), 진단, 펜 결합(자동 결합 켜기 포함), 설정 다시 읽기에는 관리자 인증이 필요하다.
인증은 세션 동안 유지된다. 동작 목록은 `helper/data/io.github.joonhoekim.opendevicehelper.sp9.policy`에 있다.
로컬 정책은 `/etc/polkit-1/rules.d/`에서 바꿀 수 있다.

## 설정과 상태

바꾼 설정은 `/etc/sp9/helper.toml`에 저장된다. 기본값은 `helper/data/helper.toml.example`에 있다.
직접 편집한 뒤에는 `sp9-ctl reload`를 실행한다.

- 모르는 테이블과 키는 다음 저장 때 경고 없이 사라진다. 범위를 벗어난 값은 대개 기본값으로 돌아가며 저널에
  기록된다. 모르는 파형 이름은 그 값만 `brush`로 바뀐다.
- 문법이나 자료형에 오류가 있으면 모든 설정에 기본값을 쓴다. 다음에 설정을 바꿀 때 원본을 `helper.toml.bad`로
  보관하고 파일을 덮어쓴다.
- 보고서, ICC 프로필, 펜의 FastHostId는 `/var/lib/sp9`에 있다. 키보드 백라이트 단계와 팬 요청은 펌웨어가
  유지하며 도우미가 저장하지 않는다. 팬 요청이 허용되어 있으면 도우미가 시작할 때 요청을 철회한다.

## 진단

`sp9-ctl diagnostics`를 실행하고 출력된 경로를 확인한다. 읽기 전용 설치 후 점검에 커널 로그, debugfs,
ACPI 테이블이 포함되므로 관리자 인증이 필요하다. MAC 주소, UUID, 일련번호, Wi-Fi 네트워크 이름은 가린다.
보고서 `/var/lib/sp9/diagnostics/check-<time>.tar.gz`는 호출자 소유이고 root와 호출자만 읽을 수 있다.
최근 다섯 개만 보관한다.

## 설치

[NixOS](nixos.ko.md)에서는 모듈에서 도우미를 켠다.

```nix
hardware.surface-pro-9.helper.enable = true;
```

**소스에서 설치할 때**는 Rust 1.89 이상을 준비하고 저장소 루트에서 시작한다. NixOS 외의 배포판에서는
설치 스크립트를 시험하지 않았다. 시스템에 직접 설치하려면 root 권한과 SKU `Surface_Pro_9_2038`이 필요하다.
전력 한도와 SAM 요청이 이 기기에만 맞으므로 유닛도 `ConditionFirmware=`로 기기를 확인한다.

```sh
cd helper
cargo build --release
```

GTK는 선택 사항이다. 설정 앱도 설치하려면 GTK 4.12와 libadwaita 1.5 이상의 개발 파일을 준비하고
설치 전에 `cargo build --release -p sp9-settings`를 실행한다.

**다음 중 하나만 실행한다.** 터치와 펜을 맡는 데몬은 하나만 실행할 수 있다. 두 방식 모두 `/usr/local`에
프로그램을, `/etc/systemd/system`에 유닛을 설치하고 `sp9-helperd`를 활성화하고 시작한다.

| 터치·펜 데몬 | `helper/`에서 실행할 명령 |
|---|---|
| [sp9-digitizerd](digitizerd.ko.md) (기본값) | `sudo ./install.sh`는 iptsd를 멈추고 udev가 시작하지 못하게 `iptsd@.service`를 마스크한다. 이어서 `sp9-digitizerd`를 활성화하고 시작한다 |
| iptsd 유지 | `sudo ./install.sh --keep-iptsd`는 `sp9-digitizerd`를 설치만 하고 활성화하지 않는다 |

[설치 상태를 확인한다](#사용). 나중에 스크립트로 설치한 도우미를 지울 때는 `sudo ./install.sh --uninstall`을 쓴다.
스크립트가 iptsd를 마스크했다면 해제한다. `/etc/sp9`의 설정, `/var/lib/sp9`의 보고서, iptsd 드롭인은 남는다.

## 시험

[시험 명령과 범위](helper-reference.ko.md#시험), [기기에서 확인할 순서](helper-reference.ko.md#리눅스에서-아직-확인할-것)를 본다.
