<!-- source-blob: 4a26fe39a69e -->
# 배터리·충전 제어: 윈도우가 하는 일과 리눅스에서 같은 제어

윈도우가 이 기기의 배터리와 충전을 어떤 경로(SAM 요청, ACPI, UEFI 변수, HID)로 무엇을 보내 제어하는지, 그리고 리눅스(v7.3.4 + linux-surface 7.3 + `kernel/patches`)에서
같은 제어를 어떻게 하는지 또는 해야 하는지 적는다.
요컨대 충전 알고리즘은 SAM 펌웨어에 있고 호스트는 읽기와 몇 개의 스위치만 다룬다. 스마트 충전은 리눅스에서도 이미 약 80 %에서 멈추며(측정),
리눅스에 없는 것은 그 sysfs 쪽(한도와 해제)이다.
SAM 노드 구성과 차이 목록(G9 배터리 부가 기능, G1 UCSI)은 [gaps/sam-platform](../gaps/sam-platform.ko.md)에 있다.

표기:

- SAM 요청은 `TC/TID/IID CID` + 페이로드로 쓴다. TC 0x01 = SAM, 0x02 = BAT. TID 1 = SAM. 응답 플래그(SNC)가 0이면
  응답 없는 쓰기다.
- 윈도우 쪽은 Surface 배터리 스택이다: Surface 앱, `MSHW0343`의 Surface Integration 드라이버(앱의 요청 하나하나를 SAM 요청 하나로
  바꾼다, 관리자 전용), Surface 배터리 드라이버(윈도우 배터리 클래스에 값을 넘긴다). 아래는 SAM 요청과 동작을 적은 것이며
  이 구성요소들이 어떻게 만들어졌는지는 다루지 않는다.
- "Surface SSDT" = 이 기기 ACPI 표의 Surface 전용 SSDT다. 이 저장소에는 없다. 자기 기기에서 덤프하거나
  ([`dump-acpi.ps1`](../../../tools/windows/dump-acpi.ps1)) `https://github.com/linux-surface/acpidumps`의
  `surface_pro_9_intel` 디렉터리를 본다. `L/path:N` = 리눅스 v7.3.4 소스 트리의 경로와 줄.
- 근거 등급: **확인됨**(이 기기에서의 질의나 측정, 또는 ACPI 표), **추정**(주변 동작으로 판단, 관찰하지 않음).
  리눅스에서 읽은 몇 안 되는 값은 4장에 있고, 나머지는 모두 윈도우 쪽이다.

도구:

- [`uefi-vars.ps1`](../../../tools/windows/uefi-vars.ps1): UEFI 변수 목록과 값(관리자).
- [`battery-state.ps1`](../../../tools/windows/battery-state.ps1): WMI `root\wmi` 배터리 클래스, `-Watch`로 상태를 따라간다.

## 요약

- **충전 제어 경로는 둘이다.** 정적 정보(BIX/BST/AC/어댑터)는 Surface 배터리 드라이버가 BAT 명령으로 읽어 배터리 클래스에 넘긴다.
  스마트 충전, 인증, 보호 모드 같은 "Surface 고유" 기능은 Surface 앱(관리자 전용)에서 Surface Integration 드라이버를 거쳐
  각각 SAM 요청 하나로 간다. 호스트는 충전 전류나 전압을 설정하지 않는다. 충전 알고리즘은 SAM 펌웨어가 쥐고 있고, 호스트는
  읽기와 몇 개의 스위치만 보낸다(쓰기 요청은 모두 아래 표에 있다).
- **스마트 충전(80% 유지) = SAM의 BCL(Battery Charge Limit).** 상태는 `SAM 0x41`(u16)이다: 유지하지 않을 때 0,
  79 %에서 유지 중일 때 0x00C0(측정, 4장). 그래서 도우미는 비트 0x40을 엔게이지로 읽는다. 각 비트의 뜻은 남은 것이다.
  해제는 `SAM 0x43`(u32 결과: 0 성공, 1 카운트다운 중, 2 엔게이지 안 됨)이다.
  다시 켜는 요청은 없다. 카운트다운은 `SAM 0x42`(u32 초), 지원 여부는 `SAM 0x3a`의 정책 비트 0x10이다(확인됨).
- **부팅 때 OS는 ACPI로 배터리 충전 제한을 선언한다.** `_OSC` CAP0 bit 19(배터리 충전 제한) → `BCLE`=1
  (Surface SSDT, `SCAP`&0x400 조건). 호스트는 이것을 `MSHW0343`의 `_DSM` fn6으로 읽는다. `SCAP` = UEFI 변수
  `VarSamCap` = 0x1F8F다(확인됨: 값). 그 뒤 OS가 SAM에 무엇을 보내는지는 여기서 다루지 않는다.
- **충전 제한 중 상태 표시는 `_BST` state 비트 3(0x08)이다.** 윈도우는 BAT 0x03 응답의 이 비트로 "Battery Charge Limiting"을
  표시한다. 리눅스 `surface_battery`는 이 비트를 보지 않는다. ACPI `battery.c`는 같은 비트를
  `Not charging`으로 처리한다(L/drivers/acpi/battery.c:247).
- **UEFI "Battery Limit"(50%)는 UEFI 변수 `BatteryLimitEnable`({41d9f172-a9e9-4f9f-81a9-133e2d5902d4}, 8바이트,
  NV+BS+RT)에 있고 이 기기에서는 0(꺼짐)이다.** OS는 이것을 SAM 정책(`SAM 0x3a` 비트 0x01)으로만 본다(추정: 한도를 켠
  상태로 확인하지 않음).
- **#167(linux-surface/kernel)은 방향이 맞고 세부가 다르다.** 0x3a/0x41/0x43의 TC와 CID는 윈도우와 같다. 다른 점:
  (1) 0x41을 `== 1`로 판정하는데 이 기기는 유지 중에 0x00C0을 답한다, (2) 인증 상태를 `SAM 0x1b`로 읽는데 인증 상태는
  BAT 0x23 응답의 바이트 3이다(1.2), (3) 스마트 충전을 지원하지 않아도 속성 배열을 늘린다, (4) 배터리 노드의 IID 1로 보낸다
  (윈도우는 0을 보낸다).
- **SP9 펌웨어가 답하지 않는 기능**: 사용자 충전 모드(BAT 0x09), PSU 일반 정보(BAT 0x11),
  컷더톱(BAT 0x25)은 요청이 타임아웃된다(윈도우 오류 121). 예측 충전(BAT 0x26)은 답하지만 기능을 지원하지 않는다고
  보고한다(확인됨: 이 기기에서의 질의).

## 1. 경로 구조

```
Surface app (UI) ─(Administrator)─→ Surface Integration driver (MSHW0343) ─→ SSH → SAM   one SAM request per app request
                                                                             └ boot: _OSC/BCLE (_DSM fn6)
battery class ←── Surface battery driver ─→ SAM BAT 0x01…0x1a, events 0x15–0x1a, 0x53
UCSI class extension ←── Surface UCSI HID client ─HID feature/input reports 0x32·0x33─→ SAM HID IID 7 (UCSI PPM)
```

### 1.1 Surface 배터리 기능의 SAM 요청

| 기능 | SAM 요청 | 페이로드/응답 |
|---|---|---|
| 일반 정보 | BAT 0x22, 응답 | 충전 상태, 배터리 상태(SoH), 충전 전압과 전류, 팩과 셀 전압, 온도(1.2) |
| 확장 정보 | BAT 0x23, 응답 | 바이트 1 = 충전 한도 사용, 바이트 3 = 인증 상태(0 알 수 없음, 1 인증 안 됨, 2 인증됨), 보호 상태, 방전율 단계, 온도, 사용자 충전 모드, 명령 리비전(1.2) |
| 배터리 보호 상태 | BAT 0x24, 응답 | 보호 모드 상태(1.2) |
| 컷더톱 상태 | BAT 0x25, 응답 | SP9에서는 응답 없음 |
| 보호 정책 | **SAM 0x3a**, 응답 | u8 비트: 0x10 충전 한도(BCL), 이 기기에서 보임; 0x01은 UEFI 배터리 한도로 본다(추정, 켜진 것을 보지 못함) |
| BCL 상태 | **SAM 0x41**, 응답 | u16; 0 유지하지 않음, 0x00C0 79 %에서 유지 중(4장) |
| BCL 카운트다운 | **SAM 0x42**, 응답 | u32 초 |
| BCL 해제 | **SAM 0x43**, 응답 | u32: 0 해제됨, 1 카운트다운 중(해제할 수 없음), 2 엔게이지 안 됨 |
| 예측 충전 | BAT 0x26(상태, 응답) | SP9: 답하며 모두 0(지원 안 함) |
| PSU 정보 | BAT 0x11, 응답 | SP9에서는 응답 없음 |
| 사용자 충전 모드 | BAT 0x09 get | SP9에서는 응답 없음 |

정책과 BCL 요청(0x3a, 0x41–0x43)만 SAM TC(0x01)에 있고 나머지는 BAT(0x02)다. IID는 0이다(확인됨).

### 1.2 이 기기에서 읽은 값(윈도우, AC 연결, 충전 중)

개별 배터리를 나타내는 값(사이클 수, 용량, 배터리 상태, 누적 카운터)은 뺐다.

| 요청 | 결과 |
|---|---|
| BAT 0x22 | SoC 98%, 배터리 상태 백분율, 충전 전압 8700 mV, 충전 전류 3069 mA, 팩 8650 mV, 전류 +575 mA, 셀 4323/4325 mV(2S), 온도 42(°C로 보임). 뒤쪽 필드는 해석하지 않았다(그중 하나에 완충 용량 mWh로 보이는 값이 있다) |
| BAT 0x23 | 충전 한도 사용 1, 인증 2(인증됨), 보호 상태 0, 방전율 단계 20, 온도 최대 43, 평균 42, 사용자 충전 모드 0, 명령 리비전 0 |
| BAT 0x24 | 보호 비활성화 아님, 상태 2, 해제 임계값 50 %, 고전압 유지 시간 0이 아님 |
| SAM 0x3a | 0x10 = 충전 한도만. 0x01(UEFI 배터리 한도) 없음 = UEFI 변수가 0인 것과 맞는다 |
| SAM 0x41/0x42 | BCL 엔게이지 안 됨, 카운트다운 0 |
| BAT 0x26 | 모두 0(지원 안 함) |
| BAT 0x25, 0x11, 0x09 | 오류 121(SAM 응답 없음 → SP9 펌웨어가 지원하지 않는 것으로 본다) |

WMI(`battery-state.ps1`): 사이클 수와 mWh 단위 완충 용량이 보고된다. 6.6 W로 충전 중(97%). `BatteryStaticData`는
"Generic failure"를 돌려주고(일부 질의는 거부된다) 온도는 보고되지 않는다.

### 1.3 배터리 클래스 경로의 SAM 요청

요청 헤더: `[TC=0x02][TID][IID][SNC][CID][len16]`.

| SAM | 뜻 |
|---|---|
| BAT 0x01 | `_STA` |
| BAT 0x02 | `_BIX`(사이클, FCC, 설계 용량) |
| BAT 0x03 | `_BST`. state 비트 1 방전, 2 충전, 4 위험, **8 충전 제한** |
| BAT 0x04(u32 쓰기) | `_BTP` 경보 트립 포인트 |
| BAT 0x0d | `_PSR` AC 연결 |
| BAT 0x0f | 어댑터 정격 mW(linux-surface/kernel#184가 쓰는 요청; 이 저장소의 패치 0010) |
| BAT 0x10 | 충전할 수 있는 최소 PSU 전력(추정) |
| BAT 0x19(u8 쓰기) | 보호 모드 끄기/켜기. 윈도우가 언제 보내는지는 모른다 |
| BAT 0x1a | 방전율 단계 |
| BAT 0x53 | u16 값 둘, 터보 전력으로 추정 |

이벤트: 0x15 정적 정보 변경, 0x16 동적 정보, 0x17 PSU 연결 변경,
**0x18 배터리 보호 상태 변경**, 0x1a 방전율 단계 변경, 0x53 0x53 값 갱신. 리눅스
`surface_battery`는 0x18과 0x53을 TODO로 무시한다(L/drivers/power/supply/surface_battery.c:370–383).

## 2. 제어별

| 제어 | 윈도우 경로 | 값 / 계기 | 근거 | 리눅스에서 같은 제어 | 남은 것 |
|---|---|---|---|---|---|
| 스마트 충전 지원 여부 | 앱 → `SAM 0x3a` | u8 정책, 비트 0x10. 사용자가 배터리 페이지를 열 때 질의한다 | 확인됨: 이 기기에서 0x10 | `surface_battery` probe에서 `SAM 0x3a`를 읽고 0x10이 있으면 `charge_control_end_threshold`를 등록(#167). 사용자 공간에서 확인: `/dev/surface/aggregator` `SSAM_CDEV_REQUEST`(tc 1, tid 1, iid 0, cid 0x3a, HAS_RESPONSE) | 0x01 비트가 UEFI 한도와 같은지(UEFI에서 켜고 확인) |
| 스마트 충전 상태(80%에서 유지 중인가) | 앱 → `SAM 0x41`; 배터리 클래스는 BST 비트 0x08을 쓴다 | u16: 0 유지하지 않음, 0x00C0 79 %에서 유지 중 | 확인됨(이 기기에서의 질의) | `charge_control_end_threshold`를 읽으면 엔게이지일 때 80, 아니면 100. **#167의 `== 1` 비교는 여기서 읽은 0x00C0과 맞지 않는다**; 비트 0x40은 맞는다. 상태 표시는 `surface_battery`가 BST 비트 0x08을 `POWER_SUPPLY_STATUS_NOT_CHARGING`으로 보고하게 하는 패치 | 각 비트의 뜻(유지 중 0x40과 0x80이 켜짐). SAM이 80%라는 값 자체를 알려 주는 요청은 없다 |
| 스마트 충전 해제(한 번, 100%까지) | 앱 → `SAM 0x43` | u32 결과 0/1/2. 사용자가 앱 토글을 끌 때 | 확인됨 | `charge_control_end_threshold`에 100 쓰기 → `SAM 0x43`(#167). 결과 1은 `-EBUSY`, 2는 0. 되돌릴 방법이 없으므로 `charge_behaviour`보다 이 속성이 더 맞다 | 해제가 얼마나 유지되는지(#167은 "며칠"이라고 한다). 윈도우에도 다시 켜는 요청은 없다 |
| 스마트 충전 카운트다운 | 앱 → `SAM 0x42` | u32 초 | 확인됨 | 필요하면 별도 sysfs 속성(읽기) | 무엇을 세는지(추정: 해제할 수 없는 기간) |
| OS가 BCL을 지원한다고 플랫폼에 알리기 | `_OSC` CAP0 bit19 → `BCLE`, `MSHW0343`의 `_DSM` fn6으로 읽음 | BCLE = 1 | 확인됨: Surface SSDT | 리눅스도 `_OSC` bit19를 선언하므로(L/drivers/acpi/bus.c:484) BCLE=1 | 리눅스만으로 콜드 부팅한 뒤에도 SAM이 80 %에서 유지하는지 |
| UEFI Battery Limit(50%) | UEFI 설정 → 변수 `BatteryLimitEnable` → (펌웨어) SAM | u64, 0 꺼짐 | 확인됨: 변수가 있고 값 0(`uefi-vars.ps1`). 추정: SAM 정책 0x01로 반영 | 읽기: `/sys/firmware/efi/efivars/BatteryLimitEnable-41d9f172-a9e9-4f9f-81a9-133e2d5902d4`(앞 4바이트는 속성). 쓰지 않는다(UEFI 메뉴를 쓴다) | 켰을 때 `SAM 0x3a`, `0x41`과 보호 값이 어떻게 바뀌는지. RT 속성에서 OS 쓰기가 가능한지(변수 정책) |
| 키오스크/보호 모드(오래 연결되어 있으면 50% 보호) | SAM 자체 로직. 상태는 BAT 0x24, 끄기는 BAT 0x19(u8) | 이 기기에서 상태 2, 해제 임계값 50% | 확인됨: 값. `Surface.KioskMode.Scenario`=0(DFCI 설정) | BAT 0x24를 읽는 디버그 속성. 0x19는 언제 보낼지 모르므로 보내지 않는다 | 상태 값의 뜻, 0x19를 누가 언제 보내는지 |
| 사용자 충전 모드 | 앱 → BAT 0x09 | SP9에서는 응답 없음 | 확인됨 | 해당 없음(SP9 펌웨어가 지원하지 않음) | |
| 예측 충전 | 앱 → BAT 0x26 | SP9: 지원 안 함 | 확인됨 | 해당 없음 | |
| 충전 전류와 전압 | 없음(호스트가 설정하지 않음) | 읽기만: BAT 0x22 충전 전압과 전류, BAT 0x23 실제 충전 전압과 전류 | 확인됨(쓰기 요청이 없음) | 읽기 전용 속성(`constant_charge_current`, `constant_charge_voltage`)을 BAT 0x22로 채울 수 있다. 쓰기 없음 | 0x22 뒤쪽 부분의 구성(1.2) |
| 어댑터 감지와 정격 | 배터리 드라이버: BAT 0x0d(`_PSR`), 0x0f(정격 mW), 이벤트 0x17 | AC 변경 이벤트마다 | 확인됨, 1.3 | 이미 있음: `kernel/patches/0010`(충전기 `input_power_limit`) | BAT 0x10(최소 PSU 전력, 추정)이 무엇을 보고하는지; 0x11은 SP9에서 응답 없음 |
| 배터리 상태와 사이클 | 배터리 드라이버: BAT 0x02(BIX); 앱: BAT 0x22(SoH%, 셀 전압) | 사이클 수와 SoH%가 보고된다 | 확인됨 | `cycle_count`와 `energy_full(_design)`은 이미 있다. SoH와 셀 전압은 BAT 0x22로 패치를 만들어 더할 수 있다 | |
| 배터리 인증 | 상태는 BAT 0x23의 바이트 3 | 이 기기에서 2(인증됨) | 확인됨 | `authentic` 속성을 BAT 0x23의 바이트 3으로 읽을 수 있다; #167은 대신 `SAM 0x1b`를 읽는다 | |
| 경보 트립 포인트 | 배터리 드라이버 → BAT 0x04 | u32 mWh | 확인됨 | 이미 있음(`alarm` 속성, `ssam_bat_set_btp`) | |
| USB-C PD와 전원 역할 | Surface UCSI HID 클라이언트 ↔ SAM HID IID 7: 피처 0x32(49B: VERSION u16, reserved u16, CCI u32, CONTROL 8B, MESSAGE_IN 16B, MESSAGE_OUT 16B), 입력 0x32(알림), 피처 0x33(커넥터 수, UDC 지원). 명령은 표준 UCSI | | 확인됨: HID caps(`hid-caps.ps1`) | `kernel/patches/0007–0008`(ucsi_surface_hid, #184)이 같은 리포트를 쓴다. 전원 역할과 PDO는 `/sys/class/typec`, `ucsi-source-psy-*`에 있다 | 윈도우가 `SET_PDR`/`SET_SINK_PATH` 같은 것을 보내는지(UcmUcsiCx ETW `{569D11AA-…}` 트레이스가 필요) |

## 3. 제안하는 리눅스 구현 순서

1. `surface_battery`: BST state 비트 0x08 → `NOT_CHARGING`. 위험 없음; 80%에서 멈춘 것이 "Charging 0 W"로 보이는 경우를 위한 것이다.
   그 증상은 이 기기에서 보이지 않았다: 스마트 충전으로 멈추면 상태가 `Not charging`으로 읽힌다(4장). 그래서 이
   항목은 수정이라기보다 정리다.
2. 고친 #167: 0x41을 비트 0x40으로 판정(유지 중 0x00C0을 읽음), 인증은 BAT 0x23에서, 속성 배열 길이, IID 0.
   `charge_control_end_threshold`(읽기 80/100, 100 쓰기 = 0x43).
3. 시험한 뒤 정할 것: 리눅스만으로 부팅했을 때 `SAM 0x41`이 엔게이지되는지. 되지 않으면 OS가 무엇을 보내야 하는지
   알아낸다.
4. 디버그 읽기(BAT 0x22/0x23/0x24)는 먼저 사용자 공간에서 `surface_aggregator_cdev`로 해 보고, 필요한 값만
   sysfs로 올린다.

이 목록의 상태: 커널 변경 1–3은 이 저장소의 패치에 하나도 없다. 사용자 공간에서는 기기 도우미가 cdev로
`SAM 0x3a`, `0x41`, `0x42`를 읽고 해제 요청 `SAM 0x43`을 보낼 수 있다([helper-reference.md](../../helper-reference.ko.md)).

## 4. 리눅스에서 확인할 것

- 리눅스 콜드 부팅 직후와 윈도우→리눅스 재부팅 직후의 `SAM 0x3a`와 `0x41`을 비교한다.
- UEFI에서 `BatteryLimitEnable`을 켠 뒤 `SAM 0x3a` 비트 0x01과 보호 상태(BAT 0x24)의 변화.
- 이 저장소의 패치 0010을 넣은 커널의 `input_power_limit`을 윈도우의 어댑터 정격과 비교한다. 지금까지 측정: 쓴 충전기로 45 W; 같은 충전기의 윈도우 값은 기록하지 않았다.

지금까지 리눅스에서 읽은 것(상태 값은 sysfs에서; SAM 값은 `/dev/surface/aggregator`로 읽기 요청을 보내는 기기 도우미로,
[helper-reference.md](../../helper-reference.ko.md)):

- 스마트 충전 엔게이지, UEFI 한도 꺼짐: 충전이 79 %에서 멈췄다. 그때 `BAT1/status`는 `Not charging`(전력 0)으로 읽히며,
  멈출 때 `Unknown`이 한 번, 복귀 뒤 `Discharging`이 한 번 읽혔다(SAM-6). 멈출 때 SAM은 BAT
  이벤트 0x18(배터리 보호 상태 변경)을 한 번 보냈고, 충전 중에는 0x16을 평균 5.7 s마다 보냈다(SAM-8).
- AC에서 77 %, `BAT1/status` = `Not charging`일 때: `SAM 0x3a`는 스마트 충전을 지원한다고 보고하고
  `SAM 0x41`의 원시 u16은 192(0x00C0)다; 도우미는 그중 비트 0x40을 엔게이지로 읽는다. 각 비트의 뜻은 풀리지 않았다. 해제
  (`SAM 0x43`)는 해 보지 않았다.
- `BatteryLimitEnable`은 efivarfs에서 0(꺼짐)으로 읽힌다.
- 충전기에 연결해 100 %일 때 `BAT1/status`는 `Full`이 아니라 `Charging`으로 읽힌다(SAM-6).

## 5. 남은 것

- `SAM 0x41`의 비트(유지 중 0x40과 0x80이 켜짐)와 보호 상태 값의 뜻.
- BAT 0x22 응답 뒤쪽 필드의 구성.
- BAT 0x19(보호 모드 끄기/켜기)가 언제 보내지는지.
- 윈도우의 UCSI 명령 순서(UcmUcsiCx ETW로 확인할 수 있다).
