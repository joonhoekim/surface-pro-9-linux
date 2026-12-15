<!-- source-blob: 104fd1fab2ad -->
# Type Cover: Fn 잠금, 가장자리 스크롤, 백라이트, 그 밖의 리포트

이 문서는 Type Cover(KIP 허브 `MSHW0153`, SHP 장치 1 키보드 `045E:09AE`, 2 펜 충전기 `09B0`, 3 터치패드 `09AF`, 5 펌웨어·색상 `0991`)의 동작마다 상태가 어디에 있고 누가 바꾸는지, 리눅스에서 같은 동작을 어떻게 얻는지 적는다.
요약하면 Fn 잠금, 백라이트 키, 백라이트 자동 꺼짐은 커버 펌웨어에 있어 리눅스에서도 같게 동작할 것으로 보고, 가장자리 스크롤 연속은 윈도우 터치패드 호스트가 합성하므로 컴포지터가 만들어야 하며, 키보드 백라이트 단계는 리눅스에서 패치 0017이 노출한다.
채널과 대기 전후에 보내는 요청은 [input.md](input.ko.md)에 있다.

모든 자료는 커버에서 읽기만 해서 모았다(GET_FEATURE, GET_INPUT_REPORT, ReadFile, Raw Input, 컬렉션마다의 드라이버 스택). SET은 보내지 않았다.

| 자료 | 내용 |
|---|---|
| [`docs/reference/typecover/layout.txt`](../../reference/typecover/layout.txt) | 컬렉션 16개 전부의 caps와 필드마다의 비트 위치(HidP_Set*으로 빈 리포트에 써서 찾음). 리눅스에서 hidraw 리포트를 만들 때 그대로 쓴다 |
| [`docs/reference/typecover/features.txt`](../../reference/typecover/features.txt) | 읽히는 Feature 전부와 그 해석, Fn과 백라이트의 GET_INPUT 결과 |
| [`docs/reference/typecover/devices.txt`](../../reference/typecover/devices.txt) | 컬렉션마다 붙은 드라이버, 필터, INF |
| [`docs/reference/typecover/ptp-registry.txt`](../../reference/typecover/ptp-registry.txt) | Precision Touchpad 설정(HKLM 기본값, HKCU 사용자 값) |
| 단계별 기록 | 사람이 손으로 키를 누르며 단계별로 한 기록(6장). 판정은 6.1에 있다 |

관련된 윈도우 구성요소는 `SurfaceHidMiniDriver.sys` 3.98.5.0, `SurfaceService.exe` 6.215.59.0, `SurfaceIntegrationDriver.sys`, `SurfaceHotPlug.sys`, `kbdhid.sys`, `MTConfig.sys`, `SurfaceBroker.exe`다.
도구는 [`tools/windows/typecover-probe.ps1`](../../../tools/windows/typecover-probe.ps1)(자동 부분 + `-Interactive`)과 [`typecover-summary.py`](../../../tools/windows/typecover-summary.py)다.

## 1. 커버 쪽 구성

| 사실 | 근거 |
|---|---|
| 키보드와 터치패드 컬렉션 위에 Surface 필터 드라이버가 없다. 키보드 Col01 = `kbdhid`, 터치패드 Col02 = `input.inf`(Windows PTP), Col03 = `MTConfig`, 나머지 = 드라이버 없음(사용자 모드가 연다). 그 아래에는 `mshidkmdf` + 하위 필터 `SurfaceHidMini`뿐이다 | `devices.txt` |
| KIP 경로에서 `SurfaceHidMiniDriver`는 받은 리포트를 바꾸지 않고 넘긴다 | 추정(윈도우에서 본 리포트가 리눅스의 것과 같다) |
| `SurfaceHidMiniDriver`는 커버에 대한 모든 GET_INPUT_REPORT에 오류 121로(약 8 s 뒤) 답한다. 상태를 GET으로 읽을 수 없고 입력 리포트가 와야만 안다 | `features.txt`의 `GetInput 91`, `GetInput 213` |
| `SurfaceService`는 키 입력에 끼지 않는다. 커버에 대해서는 PTP 레지스트리 기본값을 쓴다 | 추정(레지스트리, 단계별 기록) |

키보드 Feature 1(Extended Keyboard Attributes) = `01 | 02 01 02 00 00 00`: Form Factor 2(compact), Key Type 1(full travel), Physical Layout 2(103키, 한국어), 나머지 0(HUT 1.4 값 기준). 첫 바이트는 [input.md](input.ko.md) 2.3에서처럼 리포트 ID다.

## 2. Fn 잠금

**메커니즘: 커버 펌웨어(여기서는 리포트 구조, 단계별 기록은 6.1).** Fn과 Fn 잠금 상태는 커버 펌웨어에 있다. 호스트는 알림만 받는다.

| 근거 | 내용 |
|---|---|
| 리포트 | 키보드 Col02 System Control(0001:0080) In 91, 한 바이트: 비트 0 = 0001:0097 System Function Shift(Fn 누름), 비트 1 = 0098 System Function Shift Lock, 비트 2 = 0099 System Function Shift Lock Indicator(`layout.txt`). 커버에는 이 usage들의 Output이나 Feature가 없다. 호스트가 Fn 잠금을 쓰거나 GET으로 읽을 방법이 없다 |
| 호스트 쪽 변환 없음 | 키보드 컬렉션에는 `kbdhid`만 있고(필터 없음) `SurfaceHidMiniDriver`의 KIP 경로는 리포트를 그대로 넘긴다. Fn+키를 다른 usage로 바꿀 수 있는 호스트 구성요소가 없다 |
| 결과로서의 맨 윗줄 | 잠금 상태에 따라 펌웨어가 키보드 Col01(F1–F12, 0x3A–0x45)이나 소비자 Col03(0x000–0x3FF 배열)의 usage를 골라 보낸다(리포트 구조에서 추정. 어느 컬렉션에서 어느 usage가 오는지는 단계 `frow-1`, `frow-2`, `frow-held`에 기록되어 있다. 6.1 참고) |

**리눅스 상태.** `surface_hid`가 같은 리포트를 바꾸지 않고 올리므로 맨 윗줄 동작(잠금 상태별 usage)은 같다. 문제는 In 91 자체다.

- `hid-input`은 0x97–0x99를 모른다. System Control의 0x9x 분기는 `goto unknown`을 한다(`hid-input.c:871`–880) → 1비트 필드라 `BTN_MISC`부터 차례로 `BTN_0`, `BTN_1`, `BTN_2`가 된다(`hid-input.c:1407`–1414).
- linux-surface의 `hid-surface`(linux-surface `0015-hid-surface.patch`, `CONFIG_HID_SURFACE=m`)는 `045E:09AE`/`09AF`(BUS_HOST, generic 그룹)에 붙어 `BTN_0` 이벤트만 버린다. Fn 누름(0x97)은 막히지만 0x98과 0x99는 `BTN_1`, `BTN_2`로 남는다. 잠금 표시 비트가 잠금이 켜져 있는 동안 계속 1이면 "눌린 채인 버튼"이 된다(비트가 어떻게 동작하는지는 단계별 기록에서 확인할 것).
- `hid-surface`는 `HID_QUIRK_INPUT_PER_APP`을 켜지 않는다(`hid-generic.c:64`는 켠다). 그래서 09AE 컬렉션 전부가 한 입력 장치에 모이고, 아래의 Call Mute(0001:00E1)도 `BTN_3` 같은 번호를 받는다. 장치 분할과 번호는 리눅스에서 `evtest`로 확인할 것이다.

**리눅스 구현.**
1. 커널(권장): `hid-surface`의 `input_mapping`이 이벤트 코드 대신 usage로 판단하게 바꾼다. 0x10097 → `KEY_FN` 또는 무시, 0x10098과 0x10099 → 무시(상태는 sysfs 속성이나 `LED_MISC` 없이 버린다), 0x100E1 → `KEY_MICMUTE`. 현재 `BTN_0` 필터의 의도(Fn이 버튼으로 새어 나가면 안 된다)를 지키면서 Call Mute를 쓸 수 있게 한다. linux-surface에 보낼 만큼 작다.
2. 사용자 공간 대안: hwdb에서 `evdev:input:b0019v045Ep09AE*` 아래에 `KEYBOARD_KEY_10098=reserved`, `KEYBOARD_KEY_10099=reserved`, `KEYBOARD_KEY_100e1=micmute`. 다만 `60-evdev`의 키 재매핑은 udev가 키보드로 분류한 장치에만 적용되므로 위의 두 번째 항목(모두 한 장치로 모이는지)에 달려 있다. 이것은 실기에서 확인하지 않았으므로 1을 택했다.
3. 호스트가 Fn 잠금을 바꾸는 기능은 만들지 않는다(쓸 리포트가 없다).

1번 항목은 이 저장소의 패치 0016이다(6.1). 실기에서 확인하지 않았다: 그 결과로 생기는 입력 장치, `BTN_*` 번호, Call Mute 키는 미확인이다([kernel/PROVENANCE.md](../../../kernel/PROVENANCE.ko.md)).

## 3. 두 손가락 스크롤의 가장자리 연속

**메커니즘: 윈도우 PTP 호스트가 만든다(판정은 6.1).** 손가락이 패드 가장자리에서 멈췄는데도 스크롤이 계속되는 동작이다. 후보는 둘이다.

| 후보 | 그렇다면 기록에 보일 것 |
|---|---|
| 터치패드 펌웨어가 보내는 좌표를 계속 움직인다 | 터치패드 Raw Input(Col02 In 4)에서 접촉 X/Y가 가장자리에서도 계속 바뀐다 |
| 윈도우 PTP 호스트가 만든다 | Raw Input의 접촉 좌표는 0.3 mm 안에 머무는데(리포트는 계속 온다) `WH_MOUSE_LL` 휠 이벤트와 목록 스크롤이 계속된다 |

Surface 구성요소가 끼어들 자리는 없다. 터치패드 Col02에는 필터가 없고(`devices.txt`), `SurfaceService`는 PTP 레지스트리 기본값만 쓴다. HKLM 값은 손바닥 무시 영역이다: `SuperCurtainLeft/Right = 700`, `SuperCurtainTop = 200`, `AAPNonCurtainTop = 1000`, `AAPNonCurtainBaseWidth = 2571`, `SpaceBarOffset = 1000`(`ptp-registry.txt`). HKCU에도 가장자리 연속과 관련된 값은 없다(`PanEnabled = 1`, `ScrollDirection = 0`. `EnableEdgy = 1`은 화면 가장자리 스와이프다). 따라서 둘 중 하나다. `scroll-edge`와 `scroll-mid` 단계에 대해 `typecover-summary.py`는 "접촉이 멈춘 구간(0.8 s 이상, 접촉 2개 이상)"마다 리포트 속도, 가장자리까지의 거리(mm), 그 구간의 휠 이벤트 수와 목록 이동 수를 낸다. 가운데에서 멈춘 대조군(`scroll-mid`)과 비교해 가장자리에서만 휠이 계속되면 가장자리 연속이다.

**터치패드 사실.** Feature 4 = `05`: Contact Count Max 5, Pad Type 0(누르는 클릭패드). Feature 5 = FF00:00C6 `07` + FF00:00C7 32바이트 `FF`(256바이트 인증 blob 0xC5는 없다). Feature 6 Latency Mode, 7 Input Mode, 8 Surface/Button Switch는 GET으로 읽을 수 없다(121, 쓰기 전용). 좌표 0..1924 × 0..1049(9.62 × 5.24 cm, 한 단위 0.05 mm), Scan Time 16비트, 버튼 1개(`layout.txt`). 터치패드 입력은 Raw Input(000D:0005 등록)으로 받을 수 있다(자동 시험에서 확인됨. ReadFile은 공유 위반 32로 실패한다). 리포트 속도는 단계별 기록에서 측정한다. 자동 시험 중에 들어온 터치패드 클릭은 Raw Input에 `hDevice = 0`인 합성 마우스 버튼으로 나타났고, `WH_MOUSE_LL`에서는 주입 플래그가 없다. 즉 PTP 호스트가 만든 포인터 이벤트는 장치 없는 입력으로 보인다.

**리눅스 상태.** 장치 분류는 Win8 경로다([input.md](input.ko.md) 4장과 같다). `hid-core`가 Feature에서 0xFF0000C6(개수 1, 크기 8)을 보고 `HID_SCAN_FLAG_MT_WIN_8`을 켠다(`hid-core.c:857`–859, 974–976) → `hid-multitouch` `MT_CLS_WIN_8`(`hid-multitouch.c:2747`–2749). 스크롤은 libinput이 만든다. libinput의 두 손가락 스크롤은 손가락이 움직이는 동안에만 이벤트를 내고, 멈추면 아무것도 내지 않는다. 손가락을 뗀 뒤의 관성 스크롤은 툴킷(GTK, Qt)이 한다. 가장자리 연속은 없다.

**리눅스 구현.**
기록은 두 번째 경우로 판정했다(6.1).
- 펌웨어가 보내는 좌표를 움직였다면 리눅스에서도 같은 일이 일어나 할 일이 없었을 것이다.
- 호스트가 합성하므로 리눅스에서는 컴포지터가 만들어야 한다. 스크롤 방향 설정(자연스러운 스크롤)을 아는 것은 컴포지터뿐이다. 컴포지터 밖의 데몬이 uinput 가상 장치로 휠을 내면 그 장치는 마우스로 분류되어 터치패드 설정을 받지 않으므로, 이어지는 스크롤이 손가락 스크롤과 반대 방향으로 갈 수 있다. 속도와 가장자리 폭은 윈도우 기록(휠 이벤트 간격과 delta)에서 가져온다. libinput 패치는 배포와 갱신 부담 때문에 택하지 않는다. 컴포지터가 6.1의 측정값을 기본값으로 삼아 구현할 수 있다. 이 저장소의 도우미에는 들어가지 않는다.

## 4. 키보드 백라이트

**리포트(확인됨).** 키보드 Col05 `000C:0007`:

| 리포트 | 필드 | 값 |
|---|---|---|
| Output 213 | 000C:007B Keyboard Backlight Set Level, 8비트 0..12, 바이트 1 | 단계를 쓴다 |
| Feature 213 | 000C:0517, 8비트 × 4(상수 필드) | `00 03 06 0C` = 지원 단계 0, 3, 6, 12 |
| Feature 214 | 000C:007B, 8비트(상수 필드) | 현재 단계(`06`) |
| Input 213 | 000C:0515, 1비트, relative | 백라이트 키 알림으로 추정(hid-debug 표에 이름이 없는 usage) |

이 컬렉션에는 꺼짐 시간이나 자동(주변광) 설정 usage가 없다. HUT usage 0x7C(OOC), 0x7D/0x7E(최소, 최대), 0x7F(Keyboard Backlight Auto)도 없다. 커버에 남은 제어 수단은 단계 쓰기 하나다. 꺼짐 시간이 있다면 펌웨어 내부이거나 SAM 명령이다.

**화면 상태 → 커버.** 커버는 페이로드 없는 KIP 요청 두 개를 받는다: **TC 0x0E, TID 2, CID 0x0A = 화면 꺼짐, CID 0x0B = 화면 켜짐**(IID 0, 응답을 기대하지 않음). 윈도우는 화면 상태가 꺼짐이나 켜짐으로 바뀔 때 이것을 보내고, 어둡게는 아무것도 보내지 않는다(추정). 커버는 이것을 받고 백라이트를 끄는 것으로 보인다([input.md](input.ko.md) 4장에서 말하는 경로가 이것이다).

**기록으로 답할 질문.** 백라이트 키를 누르면 펌웨어가 스스로 단계를 바꾸고 In 213으로 알리기만 하는지, 아니면 호스트(어느 프로세스)가 Output 213을 쓰는지. `backlight-cycle` 단계는 Feature 214를 250 ms마다 읽고 ETW로 SET_OUTPUT 213을 보낸 프로세스를 잡는다. 유휴 꺼짐 시간(`backlight-timeout`, 90 s 관찰 + 사람의 답)과 주변광 반응(`als`)도 같은 기록에서 얻는다. 결과는 6.1에 있다. 아직 남은 것: 윈도우가 단계 말고도 SAM으로 키보드 백라이트 모드 요청을 보내는지.

**리눅스 상태.** `hid-input`은 소비자 0x79/0x7A/0x7C만 키로 안다(`hid-input.c:1169`–1171). 0x7B와 0x517에는 LED나 밝기 장치를 만들지 않고, 0x515는 모르는 소비자 usage라 `KEY_UNKNOWN`이 된다(`hid-input.c:1321`). 커널에는 화면 상태를 KIP에 알리는 코드도 없다. aggregator 코어는 suspend 준비와 복귀 때 SAM 화면 꺼짐·켜짐(TC 0x01 CID 0x15/0x16)만 보낸다([input.md](input.ko.md) 4장). 이것은 LED를 더하는 이 저장소의 패치 0017이 없을 때의 상태다(6.1). 도우미는 그 LED로 단계를 쓰고, LED가 없으면 hidraw Output 213으로 쓴다(`helper/crates/sp9-helper-core/src/input.rs`, [helper-reference.md](../../helper-reference.ko.md)의 키보드 백라이트 항목).

**리눅스 구현.**
1. 단계: `hid-surface`에 `::kbd_backlight` LED(최대 3, 0/3/6/12로 대응, Output 213)를 붙이면 데스크톱의 키보드 밝기 키와 `UPower`가 그대로 쓴다. 이것이 패치 0017이다(6.1). LED 쓰기는 실기에서 동작한다. 도우미는 LED가 있으면 LED를, 없으면 hidraw를 쓴다.
2. 화면 꺼짐 알림(구현하지 않음): 도우미가 DPMS(DRM 커넥터 꺼짐)에 맞춰 `/dev/surface/aggregator`로 KIP TC 0x0E TID 2 IID 0 CID 0x0A/0x0B(페이로드 없음, 응답 없음)를 보낼 수 있다. 화면만 끈 상태에서 백라이트가 켜진 채 남는지는 리눅스에서 보지 않았다. 남는다면 이 요청으로 꺼지는지 확인한다.
3. 백라이트 키: 단계별 기록에서 펌웨어가 스스로 단계를 바꾸는 것으로 나왔으므로(6.1) 리눅스에서 할 일은 0x515를 `KEY_UNKNOWN`으로 내지 않는 것과 새 단계를 알리는 것뿐이다. 패치 0017이 둘 다 한다. 키를 누를 때의 단계 갱신은 실기에서 미확인이다.

## 5. 그 밖의 컬렉션과 특수 키

| 컬렉션 | 내용 | 리눅스 |
|---|---|---|
| 09AE Col01 키보드 | In 1: 수식키 8개 + 배열 0x00–0x91(한국어 0x90/0x91 포함). Out 1: LED Num/Caps/Scroll | `hid-input` 키. Caps Lock LED는 `surface_hid` 출력 0x01 |
| 09AE Col03 소비자 | In 3: 배열 0x000–0x3FF 하나 | 아는 usage는 키가 되고(볼륨, 밝기, 미디어), 모르는 것은 `KEY_UNKNOWN` |
| 09AE Col04 0001:0013 **Call State Management Control** | In 94: 0001:00E1 **Call Mute Toggle**, 1비트 | `goto unknown`(`hid-input.c:978`) → `BTN_x`. `hid-surface`가 이 장치에서 `BTN_0`을 버리므로 번호에 따라 사라질 수 있다. 2장 구현 1로 `KEY_MICMUTE`가 된다 |
| 09B0 Col01 펜 충전기 키보드 | In 92: 키보드 0x6D–0x6F(F18–F20). 펜을 넣거나 뺐다는 알림 | `KEY_F18`–`F20`. 데스크톱 단축키를 건드리지 않는지 확인한다. 필요하면 hwdb로 다른 키 코드 |
| 09B0 Col02 FFF4:000A 펜 OOB 페어링 | In 20: BD 주소 6 B + 상태 비트 3개 + 배터리 0..100 | 드라이버 없음. 이 문서를 위해 읽지 않았다(주소). [pen-ble-trace.md](../gaps/pen-ble-trace.ko.md) |
| 09AF Col04 FF07:0001 Surface Navigation Accessory | In 9와 10 38 B, Out 9와 10 20 B, Feature 9(오류 1784)와 11(121) | 미상. 입력이 오는지는 단계별 기록의 ReadFile에서 볼 것 |
| 09AF Col05, 0991 Col03 FF05:0004 USP Encapsulation | In/Out 14(60 B, 260 B). 32비트 머리 4개 + 본문 | 미상(터널로 보인다) |
| 0991 Col01 FF05:0001 Surface HID Color | In/Out 13: 8비트 ×2 + int8 ×32 | 미상 |
| 0991 Col02 FF0B:0101 CFU(Type Cover v7 펌웨어 갱신, WUDF) | Feature 32를 읽을 수 있다: `03 00 00 04 22 00 0A 00 21 00 2F 00 …`(CFU 펌웨어 버전 응답으로 보이며 구성요소 3, 프로토콜 4로 읽힌다. 해석은 확정되지 않았다). 33은 1784, 34–41은 121을 준다 | `fwupd`의 CFU 플러그인 대상. 갱신은 하지 않는다 |

특수 키(음소거, 볼륨, 화면 밝기, Print Screen, Copilot, Home/End 등)의 실제 usage는 기록의 `special`과 `frow-*` 단계에서 채운다. Copilot 키는 보통 키보드 페이지 LWin+LShift+F23(0xE3+0xE1+0x72)으로 오며 이 키보드의 배열 범위(0x00–0x91)에 들어간다.

## 6. 단계별 기록(대화형)

```
powershell -ExecutionPolicy Bypass -File tools\windows\typecover-probe.ps1 -Interactive
```

관리자 콘솔과 시험 창이 열린다. 창의 안내를 따르고 단계마다 Enter를 누른다(5–10분). 재생/일시정지 키는 누르지 않는다. 화면은 끝까지 켜져 있고 기기는 대기에 들어가지 않는다.

| 단계 | 하는 일 | 답하는 질문 |
|---|---|---|
| `fn-toggle` | Fn만 4번 | In 91 비트마다의 동작(누름, 잠금, 표시) |
| `frow-1`, `fn-switch`, `frow-2`, `fn-switch-back`, `frow-held` | 두 잠금 상태와 Fn을 누른 채로 맨 윗줄 | 상태마다 어느 컬렉션에서 어느 usage가 오는가. 호스트 SET이 있는가 |
| `backlight-cycle`, `backlight-timeout`, `als` | 백라이트 키 한 바퀴, 90 s 손대지 않음, 조도 센서 가리기 | Feature 214와 In 213의 변화, SET_OUTPUT 213을 보낸 프로세스, 꺼짐 시간, 주변광 반응 |
| `scroll-edge`, `scroll-mid`, `scroll-side` | 두 손가락 스크롤 후 가장자리와 가운데에서 3 s 정지 | 3장의 판정 |
| `swipe3`, `swipe4`, `tap-click` | 세 손가락·네 손가락 스와이프, 탭, 클릭 | PTP 리포트와 호스트가 만든 이벤트 |
| `capslock`, `special` | Caps Lock, 남은 특수 키 | LED 출력, 특수 키의 usage |

결과는 실행의 출력 디렉터리에 `summary.md`(단계마다 키, usage, 터치패드의 정지 구간, 휠, 폴링, Feature 변화, ETW 요청)와 `summary.txt`(input-trace.py 형식의 ETW 요약)로 쓰인다. 키보드 Raw Input은 키 이름만 남긴다. 글자, 숫자, 구두점 키는 `char`로, 키보드 페이지의 글자 usage는 `07:**`로 가린다. 요약만 다시 하려면 `-Summarize <run folder>`.

### 6.1 판정

단계별 기록 한 번으로 정했다.

| 동작 | 판정 | 근거 |
|---|---|---|
| 가장자리 스크롤 연속 | **호스트(윈도우 PTP)가 만든다** | 두 접촉이 가장자리 1–2 mm 안에서 멈춘 구간(1.0–5.2 s)마다 터치패드는 접촉 좌표를 고정한 채 초당 90–160번 계속 리포트했고, 그 동안 휠 이벤트가 이어졌다(한 구간에 768개). 휠 이벤트는 모두 `hDevice = 0`이다(장치 없는 합성). 가운데에서 멈춘 대조(`scroll-mid`)에서는 "정지 구간"이 생기지 않았고 연속도 없었다(사용자 관찰: 0). 가로 가장자리(`scroll-side`)도 같다(가로 휠 `0x800`) |
| Fn 잠금 | 커버 펌웨어 | Fn을 누르면 Col02 In 91에 0x97(누름)과 0x98, 0x99가 오고, 잠금이 바뀌면 F열이 펌웨어에서 바뀐다: 잠금 꺼짐 = 소비자 키(Mute 0xE2, Vol− 0xEA, Vol+ 0xE9, Play/Pause 0xCD, 밝기 0x70/0x6F), 백라이트(0x0515), PrtSc, Home, End, PgUp, PgDn. 잠금 켜짐 = F1–F12. 호스트 쪽 변환은 없다 |
| 백라이트 키 | 커버 펌웨어 | 키는 Col05 In 213의 소비자 usage 0x0515로 온다. 누를 때마다 Feature 214의 단계가 0→3→6→12→0으로 바뀌고, 그 사이 호스트는 커버에 SET을 보내지 않았다(ETW) |
| 백라이트 자동 꺼짐 | 있음, 약 52 s(관찰) | 그 구간에 커버로 간 SET이 없으므로 펌웨어로 본다(추정) |
| 주변광 반응 | 없음 | 조도 센서를 가려도 백라이트가 그대로였다 |
| 세 손가락·네 손가락 스와이프, 탭 | 호스트 | 커버는 접촉만 보낸다(동시 접촉 4개까지 확인됨). 버튼과 포인터 이벤트는 모두 합성이다 |

리눅스에 대한 결론:
- **가장자리 연속**은 리눅스에 없다(libinput은 손가락이 멈추면 스크롤을 내지 않는다). 컴포지터가 구현할 수 있다(3장). 윈도우 값: 가장자리 영역은 약 2 mm 안, 휠 이벤트 초당 약 150번. 손가락을 떼면 바로 멈춘다.
  속도는 더 가까운 접촉에서 가장자리까지의 거리 d로 정해진다(초당 휠 단위, 120 = 한 칸): d ≤ 1.0 mm 약 13000, 1.5 mm 약 6500, 2.0 mm 약 3600, 3.0 mm 0. 직전 스크롤 속도의 영향은 측정에서 가려내지 못했다.
- **Fn 잠금, 백라이트 키, 자동 꺼짐**은 펌웨어이므로 리눅스에서도 같게 동작할 것이다. 다만 데스크톱은 백라이트 단계를 모른다. 0x0515는 리눅스 `hid-input`에 매핑이 없어 키 이벤트가 사라진다. 도우미는 Col05 In 213을 보면 Feature 214를 다시 읽어 단계를 알린다(설정 앱과 UPower 키보드 백라이트 표시용).
- F열의 소비자 키(볼륨, 밝기, 재생)는 리눅스 표준 매핑으로 나온다. `BTN_1`/`BTN_2`(0x98, 0x99) 처리는 2장에 적은 대로 `hid-surface`에서 정리한다.

**리눅스 구현.** 커널 패치 두 개(확인 상태는 [kernel/PROVENANCE.md](../../../kernel/PROVENANCE.ko.md)에 있다):
- [`0016`](../../../kernel/patches/0016-HID-surface-Ignore-Fn-usages-and-map-Call-Mute-Toggl.patch): `hid-surface`가 0001:0097–0099를 매핑하지 않고 0001:00E1을 `KEY_MICMUTE`로 낸다(2장 구현 1).
- [`0017`](../../../kernel/patches/0017-HID-surface-Add-keyboard-backlight-LED-for-the-Type-.patch): `surface::kbd_backlight` LED(밝기 0–3 = 단계 0/3/6/12, Feature 213의 0x517에서 읽는다). 쓰기는 Output 213, 읽기는 Feature 214다. In 213에 0x515가 오면 Feature 214를 다시 읽어 `brightness_hw_changed`로 알린다. 0x515 자체는 키로 내지 않는다(`KEY_KBDILLUMTOGGLE`로 내면 데스크톱이 단계를 한 번 더 바꾼다). 도우미의 hidraw 경로는 이 패치가 실기에서 확인되면 뺀다.
- 실기에서 확인함: `/sys/class/leds/surface::kbd_backlight/brightness` 쓰기(0/1/2/3이 그대로 읽힘. 0에서 꺼지고 3에서 켜짐, 관찰). 아직 확인할 것: 키를 누를 때 `brightness_hw_changed`가 새 단계를 담는지(펌웨어가 알림보다 늦게 단계를 바꾸면 이전 단계가 읽힌다), `evtest`에서 `BTN_*`가 사라졌는지.

### 6.2 펜 보관 덮개(커버 접기)

커버의 펜 보관 부분을 기기 아래쪽에 붙여 펜을 가리는 자세를 여러 번 바꾸면서 [`posture-trace.ps1`](../../../tools/windows/posture-trace.ps1)로 전후 상태와 ETW를 비교했다.
읽을 수 있는 상태에는 차이가 없다: 커버 Feature 전부, KIP 장치 목록, PnP 장치, Surface 전원 추적기의 자세 노드(`I_POSTURE`는 1 그대로)가 같았다.
트레이스 동안 SAM 직렬 포트(`\_SB.PC00.UA00`)가 불규칙한 간격으로 8번 깨어났지만, 대조 기록이 없어 자세 변경 때문인지는 말할 수 없다(추정하지 않음).
리눅스에서 할 일은 없다. 그래도 확인하려면 `surface_aggregator`에서 알 수 없는 이벤트 로그를 켜고 접고 펼 때 이벤트가 오는지 본다.

## 7. 열린 질문

- Fn 잠금 표시(0x99)와 잠금(0x98) 비트는 잠금이 켜져 있는 동안 계속 1인가, 바뀔 때만 1인가(`BTN_1`/`BTN_2`가 눌린 채로 남는지)? 커버를 뗐다 붙이거나 재부팅해도 잠금 상태가 남는가?
- 가장자리 스크롤 연속의 정확한 속도 곡선(휠 delta와 마지막 스크롤 속도의 관계).
- 백라이트 자동 꺼짐 시간을 커버 펌웨어가 정하는지, 바꿀 수 있는지(리눅스에서 호스트 개입 없이 같은 시간 뒤에 꺼지면 펌웨어다).
- KIP 화면 꺼짐/켜짐 요청(CID 0x0A/0x0B)이 맞는가(리눅스 cdev로 보내고 백라이트가 반응하는지 본다)?
- Call Mute Toggle(0001:00E1)은 어느 키인가? 윈도우는 이 키로 무엇을 하는가?
- Navigation Accessory(FF07), USP, Color 컬렉션의 용도.
- 리눅스에서 09AE가 입력 장치 몇 개로 나뉘고 `BTN_*` 번호가 어떻게 붙는지(`evtest`), libinput이 이 장치를 어떻게 분류하는지.
