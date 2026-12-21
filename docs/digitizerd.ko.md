<!-- source-blob: fa3fda733d9c -->
# 디지타이저 데몬(sp9-digitizerd)

`sp9-digitizerd`는 Surface Pro 9(Intel)의 디지타이저(`045E:0C52`)가 보내는 원시 리포트를 터치와 펜 입력으로 바꾼다.
절전 중에도 가상 입력 장치를 유지하고 도우미에서 바꾼 설정을 재시작 없이 적용한다.
NixOS의 기본 데몬은 여전히 iptsd다.

- [데몬 설치](#설치와-운영) 또는 [입력 확인과 설정 변경](#입력-확인과-설정-변경)
- [위치 예측 사용](#위치-예측) 또는 [입력 문제 해결](#문제-해결)
- [설정 파일, D-Bus, 시험 기록 찾기](#구현과-측정-기록)

<a id="1-상태"></a>

## 상태

NixOS 시험 기기에서 서비스는 부팅할 때 시작한다. 터치, 펜 필기, 지우개 끝, 측면 버튼, 도우미의 펜 햅틱이 동작한다.
절전에서 복귀한 뒤 데몬이 새 hidraw 노드를 찾아 입력이 이어졌다[^node-boots]
([측정 기록](digitizerd-internals.ko.md#12-설치와-운영), [시험 기록](test-results.ko.md)의 TOUCH-1과 PEN-4).

[^node-boots]: 두 번의 부팅에서도 노드 번호가 달랐다(처음은 hidraw7, 다음은 hidraw0).

**노드가 바뀌지 않은 채** raw 모드로 다시 들어가는 동작, 이 데몬을 쓸 때 설정 앱의 슬라이더, 위치 예측은 기기에서
아직 확인하지 않았다. 손가락 탭이 [펜 접촉으로 잘못 인식](#접촉-상태)되는 경우가 남아 있다.

<a id="12-설치와-운영"></a>

## 설치와 운영

아래에서 한 가지를 고른다. 디지타이저는 데몬 하나만 읽어야 한다.

- **NixOS.** [Surface Pro 9 모듈](nixos.ko.md)에서 `touch.enable`을 켜 둔 채
  `hardware.surface-pro-9.touch.daemon = "digitizerd";`로 설정한다. `sp9-ctl`도 쓰려면
  `hardware.surface-pro-9.helper.enable`을 켠다. [설정을 적용한다](install-nixos.ko.md).
  iptsd를 계속 쓰면서 패키지만 설치하려면 `touch.daemon = "iptsd"`를 유지하고 `digitizerd.package = true`로 설정한다.
- **[Debian과 Ubuntu](install-debian-ubuntu.ko.md) 또는 [Arch Linux](install-arch.ko.md).** 배포판별 안내에 따라
  `sp9`을 설치한다. 의존성으로 설치되는 `sp9-digitizerd`가 iptsd를 대체한다. Debian과 Ubuntu에서는 서비스가
  자동으로 시작된다. Arch에서는 `sudo systemctl enable --now sp9-helperd sp9-digitizerd`를 실행한다.
- **[소스에서 설치](install-from-source.ko.md).** 필요한 패키지를 설치한 뒤 `helper/`에서 `cargo build --release`를
  실행하고 이어서 `sudo ./install.sh`를 실행한다. [설치 스크립트](../helper/install.sh)가 `iptsd@.service`를 마스크하고
  데몬과 도우미를 시작한다. iptsd를 계속 쓰려면 설치 명령을 `sudo ./install.sh --keep-iptsd`로 바꾼다.

### 입력 확인과 설정 변경

1. `systemctl status sp9-digitizerd.service`를 실행해 `active (running)`인지 확인한다.
2. 화면을 터치하고 펜으로 써 본다. [도우미](helper.ko.md)를 설치했다면 펜을 화면에 띄웠을 때와 펜 끝을 댔을 때
   각각 `sp9-ctl pen status`를 실행한다. 도구, 근접 여부, 접촉 상태, 리포트 수를 확인한다.
3. `sp9-ctl pen zero-force`로 힘을 주지 않고 쓸 때의 접촉 설정을 읽는다. 값을 바꾸려면
   `sp9-ctl pen zero-force on`이나 `sp9-ctl pen zero-force off`를 실행한 뒤 다시 읽는다.

도우미는 다음 시작 때 쓸 설정을 저장하고, 실행 중인 데몬에는 [D-Bus](digitizerd-internals.ko.md#6-d-bus-서비스)로
변경을 전달한다. 시험 기기에서 힘을 주지 않을 때의 접촉 설정을 바꾸자 프로세스 ID가 그대로인 채 새 값이 적용됐다.
버스에 데몬이 없으면 도우미는 드롭인이 바뀌었을 때 iptsd를 다시 시작한다.

<a id="13-위치-예측"></a>

## 위치 예측

위치 예측을 켜면 펜 끝과 그려진 선 사이의 거리가 줄어든다. **예측이 빗나가면 그 오차가 획에 남는다.**
기본값은 꺼짐이고 [캡처 재생](digitizerd-internals.ko.md#13-위치-예측)으로만 시험했다.
화면에 닿은 펜 끝에만 적용한다. 호버와 지우개에는 적용하지 않는다.

1. `sp9-ctl pen predict`로 현재 값(0–30 ms)을 읽는다.
2. `sp9-ctl pen predict 7.5`로 한 표본만큼 앞선 위치를 써 본다. 선을 빠르게 긋고 작은 글자와 점을 쓴다.
   선 끝이 꺾이는지, 글자 모서리가 둥글어지거나 튀어나오는지, 점이 길게 늘어지는지 본다.
3. 예측 시간을 줄이려면 `sp9-ctl pen predict 4`를, 끄려면 `sp9-ctl pen predict off`를 실행한다.

## 문제 해결

서비스가 hidraw나 uinput을 열지 못하면 `journalctl -b -u sp9-digitizerd.service`로 로그를 보고 유닛의
[`DevicePolicy`와 `DeviceAllow`](digitizerd-internals.ko.md#12-설치와-운영)를 확인한다.
Rnote에서 펜을 치운 뒤에도 지우개 포인터가 남을 때가 있다. 남은 포인터는 아무 동작도 하지 않는다.
캡처 4개 모두에서 데몬은 `BTN_TOOL_RUBBER 0`을 보냈고, 같은 설정의 iptsd(패치 0001–0017)에서도 같은 증상을 관찰했다.

<a id="14-터치와-펜이-같이-멈출-때"></a>

### 터치와 펜이 같이 멈출 때

1. 입력이 멈춘 상태에서 재부팅하거나 절전 모드로 들어가기 전에 저장소 루트에서
   [`tools/linux/digitizer-snapshot.sh`](../tools/linux/digitizer-snapshot.sh)를 실행한다.
   안내에 따라 손가락으로 화면을 문지르고 펜을 움직인다(기본 8초).
2. 출력 디렉터리의 `summary.txt`를 읽는다. 같은 시간 동안 집계한 ithc 인터럽트 수, hidraw 바이트 수, 데몬 카운터,
   evdev 바이트 수를 비교할 수 있다. 펜의 Bluetooth 주소가 들어갈 수 있으니 **공유하기 전에 로그를 확인한다.**
3. RX 데이터가 대기 중인데 ithc 인터럽트가 없으면 절전 모드에 들어갔다가 복귀한다. 패치 0033이 없는 커널에서는
   [`tools/linux/ithc-rearm.sh`](../tools/linux/ithc-rearm.sh)로 재시작 없이 인터럽트를 복구할 수도 있다.
   이 스크립트는 debugfs를 통해 컨트롤러 레지스터에 값을 쓴다. root 권한이 필요하고 lockdown이 꺼져 있어야 한다.

패치 0033은 데이터가 대기 중이고 지난 타이머 확인 이후 인터럽트 스레드가 실행되지 않았으면
`rx data pending without an interrupt`를 기록한다.
[인터럽트를 일부러 누락한 시험](digitizerd-internals.ko.md#14-터치와-펜이-같이-멈출-때)에서는 입력이 이어졌다.
실제로 멈췄을 때 복구되는지는 아직 확인하지 못했다.

<a id="15-호버-잡음과-오래된-힘-확인-횟수"></a>

### 호버 잡음과 오래된 힘 확인 횟수

#### 접촉 상태

펜을 화면에 띄운 채 다른 손으로 탭하면 펜이 닿은 것으로 잘못 인식할 수 있다.
[캡처 하나를 재생](digitizerd-internals.ko.md#접촉-상태)한 결과, 수정 뒤 잘못된 접촉 표본은 1238개에서 3개로 줄었다.
오인식이 모두 사라지지는 않았다.

#### 고정 호버

펜을 고정해도 포인터가 움직일 수 있다. [호버 필터](digitizerd-internals.ko.md#고정-호버)를 적용하자 재생에서 떨림이 줄었다.
다만 지연이 생기고 작은 움직임에 반응하지 않는 구간이 있다. 실제로 포인터를 움직일 때의 감각은 기기에서 확인해야 한다.

<a id="2-구조"></a>
<a id="3-설정"></a>
<a id="4-iptsd와-다른-점"></a>
<a id="5-검증"></a>
<a id="6-d-bus-서비스"></a>
<a id="7-c-코드에서-찾은-결함과-개선-후보"></a>
<a id="8-참고-캡처의-실시간-스트림이-보여-주는-것"></a>
<a id="9-남은-결정"></a>
<a id="10-c-쪽이-바뀌면"></a>
<a id="11-이식-뒤에-고친-것"></a>

## 구현과 측정 기록

[구현 문서](digitizerd-internals.ko.md)에서 처리 과정과 iptsd와의 차이를 설명한다.
[설정 파일](digitizerd-internals.ko.md#3-설정), [D-Bus 인터페이스](digitizerd-internals.ko.md#6-d-bus-서비스),
[캡처 재생 시험](digitizerd-internals.ko.md#5-검증), [이식 뒤에 고친 것](digitizerd-internals.ko.md#11-이식-뒤에-고친-것)을 바로 볼 수 있다.
