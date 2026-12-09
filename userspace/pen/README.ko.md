<!-- source-blob: db68f69c60a3 -->
# userspace/pen — Slim Pen 2 연결 도우미, 디지타이저 피드백, 햅틱 도구 (리눅스, 시제품)

시제품이다. 기기에서 본 것은 아래 "기기에서 본 것"에 있고, 그 밖의 동작은 리눅스에서 확인하지 않았다. 근거는 [`docs/research/gaps/pen-touch.md`](../../docs/research/gaps/pen-touch.ko.md)(1.2, 1.8, 3절의 차이 #6·#7), 윈도우 블루투스 ETW 트레이스 분석 [`docs/research/gaps/pen-ble-trace.md`](../../docs/research/gaps/pen-ble-trace.ko.md), 그 뒤의 결과 [`docs/research/gaps/pen-vendor-exchange.md`](../../docs/research/gaps/pen-vendor-exchange.ko.md)(연속 햅틱, 커버 슬롯 결합, 재연결), linux-surface #1066(햅틱)과 #1656(연결 끊김)이다.
확인되지 않은 것은 **추정**으로 표시하고 확인 방법을 함께 적었다.

**일상에서 중요한 두 가지는 이제 기기 도우미가 한다**: `sp9-helperd`가 펜 속도를 디지타이저에 넣어 주고 잉킹 햅틱을 재생하며(`sp9-ctl pen ink on`), 커버의 펜 슬롯에 넣은 펜을 본딩한다(`sp9-ctl pen auto-couple on`, `sp9-ctl pen couple`). 둘 다 기기에서 확인했다([docs/helper.md](../../docs/helper.ko.md)의 펜 절). 여기 있는 도구는 그 기능이 나온 시제품이다. 도우미는 그 뒤 고친 피드백 프레임(접촉 비트, 호버와 지우개 끝에는 속도 없음), 세기 바이트인 세기 설정, 지우개 끝의 클릭으로 나아갔고([pen-vendor-exchange](../../docs/research/gaps/pen-vendor-exchange.ko.md) 1.7, 1.8), `surface-pen-feedback`은 같은 피드백 프레임을 최대 눈금 300 mm/s로 보내지만 느껴지지 않는 지우개 파형을 여전히 시작한다. `surface-pen-feedback`은 도우미가 없는 시스템을 위한 독립 대안으로 남아 있다. 둘 다 같은 디지타이저 리포트를 쓰므로 도우미의 펜 햅틱과 함께 돌리지 않는다.

| 파일 | 하는 일 |
|---|---|
| `pen-haptic` | 펜 BLE HID의 hidraw에 Simple Haptic Controller 출력 리포트(65)를 쓴다. 명령 없이 실행하면 읽기만 한다(`discover`) |
| `surface-pen-connect` | 펜을 Trusted로 유지하고, 디지타이저가 펜을 보면(iptsd 스타일러스 evdev 또는 THC FFF4:0001 리포트) BlueZ로 다시 연결한다 |
| `surface-pen-feedback` | 펜 속도를 디지타이저에 되먹인다(THC Feature 9). 펜은 연속 햅틱 파형에 이것이 필요하다. `--ink-haptics`를 주면 접촉 때 잉킹 파형을 시작하고 뗄 때 멈추는 일도 한다 |
| `surface_pen/hiddesc.py` | 리포트 디스크립터 파서와 리포트 pack/unpack. 리포트 배치는 모두 장치의 디스크립터에서 계산한다 |
| `surface_pen/haptic.py` | 햅틱 라이브러리(`PenHaptics.trigger/pulse/buzz/stop`, 잉킹 피드백 `InkFeedback`, `pressure_to_intensity`) |
| `surface_pen/col07.py` | THC FFF4:0001 컬렉션(윈도우의 Col07) 리포트 해석, 호스트 주소 Feature 생성, `coupled_address`: 커버로 결합한 호스트를 향해 펜이 쓰는 주소를 펜의 값 H(`pen_hash_from_bond`)로부터 구한다 |
| `surface_pen/feedback.py` | 디지타이저 메시지 `8e a1`(디스플레이 상태, FastHostId)과 `8e a5`(펜 피드백), 속도 추정, `surface-pen-feedback` 데몬 |
| `surface_pen/bluez.py` | BlueZ D-Bus(`org.bluez.Device1`) |
| `systemd/surface-pen-connect.service`, `systemd/surface-pen-feedback.service` | 시스템 유닛 |
| `tests/test_reports.py` | 하드웨어 없이 도는 리포트 pack/parse 단위 시험 |

## 기기에서 본 것

커널 7.3.4, BlueZ 5.87, 펜 펌웨어는 출하 그대로. 측정값과 윈도우가 하는 일은 [pen-vendor-exchange](../../docs/research/gaps/pen-vendor-exchange.ko.md)에 있다.

- **수동 페어링은 된다.** 꼬리 버튼을 길게 눌러 펜을 페어링 모드로 넣고 `NoInputNoOutput` 에이전트로 `Pair()`한다. 에이전트가 없으면 `AuthenticationFailed`(`No agent available for request type 2`). Just Works 페어링이다.
- **디지타이저에 펜 속도를 알려 주면 연속 햅틱이 재생된다**(관찰). 펜은 디지타이저가 호스트로부터 받은 유효한 펜 속도를 가지고 있는 동안에만 연속 파형을 재생한다. `surface-pen-feedback`이 그것을 보낸다(디지타이저의 Feature 9). 그러면 리포트 65에 세기 127로 쓴 ink-continuous가 윈도우에서 느끼는 것과 거의 같게 진동한다. 피드백이 없으면 클릭만 느껴진다. 연속 파형은 Manual Trigger로는 느껴지지 않고, Feature 65의 Auto Trigger(`41 00 <intensity> <ordinal> 00 00`)로는 약하고 띄엄띄엄 온다(시험 뒤에는 Auto Trigger를 1(없음)로 되돌린다). Output 65의 바이트와 ATT 쓰기 종류를 윈도우와 같게 해도 달라진 것이 없었다.
- **커버의 펜 슬롯을 통한 본딩은 된다**(측정, 커널 패치 0023. 처음에는 패치를 모듈로 올려 손으로 했고, 지금은 기기 도우미가 하며, 패치를 넣어 빌드한 커널로 부팅해서도 된다). 절차: 펜을 Type Cover의 펜 슬롯에 둔 채로 커버에 Feature 112와 86(호스트 주소)을 쓰고, Input 110에서 펜 ID를 받고, 펜의 결합 주소(`col07.coupled_address`: 이전 커버 본딩에서 알아낸 펜의 값 H와 호스트 주소의 XOR)를 구하고, 같은 16개의 무작위 바이트를 커널에는 Temporary Key로, 커버에는 Output 111로 준 다음, 결합 주소로 연결해 페어링한다([`tools/linux/le-legacy-oob.py`](../../tools/linux/le-legacy-oob.py)). 펜은 1 s 안에 본딩되고 BlueZ가 LTK와 IRK를 저장한다. 손으로 했을 때는 bluetoothd를 다시 시작한 뒤에야 BlueZ가 펜의 HID를 붙였다. 도우미로 하면 다시 시작하지 않아도 붙는다. 이 중 어느 것도 `surface-pen-connect`에는 없고 도우미에 있다.
- **재연결은 본딩에 달려 있다.** 페어링 모드로 본딩한 펜은 약 80 s 뒤 스스로 끊고(0x13), 그 뒤에는 집어 들거나 획을 긋거나 꼬리 버튼을 눌러도 광고하지 않는다. `run`의 `Device1.Connect()`는 시간 초과로 끝난다. 커버를 통해 호스트의 identity key와 함께 본딩한 펜(패치 0023이 그것을 제공한다)은 50 s 뒤 스스로 끊겼다가, 집어 들어 그리자 3.5 s 뒤 다시 연결되었다(측정). 호스트의 identity key가 없으면 커버 본딩도 재연결되지 않는다.
- **디지타이저의 본딩 Feature를 써도 아무 일도 없었다.** `--write-host-features --ab-usage 0x10`으로 THC에 Feature 86·112를 SET한 뒤 다시 읽으면 값이 그대로이고(86은 0, 112는 `02`), 획을 그어도 입력 리포트 84·110이 오지 않으며 펜이 BLE에 나타나지 않는다. 펜을 알리는 컬렉션은 디지타이저의 것이 아니라 커버의 사본이다.
- 윈도우가 연결할 때마다 하는 16 B 교환은 펌웨어 업데이트 확인(CFU 오퍼)이다. 흉내 내지 않는다.
- 꼬리 버튼: 한 번 Meta+F20, 두 번 Meta+F19, 길게 Meta+F18.

윈도우에서 아직 잡아야 했던 것과 그 답:

| 무엇 | 답 |
|---|---|
| 재연결 때 16 B의 쓰기 7번(핸들 0x0062)과 알림(0x004f)의 값 | Output 45와 Input 45: CFU 펌웨어 오퍼이며, 펜은 더 새롭지 않다며 거절한다. 광고와는 관계없다([pen-vendor-exchange](../../docs/research/gaps/pen-vendor-exchange.ko.md) 4절) |
| 윈도우 서비스가 SET하는 Feature 86(호스트 주소)과 112의 바이트 | 잡지 못했다(트레이스에는 요청 종류만 있다). 리눅스에서 커버가 하는 일로 보면: Feature 112 비트 0010 = 1, Feature 86 = 호스트 주소, LSB 먼저, 비트 0009 = 0이고 커버에 쓴다([pen-vendor-exchange](../../docs/research/gaps/pen-vendor-exchange.ko.md) 2.3절) |
| 잉킹 중 리포트 65의 값과 윈도우가 Feature 65를 쓰는지 | 획마다 시작 `00 7f NN 00 00 00` 한 번, 정지 `00 fe 02 00 00 00` 한 번. NN은 애플리케이션의 도구를 따른다. Feature 65 쓰기는 보이지 않았다. 리눅스에서 연속 진동이 약했던 것은 다른 이유, 디지타이저 피드백 때문이었다([pen-vendor-exchange](../../docs/research/gaps/pen-vendor-exchange.ko.md) 1, 5절) |

## 의존성과 설치

- Python 3.10 이상. `pen-haptic`, `surface-pen-feedback`, `surface-pen-connect probe`의 hidraw 부분은 표준 라이브러리만 쓴다.
- `surface-pen-connect`의 BlueZ 부분에는 **dbus-next**가 필요하다: Debian/Ubuntu `python3-dbus-next`, Fedora `python3-dbus-next`, Arch `python-dbus-next`.
- `/dev/hidraw*`와 `/dev/input/event*`는 root 전용이므로 root(시스템 유닛)로 실행한다.

```sh
sudo cp -r userspace/pen /opt/surface-pen
sudo cp /opt/surface-pen/systemd/surface-pen-connect.service /opt/surface-pen/systemd/surface-pen-feedback.service /etc/systemd/system/
sudo systemctl daemon-reload && sudo systemctl enable --now surface-pen-connect surface-pen-feedback
```

NixOS에서는 옵션 `hardware.surface-pro-9.pen.enable`, `pen.connectService`, `pen.feedbackService`를 쓴다([docs/nixos.md](../../docs/nixos.ko.md)). `helper.enable`이 켜져 있으면 피드백 유닛은 설치되지만 부팅 때 시작되지 않고, 경고가 그것을 알린다.

시험: `python3 -I userspace/pen/tests/test_reports.py`(윈도우에서도 돈다).

## pen-haptic

```sh
sudo ./pen-haptic                     # discover: node, report 65 layout, read Feature 65·66 (waveform list)
sudo ./pen-haptic pulse --intensity 200 --ms 30
sudo ./pen-haptic buzz --intensity 128 --ms 500   # continuous waveform → stop report after ms
sudo ./pen-haptic stop
./pen-haptic buzz --dry-run           # print the report bytes without writing
```

라이브러리로 쓰기. 윈도우와 같은 잉킹 피드백은 접촉 경계에서만 쓴다(획 시작에 서수 9 ink-continuous·세기 127로 한 번, 뗄 때 정지 한 번, 주기적 재트리거 없음):

```python
from surface_pen.haptic import PenHaptics, InkFeedback
ink = InkFeedback(PenHaptics())              # kind="eraser" gives eraser-continuous
ink.update(contact)                          # on every stylus event; writes only on a change
```

세기를 압력에 따라 바꾸려면 `pressure_to_intensity(pressure)`로 값을 정해 `h.trigger(h.ordinal("ink"), i)`를 호출한다. 윈도우는 그렇게 하지 않는다(값이 바뀔 때마다 쓰지 않는다).

### 리포트 65 (펜 디스크립터, #1066에 올라온 443 B)

Stylus(0D:20) 애플리케이션 컬렉션 안의 Simple Haptic Controller(0E:01) 논리 컬렉션이다. 출력 리포트 65는 7 B다:

| 바이트 | usage | 논리 범위 | 물리 범위 | 의미(HUT 0x0E) |
|---|---|---|---|---|
| 0 | | | | 리포트 ID 65 |
| 1 | 0E:24 Repeat Count | 1..255 | | 반복 횟수. 윈도우 캡처는 0을 보낸다 |
| 2 | 0E:23 Intensity | 1..255 | | 세기 |
| 3 | 0E:21 Manual Trigger | 1..22 | | 파형 서수. 1 = NONE, 2 = STOP, 3..22는 Feature 66 파형 목록 |
| 4 | 0E:28 Waveform Cutoff Time | 0..254 | 0..2540, s×10⁻³ | 10 ms 단위 |
| 5–6 | 0E:25 Retrigger Period | 0..2000 | 0..2000, s×10⁻³ | ms, 리틀 엔디언 |

Feature 65(6 B): Repeat, Intensity, Auto Trigger(1..22), Retrigger Period. Feature 66(85 B): Auto Trigger Associated Control(32비트, 값 `0x000D0042` = Digitizer Tip Switch로 고정), 서수 3..22의 Duration(16비트 × 20), Waveform(16비트 × 20, 4099..12287 = 0x1003..0x2FFF).
단위 시험은 #1066의 캡처 세 개(`41 00 7f 09 00 00 00` 시작, `41 00 fe 02 00 00 00` 정지, `41 01 ff 04` 진동 확인)를 이 배치로 재현한다.

윈도우가 재연결 때 읽은 Feature 66(서수 → 파형, 지속 시간 ms): 3 click 45, 4 press 60, 5 release 60, 6 hover 35, 7 success 145, 8 error 185, 9 ink 1995, 10 pencil 1995, 11 marker 1995, 12 chisel-marker 1995, 13 brush 1980, 14 eraser 1995, 15 sparkle 1980, 16–22 none.
buzz-continuous는 없다. Feature 66을 읽을 수 없으면 이 표(`KNOWN_WAVEFORMS`)를 쓰고, 선택은 `pulse` = click(3), `buzz`·`ink` = ink-continuous(9), `eraser` = eraser-continuous(14)다.

### 추정과 확인 방법

| 추정 | 근거 | 확인 |
|---|---|---|
| Cutoff 0이면 연속 파형은 STOP까지 계속된다(목록의 1995 ms를 넘어서도) | 윈도우는 9.8 s 획 동안 리포트 65를 다시 쓰지 않았다(pen-ble-trace 3.3). 윈도우에서는 시작과 정지만 쓰고도 9.1 s 획 내내 진동이 이어졌다(관찰, pen-vendor-exchange 5절) | 피드백 데몬을 돌린 채 리눅스에서 `buzz --ms 5000`이 5 s 내내 진동하는지 |
| 펌웨어가 Repeat, Cutoff, Retrigger를 무시할 수 있다 | #1066: "only intensity and waveform have an effect" | 같은 서수로 이 값들만 바꿔 감각으로 비교 |
| 윈도우에서는 잉킹 중 펜이 BLE 없이 스스로 진동 세기를 조절한다(BLE로는 시작과 정지만 간다) | #1066 캡처 분석. ETW: `dwm.exe`가 접촉 10–40 ms 뒤 한 번, 뗀 뒤 9–35 ms에 한 번 쓴다(기록에서 값은 잘려 있다) | 그 뒤 메커니즘이 밝혀졌다: 호스트가 펜 속도를 계산해 디지타이저에 주고, 디지타이저가 펜에 전한다(pen-vendor-exchange 1절). 속도 값이 세기를 바꾸는지는 통제된 조건(속도 0 대 63)에서 비교하지 않았다 |
| 잘못된 서수는 펜을 멈추게 할 수 있다(다시 페어링해야 함) | #1066 | `discover` 목록에 있는 서수만 쓴다 |

## surface-pen-feedback

```sh
sudo ./surface-pen-feedback                  # pen speed to the digitizer
sudo ./surface-pen-feedback --ink-haptics    # also start the inking waveform on contact and stop it on release
```

Slim Pen 2는 디지타이저가 호스트로부터 받은 유효한 펜 속도를 가지고 있는 동안에만 연속 파형을 재생한다. 윈도우에서는 펜이 있는 동안 호스트가 디지타이저의 Feature 9로 그것을 보낸다. iptsd는 아무것도 보내지 않는다([pen-vendor-exchange](../../docs/research/gaps/pen-vendor-exchange.ko.md) 1절). 이 데몬은 그 빈틈을 iptsd 바깥에서 채운다:

- 디지타이저 hidraw 노드(`045E:0C52`, Feature 9가 있는 것)를 찾아, 시작할 때와 30 s 이상 지나 펜이 범위에 들어올 때 `8e a1` 메시지(디스플레이 상태와 FastHostId)를 한 번 쓴다.
- iptsd 스타일러스 evdev를 읽어 속도를 추정하고(14–32 ms 떨어진 위치 쌍, 최근 세 추정값으로 평활화), 6비트 필드로 환산해 값이나 펜촉 상태가 바뀔 때 최대 7 ms마다, 그리고 펜이 범위에 머무는 동안 1초에 한 번 `8e a5` 메시지를 쓴다. 가만히 있는 펜은 속도 0을 받는다. 디지타이저는 마지막으로 받은 값을 유지한다.
- 도우미처럼, 윈도우 호스트가 ID를 모르는 펜에 보내는 프레임을 보낸다(측정; [pen-vendor-exchange](../../docs/research/gaps/pen-vendor-exchange.ko.md) 1.8): 속성 비트 1에 접촉, 펜촉 접촉에만 속도, 호버와 지우개 끝에는 "속도 없음". 펜 ID와 id 슬롯은 비워 둔다.
- FastHostId는 한 번 만들어 `/var/lib/surface-pen/fast-host-id`에 두는 10비트 값이다(`--state`, `--fast-host-id`). 펜이 파형에 그것을 필요로 하는지는 따로 가려 보지 않았다.
- `--full-scale`은 가장 큰 값에 대응하는 펜 속도(mm/s)다(기본 300, 윈도우 호스트의 값이 63에 이르는 곳, 측정). `--speed-gain`은 환산 전에 속도에 곱한다.
- `--ink-haptics`는 윈도우 애플리케이션처럼 펜에 리포트 65를 쓴다: 접촉 때 ink-continuous(지우개 끝이면 eraser-continuous), 뗄 때 정지, 세기 `--ink-intensity`(기본 127). 유닛 `systemd/surface-pen-feedback.service`가 이 옵션으로 실행한다. 이 옵션이 없으면 다른 프로그램이 파형을 시작해야 한다(`pen-haptic buzz`, 도우미의 펜 페이지).
- 파형 자체를 위해서는 펜이 블루투스로 연결되어 있어야 한다. 속도는 디지타이저를 거치므로 블루투스가 필요 없다.

기기에서 관찰한 것: 속도를 되먹이면 획을 긋는 동안 연속 파형이 윈도우에서와 거의 같게 느껴진다. 같은 메시지를 도우미가 구현한 것도 그것만으로 동작하는 것을 관찰했다. 데몬의 바탕이 된 시험은 페어링 모드로 본딩한 펜으로 했고 [pen-vendor-exchange](../../docs/research/gaps/pen-vendor-exchange.ko.md) 1절에 있다. 유닛과 NixOS 옵션 `pen.feedbackService`에는 따로 기록된 시험이 없다.

## surface-pen-connect

```sh
sudo ./surface-pen-connect probe        # Col07 hidraw layout, read Feature 86/112/115, stylus evdev, BlueZ pen state
sudo ./surface-pen-connect monitor      # read only: print pen proximity evdev events and reports 84/110
sudo ./surface-pen-connect run          # keep Trusted + Device1.Connect() when the pen is seen
```

- 트리거: `--trigger evdev,col07`(기본은 둘 다). evdev는 iptsd가 만드는 `IPTSD Virtual Stylus 045E:0C52`의 `BTN_TOOL_PEN`/`BTN_TOOL_RUBBER`/`BTN_TOUCH` 누름이다. col07은 THC hidraw의 입력 리포트 84/110이다.
- 스타일러스 evdev가 없으면 5초마다 다시 찾고, 보던 노드가 사라져도 다시 찾는다. iptsd는 udev가 시작하는 `iptsd@<hidraw>.service`라서 유닛 순서(`After=`)로 기다릴 수 없고, 다시 시작하면 이벤트 번호가 바뀐다.
- 연결 시도는 `--cooldown`(기본 5 s) 간격으로만 한다. 펜이 이미 연결되어 있으면 아무것도 하지 않는다.
- 페어링되지 않은 펜은 기본으로 건드리지 않는다(`Device1.Pair()`는 `--pair`).
- 주소는 마지막 옥텟만 보여 준다(전체 주소는 `--show-addr`).

### 재연결: BlueZ 설정과 #1656 점검 순서

윈도우에서도 펜은 마지막으로 쓴 뒤 약 52 s가 지나면 스스로 연결을 끊는다(이유 0x13). 윈도우는 keep-alive를 보내지 않는다. 펜이 끊으면 펜을 Accept List에 올리고 스캔하다가 광고가 오는 즉시 연결하고, 저장된 LTK로 다시 암호화한다.
리눅스에서는 같은 일을 BlueZ 자동 연결(본딩된 HoG 장치)이 한다. 이 도구는 D-Bus `Disconnect()` 뒤에 자동 연결이 꺼지지 않도록 펜을 Trusted로 유지한다.
유휴 끊김 뒤 펜이 광고를 하기는 하는지는 본딩에 달려 있다: 호스트가 identity key를 준, 커버의 펜 슬롯을 통한 본딩이면 광고하고, 페어링 모드의 Just Works 본딩이면 광고하지 않는다([pen-vendor-exchange](../../docs/research/gaps/pen-vendor-exchange.ko.md) 3절). 아래 단계는 앞의 경우를 위한 것이다.

1. 끊김의 Disconnect Complete 이유를 `btmon`으로 본다. 0x13은 펜의 정상 동작이고 문제는 재연결이다. 0x08이면 supervision timeout을 가리킨다.
2. 펜을 집어 들 때 광고(ADV_IND, RPA)는 보이는데 연결이 이어지지 않으면, `bluetoothctl info`에서 Paired, Trusted, Bonded인지, 주소가 identity 주소(RPA가 아닌)인지 확인한다.
3. 윈도우와 같은 연결 매개변수를 쓰려면 `/etc/bluetooth/main.conf`에 다음을 넣는다(커널 기본값은 30–50 ms, supervision timeout 420 ms):

```ini
[LE]
MinConnectionInterval=6
MaxConnectionInterval=12
ConnectionLatency=0
ConnectionSupervisionTimeout=200
ScanIntervalConnect=36
ScanWindowConnect=18
```
- **디지타이저 쓰기는 기본으로 꺼져 있다.** `--write-host-features`를 줄 때만 Feature 86(호스트 BD 주소)을, 그리고 `--ab-usage 0x10` 같은 값을 주면 Feature 112도 GET → 수정 → SET → GET한다.

### THC FFF4:0001 컬렉션 (윈도우의 Col07, 관리자 권한 `hid-caps.ps1`)

ithc는 장치마다 `hid_device`를 하나 등록하므로, 리눅스에서는 이것이 iptsd가 쓰는 것과 같은 hidraw 노드다. `report_descriptor`에서 FFF4:0001 애플리케이션 컬렉션으로 찾는다.
아래 리포트 크기와 usage는 윈도우 capabilities로 확인한 값이다. 리포트 안 필드의 순서는 윈도우 capabilities로 알 수 없으므로, 코드는 실제 디스크립터에서 위치를 계산한다.

| 리포트 | 하위 컬렉션 | 필드 |
|---|---|---|
| Input 84 (12 B) | FFF4:0007 | FF0F:0050 8비트 × 4, FFF4:0002 8비트 × 6, 버튼 FFF4:0008 |
| Input 110 (12 B) | FFF4:0013 | FF0F:0050 8비트 × 4, FFF4:0002 8비트 × 6, 버튼 FFF4:0008, 0011, 0012 |
| Output 85 | FFF4:0005 | FF0F:0050 8비트 × 4, FFF4:0002 8비트 × 6, FFF4:0004 8비트 × 8, 버튼 FFF4:0008 |
| Output 111 | FFF4:0015 | FF0F:0050 8비트 × 4, FFF4:0002 8비트 × 6, FFF4:0014 8비트 × 16, 버튼 FFF4:0008 |
| Feature 86 | FFF4:0006 | FFF4:0003 8비트 × 6, 버튼 FFF4:0009 |
| Feature 112 | FFF4:0016 | 버튼 FFF4:0010, FFF4:0022 |
| Feature 115 | (TLC) | FFF4:0021 8비트 × 2 |

윈도우가 돌고 있을 때(펜은 잠든 상태) 관리자 권한 `HidD_GetFeature` 값: Feature 86 = 모두 0, Feature 112 = `03`, Feature 115 = FastHostId(2 B, 리틀 엔디언).

리눅스에서 측정한 것(컬렉션의 커버 사본, [pen-vendor-exchange](../../docs/research/gaps/pen-vendor-exchange.ko.md) 2.3절): Feature 86은 호스트 블루투스 주소를 받고, Feature 112의 FFF4:0010은 Input 110(1) 또는 Input 84(0)를 고르며, Output 111의 16 B는 호스트가 만든 페어링 키(SMP Temporary Key)이고 그대로 쓴다.

Type Cover(KIP `09B0`)에도 같은 컬렉션이 있고, 펜 슬롯에 놓인 펜을 알리는 것은 그 사본이다. `col07.coupled_address(h, host_addr)`는 그때 펜이 이 호스트를 향해 쓰는 주소를 준다: 펜의 46비트 값 H와 호스트 주소의 XOR이며, static random 주소다. H는 호스트에 따라 달라지지 않으므로 커버 결합으로 만든 본딩 하나에서 되찾을 수 있다(`col07.pen_hash_from_bond`: 본딩의 주소와 호스트 주소의 XOR). 리눅스가 읽는 Input 110의 주소 필드는 펜의 페어링 모드 주소이고, 윈도우에서 읽으면 같은 필드에 결합 주소가 들어 있다([pen-vendor-exchange](../../docs/research/gaps/pen-vendor-exchange.ko.md) 2.4절).

### 추정과 확인 방법

그 뒤 확인했고 결과는 "기기에서 본 것"에 있다: ithc 디스크립터에는 입력 리포트 84와 110을 가진 FFF4:0001 컬렉션이 실제로 있다(측정). 디지타이저에 Feature 86과 112를 SET해도 바뀐 것이 없었다. 페어링 모드로 본딩한 펜은 유휴 끊김 뒤 광고하는 것이 보이지 않았으므로 `Device1.Connect()`는 시간 초과로 끝난다. 펜의 주소, Feature 86과 112, 출력 리포트에 관한 행은 컬렉션의 커버 사본에 대해 [pen-vendor-exchange](../../docs/research/gaps/pen-vendor-exchange.ko.md) 2절에서 답을 얻었다. 디지타이저의 사본에는 윈도우에서 펜을 커버에 넣었을 때 아무것도 오지 않았고, 펜이 화면에 닿을 때 그곳에 리포트 84와 110이 오는지는 아직 남은 것이다.

| 추정 | 근거 | 확인 |
|---|---|---|
| 리눅스 ithc 디스크립터에 FFF4:0001 컬렉션이 그대로 있다 | 윈도우 `UseTICReportDescriptorOnly = 1`(디스크립터가 컨트롤러에서 온다) | `surface-pen-connect probe`, `hid-decode /sys/class/hidraw/hidrawN/device/report_descriptor` |
| 리포트 84/110은 레거시(IPTS) 멀티터치 모드에서도 온다 | 윈도우는 같은 THC에서 받는다 | `monitor`를 돌리고 펜으로 화면에 그린다 |
| 84 = Slim Pen 1(MPP 2.5) 경로, 110 = Slim Pen 2(MPP 2.6) 경로. 110에서 FFF4:0011 = 펜의 자동 본딩 기능, FFF4:0012 = 펜이 호스트를 안다 | 하위 컬렉션 배치 | `monitor` 출력의 리포트 번호와 플래그. 펜을 윈도우와 리눅스에 번갈아 본딩할 때 0012의 변화 |
| FFF4:0002의 6 B는 펜의 BD 주소이며, HCI처럼 LSB 먼저다 | usage가 6 B | `run --verbose`가 "matches BlueZ pen (LSB-first/MSB-first)"를 출력한다. 맞지 않으면 그 필드는 본딩의 주소가 아니므로 col07 트리거는 "펜을 봤다" 신호로만 쓴다. 그 뒤 커버 사본에서: 필드는 펜의 페어링 모드 주소이고, 커버 본딩의 주소는 결합 주소(`coupled_address`)다 |
| FF0F:0050의 4 B는 디지타이저가 MPP로 읽는 펜 ID다 | Col0B Feature 102와 같은 usage page | 펜 두 개 사이에서 값이 바뀌는지 |
| Feature 86 = 호스트 블루투스 주소(FFF4:0003), Feature 112 = 호스트 기능 리포트(FFF4:0010, FFF4:0022) | 6 B라는 크기. 윈도우에서 86은 0으로 읽힌다(디지타이저가 GET에 값을 돌려주지 않거나, PenService가 아직 쓰지 않았다) | 리눅스 부팅 직후 `probe`의 86/112 값. `--write-host-features --ab-usage 0x10` 뒤의 GET 값과 펜 동작의 변화 |
| 호스트 주소를 써도 펜이 스스로 리눅스로 오지 않을 수 있다. 윈도우는 Output 85/111로 펜에 연결 지시를 보내는 것으로 보이며, 이 도구는 출력 리포트를 쓰지 않는다 | #1656(BLE 쪽의 어떤 트래픽도 잠든 펜을 깨우지 않는다) | 커버에 대해서는 답을 얻었다: Output 111은 서명 없는 16 B 페어링 키를 싣고, 그 뒤 펜은 결합 주소로 연결을 받아들인다([pen-vendor-exchange](../../docs/research/gaps/pen-vendor-exchange.ko.md) 2.3절). 이 도구는 여전히 출력 리포트를 쓰지 않는다 |
| 펜이 화면에 닿으면 광고를 시작하고 `Device1.Connect()`가 성공한다 | 윈도우 ETW: 펜은 집어 들 때(디지타이저가 보기 1.2 s 전) RPA로 ADV_IND를 보내고, 윈도우는 Accept List 스캔으로 34 ms 안에 연결한다. #1656은 꼬리 버튼만 펜을 깨운다고 보고한다 | `btmon` + `run --verbose`: 펜을 집어 들 때 광고가 보이는지, 커널 자동 연결이 먼저 닿는지 |
| 스타일러스 evdev 이름은 `IPTSD Virtual Stylus …`다 | iptsd `src/apps/daemon/uinput-device.hpp:163`, `stylus.hpp:45` | `cat /sys/class/input/event*/device/name` |

### 펜 BLE HID capabilities (윈도우)

수집하지 못했다: 펜의 HID 컬렉션은 연결되어 있는 동안에만 있는데, 펜이 잠들어 있었다(BLE 노드 `connected=False`). 꼬리 버튼을 누른 직후 다음으로 읽을 수 있다(스크립트가 블루투스 주소를 가린다):

```
powershell -ExecutionPolicy Bypass -File tools\windows\hid-caps.ps1 -Filter 0c0f
```
