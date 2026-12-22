<!-- source-blob: 1e29baaee135 -->
# 하드웨어 상태

항목별 동작 여부는 [요약 표](../README.ko.md#하드웨어-상태)에서 확인할 수 있다.
측정값과 제약은 아래에서 항목을 고르면 볼 수 있다.

- **화면과 입력** — [디스플레이](#디스플레이) · [터치](#터치) · [Slim Pen 2](#펜-slim-pen-2) · [Type Cover](#type-cover) · [버튼과 덮개](#버튼-태블릿-모드-덮개) · [센서](#조도-센서와-방향-센서)
- **영상과 소리** — [카메라](#카메라) · [스피커](#스피커) · [마이크](#마이크) · [그 밖의 출력](#그-밖의-출력)
- **전력과 발열** — [충전](#배터리와-충전) · [팬과 온도](#팬과-온도) · [성능 프로필](#성능-프로필과-발열) · [절전](#절전)
- **연결과 설정** — [USB-C](#usb-c) · [Wi-Fi](#wi-fi) · [블루투스](#bluetooth) · [기기 도우미](#기기-도우미) · [기타](#기타)

## 시험 조건

| 항목 | 시험한 구성 |
|---|---|
| 기기 | Intel Surface Pro 9 한 대(i5-1235U, 메모리 16 GB, 저장 공간 256 GB) |
| 시스템 | NixOS, 이 저장소의 커널 7.3.4(stable v7.3.4 + linux-surface 7.3 + [패치](../kernel/README.ko.md) 0001–0026)[^later-patches] |
| 펌웨어 | UEFI 24.103.143, SAM 6.603.139 |
| 액세서리 | Type Cover 붙임, Slim Pen 2 |
| 옵션 | NixOS 모듈의 `hardware.surface-pro-9.*`([nixos.md](nixos.ko.md)). 다른 배포판은 같은 파일을 설치한다([install.md](install.ko.md)) |
| 다른 배포판 | 패키지 경로는 각각 한 번씩 확인했다. [install.md](install.ko.md#지원)와 [test-results.md](test-results.ko.md) 끝의 표를 본다 |

**측정**은 로그나 수치로 확인한 내용이고 **관찰**은 기기에서 직접 보거나 듣거나 느낀 내용이다.
**추정**은 원인이나 결과를 아직 시험하지 않은 설명이고 **미확인**은 시험이 남았다는 뜻이다.

시험 ID는 [시험 계획](test-plan.ko.md)에서 확인한다. 문서끼리 내용이 다르면 동작 여부는 [시험 결과](test-results.ko.md),
커널 변경 사항은 [패치 목록](../kernel/PROVENANCE.ko.md)을 기준으로 삼는다.

[^later-patches]: 대부분의 결과는 0001–0022를 넣은 커널에서 측정했다. 그 뒤의 패치는 펜의 커버 결합과 재연결(0023,
    0024, Bluetooth), 카메라 센서의 게인 범위(0025, 0026), IR 카메라(0027–0031: 0029를 모듈로 올려 측정한 뒤,
    0001–0029와 0001–0031로 빌드해 부팅한 커널에서 측정)에만 관계한다.
    시험 결과의 각 행에 그 커널의 패치 범위를 적었다.

## 디스플레이

판정: 동작.[^display-open] 시험: DSP-1 통과, DSP-2 통과, DSP-3 통과.

- **측정.** 드라이버는 i915. `i915.enable_psr` 매개변수가 없으면 패널은 PSR1로 동작하고 `tainted`는 0이다.
  매개변수를 주면 커널이 taint된다.[^psr-measurement] PSR1 때문에 FBC는 꺼져 있다. 화면이 갱신되는 동안 PSR 상태는
  거의 언제나 IDLE이고, 유휴 상태에서 패키지는 1.6 W를 쓴다.[^display-power]
- **측정, 화면 모드.** EDID와 런타임 VBT는 윈도우에서 읽은 것과
  같다. 모드 2880×1920@60(preferred)과 @120이 둘 다 노출되고, `vrr_capable` = 1, `vrr_range` 30–120이며 DRRS는
  켜지지 않는다. 60 Hz와 120 Hz 사이 전환은 동작하고(10/10) 링크 속도가 바뀌므로 전체 modeset이다. 매번 화면이
  약 1.1 s 어두워진다.[^refresh-switch] VRR을 켠 120 Hz에서 16번의 부팅 동안 디스플레이 오류가 없었다.
- **측정, 패널 자체 갱신.** PSR은 데스크톱의
  VRR 설정에 따른다. VRR을 켜면 i915는 60 Hz와 120 Hz 모두에서 PSR을 끈 채로 둔다. VRR을 끄면 두 주사율 모두에서
  PSR1이 켜지고 정지 화면에서 패널이 자체 갱신한다(60 Hz에서 표본의 87 %가 SRDENT, 평소 사용 중 120 Hz와 60 Hz에서
  표본의 42 %와 33 %). VRR을 끈 120 Hz도 i915 오류 없이 동작한다.[^psr-vrr]
- **측정, 백라이트.** `intel_backlight`만 있다
  (type raw, max 96000). 쓴 값은 0과 1을 포함해 `actual_brightness`에서 그대로 읽히고, 드라이버는 0에서도 백라이트를
  켠 채로 둔다.
- **관찰.** 배터리에서 VRR을 끄고(PSR1) 120 Hz와 60 Hz에서 각각 5분씩 타이핑, 스크롤, 정지 화면을 보았을 때 깜빡임이
  없었다(DSP-1). AC에서는 사용 중 깜빡임을 느끼지 못했다.[^flicker-scope] 데스크톱의 밝기 키는 20단계로 내려가고
  올라가며, 가장 낮은 단계는 1920(2 %)이고 조절하는 동안 깜빡임이 없다. 2 %에서 화면은 백라이트가 켜진 채로
  어둡다(DSP-3). 실내 조명에서는 raw 밝기 0과 1에서 화면 내용이 보이지 않고, 어두운 방에서는 1과 2에서 겨우 보이므로
  raw 값은 데스크톱의 가장 낮은 단계보다 훨씬 아래까지 내려간다.[^backlight-min]

- **추정.** 이 기기에서 보고된 깜빡임의 원인이 PSR2라는 것. 확인된 것은 윈도우가 이 패널에서 PSR2를 끈다는
  것이다(`PSR2Disable=1`).
- **미확인.** 생성한 ICC 프로파일을 지정했을 때의 색 결과. 여기서 PSR이 전력을 아끼는지: 지금까지 화면을 켠 유휴
  측정의 편차가 그 차이보다 크다(남은 작업,
  [research/gaps/display-power.md](research/gaps/display-power.ko.md) 차이 1).
- **담당.** 패치 0014(이 패널에서 PSR2를 끄는 i915 quirk, PSR1은 남는다). 그 패치가 없는 커널에서는 플랫폼 파일이
  커널을 taint하지 않고 i915 debugfs로 PSR을 PSR1로 제한한다(기기에서 미확인).[^psr-fallback] 기기 도우미는 전원별
  PSR 정책을 정할 수 있고(`sp9-ctl psr`: AC 쪽은 동작, 배터리 쪽은 미확인), 패널의 고유 색역 ICC 프로파일을 쓴다
  (`sp9-ctl icc`: 파일이 만들어진다).[^icc]

- **조사.** [research/gaps/display-power.md](research/gaps/display-power.ko.md),
  [research/control/display.md](research/control/display.ko.md).

[^display-open]: ICC 프로파일의 색 결과는 시험하지 않았고, PSR의 전력 효과는 결론이 나지 않았다
    (미확인 항목에 적었다).

[^psr-vrr]: 배터리에서 데스크톱의 VRR 설정만 바꾸고 `i915_edp_psr_status`에서 읽었다. 5분 실행 동안 커널 로그에
    i915나 PSR 줄은 0이었다.

[^refresh-switch]: 60 Hz에서 HBR 2.7 Gbps, 120 Hz에서 HBR2 5.4 Gbps. 전환마다 1.03–1.14 s 어두웠다(i915 KMS 디버그
    로그의 백라이트 꺼짐·켜짐 줄로 잼). 링크 트레이닝은 매번 통과했다.

[^psr-measurement]: `PSR mode: PSR1 enabled`이고 부팅 로그에 "applying disable PSR2 quirk"가 있다. 매개변수는 taint
    플래그 64(안전하지 않은 i915 옵션이 설정됨)를 켠다. 매개변수를 준 부팅에서 읽은 값은 4160이었는데, 이는 그 64에
    그 부팅에서 함께 올린 트리 밖 시험 모듈의 4096을 더한 것이다.

[^display-power]: 화면이 갱신되는 동안 10 Hz로 300개 표본: IDLE 295, SRDENT 3. 60 s 유휴: PkgWatt
    1.6, Pkg%pc8 24–28, pc10 0.0.

[^backlight-min]: 두 관찰은 주변 밝기가 다르다. 0에서 화면이 켜져 있는지는 판단할 수 없었다.

[^flicker-scope]: AC, 60 Hz, PSR1에서 시험 계획의 절차가 아니라 사용 중에.

[^psr-fallback]: 구성 요소 `psr`, 옵션 `display.psr1`. 커널 매개변수 `i915.enable_psr=1`도 같은 일을 하지만 taint가
    생기며, locked-down 커널을 위해 남겨 둔다(`psr-param`, `kernelParams.psr`, 기본값 꺼짐). 둘 다 기기에서
    미확인이다.

[^icc]: UEFI 변수에 있는 공장 보정값으로 만든다.

## 터치

판정: 동작.[^touch-open] 시험: TOUCH-1, TOUCH-2, TOUCH-3, TOUCH-4, PEN-8 통과.

디지타이저의 원시 데이터를 입력 장치로 바꾸는 데몬은 둘이고, 옵션 `touch.daemon`으로 고른다.
이 저장소의 패치를 넣은 iptsd(기본값)와 이 저장소의 자체 데몬 `sp9-digitizerd`
([digitizerd.md](digitizerd.ko.md))다. 시험 기기는 `sp9-digitizerd`를 쓴다. 아래의 접촉 없는 상태 측정은
iptsd로 했다.

- **관찰.** `sp9-digitizerd`로 터치가 동작하고, 펜 필기, 지우개 끝, 측면 버튼, 기기 도우미의 펜 햅틱도
  동작한다(TOUCH-1). Xournal++와 Rnote에서 터치를 일상적으로 쓰는 동안 이상을 느끼지 못했다(TOUCH-1).
- **측정.** `sp9-digitizerd`는 재부팅 뒤 저절로 시작하고 ID로 디지타이저를 찾는다.[^hidraw-number]
  기기 도우미로 바꾼 펜 설정은 프로세스를 다시 시작하지 않아도 데몬에 닿는다. iptsd는
  `/etc/iptsd.conf`를 읽은 뒤 프리셋 `/etc/iptsd.d/surface-pro-9.conf`를 읽고 터치스크린 모드로 동작한다. 프리셋의
  임곗값으로 접촉 없이 유령 터치가 없었고, s2idle 주기 뒤에 커널 로그에 ithc 오류가 남지 않았다.[^touch-counts]
  패치 0018이 있으면 모든 Feature 응답이 요청한 리포트에 속한다.[^ithc-0018]
  데몬의 가상 장치 옆에 커널 쪽 입력 장치도 있고 컴포지터는 둘 다 연다. 펜과 손가락 접촉 동안 이벤트를 낸 것은
  데몬의 장치뿐이었다(PEN-8).[^kernel-duplicates]
- **측정, `sp9-digitizerd`.** 그 임곗값 24/20으로 가벼운 탭 정확히 10번과 세 손가락 스와이프 5번을 모두 잡았다
  (10/10, 5/5). iptsd 기본값 40/36으로는 1/10과 0/5였다(TOUCH-1).
  `DisableOnStylus`를 켜면 펜이 호버하는 동안 화면에 손바닥을 문질러도 터치 접촉이 0이고, 끄면
  4다(TOUCH-2). 복귀할 때마다 데몬은 디지타이저를 다시 열고, 손으로 확인한 모든 복귀 뒤에 터치와 펜이
  동작했다(TOUCH-3).[^digitizerd-resume]
- **측정 + 관찰.** 꺼진 화면에 손가락 탭이나 펜 획을 해도 기기가 s2idle에서 깨어나지 않는다
  (3/3, TOUCH-4). 예상한 대로다.[^touch-wake]
- **미확인.** 윈도우가 터치로 깨어나는지.
- **담당.** linux-surface의 ithc 드라이버, iptsd 또는 `sp9-digitizerd`. 프리셋
  [`userspace/platform/iptsd/surface-pro-9.conf`](../userspace/platform/iptsd/surface-pro-9.conf)(옵션
  `touch.enable`. `sp9-digitizerd`에는 같은 값이 들어 있다). 패치 0018(ithc: Feature 응답을 요청한 리포트 ID와
  맞춘다). 기기 도우미는 임곗값을 덮어쓸 수 있고 패널이 꺼진 동안 터치스크린을 막을 수
  있다.[^touch-helper]

- **조사.** [research/gaps/pen-touch.md](research/gaps/pen-touch.ko.md),
  [research/control/input.md](research/control/input.ko.md), [digitizerd.md](digitizerd.ko.md).

[^touch-open]: 예상한 대로 터치는 절전에서 기기를 깨우지 않는다(TOUCH-4). 윈도우가 터치로 깨어나는지는
    모른다.

[^hidraw-number]: hidraw 번호는 두 부팅 사이에 달랐다.

[^touch-counts]: 임곗값 24/20/5: 접촉 없이 150 s 동안 유령 터치 0. s2idle 17주기 뒤 커널 로그에 ithc
    "DMA RX timeout"이나 "failed to reset" 줄이 0이다.

[^ithc-0018]: 커널 로그에 `hid_input_report failed`나 `too short` 줄이 0이다.

[^kernel-duplicates]: `Intel Touch Host Controller Touchscreen`과 `… Stylus`. libinput은 이들을 터치 장치와
    태블릿으로 받는다. 펜 입력 8 s와 손가락 입력 8 s 동안 이들의 이벤트는 0이었고, 데몬의 장치는 펜 이벤트 5318개와
    터치 접촉 5개였다.

[^touch-wake]: 컨트롤러의 `power/wakeup`이 꺼져 있고, ithc는 절전 때 장치를 내리며 깨우기 설정이 없다.

[^digitizerd-resume]: 데몬은 디지타이저의 노드가 사라진 동안에도 입력 장치를 유지한다. RTC로 깨운 10주기에서
    복귀와 같은 초 안에 디지타이저를 다시 열었고, ithc "DMA RX timeout", "failed to reset",
    `hid_input_report failed` 줄은 0이었다. 손으로 확인: 덮개 복귀 4/4 뒤 터치와 펜, 전원 버튼 복귀 2/2 뒤 펜.
    한 번의 덮개 복귀에서 ithc가 `hid_input_report
    failed with -16` 줄 14개를 남겼다. 그 뒤에도 터치와 펜은 동작했다.

[^touch-helper]: `sp9-ctl iptsd`: iptsd에서 동작한다. 터치 임곗값을 `sp9-digitizerd`로 넘기는 것은 미확인이다.
    `sp9-ctl touch-off`: 설정은 바뀐다. 패널이 꺼졌을 때의 효과는 미확인이다.

## 펜 (Slim Pen 2)

블루투스 없이도 필기, 측면 버튼, 지우개가 동작한다. 꼬리 버튼, 배터리 잔량 표시, 햅틱을 쓰려면 펜을 페어링한다.
유휴 상태에서 연결이 끊긴 뒤 자동으로 다시 연결하려면 [커버를 통해 본딩](helper.ko.md#펜)한다.[^pen-open]
PEN-1부터 PEN-9까지 통과했다.

### 필기, 필압, 기울기

- **관찰, 필기.** iptsd용 펜 패치([userspace/iptsd](../userspace/iptsd/README.ko.md),
  0001–0017)를 넣으면 그림 앱에서 필기가 좋다.[^writing-feel] 측면 버튼을 누른 채 그리기가
  동작하고(PEN-3) 지우개 끝으로 지워진다(PEN-4). 지금 기기에서 쓰는 `sp9-digitizerd`에서도 같다. 지운 뒤 펜을
  떼면 한 그림 앱(Rnote)은 지우개 커서를 계속 보여 주지만, 데몬은 지우개가 사라졌다고 보고한다(`BTN_TOOL_RUBBER` 0,
  캡처 4/4). 그 커서는 앱과 데스크톱의 커서 처리 문제이고, Xournal++는 펜 호버 커서를 아예 보여 주지 않는다
  (PEN-4).[^eraser-cursor]
- **측정, 필기**: 원시 캡처를 재생해 같은 캡처에 대해 윈도우가 보고하는 것과 비교했다. 초당 위치 리포트 67개 대신
  133개, 중앙값으로 위치 0.04–0.05 mm 이내, 기울기 2° 이내.[^replay-numbers] 스타일러스 장치는 X 0..27389,
  Y 0..18259(0.01 mm), 압력 0..4096, 기울기 ±9000, `BTN_STYLUS`와 `BTN_TOOL_RUBBER`를 선언한다.
- **측정 + 관찰, 압력.** `sp9-digitizerd`에서 점점 세게 누르면 아주 세게 누르지 않아도 범위 끝인 4096에 닿는다.
  압력은 최대 힘보다 낮은 곳에서 포화한다(PEN-1).
- **측정 + 관찰, 기울기.** `sp9-digitizerd`에서 펜을 손으로 수직으로, 그리고 네 방향으로 약 45° 기울여 잡았다.
  기울기의 방향과 부호는 맞고, 크기는 39–48°로 읽히며, 정지 상태의 흔들림은 1° 이내다(PEN-2).[^tilt-check]

- **선택 사항, 기기에서 미확인.** `sp9-digitizerd`는 펜 위치를 몇 밀리초 앞서 보고할 수 있다
  (`sp9-ctl pen predict`, 기본값 꺼짐. 재생으로만 측정, [위치 예측](digitizerd-internals.ko.md#13-위치-예측)).

### 햅틱

- **관찰, 햅틱.** 출력 리포트 65로 보낸 클릭이 느껴진다. 호스트가 펜의 속도를 디지타이저에 되먹여 주면 획을 긋는
  동안 연속 잉크 파형이 윈도우에서와 거의 같게 느껴진다.[^haptic-reports] 기기 도우미가 `sp9-ctl pen ink on`으로
  이것을 한다. 그리는 동안 펜이 진동하고 떼면 멈춘다(관찰, 도우미만으로). `surface-pen-feedback`은 독립 실행형
  대안이다. 획이 빠를수록 더 세게 느껴진다(관찰). 도우미의 세기 설정은 윈도우처럼 펜에 쓰는 세기 바이트다
  (관찰).[^haptic-strength] 그 되먹임이 없으면 연속 파형이 느껴지지 않는다.[^no-feedback]
- **지우개 끝으로는** 연속 진동이 없다. 윈도우도 리눅스도 같다(관찰). 클릭만 느껴지고, 도우미는 지우개가 닿을 때
  클릭 하나를 쓴다(관찰: 의도대로 클릭 한 번).

### 블루투스 페어링과 재연결

- **측정.** 꼬리 버튼: 한 번 클릭 Meta+F20, 두 번 클릭 Meta+F19, 길게 누르기 Meta+F18. 손으로 하는 페어링이
  동작한다(2/2).[^manual-pairing] 그러면 BlueZ와 UPower가
  펜의 배터리 잔량을 보여 준다. 펜은 쓰지 않으면 50–80 s 뒤 스스로 연결을 끊는다(reason 0x13, 윈도우와 같다).
  터치 컨트롤러의 디스크립터에는 입력 리포트 84와 110(각 12 B)이 있는 FFF4:0001 컬렉션이 있다. 펜을 페어링해
  연결한 상태에서 8 s 동안 그렸을 때 그중 어느 것도 디지타이저에 도착하지 않았다
  (PEN-7).

- **측정, 커널 패치 0023**(처음에는 모듈로 올리고, 그다음 그 패치로 빌드해 부팅한 커널에서).
  - 커버의 펜 슬롯을 통한 본딩. 페어링 모드 없이 LE legacy OOB 페어링으로 한다.[^oob-coupling] 기기
    도우미가 이를 한다. 본드가 없는 펜을 커버에 넣으면 자동으로(`sp9-ctl pen auto-couple on`), 또는
    `sp9-ctl pen couple`로 한 번. BlueZ에서 Paired, Bonded, Trusted가 되고, bluetoothd를 다시 시작하지 않고 펜의
    HID가 붙었다. 본드가 없는 펜에서 `pen couple`은 첫 시도에 12번 중 12번 성공했고, 예전에 실패하던 상태에서는
    6번 중 6번 성공했다.[^couple-order] 본드가 있는 연결된 펜은 `already-coupled`를 준다.
  - 커버를 통한 결합에 필요한 것. 펜의 결합 주소는 펜의 값 하나와 호스트 주소의 XOR이고, 도우미는 그 값을
    커버 결합으로 만든 본드 하나에서 배운다. 윈도우에서 한 번 결합한 펜(본드를 `tools/linux/pen-bond-from-windows.py`로
    가져옴)이나 전에 이 도우미로 결합한 펜이다.
    그런 본드가 없으면 사용자가 주는 16바이트 결합 접두사(`/etc/sp9/pen-coupling-prefix`)가 필요하다.
    둘 다 없으면 `coupling-unavailable`을 보고한다. 페어링 모드(꼬리 버튼을 길게 누름)는 언제나 동작한다. 측정:
    전 결합의 본드에서 값을 배운 뒤 `pen couple --force` → `coupled`.
  - 재연결. 그렇게 본딩되고 호스트가 자기 identity key를 준 펜은 스스로 연결을 끊었다가, 집어 들어 그리면 다시
    연결되었다.[^reconnect-timing] 같은 부팅 안에서 다시 본딩된 펜도 패치 0024가 있으면 재연결된다(그 패치로
    빌드한 커널에서 측정).[^without-0024]
  - 커버 안의 본딩된 펜. 본딩 뒤 그 안에서 연결을 유지한다. 절전에서 복귀한 뒤에는 연결이 끊기고 스스로 돌아오지
    않는다.[^cover-key] 그러면 도우미는 다시 결합하는 대신 탐색(probe)한다. 요청했을 때와 자동으로 했을 때 모두
    결과는 본드를 유지한 `connected`였다.[^probe] 호스트 쪽에서 연결을 끊으면 펜이 30 s 넘게 응답하지 않으므로,
    도우미는 링크를 끊지 않고, 본드가 죽은 것이 증명되었을 때만 본드를 지운다.

  - 이렇게 본딩된 펜의 배터리 잔량은 100 %로 읽힌다(PEN-5).
  - 같은 기기의 다른 운영체제. 펜은 호스트 주소마다 본드를 하나 유지하고, 기기의 모든 시스템은 Bluetooth
    컨트롤러를 공유한다. Ubuntu 설치본에서 펜을 결합한 뒤 NixOS의 본드는 죽었고 도우미의 탐색은 이를 알아보지
    못했다.[^dead-bond] 펜을 커버에 넣고 `sp9-ctl pen couple --force`로 다시 결합할 때까지 펜은 연결되지
    않았다(측정). 윈도우에서 결합한 뒤에도 같다([helper.md](helper.ko.md)의 펜 절).
  - fail-closed 페어링. TK가 저장된 상태에서 펜이 OOB 플래그 없이 답하는 페어링은 Just Works로 넘어가지 않고
    패치 0023이 Pairing Failed(OOB Not Available)로 거부한다(`btmon`으로 측정, 연속 두 번).[^fail-closed]

### 알려진 제약

- **동작하지 않음.**
  - 페어링 모드로 본딩한 펜의 재연결. 유휴 끊김 뒤 펜이 다시 광고(advertise)하지
    않는다.[^no-advertise] Bluetooth 기능을 다시 쓰려면 펜을 다시 페어링 모드로 두어야 한다. 펜은 본딩 때 자기
    identity key를 준 호스트에게만 재연결 광고를 하는데, 이 페어링은 그렇게 하지
    않는다.[^firmware-check]
  - 디지타이저를 통한 자동 본딩. 디지타이저에 Feature 86과 112를 설정해도 값이 바뀌지 않고, 입력 리포트 84와
    110이 도착하지 않으며, 펜이 Bluetooth에 나타나지 않는다. 동작하는 경로는 커버다(위).
- **미확인.** 기기에서 측면 버튼 오검출 횟수(재생이 측정이다). 화면 가장자리, 손바닥, 다른 펜,
  회전한 화면. 연속 파형에 FastHostId가 필요한지. 도우미의 여러 경로.[^pen-helper-unverified] 설치된 상태의
  독립 유닛 `surface-pen-feedback.service`와 옵션 `pen.feedbackService`. 패치 0023의 responder와 Secure
  Connections 경로(컴파일 시험만). 펜의 개인 주소를 통한 결합 링크에 대한 도우미의 보호
  (가짜로만 시험).[^private-address]

### 펜 드라이버와 서비스

- **담당.** 그리기에는 `userspace/iptsd`의 패치를 넣은 iptsd 또는 `sp9-digitizerd`, 펜 끝 임곗값에는
  `userspace/platform`의 libinput quirk. 그리기에는 Bluetooth가 필요 없고, 꼬리 버튼, 배터리 잔량, 햅틱에는 필요하다.
  햅틱, 속도 되먹임, 커버 결합에는 기기 도우미([helper.md](helper.ko.md)의
  펜 절. 펜 햅틱과 자동 결합은 기본값 꺼짐). 커버 결합과 재연결에는 커널 패치 0023(LE legacy OOB
  페어링)과 0024(장치를 다시 페어링할 때 resolving list 항목을 바꿈). 도우미가 없는 시스템에는
  [userspace/pen](../userspace/pen/README.ko.md)의 시제품(`pen-haptic`,
  `surface-pen-connect`, `surface-pen-feedback`. 옵션 `pen.enable`, `pen.connectService`,
  `pen.feedbackService`, 기본값 꺼짐).
- **조사.** [research/gaps/pen-touch.md](research/gaps/pen-touch.ko.md),
  [research/gaps/pen-ble-trace.md](research/gaps/pen-ble-trace.ko.md),
  [research/gaps/pen-vendor-exchange.md](research/gaps/pen-vendor-exchange.ko.md).

[^writing-feel]: 가벼운 획이 사라지거나 끊기지 않고, 보통 필기 각도에서 느린 대각선이 더는 흔들리지 않으며
    (펜을 약 45°까지 눕히면 조금 남는다), 펜이 범위에 들어올 때 그림 앱이 선택 모드로 빠지지 않는다.

[^pen-open]: 화면 가장자리와 손바닥은 미확인이다. 원시
    캡처를 재생하면 윈도우가 보고하는 것과 0.05 mm, 2° 안에서 맞는다(아래).

[^tilt-check]: 각도기 없이. 30°와 60°는 하지 않았다.

[^eraser-cursor]: 데몬은 도구가 사라졌다고 보고한다. 아무것도 지워지지 않으며, 두 데몬 모두 같다.

[^replay-numbers]: [research/gaps/pen-touch.md](research/gaps/pen-touch.ko.md) 5절. 전에는 가장자리에서 위치가 최대
    0.94 mm 어긋났고 기울기는 9–32° 컸다. 가벼운 힘에서 압력 1.0배(전에는 1.8배).
    필기 캡처 두 개의 획 수는 19개 중 19개, 53개 중 50개. 패치 0015 뒤 곧은 모서리를 따라 그은 느린 획의 편차:
    보통 기울기에서 0.026–0.061 mm rms.

[^haptic-reports]: 클릭은 파형 서수 3, 잉크 파형은 세기 127의 서수 9다. 되먹임은 터치 컨트롤러의
    Feature 9다.

[^haptic-strength]: 30 %는 느껴지지 않고 200 %는 100 %보다 분명히 세다.

[^no-feedback]: 윈도우가 보내는 것으로 캡처된 바이트(`41 00 7f 09 00 00 00`)로도, 세기 255로도 느껴지지 않는다.
    Feature 65의 Auto Trigger로 쓰면 약하고 끊기는 진동만 난다.

[^manual-pairing]: 꼬리 버튼을 길게 누르면 펜이 페어링 모드가 되고 `NoInputNoOutput` 에이전트로 본딩된다.
    에이전트가 없으면 페어링이 `AuthenticationFailed`로 실패한다.

[^oob-coupling]: 호스트 주소를 커버에 쓰면 커버는 슬롯에 놓인 펜을 알린다. 호스트는 같은 16바이트 난수를 커버와
    커널에 페어링 키로 주고, 펜의 결합 주소(두 번째 주소: 펜의 값 하나와 호스트 주소의 XOR)에 연결해
    페어링한다.

[^couple-order]: 도우미는 먼저 펜에 키를 넘기고, 컨트롤러의 주소 해석(address resolution)을 끈 채 연결한다. 횟수는
    그 순서로 잰 것이고 각각 약 11 s 걸렸다. 예전에 실패하던 상태는 펜이 아직 컨트롤러의 resolving list에 있는
    상태다([helper-reference.md](helper-reference.ko.md)).

[^reconnect-timing]: 50 s 뒤 연결이 끊겼고, 집어 든 지 3.5 s 뒤 다시 연결되었다.
    0023을 넣고 부팅한 커널에서 재연결을 다시 확인했다.

[^without-0024]: 이것이 없으면 컨트롤러가 예전 identity key를 유지해서, 펜은 탐색(discovery) 스캔 뒤나 어댑터 전원을
    껐다 켠 뒤에야 돌아온다.

[^cover-key]: 키를 커버에 쓴 뒤에만 연결을 받는다.

[^probe]: 키를 커버에만 주고 연결하면 저장된 키로 암호화된다.

[^dead-bond]: 암호화 실패 없이 링크가 끊겼고, 결과는 `no-answer`, 본드는 유지되었다.

[^fail-closed]: User Confirmation Request도 New Long Term Key도 없었다. TK를 유지한 채 연속 두 번, 펜은
    페어링 모드([pen-vendor-exchange.md](research/gaps/pen-vendor-exchange.ko.md) 2.5절).

[^no-advertise]: 집어 들거나, 그리거나, 꼬리 버튼을 눌러도 하지 않는다. 2분 동안 필터 없이 스캔한 결과
    (광고 30 000개)에 윈도우에서 본 형태가 없고, `Device1.Connect()`는 시간 초과된다.

[^firmware-check]: 윈도우가 연결할 때마다 하는 16 B 교환은 펌웨어 업데이트 확인이고 이것과
    관계없다.

[^pen-helper-unverified]: 되먹임 프레임을 윈도우가 보내는 것과 맞추고 척도를 300 mm/s로 바꾼 상태에서 연속 파형이
    나는지. 도우미로 설정하는 잉크 파형 선택, 데드 존, 힘 0 접촉, 예측. `pen test`. 다른 시스템이 펜을 다시 결합한
    뒤의 자동 낡은 본드 경로(암호화 거부). 0023이 없는 커널에서의 `unsupported-kernel`.

[^private-address]: [pen-vendor-exchange.md](research/gaps/pen-vendor-exchange.ko.md) 2.5절의 기기 실행에서
    그런 링크는 생기지 않았다.

## 카메라

스택: 소프트웨어 ISP를 쓰는 libcamera의 simple 파이프라인이고, 앱에는 PipeWire와 WirePlumber를 거쳐 간다.
초기 측정은 nixpkgs가 배포하는 libcamera 0.7.2로 했다. 옵션 `camera.libcamera`
(기본값 켜짐)는 이제 [userspace/libcamera](../userspace/libcamera/README.ko.md)의 패치를 넣은 libcamera 0.8.0을
설치하며, 기기는 이것을 쓴다.

패치하지 않은 0.7.2에서는 카메라 앱에 세 가지 결함이 보였다. 일정한 간격의 보라색 줄, 틀리거나 흔들리는 노출,
후면 카메라의 초점 제어 없음(측정, CAM-7). 이들은 커널의 캡처 경로가 아니라 소프트웨어 ISP와 센서 드라이버가
알리는 게인 범위에 있었다([research/gaps/camera.md](research/gaps/camera.ko.md) 6절). 패치한 libcamera와 커널 패치
0025, 0026으로 줄이 사라지고 노출이 안정된다(측정).[^exposure-settles] 카메라 앱에서 두 카메라 모두
줄이 보이지 않고 밝기가 정상적으로 조절된다(관찰, CAM-2).

[^exposure-settles]: 시작 후 5–23 프레임 안에. `cam`과 PipeWire를 거쳐 측정했다.

### 전면 (OV5693)

판정: 동작. 시험: CAM-2 통과, CAM-7 통과, CAM-5 통과, CAM-3 실패, CAM-6 미확인.

- **측정.** 640x480, 1280x720, 1920x1080 요청에 대해 시퀀스 번호 누락과 sync 오류 없이 프레임이
  들어온다.[^front-frames] 영상은 바로 서 있고 초점이 맞다. 무엇을 요청하든 센서는
  2592x1944 모드로 동작한다. 패치한 libcamera에서는 노출이 더는 영상을 날려 버리지 않고, 이웃과 다른 열이나 행이
  없다.[^front-libcamera] 아날로그 게인 제어 범위는 16에서 992(패치 0025)로, 센서가 따라가는 범위다.
- **관찰.** 카메라 앱에서 영상에 보라색 줄이 없고 밝기가 정상적으로 조절된다.
  전면 카메라가 스트리밍하는 동안 전면의 LED가 켜지고, 후면 카메라는 후면의 LED를 켠다
  (CAM-5).[^privacy-led]
- **동작하지 않음.** 비닝된 1296x972 모드: flip 제어를 하나라도 켜면 모든 버퍼가
  `csi2-2 error: Frame sync error`로 실패하고, libcamera는 두 flip을 모두 켠다.[^binned-mode] 원인이 미확인이므로
  이 모드는 고치지 않았다. 패치 0020이 드라이버가 이 모드를 내놓지 않게 하고, 720p 이하 요청은
  전체 모드로 간다. CSI-2 packed 형식도 동작하지 않는다(모든 버퍼에 오류 플래그). libcamera 패치 0001은
  unpacked 형식만 쓴다.
- **측정.** 패치 0034가 없으면 `cam`의 출력에서 영상이 좌우로 뒤집혀 있다. ov5693의 `HFLIP` 제어의 극성이 반대다.
  리스트에 올라온 수정인 0034를 넣으면 영상이 바르게 읽히고 색이 치우치지 않는다. libcamera 패치 0011–0021을 넣으면
  같은 장면에서 전면 카메라의 밝기와 색이 윈도우와 약 3 % 안으로 맞고, 잡음은 윈도우의 4배다(전에는 25배)
  ([research/gaps/camera.md](research/gaps/camera.ko.md) 6.7).
- **미확인.** 패치가 없는 커널에서의 동작. 윈도우 대비 화질(CAM-6): 채도가 낮고 잡음
  제거가 없다.[^image-quality] 조명이 바뀔 때 노출이 어떻게 따라가는지(대신 틀린 값에서 시작하는 것을
  측정했다).
- **담당.** 패치 0001–0006(업스트림 v7.4 백포트: IPU6에서 OV5693의 non-continuous MIPI 클록), 0020, 0025.
  libcamera 패치.

[^front-frames]: 1280x720 28.6 fps로 120/120 프레임, 640x480 30/30, 1920x1080 28.65 fps로 90/90,
    `Frame sync error` 줄 0.

[^front-libcamera]: 노출 33 ms × 2.4x. 0.7.2는 10.4x에서 안정되어 영상을 날려 버렸다. 열·행
    검사는 640x480에서 2560x1440까지 다룬다.

[^binned-mode]: 두 flip을 모두 끄면 57 fps로 20/20 프레임이 들어온다. 센서가 180° 돌려 장착되어 있으므로
    libcamera가 flip을 켠다. 잃는 것은 flip 없는 57 fps 비닝 모드다.

[^privacy-led]: 프라이버시 LED GPIO는 스트리밍하는 동안 high, 그 뒤에 low가 된다: 측정.

[^image-quality]: 색 보정이 없어서(grey-world 화이트 밸런스, 색 보정 행렬 없음) 채도가 낮고,
    소프트웨어 ISP에는 잡음 제거가 없다.

### 후면 (OV13858)

판정: 동작. 시험: CAM-1 통과, CAM-4 통과.

- **측정.** 1920x1080, 1280x720, 3840x2160 프레임이 버퍼 오류 없이 들어온다.[^rear-frames] 렌즈
  장치(`dw9800k`)가 만들어지고, 쓴 초점 값이 VCM 레지스터에서 그대로 읽힌다.[^vcm-readback] 영상은
  약 400에서 800 사이에서만 바뀐다. 카메라를 쓰지 않을 때 센서와 VCM은 런타임 절전 상태다
  (패치 0021).[^rear-suspend] 패치 0022를 넣은 커널의 첫 부팅에서 렌즈 장치가
  만들어졌다(1/1 부팅). 아날로그 게인 제어 범위는 128에서 1984다(패치 0026).[^rear-gain] 패치한
  libcamera에서 노출은 7번째 프레임에서 안정된다.
- **측정, 자동 초점.** 패치한 libcamera는 카메라에 `AfMode`, `AfTrigger`, `LensPosition`을 준다.
  시작할 때 렌즈가 400–800을 차례로 지나가고 메타데이터가 상태를 보고한다.[^film]
- **관찰.** 필름을 떼면 후면 영상이 바로 서 있고 선명하며 자동 초점이 초점을 맞춘다(CAM-1,
  CAM-4). 카메라 앱에서 후면 영상에 보라색 줄이 없다.
- **측정.** 같은 장면에서 윈도우와 비교하면 libcamera 패치 0011–0027이 밝기를 윈도우의 60 %에서 85–90 %로
  올리고(최대 50 ms 노출, 렌즈 셰이딩 보정, 디지털 게인), 색을 약 3 % 안으로 맞추며, 색차 잡음을 윈도우 수준으로,
  세부를 윈도우의 약 45 %에서 70 %로 올린다(센서 전체 해상도). 시간 필터가 프레임 사이 잡음을 3분의 1 줄인다.
  자동 초점은 2.3 s 대신 약 0.7 s 걸린다.
  패치 0035를 넣으면 렌즈가 움직일 때 14–30 dB 조용하다. 패치 0036과 0037은 카메라가 켜질 때 부딪히는
  소리(45 dB)를 없애고, 꺼질 때 소리를 40 dB에서 10–17 dB로 줄인다
  ([research/gaps/camera.md](research/gaps/camera.ko.md) 6.7, 6.8).
- **미확인.** 렌즈 범위의 디옵터 눈금, 즉 자동 초점이 어느 거리에 어느 렌즈 위치를 고르는지
  ([`tools/linux/cam-af-check.sh`](../tools/linux/cam-af-check.sh)). 패치 0022가 렌즈 장치 없는 부팅을 없애는지는
  많은 부팅이 필요하다.[^lens-missing]
- **담당.** 센서를 위한 linux-surface의 카메라 패치. 패치 0011(펌웨어의 VCM 타입
  0x11을 `dw9800k`로 대응),[^vcm-mapping] 0021(렌즈는 open이 아니라 첫 초점 쓰기에서 전원이 켜진다), 0022
  (ov13858이 등록 전에 runtime PM을 켠다), 0026. libcamera 패치(자동 초점은 0007–0009). 옵션
  `camera.pipewire`는 대기 측정을 위해 WirePlumber의 libcamera 모니터를 끈다.

[^rear-frames]: 1920x1080 29.95 fps로 30/30 프레임, 1280x720 120/120, 3840x2160 10/10.

[^vcm-readback]: `focus_absolute`(0–1023)가 있다. 900은 `03 84`로 읽힌다.

[^rear-suspend]: 패치한 libcamera에서는 스트리밍 밖에서 렌즈 노드가 닫히고, 스트림이 끝난 뒤 3 s 안에 센서가
    다시 절전 상태가 된다.

[^rear-gain]: 전에는 자동 노출이 이것을 센서가 따라가지 않는 8191까지 올려서 밝기가 흔들렸다.

[^film]: 시험 기기의 후면 카메라에 불투명한 보호 필름이 아직 덮여 있을 때는 어느 렌즈 위치에서도 영상이
    선명해지지 않았다(CAM-4 실패 행). 그 흐림은 필름 때문이었다.

[^lens-missing]: 그 패치 전에는 두 번의 부팅 중 한 번 보였다.

[^vcm-mapping]: dw9719 드라이버의 DW9800K 설정으로 측정: VCM이 바인드되고, 초점 쓰기가 그 레지스터에서 그대로
    읽히며, 영상이 DAC 400–800에서 바뀐다. 정확한 부품은 확인되지 않았다.

### IR (VD55G0)

판정: 이 저장소의 커널에서만 동작(`sp9-dkms`에는 없음). 시험: CAM-8 통과.

- **측정.** 드라이버는 probe 때 모델 ID 0x4730, revision 0x1111(cut 1)을 읽는다. 센서는 미디어
  그래프의 CSI-2 포트 3에 있고, 이 센서가 있어도 전면과 후면 카메라는 프레임을 낸다(각 10/10).
  libcamera는 10비트 흑백 프레임(644×604)을 받는다. CSI-2 오류 0으로 90 프레임.[^ir-8bit] PipeWire는
  전면 카메라에 우선순위 800, 후면에 750, IR 카메라에 700을 주므로 앱은 전면 카메라를 기본으로
  유지한다.
- **관찰.** IR 조명 아래에서 어두운 방이 보인다.
- **측정, 조명.** 조명은 센서의 GPIO 1에 있고 스트로브로 구동된다. 노출이 프레임의 약 65 %를 넘으면 조명이
  꺼지므로, 스트로브가 켜진 동안 노출 범위를 프레임의 60 %로 묶는다. 센서 자체의 자동 노출은 노출을 프레임
  길이까지 올려 조명을 꺼 버린다. 그래서 Surface Pro 9에서는 드라이버가 수동 노출(1000줄, 아날로그
  게인 16)과 스트로브 켜짐으로 시작하고, libcamera가 노출과 게인을 제어한다.
- **시험했으나 제공하지 않음: 얼굴 로그인.** PAM 없는 howdy 3.0.0에 PipeWire IR 노드를
  GStreamer와 v4l2loopback으로 넣었다. 등록한 모델 셋으로 카메라를 마주 보면 2/2 인식되었다(시작 포함 각
  3.5 s). 모델 하나로는 가장 가까운 거리가 임곗값 3.5에 대해 4.12여서 인식이 실패했다.
  얼굴이 보이지 않거나 카메라를 가리면 거부되었다. 사진으로 속이는 시험은 하지 않았다. 어떤
  PAM 서비스에도 연결하지 않았고, 이 저장소는 이를 설정하지 않는다.
- **측정, PipeWire를 거쳐**(앱이 쓰는 경로). PipeWire는 480×320을 고른다. libcamera의 노출
  제어가 노출을 조명의 한계(프레임의 60 %)까지, 아날로그 게인을 24까지 올리고, 어두운 방에서
  평균 밝기가 2 s 안에 약 105/255로 안정된다.
- **측정, 8비트와 packed 캡처.** IPU6 입력 시스템은 고유 비트 깊이로 저장되는 형식(8비트, packed 10비트)을
  long packet 헤더를 버리는 MIPI 핀으로 받았는데, 이 기기에서 그 경로는 두 카메라 포트(IR과 전면) 모두에서
  대부분의 프레임을 잘랐다. 패치 0030은 모든 형식을 일반 저장 모드로 SoC raw 핀을 통해 캡처한다. 이 패치로
  부팅한 커널에서 IR 8비트, packed와 unpacked 10비트, 전면 카메라의 packed와 unpacked 형식이 오류 0으로
  들어오고, 세 카메라의 libcamera와 PipeWire 캡처는 그대로다. 패치 0031은 8비트 형식을 다시 내놓는다. 기본값은
  10비트로 둔다.
- **담당.** 패치 0027(`SMO55F0`용 ipu-bridge 항목), 0028(linux-surface/kernel#164에서 고친 ST의 VD55G0
  드라이버, Surface Pro 9 전원 레일 이름과 reset GPIO 포함), 0029(조명), 0030(IPU6
  캡처 경로, 모든 IPU6 센서에 해당), 0031(다시 8비트 출력). 0015는 SSDB가 요구하는 24 MHz 클록을 설정한다. 0028 없이 0027만 있으면 전면과 후면
  카메라 노드가 나타나지 않을 수 있다. IPU6가 IR 센서를 기다리기 때문이다.

[^ir-8bit]: 8비트 출력(Y8, SGRBG8)은 시도한 모든 프레임 크기와 프레임 속도에서 프레임의 약 90 %가 잘려서 들어온다
    (`Transfer FIFO overflow`, ISYS 오류 `STR2MMIO`). 10비트 출력은 209 프레임에서 오류 0이었다.
    그래서 패치 0029는 10비트 형식만 내놓았고, 0030이 원인을 없앤 뒤 0031이 그
    제한을 풀었다.

조사: [research/gaps/camera.md](research/gaps/camera.ko.md),
[research/control/camera.md](research/control/camera.ko.md).

## 오디오

코덱(Realtek ALC274)은 SOF가 아니라 legacy `snd_hda_intel`이 구동한다(측정). 펌웨어가 설정하는 핀 구성이 이미
선택 사항인 코덱 핀 패치가 쓰는 값과 같으므로, 여기서 그 패치는 아무것도 바꾸지 않는다.

### 스피커

판정: 동작. 스피커 필터는 100 Hz–1 kHz 대역을 제한하지 않는다(측정, 아래와
[research/gaps/audio.md](research/gaps/audio.ko.md) G4). 시험: AUD-1 통과, AUD-2 통과, AUD-7 부분.

- **측정**(내장 마이크로 녹음). 왼쪽과 오른쪽이 각각 소리를 내고 서로 반대쪽에 있다. 두 스피커의 극성은 같다.
  왼쪽 채널을 재생하면 캡처 채널 1에 먼저, 더 크게 도착하지만, 들어 보면 왼쪽과 오른쪽이 맞다(아래).
  레벨은 볼륨 곡선을 따른다. 약 60 Hz 아래에서 스피커는 주로 고조파를 내고, 각 스피커는
  3.4–4.2 kHz 사이에 왜곡이 커지는 솟음이 있다. 필터 체인은 둘 다 깎는다. 디지털 전달 함수에서 50 Hz −5.9 dB,
  3.6–3.8 kHz −5.9 dB이고, 약 3.7 kHz에서 각 스피커의 녹음 THD가 대략
  절반이 된다.[^filter-bands] 100 Hz–1 kHz는 그대로 두는데, 이 대역에서 최대 레벨 100 Hz 톤의 THD는 72 %다.
- **관찰**, 현재 필터로. 볼륨 25, 50, 75, 100 %에서 음악에 들리는 왜곡이 없고,
  왼쪽과 오른쪽이 맞다(`speaker-test`, AUD-1). 100 %에서 필터를 껐다 켜도 크게
  들리는 차이가 없다. 필터가 나빠지게 하는 것은 없다(AUD-2).[^speaker-listen]
- **측정: 볼륨 눈금.** PipeWire의 세제곱 볼륨은 슬라이더 아래쪽 절반을
  거의 들리지 않게 만든다(50 % = −18.1 dB, 윈도우는 −10.3 dB). 이제 필터가 볼륨을 직접 받아
  윈도우 슬라이더 눈금을 적용한다. 별도 PipeWire 인스턴스로 돌리면 디지털 경로에서 20–100 %에 걸쳐 윈도우 표와
  0.1 dB 안에서 맞고, 1 kHz 녹음도 이를 따른다(AUD-7,
  [audio.md](research/gaps/audio.ko.md) G9). 설치된 시스템에서 재부팅 뒤 볼륨을 건드리기 전에 스피커가 복원된 볼륨으로 소리를 낸다(관찰). 슬라이더의 낮은 쪽은 아직 귀로 들어 확인하지 않았다.
- **담당.** 옵션 `speakers.enable`: PipeWire 필터 체인
  [`60-sp9-speakers.conf`](../userspace/platform/pipewire/pipewire.conf.d/60-sp9-speakers.conf)(하이패스,
  3.7 kHz 깎기, 리미터. 각 단계는 이 기기의 측정에 근거한다), raw 싱크의 이름을 정하는 WirePlumber 규칙,
  raw 싱크를 100 %로 유지하는 사용자 유닛.[^raw-sink] 자세한 내용:
  [userspace/platform/README.md](../userspace/platform/README.ko.md).

[^filter-bands]: 각 스피커 단독 −6 dBFS: 3.2–4.2 kHz의 THD가 4.7–8.9에서 2.3–4.3 %로
    (왼쪽), 1.8–6.2에서 0.8–3.2 %로(오른쪽) 줄어든다.

[^speaker-listen]: 같은 필터의 별도 PipeWire 인스턴스로 raw 싱크를 100 %로 두고 들었다.
    필터를 끄고 켜기를 8 s씩 두 번 번갈았다.

[^raw-sink]: WirePlumber는 이것을 40 %로 시작하는데, 그러면 볼륨 컨트롤이 무엇을 보이든 출력이 −23.9 dB로 묶인다.

### 마이크

판정: 동작. 선택 사항인 반향 제거 소스는 스피커가 재생하는 동안 가까운 쪽 목소리를 깎는다.[^mic-open]
시험: AUD-3 부분(`Mic Boost` 단계 1–3에서 말소리가 클리핑된다. 기본 단계 0은 기준을 만족한다), AUD-4
부분.

- **측정.** 두 채널 모두 신호가 있고 0.6–0.8 dB 차이이며 극성이 같다. `Mic Boost`는
  0/10/20/30 dB 단계다. WirePlumber 기본값 100 %(`Capture` +30 dB에 `Mic Boost` +30 dB)에서 톤이 클리핑된다.
  더 낮은 부스트 단계에서는 클리핑되지 않는다. 코덱이 런타임 절전 중일 때 캡처를 열면 시작
  과도 신호가 생긴다.[^mic-transient] 반향 제거 소스 `sp9_echo_cancel`이 목록에 있고 기본 소스가 아니며,
  쓰지 않을 때는 모든 노드가 절전 상태다. 스피커가 말소리를 재생하는 동안 이 소스는 반향을
  자체 잡음 바닥까지, 즉 원시 입력의 반향보다 약 60 dB 아래까지 없애고, 실내 잡음을 약
  20 dB 낮춘다(AUD-4).[^aec-measure] 기본 이득(`Mic Boost` 0)에서 앞쪽 약 50 cm에서 낸 말소리의 피크는
  −3.6 dBFS로 클리핑이 없다. 부스트 단계 1–3에서는 말소리가 클리핑된다(AUD-3).
- **관찰.** 스피커가 말소리를 재생하면서 동시에 사람이 말하면(더블 토크),
  반향 제거 녹음에서 가까운 쪽 목소리는 들리지만 거의 전부 잘리거나 뭉개진다(AUD-4). WebRTC의 잡음 억제와
  자동 이득을 켜든 끄든, 캡처 이득이 30, 24, 18 dB이든 그대로다. PipeWire의 WebRTC 반향 제거기에는
  세기 매개변수가 없다. 소스는 앱마다 고르고, 기본 소스는 원시 마이크로 남는다.
- **미확인.** 반향 제거 소스를 통한 통화(AUD-4).
- **담당.** 옵션 `microphone.enable`: 처음 쓸 때의 이득을 +30 dB(`Capture` +30 dB, `Mic Boost` 0 dB)로 두는
  WirePlumber 규칙. 저장된 볼륨이 없는 계정에만 적용된다. 옵션
  `audio.echoCancel`: 앱마다 고르는 PipeWire 소스 "Microphone (echo cancelled)".

[^mic-transient]: 처음 1.0 s는 최대 레벨에 있고 DC가 약 2.5 s 남는다.

[^aec-measure]: 싱크 볼륨 100 %에서 합성 말소리 34 s. 100 Hz–8 kHz 대역의 초당 레벨: 재생 중 원시
    입력 −7.5에서 −13.9 dBFS, 반향 제거 소스 −68.0에서 −73.7 dBFS(무음에서 −70.6 dBFS).

[^mic-open]: 통화 시험은 하지 않았다. 윈도우는 두 마이크에 빔포밍도 적용한다(Surface Capture APO). 리눅스는
    하지 않는다.

### 그 밖의 출력

판정: 동작. 시험: AUD-5 통과, AUD-6 통과.

- **측정 + 관찰, Bluetooth.** Bluetooth 이어셋이 A2DP와 AAC로 말소리를 왼쪽과 오른쪽으로 재생한다.
  mSBC를 쓰는 HFP에서 그 마이크가 녹음하고(5 s 동안 RMS −29.6 dBFS), 녹음은 정상적으로 재생된다(AUD-5).
- **측정 + 관찰, DisplayPort.** USB-C 모니터(MST 허브를 거친 두 화면)를 연결하면 두
  ELD 모두 모니터를 보고하고(LPCM 2 ch, 32–192 kHz), HDMI/DP PCM 중 하나가 모니터의
  스피커로 재생된다(AUD-6).
- **미확인.** DisplayPort를 통한 왼쪽과 오른쪽.

조사: [research/gaps/audio.md](research/gaps/audio.ko.md).

## Type Cover

판정: 동작.[^cover-open] 시험: SAM-1 통과.

- **측정.** SAM HID 노드 네 개(`01:15:02:0{1,2,3,5}:00`)가 KIP 허브 아래에 있고
  `surface_hid`에 바인드된다. LED `surface::kbd_backlight`가 `max_brightness` 3으로 있다. 0/1/2/3을 쓰면
  LED에서 그대로 읽힌다. 떼고 붙이기 6주기 동안 커버의 키보드와 터치패드 입력 장치가 매번 사라졌다가
  돌아왔다(SAM-1).
- **관찰.** 그 붙이기 뒤마다 키 입력과 터치패드 움직임이 동작했다. 백라이트는 0에서 꺼지고
  3에서 켜진다. `sp9-dkms`를 쓴 Ubuntu 26.04에서:[^dkms-hid] 키,
  터치패드, 기능 키 줄이 동작하고, 커버를 떼었다 다시 붙인 뒤에도 다시 동작한다(한 번).
- **미확인.** 떼고 붙이기 주기 동안의 백라이트 키, 그리고 그동안 sysfs에 나열되는 SAM 노드(입력 장치로
  추적했다). 레벨이 커버의 백라이트 키를 따르는지. 패치 0016: 그 결과로 생기는 리눅스 입력 장치와 키 코드, Call Mute
  키. 패치 0017: 리눅스에서 GET_FEATURE 응답의 형식과 키 알림이 도착할 때의
  레벨 갱신.
- **제공하지 않음.** 윈도우처럼 터치패드 가장자리에서 두 손가락 스크롤을 이어 가는 것은
  컴포지터에 맡긴다. 스크롤 방향 설정은 컴포지터만 안다.
- **담당.** linux-surface의 SAM과 `hid-surface` 드라이버. 패치 0016(Fn usage를 무시하고, Call
  Mute Toggle을 `KEY_MICMUTE`로 대응)과 0017(키보드 백라이트 LED). 기기 도우미가 레벨을 정한다
  (`sp9-ctl kbd`: LED를 통해 동작).
- **조사.** [research/control/typecover.md](research/control/typecover.ko.md).

[^cover-open]: 가장자리 스크롤은 컴포지터 기능이다(아래).

[^dkms-hid]: 그 `hid-surface`에 패치 0016과 0017이 들어 있다.

## 버튼, 태블릿 모드, 덮개

판정: 동작. 이 기기에서 태블릿 모드는 Type Cover를 뗀 상태를 뜻한다. 360° 접기는 없다. 시험: SAM-3
통과, SAM-2 통과, PWR-2 통과.

- **관찰.** 커버를 뗀 상태에서 전원 버튼과 볼륨 버튼이 동작한다(SAM-3). 전원 키를 쥐는 컴포지터
  (logind `handle-power-key` inhibitor) 아래에서는 짧게 누르면 절전하지 않고 화면이 빠르게 꺼지거나 켜진다.
  이는 기기가 아니라 컴포지터의 정책이다.

- **측정.** `pinctrl_tigerlake`가 initrd에서 올라오고 버튼 장치가 있다. 볼륨 내림, 볼륨 올림, 전원이 있는
  `gpio-keys`(전원은 wakeup이 켜져 있음). 태블릿 모드 스위치는 커버를 떼거나 화면 뒤로 접었을 때
  (`folded-canvas`) 1, 다시 붙이거나 펼친 뒤(`laptop`) 0으로 읽힌다
  (SAM-2, 각 한 번). 자동 회전이 있는 컴포지터는 libinput으로 이 스위치를 읽는다.[^switch-compositor]
  전원 버튼은 기기를 s2idle에서 깨운다(8/8, `systemctl suspend`로 진입). 저널에 남은 24번의 부팅 모두에서
  `gpio-keys` 입력 장치 둘이 등록되었다(SAM-3).
- **측정 + 관찰.** 배터리에서 `pci=hpiosize` 없이 덮개 닫기 → 열기: 4/4 s2idle에 들어가고 나왔으며
  GPE 오류가 없었다.[^lid-cycles] 충전 중 5/5: logind가 덮개 닫힘과 열림을 보고, 기기가 s2idle에 들어가고
  나오며, 커버가 가까워지면 화면이 꺼지고 열면 켜진다. 그중 네 번에서
  `gpe52`가 주기마다 2씩 올랐고 GPE 오류는 0이었다(PWR-2). 덮개 복귀 때마다 SAM 시리얼 허브가
  `rx: parser: invalid start of frame, skipping` 줄을 하나 남겼고(전원 버튼 복귀에서는 없음), 다른 오류는 없었다.
  외부 모니터를 꽂으면 logind가 기기를 도킹된 것으로 보고 덮개를 무시한다
  (`HandleLidSwitchDocked` 기본값).
- **담당.** initramfs의 `pinctrl_tigerlake`.[^pinctrl] linux-surface의 GPE와 버튼 패치.

[^switch-compositor]: 커버가 열려 있으면 패널을 세로로 바로 세워 두고, 컴포지터의 시험 훅으로 스위치를 강제로
    켜면 패널이 주입한 방향을 따른다.

[^lid-cycles]: 네 번: 절전 실패 0, `gpe52`는 닫고 열 때마다 약 두 번 셌고,
    "No handler or method for GPE" 줄 0.

[^pinctrl]: 모듈이 항상 넣는다. linux-surface 위키에 따르면 이것이 없을 때 `soc_button_array`가 먼저 probe되면
    버튼이 죽은 채로 남을 수 있다.

## 조도 센서와 방향 센서

판정: 동작.[^sensors-open] 시험: SAM-7 통과, DSP-4 통과.

- **관찰.** `sensors.enable`(기본값)이면, iio-sensor-proxy를 읽는 컴포지터에서 기기를 돌릴 때 화면이 따라
  돈다(SAM-7).
- **측정.** iio 장치 일곱 개.[^iio-devices] 센서 허브는 값이 변화 감도보다 많이 움직였을 때만 리포트를 보내고,
  SAM HID 전송은 입력 리포트를 요청할 수 없다. 그래서 정지한 기기에서는
  읽기가 0을 돌려주고(6/6), iio-sensor-proxy는 (0, 0, 0)을 읽는다.[^at-rest] 가속도계의
  감도를 0으로 쓰면(`sensors.enable`의 udev 규칙이 이렇게 한다. 부팅 뒤 0: 측정) 센서가 켜져 있는 동안 허브가
  보고하고 iio-sensor-proxy가 0.7 s 안에 방향을 보고한다.[^sensitivity-zero]
  조도 센서는 실내 조명에서 약 81 lux를 보고한다. sysfs로 35번 폴링했을 때 값이 나온 것은 두 번뿐인데,
  허브가 변화가 있을 때만 보고하기 때문이다. iio-sensor-proxy는 버퍼 드라이버를 통해 허브의 리포트에서 값을
  받는다. 조도 센서를 가리면 517–616 lux에서 0.00–0.51 lux로 떨어진다(DSP-4,
  iio-sensor-proxy를 거쳐).
- **측정.** 데스크톱이 절전 직전에 가속도계 사용을 중단하면 복귀 뒤에도 센서가 꺼져 있을 수 있다.
  패치 0038은 runtime PM 상태가 active인 센서를 다시 켠다. [SAM-7 모듈 시험](test-results.ko.md#nixos)에서
  복귀 뒤 가속도계가 다시 값을 보냈다. DKMS 패키지에는 이 패치가 없다.
- **미확인.** 전체 패치를 적용해 빌드한 커널에서 복귀 뒤 화면 회전, 절전 뒤 다른 센서의 동작,[^sensors-resume]
  커버 자세에 따른 방향 고정, 데스크톱의 회전 잠금, 자동 밝기.
- **담당.** linux-surface의 SAM HID와 커널의 `hid-sensor-hub`. 규칙
  [`61-sp9-sensors.rules`](../userspace/platform/udev/rules.d/61-sp9-sensors.rules)와 iio-sensor-proxy
  (옵션 `sensors.enable`).
- **조사.** [research/gaps/sam-platform.md](research/gaps/sam-platform.ko.md), 시험 12.

[^sensors-open]: 자동 밝기는 미확인이다. 조도 센서가 0을 읽는 것은 허브가 변화가 있을 때만 보고하는데 sysfs를
    폴링해서 생기는 현상이지 센서의 결함이 아니다.

[^iio-devices]: 자이로스코프, 가속도계, 경사계, 조도, 기기 회전, 중력, 자력계.

[^at-rest]: 가속도계의 변화 감도는 0.05 g다. 가속도계의 버퍼는 비어 있고,
    가속도, 중력, 조도의 sysfs `_raw` 단일 읽기는 5.3–5.6 s 걸리고 0을 돌려준다.

[^sensitivity-zero]: 허브는 8.5 Hz로 보고하고, 단일 읽기는 0.09 s 안에 값을 돌려준다.

[^sensors-resume]: 커널은 감도를 복원하도록 작성되어 있다. 코드로만 안다.

## 배터리와 충전

판정: 동작.[^battery-open] 시험: SAM-6 통과.

- **측정.** `BAT1`이 상태, 용량, 에너지, 전력을 보고한다. 사이클 수와 배터리 상태를 읽을 수 있다. 충전기에 꽂은
  100 %에서 상태는 `Full`이 아니라 `Charging`으로 읽힌다(겉보기 문제). `ADP1`은 `online`을 보고하고, 패치 0010이 있으면
  `input_power_limit`에 어댑터 정격을 보고한다(쓴 충전기로 45 W). 7.3.5부터의 linux-surface 커널은
  이를 스스로 `dptf/adapter_rating_mw`로 보고한다(기기에서 확인하지 않음).
  `charge_control_end_threshold`는 없다. 기기 도우미로 스마트 충전 상태를 읽을 수 있고(상태
  값의 뜻은 미확인) UEFI 배터리 한도 변수는 `off`로 읽힌다. 스마트 충전이 걸리고
  UEFI 한도가 꺼진 상태에서 충전이 79 %에서 멈췄다. 그때 상태는 `Not charging`으로 읽히며(전력 0, `upower`:
  `pending-charge`), 멈출 때 `Unknown`이 한 번, 복귀 뒤 `Discharging`이 한 번
  읽혔다(SAM-6). 꽂기 6번과 뽑기 7번 동안 `ADP1/online`이 모든 변화를 따랐다. 스마트 충전이 멈춘 상태에서
  꽂으면 약 1초 동안 `Unknown`으로 읽힌 뒤 `Not charging`이 되고, 뽑으면 곧바로 `Discharging`으로 읽히며,
  커널은 오류를 남기지 않는다(SAM-6).
- **관찰.** 두 USB-C 포트 모두 충전한다.
- **미확인.** 기기 도우미로 스마트 충전을 푸는 것. 꽂고 뽑는 동안의 데스크톱 표시.
- **알려진 문제.** 패치 0010: AC가 연결된 동안 어댑터 정격 요청이 한 번 실패하면
  `input_power_limit`가 0이 되고 변경 이벤트가 나간다.
- **담당.** linux-surface의 SAM 배터리와 충전기 드라이버. 패치 0009와 0010(
  linux-surface/kernel#184에서). 기기 도우미의 배터리 페이지(`sp9-ctl battery`). 80 % 한도 자체는 UEFI
  설정이고, 도우미는 읽기만 한다.
- **조사.** [research/control/battery-charging.md](research/control/battery-charging.ko.md).

[^battery-open]: 80 % 한도는 윈도우와 리눅스에 똑같이 적용되는 UEFI 설정이다. 스마트 충전도
    80 % 근처에서 충전을 멈춘다.

## USB-C

판정: 동작. 시험: DSP-5 통과, AUD-6 통과.

- **관찰.** 외부 모니터가 두 USB-C 포트 각각에서 화면을 보여 준다(DSP-5).[^usbc-monitor]
- **측정 + 관찰.** DP MST: 내장 MST 허브 뒤에 화면 둘이 있는 휴대용 모니터가 어느 USB-C 포트에서든, 꽂을 때마다
  확장 데스크톱으로 둘 다 각각 1920×1200 60 Hz로 보여 준다
  (DSP-5).[^usbc-mst] 모니터의 스피커가 DisplayPort로 오디오를 재생한다(AUD-6). 핫플러그는 GPE 폭주를 남기지 않는다.
  `gpe6D`는 첫 꽂기에서 14 올랐고 그 뒤 세 번 뽑는 동안 0 올랐으며, `gpe52`는 바뀌지 않았고,
  커널은 GPE나 i915 오류를 남기지 않는다(DSP-5).
- **측정.** 45 W USB-C 충전기가 기기를 충전한다. `typec` 포트 둘과 partner가 나타난다. 패치
  0019가 있으면 PDO가 바르게 읽힌다.[^pdos]
  `pci=hpiosize=0` 없이도 범위 `1800-18fe`는 `PNP0C02:01`이 예약하고,
  Thunderbolt 루트 포트의 I/O 창은 그 밖에 있다. 부팅과 s2idle 세 주기 뒤 GPE 카운터는 0이다.
- **알려진 결함.** partner의 PDO 목록이 두 번째 항목부터 시작해서 5 V 항목이 빠지고,
  `voltage_now`가 0으로 읽힌다.
- **미확인.** 포트를 통한 USB 장치, Thunderbolt 장치를 연결했을 때의 GPE 동작.
- **담당.** 패치 0007과 0008(SAM HID를 통한 UCSI, linux-surface/kernel#184에서)과 0019(GET_PDOS 응답
  보정).
- **조사.** [research/gaps/sam-platform.md](research/gaps/sam-platform.ko.md),
  [research/gaps/display-power.md](research/gaps/display-power.ko.md)(차이 표의 7번 항목,
  GPE 폭주).

[^usbc-monitor]: 내장 허브가 있는 휴대용 모니터 하나(모델 E1730A)는 윈도우에서도 화면이 나오지 않았으므로,
    원인은 그 모니터나 그 설정이다. 리눅스에서 i915는 모니터가 SST 모드일 때 시도한 모든 속도(RBR x4, HBR
    x2, HBR2 x1과 x4)에서 링크 트레이닝을 했다(측정).

[^usbc-mst]: `i915_dp_mst_info`에서 branch 장치 하나 아래 SST 싱크 둘. 같은 모니터가 그 전에 한 번 화면이
    나오지 않았는데, 그 시도의 로그에는 Type-C 포트가 `tbt-alt` 모드로 붙었다가 1 s 뒤 떨어진 것만
    있다.

[^pdos]: 각 포트의 source는 5 V 3 A, sink는 5 V 3 A fixed, 5–20 V 60 W battery, 5–20 V 3 A variable이다.
    충전기의 source는 9/12/15 V 3 A다.

## 팬과 온도

판정: 읽기는 동작하고, 윈도우에서 넘어온 팬 하한이 남지 않는다. 시험: SAM-4 통과. 부하 중 팬 값은 SAM-5와 PWR-9에서.

- **측정.** `fan1_input`은 유휴 때 0 rpm(표본 12개), 부하 때 4745–5960 rpm으로 읽힌다. SAM
  온도 채널 열한 개를 읽을 수 있다. thermal zone은 `x86_pkg_temp`와 `iwlwifi_1`뿐이고 유효한
  trip point가 없다. ACPI thermal zone은 만들어지지 않는다. SAM 팬 명령 0x0b는 SAM이 멈춘 팬의 속도를
  정하고[^fan-request] SAM이 팬을 직접 구동하는 동안에는 무시된다. 명령 0x0c는 아무것도 하지 않는다. 윈도우에서
  부하를 준 뒤 리눅스(패치 0013이 있는 커널)로 재부팅하자, 기기가 아직 따뜻한 처음 2분 동안 팬이 돌다가
  0 rpm으로 읽혔다. 윈도우가 남길 수 있는 최소 팬 속도가 유지되지 않는다(SAM-4).[^fan-floor]
- **미확인.** 패치 0013이 없는 커널에서 같은 왕복. 그래서 그 패치가 하한을 없앤다는 것은 비교로
  보이지 않았다. 요청 형식은 다른 사용자들의 관찰에 근거한다.
- **담당.** linux-surface의 `surface_fan`과 `surface_thermal`. 패치 0013. 기기 도우미는 팬을 읽고,
  명시적으로 허용하면 실험적인 팬 요청을 보낼 수 있다(`sp9-ctl fan`).
- **조사.** [research/control/power-thermal.md](research/control/power-thermal.ko.md) 1.4절.

[^fan-request]: 1500–7500 요청으로 1588–7407 rpm이 나왔다.

[^fan-floor]: 처음 2분 동안 2996–3001 rpm(가장 높은 SAM 센서 42.4 → 39.1 °C), 38.8 °C부터는
    6분의 나머지 동안 0 rpm.

## 성능 프로필과 발열

판정: 동작. 지속 부하에서 뒷면이 윈도우보다 뜨겁다. 시험: SAM-5 통과, PWR-9
부분.

- **측정, 커널만.** `platform_profile`은 `low-power`, `balanced`, `balanced-performance`,
  `performance`를 내놓는다. 같은 부하(`stress-ng --cpu 12`, 120 s, AC)에서 전력이 다른 것은 `low-power`뿐이다.

  | 프로필 | 평균 W | 패키지 최고 °C | 팬 최고 rpm | bogo ops/s |
  |---|---|---|---|---|
  | `low-power` | 6.0 | 42 | 0 | 5794 |
  | `balanced` | 33.2 | 91 | 4745 | 16199 |
  | `balanced-performance` | 33.1 | 92 | 4918 | 16381 |
  | `performance` | 33.1 | 94 | 5553 | 16314 |

  `performance`에서 10분 부하는 스로틀링 진동 없이 29.9 W를 유지한다. 표면 센서는 51 °C까지 계속
  오르므로, 같은 부하에서 표면은 윈도우보다 리눅스에서 더 뜨겁다.[^skin-sensor]
- **측정, 기기 도우미와 함께.** 각 프로필은 윈도우의 같은 전원 모드(AC)에서 측정한 자기 PL1 / PL2와 EPP를
  받는다.[^profile-limits] 쓴 값은 RAPL과 cpufreq에서 그대로 읽힌다. 기기에 `intel-rapl-mmio`가 없으므로 MSR 한도만 쓴다.
- **관찰.** 40 s 부하 중 팬 소리: `low-power`에서는 변화를 느끼지 못했고(팬 0 rpm), `performance`에서는
  (팬 최대 2913 rpm) 팬이 조금 빨라진 듯했다(SAM-5).
- **미확인.** 쓴 한도가 부하에서 효과가 있는지(도우미를 돌린 채 부하 비교를 하지
  않음). 부하 중 뒷면의 촉감. 표면 센서에 따라 한도를 낮추는 도우미의 표면 온도 보호:
  실험적, 기본값 꺼짐, 미확인.
- **담당.** linux-surface의 `surface_platform_profile`. 기기 도우미(`sp9-ctl profile`, `limits`,
  `skin-guard`). 측정 도구: [`tools/linux/perf-profiles.sh`](../tools/linux/perf-profiles.sh).
- **조사.** [research/control/power-thermal.md](research/control/power-thermal.ko.md).

[^skin-sensor]: 패키지는 94 °C에 이른다. 표면 센서는 `temp9`다. 윈도우는 그 센서가 47–48 °C일 때 PL1을
    21–25.5 W로 낮춘다.

[^profile-limits]: `performance` 35/60 W와 64, `balanced-performance` 28/45 W와 115, `balanced` 28/35 W와
    153. `low-power`는 EPP 184만 받는다. 윈도우의 배터리 절약 모드 한도는 측정하지 않았으므로, 거기서 도우미는
    RAPL을 그대로 둔다.

## 절전

판정: 동작. 배터리에서 대기 전력은 약 190 mW로, 같은 S0ix 체류율에서 윈도우의 52–102 mW의 2–4배이고,
더 얕은 S0i2.0 상태에만 이른다. 윈도우는 대기 시간의 97–99 %를 가장 깊은 유휴 상태에서
보낸다([research/control/standby.md](research/control/standby.ko.md)). 시험: PWR-1 통과, PWR-3 통과, PWR-4 통과,
PWR-5 통과, PWR-6 통과, PWR-7 통과, PWR-8 미확인.

- **측정.** `mem_sleep`은 `s2idle`만 내놓는다. RTC로 깨운 주기 10번 중 10번이 진입하고 복귀했으며,
  절전 실패 0, 충족되지 않은 LPI 제약 없음.[^slp-s0] 체류율은 S0i2.0에서만 쌓이고 S0i3.0은 0이다. 주기마다
  `intel_ipu6.psys.40: Failed to get runtime PM` 경고가 하나 남는다. RTC(`rtc_cmos`)가 기기를
  17번 중 17번 깨웠다.[^rtc-wake] 오디오 재생 뒤 연속 세 주기가 동작했고 그 뒤에도 재생이
  이어졌다. 두 커널 매개변수 모두 없이 3/3. 복귀 뒤 Wi-Fi가 스스로 다시 연결된다. 절전 밖에서
  화면을 끄면 패키지는 시간의 20 %를 PC10에 있고 0.94 W를 쓴다(PWR-5).[^screen-off] 전원 버튼으로
  깨우기 8/8. 배터리에서 RTC로 깨운 10/10 주기에서 ithc, i915, iwlwifi, GPE 오류
  줄이 0이었고, 복귀마다 4–7 s 뒤 Wi-Fi가 다시 연결되었다(PWR-1). 배터리에서 화면을 끄고 s2idle 1시간:
  평균 약 190 mW, `slp_s0` 체류율 99.86 %(PWR-4).[^standby-power]
- **측정 + 관찰, 종료.** 저널에 남은 종료 7번과 재부팅 16번 모두
  `systemd-shutdown`에 이르렀다. 전원을 끈 뒤 스스로 다시 켜진 장치는 없었고, LED나 화면이 켜진 채로 남지 않았으며,
  꺼진 동안 배터리가 줄지 않았다(PWR-7).[^shutdown-runs]
- **미확인.** 전원 버튼으로 절전에 들어가기: 데스크톱의 전원 키 설정에 따른다(PWR-1).
  추가 대기 전력을 무엇이 쓰는지(남은 작업. 주 PLL과 빠른
  크리스털이 켜진 채로 있어서 S0i3.0에 들어가지 않으며, 리눅스 쪽 원인 17가지를 배제했고 Type Cover와 펜이 약 8 mW를 쓴다:
  [research/control/standby.md](research/control/standby.ko.md) 12절,
  [research/gaps/display-power.md](research/gaps/display-power.ko.md) 차이 6).
- **시험하지 않음.** 최대 절전(PWR-8)은 구성의 선택이다. 시험한 구성에는 zram 스왑만 있어서
  이미지를 담을 디스크 스왑이 없다.
- **담당.** linux-surface의 패치. 위의 덮개와 GPE 내용 말고는 이 저장소에 절전에 특화된 것이
  없다. 측정 도구: [`tools/linux/s2idle-trace.sh`](../tools/linux/s2idle-trace.sh).
- **조사.** [research/control/standby.md](research/control/standby.ko.md),
  [research/gaps/display-power.md](research/gaps/display-power.ko.md).

[^slp-s0]: 주기당 30.8–31.2 s 중 27.86–28.35 s를 `slp_s0`에서 보냈다.

[^screen-off]: AC에서 Wi-Fi를 쓰며 각 60 s: 화면 켬 pc10 0.00 %, PkgWatt 1.42, SysWatt 4.09. 화면 끔
    pc10 20.1 %, PkgWatt 0.94, SysWatt 1.61. PC10을 막을 만큼 짧은 latency tolerance는 없다(CNV 20.5 ms, THC0
    99.6 ms).

[^rtc-wake]: 20 s 요청에 20.7 s.

[^shutdown-runs]: 평소 사용에서 모았다. 연속 다섯 번 종료하는 별도 실행은 하지 않았다.

[^standby-power]: `energy_now` 30.29 → 30.10 Wh, 3601 s 동안(게이지 단위 10 mWh), Bluetooth 마우스를
    연결한 채로. 윈도우 sleepstudy: 36.9 h 동안 52 mW, 4.6 h 동안 102 mW, HW DRIPS 99.8–99.9 %.

## Wi-Fi

판정: 동작. 시험: NET-1 부분.

- **측정.** Intel AX211(`8086:51f0`), `iwlwifi`. 5 GHz에서 866.7 Mbit/s로 연결되고 비컨 손실과
  전송 실패가 없다.[^wifi-link] 절전 모드(power save)가 켜져 있다. s2idle 뒤 스스로 다시 연결된다. 복귀 3.3 s 뒤 게이트웨이로의 ping이 통과하고(2/2),
  배터리에서 10번의 복귀마다 4–7 s 뒤 다시 연결되었다(PWR-1).
- **미확인.** 같은 자리에서 윈도우 대비 처리량.

[^wifi-link]: 80 MHz 채널, 양방향 866.7 Mbit/s. 854 s 동안 비컨 손실이나 전송 실패 없음.

## Bluetooth

판정: 동작. 시험: PEN-5, PEN-6, NET-2, AUD-5 통과.

- **측정 + 관찰.** AX211 Bluetooth(USB `8087:0033`), `btusb`/`btintel`. 펌웨어가 오류 줄 없이
  올라온다. 펜은 페어링되고, 커버를 통해 본딩되며, 재연결된다(펜 항목 참고). Bluetooth는
  Ubuntu, Debian, Arch 실행에서도 동작했다(관찰).
- **측정 + 관찰, 다른 장치.** Bluetooth 마우스(BLE HID)가 움직임, 휠, 버튼 이벤트를 내고
  사용 중 정상적으로 동작한다. Bluetooth 이어셋이 A2DP(AAC)로 재생하고 HFP(mSBC)로 녹음한다(AUD-5, 오디오
  참고). 절전 7번 뒤마다 둘 다 스스로 돌아왔다. 이어셋은 복귀 1–28 s 뒤, 마우스는
  3–38 s 뒤였고, 마우스를 움직이면 더 빨랐다(NET-2).
- **동작하지 않음.** Bluetooth 마우스로 기기를 절전에서 깨우기(관찰).

## 기기 도우미

판정: 동작. 아직 확인하지 않은 기능은 아래와 [helper-reference.md](helper-reference.ko.md)에 적었다.

선택 사항(`helper.enable`): 시스템 서비스 `sp9-helperd`, 명령 `sp9-ctl`, GTK 설정 앱
`sp9-settings`. 부팅은 이것에 의존하지 않는다. 기능별 전체 상태:
[helper-reference.md](helper-reference.ko.md). 사용법: [helper.md](helper.ko.md).

| 기능 | 기기에서의 상태 |
|---|---|
| 시작, D-Bus 객체, `sp9-ctl status` | 동작 |
| 프로필별 PL1/PL2/tau와 EPP, 덮어쓰기 | 동작: 표의 값이 커널에서 그대로 읽힌다. 부하에서의 효과는 미확인 |
| 팬 rpm 읽기 | 동작 |
| 팬 rpm 요청 | 실험적, 먼저 허용해야 한다. 멈춘 팬에서 동작. 펌웨어가 팬을 구동하는 동안에는 무시된다 |
| 배터리 상태, 어댑터 정격 | 동작 |
| 스마트 충전 상태 | 읽을 수 있다. 상태 값의 뜻은 미확인. 해제는 미확인 |
| PSR 정책 | AC에서 동작. 배터리 쪽은 미확인 |
| 패널 ICC | 파일이 만들어진다. 색은 미확인 |
| 키보드 백라이트 | LED를 통해 동작. 백라이트 키를 따르는지는 미확인 |
| iptsd 임곗값 | iptsd에서 동작. `sp9-digitizerd`에서는 값이 다시 시작 없이 D-Bus로 넘어간다: 터치 임곗값은 미확인 |
| 펜의 힘 0 접촉과 압력 하한 | `sp9-digitizerd`에서: 바꾼 값이 실행 중인 데몬에 닿는다(측정). iptsd의 drop-in을 통해서는: 도우미 자체 경로로 미확인 |
| 펜 위치 예측 | 기기에서 미확인(`sp9-digitizerd`만. 기본값 꺼짐) |
| 패널이 꺼진 동안 터치 끄기 | 설정은 바뀐다. 효과는 미확인 |
| 펜 햅틱과 속도 되먹임 | 동작: 그리는 동안 진동, 떼면 멈춤(관찰). 세기와 지우개가 닿을 때 클릭 한 번(관찰).[^helper-strength] 절전 뒤 디지타이저 상태가 복원된다(측정). 미확인: 여러 설정과 iptsd 재시작 뒤의 상태[^helper-haptics-unverified] |
| 펜 커버 결합 | 커버를 통해 한 번 결합한 펜(윈도우에서, 또는 전에 도우미로)이나 사용자가 준 결합 접두사가 있을 때 동작. 그렇지 않으면 `coupling-unavailable`과 페어링 모드. 본드 없는 펜에서 첫 시도의 `pen couple`(12/12, 6/6).[^helper-couple] 본딩되었지만 연결되지 않은 펜은 탐색해 본드를 유지한 채 재연결한다(측정). 이 호스트에 본드가 없는 펜에 `--force` → `coupled`(한 번, 측정). 다른 설치본의 본드 뒤 그냥 `pen couple` → `coupled-no-hid`, 그러므로 거기서는 `--force`가 필요 없다(한 번, 측정).[^helper-other-install] 미확인: `coupled-no-hid` 뒤 HID가 나중에 붙는지, 새 순서의 자동 결합, 윈도우가 펜을 결합한 뒤 죽은 본드를 바꾸기, `unsupported-kernel` |
| 표면 온도 보호 | 실험적, 기본값 꺼짐, 미확인 |
| 진단 보고서 | 동작 |
| 설정 앱 | 창이 열린다(관찰). 개별 컨트롤은 미확인 |

[^helper-strength]: 30 %는 느껴지지 않고, 200 %는 100 %보다 분명히 세다.

[^helper-haptics-unverified]: 윈도우에 맞춘 프레임과 300 mm/s 척도를 함께 쓴 경우, 파형
    선택, 데드 존, `pen test`.

[^helper-couple]: 본드 없는 펜에서 12/12, 그리고 연결에 주소 해석을 끄기 전에 실패하던 상태에서 6/6.

[^helper-other-install]: `--force`는 Debian 13 설치본에서 한 번 측정했다. 그냥 `pen couple` 경우는
    이 호스트에 본드가 없고 마지막 본드가 다른 설치본과 맺어진 펜이다. `coupled-no-hid`는
    본딩되었지만 10 s 안에 Bluetooth HID가 없다는 뜻이다. Arch 설치본에서 한 번 측정했다.

## 기타

- **RTC.** 패치 0012가 있으면 SAM 실시간 시계가 `rtc1`(`surface_rtc`)로 나타나고 시스템
  UTC와 1초 안에서 맞는다. wake alarm이 없다. 절전 시험의 깨우기 원천은 `rtc0`(`rtc_cmos`)이다.
- **펌웨어 업데이트.** 윈도우를 남겼다면 Windows Update로 한다.
