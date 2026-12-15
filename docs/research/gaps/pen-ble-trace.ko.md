<!-- source-blob: d7868450c4b4 -->
# 펜 BLE 트레이스: 윈도우가 Slim Pen 2와 주고받는 것

요약: 윈도우는 획이 시작될 때 햅틱 시작을 한 번, 끝날 때 정지를 한 번 쓰고, 연결을 유지하려고 아무것도 하지 않으며
(리눅스에서처럼 펜은 유휴 상태가 되면 스스로 끊는다), 펜이 광고하면 34 ms 안에 재연결한다. 리눅스에서 펜이 돌아오지 않던
이유는 연결 매개변수가 아니라 본딩이었다([pen-vendor-exchange.md](pen-vendor-exchange.ko.md) 3절).

이 문서는 윈도우 기준 시험 PEN-9(햅틱)과 PEN-5(잠듦과 재연결) 중에 기록한 블루투스 ETW 트레이스(`bt.etl`, busiotools `BluetoothStack.wprp`)를 푼 것이다.
목적은 두 가지다: 리눅스 햅틱 도구([userspace/pen](../../../userspace/pen/README.ko.md))의 기본값, 그리고 linux-surface #1656(리눅스에서 펜이 1분쯤 뒤 끊긴다)과 비교할 기준.
주소, 키, IRK, LTK, 펜 시리얼은 적지 않는다. 원시 트레이스(`bt.etl`)와 그 변환 결과는 공개하지 않는다.
이 트레이스는 값을 잘라서 기록한다. 값 전체를 담은 이후의 캡처와 그것으로 정해진 것(리포트 65 값, 16 B 왕복, 리눅스에서 펜이 재연결되지 않던 이유)은 [pen-vendor-exchange.md](pen-vendor-exchange.ko.md)에 있다. 아래 내용 가운데 그것으로 뒤집힌 것은 표시해 두었다.

## 1. 방법

ETL의 이벤트 대부분은 WPP(형식 문자열 없는 인자 덤프)라서 TMF 없이는 읽을 수 없다. `tracerpt`도 이것들을 `Unknown`으로만 낸다.
쓸모 있는 것은 매니페스트 이벤트 하나다. **BTHPORT(`Microsoft-Windows-BTH-BTHPORT`, `8a1f9517-…`) 이벤트 402, 채널 `Microsoft-Windows-BTH-HCI/HCIRAW`**가 HCI 패킷을 싣는다.

| 필드 | 크기 | 의미 |
|---|---|---|
| CommandPacketsAllowed | u8 | |
| AclWriteCredits | u16 | |
| BIP_Type | u8 | 1 = 명령, 2 = 이벤트, 3 = ACL 컨트롤러→호스트, 4 = ACL 호스트→컨트롤러 |
| BIP_DataLen | u32 | 기록된 바이트 수 |
| BIP_Data | | HCI 패킷(H4 표시자 없음) |

`BluetoothStack.wprp`가 BTHPORT를 두 번(`BTHPORT`, `BTHPORT.WithStacks`) 켜기 때문에 같은 패킷이 두 줄로 나올 때가 있다. 도구는 1 ms 안의 같은 패킷을 하나로 센다.

윈도우는 일부 패킷을 잘라서 기록한다. 키와 HID 데이터를 숨기려는 것으로 보인다.

| 패킷 | 기록되는 것 |
|---|---|
| LE Enable Encryption (0x2019) | 명령 헤더(3 B)만. Rand·EDIV·LTK 28 B 가운데 0 B |
| ATT Write Command/Request, Notification | ACL과 L2CAP 헤더 + ATT opcode + 핸들(모두 11 B). **값이 빠진다** |
| ATT Read Response | 전부 |
| HCI 이벤트, 다른 명령 | 전부(주소 포함) |

HCIRAW 말고도 쓸모 있는 WPP 메시지가 하나 있다. `cdd5026b-79c6-3dfe-3848-cc6ee6b30910` id 97은 HID 리포트를 쓸 때마다 쓰는 프로세스의 문맥에서 한 번 나오고, 마지막 8 B에 리포트 ID가 있다(hidclass로 본다, 추정. GUID는 이 빌드의 것이다).

도구는 [`tools/windows/btetl/`](../../../tools/windows/btetl/)에 있다.

- `etldump.cs`: `OpenTrace`/`ProcessTrace`로 모든 이벤트를 `filetime, provider, id, …, pid, tid, user-data hex`의 TSV 한 줄로 쓴다. .NET Framework `csc`로 빌드한다(이벤트 166만 개인 152 MB ETL에 몇 초 걸린다).
- `btetl.py`: TSV에서(또는 .etl을 받으면 `etldump.exe`를 빌드해 먼저 덤프한 뒤) 이벤트 402를 HCI, L2CAP, ATT로 풀어 시간순으로 출력한다. `--btsnoop`을 주면 btsnoop(H4) 파일도 쓴다(Wireshark와 btmon용. 주소가 그대로 들어 있으므로 비공개로 둔다). `--markers`와 `--rawinput`을 주면 시험 단계의 경계와 펜 접촉 구간(sp9probe의 HEAT 펜 리포트)을 같은 시간축에 끼워 넣는다. 주소는 마지막 옥텟만 보인다. `--data`는 Read Response 값을 출력한다(펜 시리얼이 들어 있으므로 그 출력은 비공개로 둔다).

```powershell
$r = '<directory of the recorded test run>'
python -I -X utf8 tools\windows\btetl\btetl.py $r\bt\bt.etl --tsv out\bttrace\pen9.tsv `
    --btsnoop out\bttrace\pen9.btsnoop --markers $r\markers.csv --rawinput $r\probe\rawinput.csv > out\bttrace\pen9-hci.txt
```

아래의 시각은 초 단위이고, 각 시험의 단계 1 표시를 0으로 잡는다.

## 2. 기록한 것

| 시험 | 길이 | 이벤트 | HCIRAW 패킷 | 비고 |
|---|---|---|---|---|
| PEN-9 | 959 s | 1 661 148 | 141 (중복 제거 뒤) | 단계 2(그리고 지우기) 중에 OneNote를 설치하고 있어서 펜이 오랫동안 쓰이지 않고 놓여 있었다. 그 덕분에 끊김 한 번과 재연결 한 번이 잡혔다 |
| PEN-5 | 117 s | 240 750 | 2 | 단계 1(펜을 잠들게 두기)을 57 s 만에 끝내서 펜이 끊기지 않았다 |

트레이스 시작 전에 이미 맺어져 있던 연결도 ACL 데이터가 기록된다(PEN-5의 알림 두 개). 기록이 없는 구간은 BLE 트래픽이 없던 구간으로 본다.

## 3. 결과: 햅틱 (PEN-9)

### 3.1 GATT 핸들과 리포트

HOGP 서비스 탐색은 없었다(본딩된 장치라 윈도우가 캐시를 쓴다). 그래서 Report Reference 디스크립터는 보지 못했고, 핸들과 리포트는 크기, 내용, 쓰는 프로세스로 짝지었다.

| 핸들 | 동작 | 값 크기 | 리포트 | 근거 |
|---|---|---|---|---|
| 0x006b | Write Command (응답 없음) | 6 B | **Output 65** (Col05 햅틱) | 크기 6 = 7 B − 리포트 ID. WPP HID 쓰기 22번(id 65, `dwm.exe`)이 같은 시각의 ATT 쓰기 22번과 하나씩 짝지어진다(HID 쓰기 → ATT 쓰기 1–3 ms) |
| 0x0077 | Read | 84 B | **Feature 66** (파형과 지속 시간 목록) | 크기 85 − 1, 첫 32비트가 `0x000D0042` (Auto Trigger Associated Control = Digitizer Tip Switch) |
| 0x007a | Read | 10 B | **Feature 64** (Col05) | 0D:5B 시리얼 32비트, 0D:91 = `0x045E`, 0D:92 = `0x0C0F`, 0D:94 = 3 |
| 0x006e | Read | 60 B | Col03 Feature 42 (추정) | 크기 60이 맞는 것은 이것뿐이다. 4 B 헤더 + 8 B 항목 4개, 나머지는 0 |
| 0x0062 → 0x004f | Write Request 16 B → Write Response → Notification 16 B | 16 B | Output 45 → Input 45 (Col03, 펌웨어 갱신) | 이후 Report Reference 디스크립터로 확인했다: CFU 펌웨어 제안 교환이다([pen-vendor-exchange.md](pen-vendor-exchange.ko.md) 4절). 재연결마다 7번 왕복한다(약 30 ms 간격). 여기서는 값이 잘려 있다 |
| 0x0047 | Notification | 8 B | Col01 키보드 Input 1 (꼬리 버튼) | PEN-5에서 꼬리 버튼을 누른 시각에 온다 |

Col02 Output 48, Col03 Output 42·45–47, Col04 Output 51·52로 갈 크기(1·60·4·101·1 B)의 쓰기는 트레이스 어디에도 없다. 재연결 때 `csrss.exe`가 리포트 1을 한 번 쓰지만 ATT 쓰기로 이어지지 않는다(키보드 LED. 펜의 Col01에는 출력 리포트가 없다). Output 45는 16 B이고 표의 0x0062 쓰기다.

### 3.2 Feature 66: 펜이 알리는 파형 목록

윈도우가 재연결 직후에 읽은 값이다. 서수 = Manual/Auto Trigger 값.

| 서수 | 파형 | 이름 (HUT 0x0E) | 지속 시간 ms |
|---|---|---|---|
| 3 | 0x1003 | click | 45 |
| 4 | 0x1006 | press | 60 |
| 5 | 0x1007 | release | 60 |
| 6 | 0x1008 | hover | 35 |
| 7 | 0x1009 | success | 145 |
| 8 | 0x100A | error | 185 |
| 9 | 0x100B | ink-continuous | 1995 |
| 10 | 0x100C | pencil-continuous | 1995 |
| 11 | 0x100D | marker-continuous | 1995 |
| 12 | 0x100E | chisel-marker-continuous | 1995 |
| 13 | 0x100F | brush-continuous | 1980 |
| 14 | 0x1010 | eraser-continuous | 1995 |
| 15 | 0x1011 | sparkle-continuous | 1980 |
| 16–22 | 0x1001 | none | 0 |

buzz-continuous(0x1004)와 rumble-continuous(0x1005)는 없다. #1066에서 "진동한다"고 보고된 서수 4는 press이고, #1066에 있는 윈도우 잉킹 시작 리포트 `41 00 7f 09 …`의 서수 9는 ink-continuous다. Feature 65(Auto Trigger 설정)는 읽지도 쓰지도 않았다.

### 3.3 잉킹 중 리포트 65 쓰기

쓰는 쪽은 `dwm.exe`다(WPP HID 쓰기의 pid). 단계 2의 앞부분(펜 연결됨, 0–186 s에 많은 획)에는 쓰기가 하나도 없다. 그때는 햅틱을 내는 애플리케이션을 쓰고 있지 않았던 것으로 본다(OneNote가 아직 설치되지 않았다).
OneNote를 설치한 뒤의 22번이 전부다. 펜 접촉 경계(rawinput의 tip 비트)와 나란히 놓으면:

| 펜 | 시각 s | 리포트 65 쓰기 | 지연 |
|---|---|---|---|
| 접촉 | 940.042 | 940.472–940.531에 5번(최소 간격 3 ms) | 430 ms (첫 획) |
| 뗌 | 940.594 | 940.628 | 34 ms |
| 접촉 | 940.748 | 940.785 | 37 ms |
| (획 중) | | 941.277, 941.400 | |
| 뗌 | 941.757 | 941.771 | 14 ms |
| 접촉 | 942.054 | 942.071 | 17 ms |
| (9.8 s 획 중) | | 없음 | |
| 뗌 | 951.870 | 951.880 | 10 ms |
| 접촉 | 951.994 | 952.015 | 21 ms |
| 뗌 | 955.023 | 955.032 | 9 ms |
| (접촉 없음) | | 955.524 | |
| 0.10 s·0.07 s의 짧은 탭 | 956.080, 958.783 | 없음 | |
| (기록이 끝난 뒤) | 960.7–963.1 | 7 | 펜 데이터 없음 |

- 획마다 시작에 한 번, 끝에 한 번 쓴다: 접촉 뒤 10–40 ms, 뗀 뒤 9–35 ms.
- **주기적인 재트리거는 없다.** ink-continuous의 목록상 지속 시간(1995 ms)보다 긴 9.8 s 획 동안 쓰기가 없었다. 그동안 진동이 계속되었는지는 여기에 기록되어 있지 않다(PEN-9 결과 "미확인"). 이후의 캡처에서는 9.1 s 획 내내 진동이 이어졌다(관찰, [pen-vendor-exchange.md](pen-vendor-exchange.ko.md) 5절).
- 값은 잘려 있어서 여기서는 보지 못했다(이후 캡처함: 시작 `00 7f NN 00 00 00`, 정지 `00 fe 02 00 00 00`, NN은 애플리케이션의 도구를 따른다). 시점과 횟수는 #1066의 캡처(시작 `41 00 7f 09 00 00 00` = 서수 9, 세기 127, 반복·컷오프·재트리거 0. 정지 `41 00 fe 02 00 00 00`)와 모순되지 않는다.
- 쓰기는 ATT Write Command다. 연결 간격 15 ms에서 `Number Of Completed Packets`가 10–90 ms 뒤에 온다.

## 4. 결과: 끊김과 재연결 (PEN-9, PEN-5)

### 4.1 PEN-5

트레이스의 117 s 동안 연결이 유지되었다. 연결과 관련된 HCI 이벤트가 전혀 없고, 꼬리 버튼 누름(0.7 s, 64.6 s)은 기존 연결에서 키보드 알림(핸들 0x0047)으로 왔다. 0.7 s부터 64.6 s까지(63.9 s) BLE 트래픽도 디지타이저 펜 리포트도 없었는데 펜은 끊기지 않았다.
따라서 이 시험의 "깨우기"는 재연결이 아니었다. 재연결 시간을 재려면 단계 1에서 몇 분을 기다려야 한다.

### 4.2 PEN-9: 끊김

| 시각 s | 무엇 |
|---|---|
| 186.0 | 마지막 디지타이저 펜 리포트(HEAT, in-range). 마지막 접촉은 176.7 |
| 0–237.8 | 이 연결에 ATT 트래픽이 없다. 연결 매개변수 갱신(L2CAP Conn Param Update Req, LE Connection Update)도 없다 |
| 237.855 | **Disconnection Complete, reason 0x13 (Remote User Terminated Connection)**: 펜이 끊었다. 펜을 쓰지 않은 지 51.8 s였다 |
| 237.856–237.863 | 윈도우: 확장 스캔 끔 → 펜의 identity 주소(static random)를 Filter Accept List에 추가 → 인텔 벤더 명령 0xFC1E (22 B: 6 B + 16 B, IRK의 크기. 값은 적지 않는다) → 확장 스캔 켬 |

윈도우는 끊김을 막으려고 아무것도 보내지 않는다(keep-alive 없음). 끊긴 직후 Accept List 기반 백그라운드 스캔으로 넘어간다. 스캔 매개변수(0x2041)는 트레이스 시작 전에 설정되어 있어서 그 값은 보지 못했다.

### 4.3 PEN-9: 재연결

펜은 673 s 동안 끊겨 있다가 사용자가 집어 들자 광고했다. 광고 수신을 0으로 놓은 상대 시간:

| +ms | 무엇 |
|---|---|
| 0 | 인텔 벤더 이벤트, LE Extended Advertising Report: 레거시 ADV_IND (type 0x0013), 주소 유형 random (RPA), RSSI −54 dBm, 데이터 0 B |
| +1 | LE Extended Create Connection: filter policy 0 (광고의 RPA를 직접 지정), own address public, 스캔 22.5/11.25 ms, **interval 7.5–15 ms, latency 0, supervision timeout 2000 ms** |
| +34 | LE Enhanced Connection Complete: central, **interval 15 ms, latency 0, timeout 2000 ms** |
| +37 | LE Enable Encryption (저장된 LTK. 매개변수는 기록되지 않는다). SMP (CID 6) 트래픽 없음 = 다시 페어링하지 않고 다시 암호화 |
| +39 | 펜이 MTU(104)를 요청한다. 윈도우: 스캔 끔 → Accept List에서 펜 제거 → 0xFC1E (2 B) → 스캔 다시 켬 |
| +146 | Encryption Change (켜짐) |
| +146–189 | MTU 교환(호스트 527, 펜 104), LE Data Length Change (108 B) |
| +253–369 | 읽기: 0x006e (60 B), 0x0077 (Feature 66), 0x007a (Feature 64) |
| +313–565 | 0x0062 쓰기 / 0x004f 알림 16 B 왕복 7번 |
| +1225 | 첫 디지타이저 펜 리포트(in-range). 펜은 화면에 닿기 전, 집어 들 때 깨어나 광고한다 |
| +1435 | 첫 접촉 |

52 s 뒤 기록이 끝날 때까지 연결 매개변수 갱신은 없었다. 펜은 15 ms / 0 / 2 s를 주어진 그대로 받아들인다.

### 4.4 리눅스(BlueZ) 기본값과의 비교

리눅스 값은 v7.3.4의 `net/bluetooth/hci_core.c` (`hci_alloc_dev_priv`), `include/net/bluetooth/hci_core.h`, 그리고 BlueZ의 `src/device.c`, `profiles/input/hog.c`, `src/main.conf`에서 가져왔다.

| 항목 | 윈도우(관찰) | 리눅스 커널과 BlueZ 기본값 | BlueZ `main.conf` `[LE]` 키 |
|---|---|---|---|
| 연결 간격 | 7.5–15 ms (결과 15 ms) | 30–50 ms (`le_conn_min/max_interval` `0x18`–`0x28`) | `MinConnectionInterval=6`, `MaxConnectionInterval=12` (1.25 ms 단위) |
| 슬레이브 지연 | 0 | 0 | `ConnectionLatency=0` |
| 감시 타임아웃 | 2000 ms | 420 ms (`0x2a`) | `ConnectionSupervisionTimeout=200` (10 ms 단위) |
| 연결 시도 스캔 | 22.5 / 11.25 ms | 60 / 60 ms | `ScanIntervalConnect=36`, `ScanWindowConnect=18` (0.625 ms 단위) |
| 끊긴 뒤 백그라운드 스캔 | Accept List 스캔(매개변수는 보지 못함), 광고 → 연결 34 ms | 자동 연결 passive scan 60 / 30 ms | `ScanIntervalAutoConnect`, `ScanWindowAutoConnect` |
| 자동 연결 대상 | 본딩된 펜(끊기자마자 Accept List에 추가된다) | BlueZ `input-hog` 프로필이 `auto_connect = true`이므로 본딩된 HoG 장치는 커널 자동 연결 목록에 오른다. 그러나 저장된 주소가 RPA나 NRPA이면 빠지고(`device_address_is_private`), 신뢰되지 않은 장치는 D-Bus `Disconnect()` 뒤 다음 `Connect()`까지 빠진다(`device_pause_auto_connect`) | `Trusted=true` |
| 재암호화 | 저장된 LTK, SMP 없음 | 같은 방식(본딩 정보에 LTK와 IRK가 있을 때) | |

#1656에 대한 해석:

- 윈도우에서도 펜은 마지막으로 쓰인 지 약 52 s 뒤 스스로 끊었다(0x13). "1분쯤 뒤 끊긴다"는 펜 자체의 동작일 가능성이 높다. 다만 PEN-5에서는 64 s 동안 끊기지 않았으므로 단순한 고정 타이머는 아니다(움직임 감지, 추정).
- 차이는 재연결에 있다. 펜이 깨어나 광고하면 윈도우는 34 ms 안에 연결하고 0.6 s 안에 HID를 준비한다. 리눅스의 증상이 펜이 "돌아오지 않는" 것이라면, 펜이 BlueZ 자동 연결 목록에 없거나(신뢰되지 않은 동안 `Disconnect()`가 호출되었거나, identity 주소 대신 RPA로 저장되었다) IRK가 없어서 RPA를 풀지 못하는 것이다. 펜은 RPA로 광고한다.
- 리눅스에서 먼저 볼 것: `btmon`의 Disconnect Complete reason. 0x13은 위에서 설명한 정상 동작이다. 0x08 (Connection Timeout)이면 420 ms 감시 타임아웃이 원인 후보가 되므로 `ConnectionSupervisionTimeout=200`을 시험한다.
- 이후 리눅스에서 측정한 것(시험 PEN-5. [userspace/pen](../../../userspace/pen/README.ko.md), "Seen on the device"): 펜은 윈도우에서처럼 쓰이지 않은 지 약 80 s 뒤 reason 0x13으로 스스로 끊는다. 그 뒤에는 집어 들어도, 그려도, 꼬리 버튼을 눌러도 전혀 광고하지 않는다(2분 동안 필터 없이 스캔해도 윈도우에서 보인 RPA의 빈 ADV_IND가 없다). 따라서 자동 연결도 `Connect()`도 연결할 대상이 없다. 그러므로 자동 연결 목록과 IRK는 이 기기의 증상을 설명하지 못한다. 펜이 4.3의 16 B 교환을 한 호스트에게만 다시 광고한다는 추측은 틀렸다: 그 교환은 펌웨어 갱신 확인이다. 결정하는 것은 펜이 가진 본딩이다: 펜은 본딩 때 자기에게 identity key를 준 호스트에게 재연결을 위해 광고하는데, 리눅스의 Just Works 페어링은 이를 하지 않는다. 커널 패치 0023으로 커버의 펜 슬롯을 거쳐 본딩한 펜은 집어 든 지 3.5 s 뒤 재연결되었다([pen-vendor-exchange.md](pen-vendor-exchange.ko.md) 3절, 4절).

## 5. userspace/pen이 여기서 가져간 것

- `haptic.py`: 파형을 이름 우선순위로 고른다. `pulse` = click, `buzz` = buzz-continuous가 없으면 ink-continuous, `ink` = ink-continuous, `eraser` = eraser-continuous. Feature 66을 읽을 수 없으면 위 3.2의 표(`KNOWN_WAVEFORMS`)를 쓴다. `buzz`는 이 펜에서 press(60 ms 길이)인 서수 4로 떨어지지 않는다.
- `InkFeedback`: 윈도우처럼 접촉이 시작될 때 한 번(서수 9, 세기 127), 뗄 때 정지를 한 번 쓴다. 압력 값마다 쓰지 않고 주기적으로 재트리거하지도 않는다.
- 정지 리포트의 세기는 윈도우처럼 0xFE다.
- README: 재연결을 위한 권장 설정(`main.conf` `[LE]`)과 #1656의 확인 순서.

`surface-pen-connect`의 재연결 논리는 이것에 의존하지 않는다. 윈도우에서 펜은 디지타이저가 펜을 보기 1.2 s 전에 광고하므로, 커널 자동 연결이 먼저 붙고 디지타이저 트리거의 `Device1.Connect()`가 대비책이 되도록 설계했다. 리눅스에서는 둘 다 페어링 모드로 본딩한 펜을 재연결하지 못했다: 유휴 끊김 뒤 그 펜이 광고하는 것이 보이지 않았다(4.4). 커버의 펜 슬롯으로 본딩한 펜은 RPA로 광고하고, BlueZ가 이를 풀어 연결한다([pen-vendor-exchange.md](pen-vendor-exchange.ko.md) 2.5절).

## 6. 모르는 것

| 모르는 것 | 이유 | 알아내는 방법 |
|---|---|---|
| 윈도우가 실제로 쓴 리포트 65 값(서수, 세기, 반복, 재트리거, 컷오프). 획 중의 추가 쓰기(941.3·941.4 s)와 첫 획의 5번 연속 쓰기의 의미 | HCIRAW가 ATT 쓰기 값을 자른다 | 공중 스니퍼(nRF Sniffer 등)는 암호화 때문에 LTK가 필요하다. 대신 윈도우에서 `dwm.exe`의 `HidD_SetOutputReport`/`WriteFile`을 API 수준에서 후킹하거나, 리눅스에서 같은 값을 써서 느낌으로 비교한다. 값은 **답을 얻었다**([pen-vendor-exchange.md](pen-vendor-exchange.ko.md) 5절, 패킷 전체를 기록한 캡처에서). 이 트레이스의 추가 쓰기는 아직 설명되지 않았다 |
| ink-continuous가 STOP까지 반복되는지(아니면 1995 ms 뒤 멈추는지) | 9.8 s 획 동안 쓰기가 없었다는 것만 안다 | 리눅스에서 `pen-haptic buzz --ms 5000`이 5 s 내내 진동하는지. 윈도우에서 **답을 얻었다**: 시작과 정지만 쓴 채 9.1 s 획 내내 진동이 이어졌다(관찰) |
| 핸들 0x0062/0x004f의 16 B 왕복 | 값이 잘려 있고, 맞는 리포트가 없다 | 리눅스 `btmon`(복호화된 HCI를 그대로 보여 준다)에서 재연결 때 같은 교환이 일어나는지. BlueZ GATT 캐시(`/var/lib/bluetooth/<adapter>/cache/<pen>`)에 있는 핸들의 UUID. **답을 얻었다**: Output 45와 Input 45, CFU 펌웨어 제안 교환이다. 리눅스는 이를 하지 않고 할 필요도 없다([pen-vendor-exchange.md](pen-vendor-exchange.ko.md) 4절) |
| 펜이 끊기는 조건 | PEN-9에서는 52 s, PEN-5에서는 64 s 넘게 유지 | 펜을 손에 들고 움직이기만 할 때와 책상에 놓아 둘 때 끊길 때까지의 시간을 `btmon`으로 잰다. 이후 얻은 값: 책상에 놓아 두면 69 s, 커버의 펜 슬롯에서 본딩한 뒤 11 s (윈도우). 리눅스에서는 약 50–80 s |
| 윈도우 백그라운드 스캔 매개변수, 인텔 0xFC1E의 의미 | 트레이스 전에 설정됨 / 벤더 명령 | 블루투스를 껐다 켠 직후부터 기록한다. **답을 얻었다**: passive, filter policy 1, interval 367.5 ms, window 37.5 ms로 어댑터가 켜질 때 설정된다. 0xFC1E는 Filter Accept List에 추가할 때마다 따라 나오고, 윈도우가 펜의 RPA를 푼다([pen-vendor-exchange.md](pen-vendor-exchange.ko.md) 3절) |
| 핸들 ↔ 리포트 ID의 직접 증거 | 서비스 탐색이 없었다 | 리눅스에서 페어링할 때 `btmon`의 Report Reference (0x2908) 읽기. **답을 얻었다**(측정): 0x006b = Output 65, 0x0077 = Feature 66, 0x007a = Feature 64, 0x006e = Feature 42, 0x0047 = Input 1로, 위에서 짝지은 대로다([pen-vendor-exchange.md](pen-vendor-exchange.ko.md) 4.1절) |
