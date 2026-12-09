<!-- source-blob: 3118d4c3cf5d -->
# Modern Standby 진입·퇴장 제어: 윈도우가 하는 일과 리눅스에서 같은 제어

윈도우가 이 기기에서 Modern Standby(S0ix)에 들어가고 나올 때 어떤 구성요소가 어떤 경로로 무엇을 보내는지, 그리고 리눅스
(v7.3.4 + linux-surface 7.3)에서 같은 제어를 어떻게 하는지 또는 해야 하는지 적는다. 요약하면 리눅스는 이미 같은 LPS0
`_DSM` 호출과 SAM 수면 알림을 한다. 빠진 것은 SAPD Notify를 받는 쪽과 SAM 깨우기 이벤트를 비우는 일이고, 윈도우가 대기의
97–99 %를 가장 깊은 상태로 보내는 데 비해 리눅스는 S0i2.0까지만 간다. 배경과 기준 전력값은
[display-power](../gaps/display-power.ko.md)(1.4절과 차이 6)에, SAM 쪽 차이는
[sam-platform](../gaps/sam-platform.ko.md)(G5–G8)에 있다.

표기: ACPI 참조는 DSDT 또는 Surface SSDT 안의 객체 이름으로 적는다. ACPI 테이블은 이 저장소에 없다. 독자가 자기 기기에서
덤프하거나(`tools/windows/dump-acpi.ps1`, 리눅스에서는 `acpidump`) `https://github.com/linux-surface/acpidumps`
(`surface_pro_9_intel` 디렉터리)에서 가져온다. 리눅스 소스 참조는 v7.3.4 기준이다:
`s2idle.c:N` = `drivers/acpi/x86/s2idle.c`, `controller.c:N`과 `core.c:N` = `drivers/platform/surface/aggregator/`.
`LS/0007:N` = linux-surface `patches/7.3/0007-surface-sam.patch`의 줄. 윈도우 수치와 함께 쓴 "PWR-4"는 그 시험을 윈도우에서
돌린 회차이고, 윈도우 기준 결과는 이 저장소에 없다. 근거 등급은 **확인됨**(ASL, PnP 트리 또는 로그로 확인)과
**추정**(문서나 주변 동작 기반, 트레이스로 확인하지 않음)이다. 윈도우 쪽 순서 중 트레이스로 본 것은 8절의 내용뿐이고
(화면 꺼짐 → 506 → PDC 단계 → 퇴장, PEP 제약), LPS0 `_DSM`·SAPD·SSH 순서의 트레이스는 없다. 윈도우에서는 대기를 자동으로
끝낼 수 없어(9절) 반복 측정은 리눅스에서 한다(10절).

## 요약

- **LPS0 `_DSM` 쪽은 리눅스가 이미 펌웨어가 하는 일을 전부 한다.** 이 DSDT에서 Microsoft 함수 2–9는
  `Notify(\_SB.SAPD, 0xC0+n)`뿐이고, 실제로 하드웨어를 건드리는 것은 Intel 함수 5/6(`GUAM`: CPU 전력 제한과 TCSS `DPOF`)이다.
  리눅스 `s2idle.c`는 Intel 함수(rev 1)와 Microsoft 함수(rev 0)를 모두 부른다.
- **빠진 것은 Notify를 받는 쪽이다.** 윈도우에서는 `SurfaceAcpiPlatformExtensionDriver`가 `MSHW0299`(SAPD)에 붙어 Notify를
  받고, 대기 상태가 SMF(Surface System Management Framework)에 전해져 대기 중 전력 한도를 낮춘다(ETW `I_MS_NOTIFY`,
  [power-thermal](power-thermal.ko.md) 1.5). SMF 클라이언트(팬, CPU, 열)가 대기 상태에 맞춰 SAM 명령을 내는 것으로 본다(추정).
  linux-surface의 수면 중 팬 정지(FAN CID 0x0f, 팬 상태)가 이 경로의 리눅스판에 해당한다(추정).
- **SAM 수면 알림.** SAM 프로토콜에는 화면 꺼짐/켜짐(SAM CID 0x15/0x16)과 D0 퇴장/진입(리눅스 이름, CID 0x33/0x34)이 있다.
  윈도우가 화면 상태가 바뀔 때 화면 꺼짐/켜짐을, SSH 장치가 D0를 떠나고 들어갈 때 D0 쌍을 보낸다는 것은 추정이고, 선로에서
  트레이스하지 않았다. 리눅스는 같은 네 명령을 PM 콜백(prepare/suspend/resume/complete)에서 보낸다. 명령은 같고 시점만 다르다.
- **PEP 제약은 DSDT `PEPD` Intel 함수 1(`DEVY`)에서 온다.** 리눅스 `s2idle.c`는 이 표를 읽어 로그만 남긴다
  (`check_lps0_constraints`). 눈여겨볼 항목은 **`\_SB.SSH` D3**(DRIPS에 들려면 SAM UART 허브가 D3여야 한다), 추가 값 `0x81`이 붙은
  NVMe(`PEG0.PEGP`) **D0**(D3 아님), 마찬가지인 HDA와 HECI, 그리고 나머지 LPSS, THC, IPU, xHCI, GFX, CNVi의 D3다.
- **윈도우에서 실제로 DRIPS를 막은 것은 CNVi(Wi-Fi/BT) 활동이었다**(sleepstudy SoC 차단 요인). 장치 차단 요인
  GFX0, THC0, UA00, SSH, NVMe는 모두 0%대였다.

## 1. 구성요소와 채널

| 구성요소 | 윈도우 드라이버 | 하는 일 | 근거 |
|---|---|---|---|
| `\_SB.PEPD` `INT33A1`/`PNP0D80` | Windows ACPI(Microsoft GUID), Intel PEP(Intel GUID, 추정) | LPS0 `_DSM`. Microsoft GUID `11e00d56…` 함수 마스크 `0x3FF`, Intel GUID `c4eb40a0…` 마스크 `0x7F`, 그리고 `57a6512e…` 함수 1(LPM 요구 레지스터, 0xC0 바이트) | DSDT `\_SB.PEPD` |
| `\_SB.SAPD` `MSHW0299` | `SurfaceAcpiPlatformExtensionDriver` 3.40.137.0, 부트 시작, `LoadOrderGroup = Core Platform Extensions` | LPS0 `_DSM` Notify(0xC2–0xC9)의 대상인 `\_SB.SAPD`에 붙는다. Notify로 무엇을 하는지는 알 수 없다. 대기 상태가 SMF에 닿는다는 것은 ETW `I_MS_NOTIFY`에서 추정한다 | PnP 트리, 레지스트리, DSDT `\_SB.PEPD`. ETW `Microsoft-Surface-SurfaceAcpiPlatformExtensionDriver` `{ABA759C2-…}`(Notify 실패 오류 이벤트 하나만 정의하며 Notify 코드를 담는다. Operational 로그는 비어 있다) |
| `\_SB.SSH` `MSHW0084` | `SurfaceSerialHubDriver` | SAM 전송. SAM에 화면 꺼짐/켜짐과 D0 퇴장/진입 알림을 보내는지는 추정이고, 트레이스하지 않았다 | PnP 트리 |
| SSH `_DSM` d5e383e1… | 위 드라이버가 읽는다 | fn6 화면 켜짐 UART 유휴 200 ms, fn7 화면 꺼짐 150 ms, `_S0W` = 3 | Surface SSDT, `\_SB.SSH` |
| SMF 코어와 클라이언트 | `SurfaceSystemManagementFrameworkDriver`, `SurfaceSmfClient`, `SurfaceIhvCpuSmfClient` | SAPD가 넘긴 대기 상태를 받는 쪽. 팬, 열, CPU 전력 한도를 SAM과 MSR로 바꾼다 | sam-platform 1.5절, ETW `I_MS_NOTIFY` |
| 커널 전원 관리자, PDC | `ntoskrnl` | 화면 꺼짐 → 상태 단계(PDC phase) → DRIPS. 진입 506, 퇴장 507(System 로그) | 이벤트 로그: 506 "entering Modern Standby", 507 "exiting … Reason: Lid" |

## 2. LPS0 `_DSM`: 이 DSDT가 각 함수에서 하는 일

| GUID / 함수 | 이름(MS 문서, 리눅스 `s2idle.c:45-52`) | 이 DSDT의 동작 |
|---|---|---|
| Microsoft 0 | 지원 함수 | `0x3FF`(0–9) |
| Microsoft 1 | 장치 제약(사용 안 함) | 아무것도 하지 않는다(조건 `Arg2 > 1`) |
| Microsoft 2 | (예약) | `Notify(SAPD, 0xC2)` |
| Microsoft 3 / 4 | 화면 꺼짐 / 켜짐 | `Notify(SAPD, 0xC3)` / `0xC4` |
| Microsoft 5 / 6 | LPS0 진입 / 퇴장 | `Notify(SAPD, 0xC5)` / `0xC6` |
| Microsoft 7 / 8 | Modern Standby(수면) 진입 / 퇴장 | `Notify(SAPD, 0xC7)` / `0xC8` |
| Microsoft 9 | 화면을 켤 의도(Turn On Display) | `Notify(SAPD, 0xC9)` |
| Intel 0 | 지원 함수 | `0x7F`(0–6) |
| Intel 1 | 장치 제약 | `RPPC`로 루트 포트 제약을 채우고, NVS 플래그로 항목을 켜고 끈 `DEVY`(120항목)를 돌려준다(3절) |
| Intel 2 | 크래시 덤프 장치 | 빈 패키지 `BCCD` |
| Intel 3 / 4 | 화면 꺼짐 / 켜짐 | 포트 80 디버그 코드만(`D8XH`: 3 → `C5 00`, 4 → `S0ID == 1`일 때 `C5 AB`) |
| Intel 5 | LPS0 진입 | `GUAM(1)`: 포트 80 `E0`. `PSCP`면 `_PPC` 제한 갱신(`SPNT`/`BPNT`). `PLCS`면 `SPL1`(PL1 낮춤). `UAMS = !AC`. `P_CS`(`PAUD.PUAM` 없음 → 무동작). TBT DMA(`TDM0/1`)의 `SCME`가 0이면 IOM 레지스터 `DPOF = 1`(TCSS 디스플레이 경로를 끈다. 비트 이름에서 추정). `XHCI.PSLI`는 없다 |
| Intel 6 | LPS0 퇴장 | `GUAM(0)`: `_PPC`와 PL1 복원(`RPL1`), `DPOF = 0` |
| `57a6512e…` 1 | LPM 요구 레지스터 | `LPMR` 주소의 0xC0 바이트(`L0IX`)를 돌려준다. 윈도우가 이것을 부르는지는 알 수 없다 |

모두 DSDT의 `\_SB.PEPD._DSM`과 `GUAM`에서 읽었다. `DPOF`는 TCSS SSDT에 있다.

`PEPD`의 `_INI`가 `PEPC = 0x200000000`(bit 33)을 설정한다. 이것이 3절의 저장장치 루트 포트 제약을 `0x81`이 붙은 D0로
만든다.

## 3. PEP 장치 제약(Intel 함수 1의 `DEVY`)

형식은 `{path, enabled, {0, {0xFF, minimum D-state[, 0x81]}}}`다. 추가 값 `0x81`의 뜻은 알 수 없고, 리눅스는 무시한다.
정적으로 켜진 항목과 `_DSM` 안에서 조건부로 켜지는 항목만 적는다. 조건은 NVS 값이라 윈도우에서 읽지 못했다.

| 장치 | 제약 | 조건 | 이 기기(PnP 기준) | 리눅스에서 확인 |
|---|---|---|---|---|
| `GFX0` | D3 | 항상 | iGPU | i915 runtime PM, `i915_dmc_info`의 DC6/DC9 횟수 |
| `UA00`(SAM UART) / `UA01`, `UA02` | D3 | UART 모드, `UM00 == 1` 등 | UA00 = SSH 연결 | serdev(8250_dw/LPSS) runtime PM. SSH가 열어 두고 있으므로 D3에 이르는지 반드시 확인해야 한다 |
| **`\_SB.SSH`** | **D3** | 항상 | SAM 허브(`_S0W` 3) | 리눅스에서 SSH는 ACPI 장치이지만 serdev 드라이버라 ACPI D상태 전환이 없다. 4절 |
| `I2C0`–`I2C7`, `SPI0`–`SPI2` | D3 | 컨트롤러 모드 플래그 | 일부 | `/sys/bus/pci/devices/*/power/runtime_status` |
| `XHCI` | D3 | 장치 있음 | 있음 | xhci runtime PM, USB 장치 autosuspend |
| `HDAS` | D0(`0x81`) | 장치 있음 | 있음(SOF/HDA) | 리눅스는 D3까지 내려도 된다(더 깊다) |
| `HECI` | D0(`0x81`) | 항상 | 있음 | mei runtime PM |
| `IPU0` | D3 | `IPTP != 0` | 카메라 IPU6 | ipu6 드라이버의 runtime PM. 드라이버가 붙지 않으면 D0에 남아 막는다 |
| `THC0`, `THC1` | D3 | 장치 있음 | THC0 = 터치와 펜(ITHC) | `ithc` 드라이버의 D3 처리 |
| `GLAN`, `GNA0`, `VMD0`, `PUF0/1`, `PEMC`, `PSDC` | D3 | 각각의 플래그 | 대부분 없음 | — |
| `CNVW`(Wi-Fi) | D3 | 장치 있음 → `_DSM`이 켠다 | AX211 | s2idle에서 iwlwifi D3 |
| `PEG0.PEGP`(NVMe, CPU PCIe) | D0(`0x81`)(`PEPC` bit 33 → `GUCP` = 1 → `PKD0`) | `GRPT` = 1(AHCI, NVMe) | 있음 | 리눅스 nvme는 s2idle에서 D0에 머물고 APST / 전원 상태로 내려간다. 루트 포트 L1.2 확인 |
| `TXHC`, `TXDC`, `TRP0`–`3`, `TDM0/1` | D3 | `THCE`, `TDCE`, `TRE0-3`, `DME0/1` | TCSS 있음 | thunderbolt/xhci runtime PM, TBT 장치가 연결되지 않았을 때 D3cold |
| BT USB(`8087:0AC9`), `SAT0`, `RP01`–`RP28`, `PRxx` | — | 꺼짐(또는 해당 없음) | — | — |

리눅스 `s2idle.c`는 함수 1을 rev 1로 읽고(`drivers/acpi/x86/s2idle.c:196-303`) 최소 D상태만 비교하며 F상태(`0x81`)는
무시한다. `check_lps0_constraints`를 켜면 "LPI: Constraint not met" 로그로 위 표를 리눅스에서 바로 확인할 수 있다.

## 4. 단계별 표

| 단계 | 윈도우 경로 | 값과 순서 | 근거 | 리눅스에서 같은 제어 | 남은 것 |
|---|---|---|---|---|---|
| 1. 화면 꺼짐 | 커널 전원 관리자 → 화면 상태 변경 → SSH 드라이버가 화면 꺼짐을 보낸다 | SAM TC 0x01(SAM), TID 1, IID 0, **CID 0x15**(리눅스가 보내는 화면 꺼짐 알림, `controller.c:1826-1831`). UART 유휴 시간이 200 → 150 ms(`_DSM` fn7) | 추정(선로에서 트레이스하지 않음) | `ssam_serial_hub_pm_prepare` → `ssam_ctrl_notif_display_off`(`core.c:413-431`). 단 절전 때만 보낸다. 화면만 꺼진 유휴 상태에서는 없다(sam-platform G8) | 윈도우가 화면만 꺼진 상태(대기 아님)에서도 0x15를 보내는지, 0x15 응답 바이트의 뜻 |
| 2. LPS0 화면 꺼짐 알림 | Windows ACPI → `PEPD._DSM` Microsoft fn3, Intel PEP → Intel fn3(추정) | MS fn3 → `Notify(SAPD, 0xC3)`. Intel fn3 → 포트 80만 | 2절(확인됨). 어느 구성요소가 Intel fn3–6을 부르는지는 추정 | `acpi_s2idle_prepare_late_lps0`가 Intel fn3, 이어서 MS fn3을 부른다(`s2idle.c:549-557`). 하드웨어 효과 없음 → 같다 | 윈도우가 MS fn3을 화면이 꺼질 때(대기 전) 부르는지, 대기 진입 때 부르는지 |
| 3. SAPD → SMF | `SurfaceAcpiPlatformExtensionDriver`(Notify 0xC2–0xC9 수신) → SMF | Notify 코드를 그대로 넘기는 것으로 추정. SMF 클라이언트가 팬(FAN 0x0f, 팬 상태가 후보)과 CPU 전력 한도(대기 중 6 W, 측정)를 바꾼다 | ETW `I_MS_NOTIFY`(확인됨). 넘기는 내용과 SAM 명령은 추정 | 받는 드라이버가 없다. 현재 대응: linux-surface `surface_platform_profile`가 절전 때 FAN CID 0x0f = 2(대기), 복귀 때 1을 보낸다(LS/0007:271-343). 제안: `MSHW0299`에 붙는 작은 ACPI 드라이버(`surface_sapd`)로 먼저 0xC2–0xC9 Notify를 기록하고, 필요하면 SSAM 클라이언트로 넘긴다 | SMF가 MS 알림마다 SAM에 실제로 무엇을 보내는지(SSH 트레이스 필요). 0xC7/0xC8 외의 코드에 의미가 있는지 |
| 4. Modern Standby(수면) 진입 | Windows ACPI → MS fn7 | `Notify(SAPD, 0xC7)`. 문서에 따르면 화면 꺼짐 뒤의 활동 단계가 끝나고 수면 단계가 시작될 때 한 번 | 2절, 커널 이벤트 506(확인됨). 시점은 MS 문서 기준(추정) | `s2idle.c:564-570`: MS fn7, 이어서 MS fn5. 리눅스는 3, 7, 5를 한꺼번에 부른다 | 윈도우의 fn3 → fn7 간격, fn7이 DRIPS마다 반복되는지 |
| 5. 장치를 D3로 | PoFx가 PEP 제약에 따라 장치를 내린다. SSH: D0 퇴장 | 3절 표. SSH(`_S0W` 3)는 D3 제약이 있으므로 DRIPS 전에 D0 퇴장이 일어나야 한다 | `DEVY[0x6B]` `\_SB.SSH` D3(확인됨). 윈도우의 CID 0x33은 추정 | `ssam_serial_hub_pm_suspend`: `d0_exit`(CID 0x33) → 깨우기 IRQ(GPIO 0xAE) 무장 → 컨트롤러 정지(`core.c:451-479`). 순서가 윈도우와 같다 | SSH가 D0를 떠날 때 윈도우가 어떤 명령을 보내는지(SSH 트레이스) |
| 6. LPS0 진입 | Intel PEP(추정) → Intel fn5, Windows ACPI → MS fn5 | Intel fn5 → `GUAM(1)`(CPU 전력 한도 낮춤, `DPOF = 1`). MS fn5 → `Notify(SAPD, 0xC5)` | 2절(확인됨) | `s2idle.c:564-574`: MS fn7, MS fn5, Intel fn5. 같은 ASL이 돈다 | 윈도우의 MS fn5 / Intel fn5 순서, DRIPS마다 반복되는지 |
| 7. DRIPS | PMC가 SLP_S0에 들어간다. HW DRIPS 99.8%, 49–52 mW | LPIT: SLP_S0 카운터 MMIO `0xFE00193C`(8197 Hz) | display-power 1.4절, PWR-4의 윈도우 회차(확인됨) | `intel_pmc_core`: `slp_s0_residency_usec`, `substate_residencies`, `ltr_show`. 이 기기에서 `57a6512e` fn1(LPM 요구 레지스터)은 pmc_core TGL/ADL 경로가 읽는 것으로 알고 있다(미확인) | 리눅스에서 측정(AC, RTC 깨우기, PWR-1): 주기당 30.8–31.2 s 중 `slp_s0` 27.86–28.35 s, 전부 S0i2.0. 배터리로 1시간(PWR-4)은 미확인 |
| 8. DRIPS 중 SAM 이벤트 | SSH가 깨우기 GPIO를 받아 내부 요청으로 처리하고, 필요할 때만 시스템 전체를 깨운다 | — | 추정(대기 세션에 SAM 때문인 퇴장이 없다) | 구현되지 않음: `ssam_irq_handle`은 로그만 남기고 이벤트 비우기는 TODO다(`controller.c:2672-2700`). 지금은 SAM IRQ가 올 때마다 시스템이 깨어난다 | 이벤트를 비우는 명령(알 수 없음). sam-platform G7 |
| 9. LPS0 퇴장 | Intel fn6, MS fn6 | `GUAM(0)`(전력 한도 복원), `DPOF = 0`, `Notify(SAPD, 0xC6)` | 2절 | `acpi_s2idle_restore_early_lps0`: Intel fn6 → MS fn6(`s2idle.c:609-617`) | — |
| 10. 화면을 켤 의도 | MS fn9 | `Notify(SAPD, 0xC9)` | 2절 | `s2idle.c:619`: MS fn6 뒤에 fn9, 이어서 fn8 | 윈도우의 fn9와 fn8 순서 |
| 11. 수면 퇴장 | MS fn8 → SAPD → SMF | `Notify(SAPD, 0xC8)`. 퇴장 지연 약 285 ms | display-power 1.4절 | `s2idle.c:622`. linux-surface가 복귀 때 FAN 0x0f = 1로 둔다 | — |
| 12. 장치를 D0로, SSH D0 진입 | SSH D0 진입 | CID 0x34(추정) | 추정 | `ssam_serial_hub_pm_resume`: IRQ 해제 → `d0_entry`(`core.c:481-503`) | — |
| 13. 화면 켜짐 | MS fn4, Intel fn4, SSH 화면 켜짐(CID 0x16) | `Notify(SAPD, 0xC4)`, 포트 80 | 2절. SSH 알림은 추정 | `s2idle.c:627-634` MS fn4 → Intel fn4. `pm_complete` → `display_on`(`core.c:433-448`) | — |

## 5. DRIPS를 막은 것(윈도우 sleepstudy, 배터리·AC 세션 5개 집계)

이름과 비율만 옮긴다.

| 종류 | 항목 | 최대 활동 비율 | 리눅스 대응 |
|---|---|---|---|
| SoC(PMC) | `NoHwDrips.PMC_CNVi_Bluetooth_ACTIVITY` | 30%(세션 1개) | btusb/btintel autosuspend. 대기 중 BT 스캔과 연결(펜, 키보드)이 끊기는지 |
| SoC(PMC) | `NoHwDrips.PMC_CNVi_WiFi_ACTIVITY` | 26% | iwlwifi WoWLAN 끔/켬, NetworkManager 대기 정책. 윈도우는 "Network Connected" 대기를 한다 |
| SoC(PMC) | `NoHwDrips.PMC_THERMAL_SENSOR_ON_OFF_ACTIVITY` | 0% | — |
| 장치(Fx) | `GFX0`, `THC0`, `UA00`, `\_SB.SSH`, `PEG0.PEGP`(NVMe) | 0% | 3절 표의 확인 방법 |
| 활동 | 오디오, 잠금 화면, WU 등 | 1–2% | 사용자 공간 |

DRIPS 구간 길이 분포: 4–16분 구간이 40%, 16분 이상이 53%(긴 대기 세션 기준). PEP 사전 거부(`PepPreVetoes`)는 없었다.

## 6. 리눅스 작업 순서

1. **먼저 측정한다.** `check_lps0_constraints`를 켜고 s2idle을 한 번 한다 → 3절 표 가운데 "Constraint not met" 목록,
   `slp_s0_residency_usec`, `substate_residencies`, `ltr_show`. SSH(UA00) 경로가 D3에 이르지 못하는지가 가장 먼저 볼 것이다.
   `tools/linux/s2idle-trace.sh`로 했다(10절, [test-results.md](../../test-results.ko.md)의 PWR-1 시험): AC에서 10/10 주기가
   충족되지 않은 LPI 제약 0개로 들어가고 복귀했으며, 모든 주기에서 `slp_s0`가 쌓였다(S0i2.0만, S0i3.0은 0으로 남는다).
   배터리로 1시간(PWR-4): `slp_s0` 체류율 99.86 %에 약 190 mW로, 같은 체류율의 윈도우 52–102 mW와 비교된다. 어느 장치가 그
   차이를 쓰는지 찾는 것은 남은 과제다([display-power.md](../gaps/display-power.ko.md) 차이 6). 2–5단계는 하지 않았다.
2. **SAPD Notify를 관찰한다.** `MSHW0299`에 `acpi_install_notify_handler`만 하는 작은 드라이버로(또는
   `acpi.debug_layer`/`debug_level`로 `Notify`를 추적해) s2idle 때 0xC3, 0xC7, 0xC5, 0xC6, 0xC9, 0xC8, 0xC4가 이 순서로 오는지
   본다. 지금은 "No handler for notify" 수준에서 버려진다.
3. **SMF 대응을 정한다.** 윈도우 트레이스(7절)에서 SAPD → SMF 뒤에 SAM으로 가는 명령이 FAN 0x0f 말고도 있으면, 2단계의
   드라이버가 그것을 SSAM 요청으로 보낸다. 없으면 linux-surface 팬 패치로 충분하다.
4. **SAM 깨우기 이벤트를 비운다(G7).** DRIPS 중 SAM 이벤트(배터리, 온도)마다 시스템이 완전히 복귀하면 체류율이 깎인다.
   `controller.c` TODO를 구현한다.
5. **CNVi.** 윈도우에서도 차단 요인이었으므로 리눅스의 대기 정책을 정한다(Wi-Fi 끄기 또는 WoWLAN 없음, BT autosuspend).

## 7. 윈도우 트레이스

`tools/windows/standby-trace.ps1`(관리자): logman ETW 세션을 시작하고 Kernel-Pep, Kernel-Acpi, PDC, Intel PEP에 캡처
상태(rundown)를 요청한 뒤, 셸 창에 `SC_MONITORPOWER` 2를 보내 Modern Standby에 들어간다. 기본으로는 **N분 뒤 사람이 전원
버튼을 한 번 누르고** 스크립트는 507을 기다린다(9절). `-TryTimerWake`는 `standby-wake.ps1`의 타이머 깨우기를 시도하는
실험 경로이고, 507이 오지 않으면 사람을 기다린다. "절전 해제 타이머 허용"(RTCWAKE)은 이 경로에서만 바꾸고 되돌린다. 끝에
`standby-summary.py`가 ETL을 TDH로 풀어(`etwdecode.cs`) `summary.md`를 만든다.

WPR 사용자 프로필(공급자 이름 자리에 GUID)로는 이 공급자들이 기록되지 않는다: 10분 대기 동안 PDC, SleepStudy,
UserModePowerService만 기록되었고 Kernel-Power, Kernel-Acpi, Kernel-Pep, Intel PEP와 Surface 공급자는 0건이었다
(13.6 MB ETL에 이벤트 237개). 같은 GUID를 logman으로 켜면 깨어 있는 5초 동안 Kernel-Power 4205, Kernel-Acpi 704,
Kernel-Pep 124, Intel PEP 52, Surface PowerTrackerCore 994건이 나온다. Kernel-Power는 Diagnostic, Performance, Idle,
TimerResolution 키워드를 빼야 한다(빼지 않으면 초당 약 4000건, 대부분 557 타이머 해상도).

| 공급자 | 볼 것 |
|---|---|
| `Microsoft-Windows-Kernel-Acpi` | `MsStateNotification`(이벤트 35, `Promoted`, `NextState`: LPS0 `_DSM` 알림으로 추정), `AmlMethodTrace`(이벤트 7, 이름 필터 `PEPD`, `SAPD`, `_DSM`), GPE, 팬 상태 |
| `Microsoft-Windows-Kernel-Pep` | `PepDeviceRundown`(장치별 플랫폼 상태 → D상태 의존 = 실제로 적용된 제약), `PepPlatformIdleTransition` |
| `IntelPepTraceLoggingProvider` `{9B82887E-…}` | `DeviceConstraints`, `StandbySessionSummary`, `HwDripsTime100ns` 등(이름 기준) |
| `Microsoft-Windows-PDC`, `Kernel-Power`(PoFx 장치 D상태 포함), `SleepStudy`, `UserModePowerService` | 화면 꺼짐, 단계 진입/퇴장, 506/507/566, 활성기 |
| Surface: SAPD, SSH, SMF Core, SMF Client, SMF CPU Client, PowerState, PowerTrackerCore, HotPlug, HidMiniDriver, Battery | SAPD Notify 오류, SSH 수면 명령, SMF 반응 |
| `Intel-iaLPSS2-UART2`, `IntelTHCBase` | UA00과 THC의 D상태 |

## 8. 진입·퇴장 순서(측정)

한 회차: AC 연결, 화면 꺼짐(`SC_MONITORPOWER` 브로드캐스트)으로 진입, 10분 36초 뒤 사람이 전원 버튼을 눌러 퇴장
(`standby-trace.ps1`, WPR 프로필로 캡처). 기록된 공급자는 PDC, SleepStudy, UserModePowerService뿐이라 LPS0 `_DSM`, SAPD, SSH,
장치 D상태는 이 회차에 없다(7절). 시각은 `SC_MONITORPOWER`를 보낸 순간 기준이다.

| 시각 | 이벤트 | 출처 |
|---|---|---|
| 0 | `SC_MONITORPOWER` 2 브로드캐스트 | 스크립트 로그 |
| +0.88 s | UserModePowerService `SmartUserPresenceSuspendResume` Suspend=false | ETW |
| +0.91 s | PDC 활성기 `PowerEvent / PowerOriginEvent:MonitorDisplayOff` 2개 활성(`wpncore.dll`) | ETW |
| +0.92 s | Kernel-Power 566(세션 전이, 사유 SleepButton) → **506 "entering Modern Standby, SC_MONITORPOWER"** → SleepStudy 세션 시작 | System 로그, ETW |
| +1.8–2.0 s | PDC `USO Worker` 0.2 s 활성 | ETW |
| +2.4 s | `MonitorDisplayOff` 활성기 2개 해제(각각 약 1.5 s 유지) | ETW |
| +1 min 48 s | 대기 중 유일한 PDC 활동: `WNS`(푸시 채널 keepalive, `pdcReasonPNGSent`/`PacketReceived`) 0.27 s | ETW |
| +10 min 36.78 s | `NCSI` 연결 확인 활성(507보다 0.3 s 앞, 퇴장 시작 = 탄력성 단계로 복귀) | ETW |
| +10 min 37.01 s | `SmartUserPresenceSuspendResume` Suspend=true, PDC `MonitorDisplayOn` 활성 | ETW |
| +10 min 37.09 s | **507 "exiting Modern Standby, Power Button"**, 566(사유 Unknown) | System 로그, ETW |
| +10 min 37.87 s | **506 다시 진입(SC_MONITORPOWER)**: 대기 중 얼어 있던 창의 메시지 큐에 남은 브로드캐스트가 복귀 뒤 처리되었다. 4 s 뒤 키보드로 퇴장 | System 로그 |

sleepstudy의 같은 세션:

| 항목 | 값 |
|---|---|
| 길이 | 641.1 s, 진입 사유 0x101(Transition To Sleep), 퇴장 사유 0x1(Power Button) |
| SW DRIPS / **HW DRIPS** | 97.9% / **97.8%** |
| 단계 | Resiliency 99.1%, Low Power 0.8%(5.4 s), Resiliency Notification 0% |
| 상위 차단 요인 | Audio Active 2%(오디오 활동 유형, 진입 10 s 전의 브라우저 `TimerForAudioPlayback` 활성기), PDC Low Power Phase 1%. 장치, SoC, 프로세서 차단 요인과 PEP 사전 거부는 0 |
| DRIPS 구간 길이 분포 | 2분대 27%, 4분대 70% |
| 에너지 | AC라 배터리 소모 0 mWh. RAPL 패키지 평균 65 mW(41.8 J), PP0(코어) 24 mW, PP1(GPU) 0 mW |
| 퇴장 지연 | 278 ms(탄력성 47 ms, 화면 켜기 229 ms) |

깨어 있는 동안 logman으로 캡처 상태(dry run)에서 본, 실제로 적용된 제약(Kernel-Pep `PepDeviceRundown`, 플랫폼 유휴 상태
0과 1이 같은 값):

- **D3**: `GFX0`, `UA00`, `I2C0`, `I2C2`, `I2C3`, `I2C6`, `XHCI`, `TXHC`, `TDM1`, `CNVW`, `IPU0`, `THC0`, `GNA0`,
  **`\_SB.SSH`**.
- **D0**: `HDAS`, `HECI`, `PEG0.PEGP`(NVMe), `TRP2`, `TRP3`, CPU 12개. 3절의 `DEVY` 해석과 맞다(SSH D3, NVMe·HDA·HECI는
  `0x81`이 붙은 D0). Intel PEP는 NVMe를 D3cold가 아니라 L1 서브스테이트 0xF(L1.1과 L1.2 모두)로 보고한다
  (`PCIeEndPointConstraintInfo`).
- 깨어 있는 동안에도 `UA00._PS0` → 1.3 s 뒤 `UA00._PS3`가 되풀이된다(Kernel-Acpi `FrequentAmlMethod` 대상). 윈도우는 SAM UART
  컨트롤러를 유휴일 때마다 D3로 내린다. 리눅스 serdev/LPSS UART의 runtime PM을 비교할 기준이다.

### 8.1 커버(덮개)로 진입·퇴장(측정, 배터리)

`standby-trace.ps1 -ByLid`로 커버를 화면 위로 닫았다가 약 27초 뒤 연 기록이다(배터리, logman 캡처로 Kernel-Acpi, Pep, PDC,
Intel PEP 이벤트가 모두 기록되었다).

| 시각(진입 기준) | 무엇 |
|---|---|
| −0.85 s | `\_GPE._L52` 실행(4 µs) → `\_SB.LID0` 버튼 알림(Kernel-Acpi ButtonNotification, EventMask 0xA0004). GPE 0x52가 덮개다 |
| 0 | Kernel-Power 506 "Reason: Lid" |
| +0.006 s | `\_SB.PEPD._DSM` 호출(LPS0 알림) |
| +0.01 – 0.15 s | PDC 단계 2→6을 연달아 통과 |
| +5.5 s | PDC 단계 7→8(가장 깊은 단계) |
| 대기 중 | `\_SB.FAN0._DSM` 한 번, 다른 활성기 없음 |
| +26.6 s | 507 "Reason: Lid"(커버 열림) |

리눅스 대응: 덮개는 같은 경로, GPE 0x52 → `LID0`(`PNP0C0D`)이다. 리눅스 `button` 드라이버가 `LID0`을 받고 logind
`HandleLidSwitch=suspend`가 s2idle에 들어간다. 덮개로 깨우려면 GPE 0x52가 깨우기 GPE로 켜져 있어야 하는데, 이것은
linux-surface `surface_gpe`가 SP9 SKU에 대해 한다(sam-platform G10. display-power 차이 7과 10의 GPE 폭주와 같은 GPE).
리눅스에서 확인: `cat /proc/acpi/wakeup`, `cat /sys/firmware/acpi/interrupts/gpe52`, 그리고 커버를 닫고 연 뒤 `gpe52`가
주기당 약 2씩 느는지(폭주면 수천). 배터리에서 측정(PWR-2): 덮개 4/4 주기가 s2idle에 들어가고 나왔으며, `gpe52`는 주기당
약 2, GPE 오류는 없었다.

Surface 드라이버 공급자(SAPD, SSH, SMF Core, HotPlug, HidMini, Battery)는 이 기록에서도 0건이다. GUID가 틀렸거나, manifest
경로로는 켤 수 없는 WPP 공급자다(추정). SMF CPU와 PowerTrackerCore는 들어온다.

## 9. 윈도우에서 자동 깨우기가 안 되는 이유

| 시도 | 결과 | 근거 |
|---|---|---|
| `NtPowerInformation(PhysicalPowerButtonPress = 90)`(관리자, SeShutdownPrivilege) | 진입 때 `0xC000000D`(STATUS_INVALID_PARAMETER). 퇴장용으로는 아래 서비스의 마지막 단계에 두었지만, 그 단계까지 가지 못했다 | standby-trace 실행 로그 |
| WakeToRun이 있는 SYSTEM 예약 작업, 10분 뒤 | 작업은 제시간에 돌지만 507이 나오지 않는다. 그 회차도 예약 시각 47 s 뒤 사람이 전원 버튼을 누르고서야 대기를 떠났다 | 507 사유 Power Button |
| 서비스의 재개 타이머(`standby-wake.cs`: `SetWaitableTimerEx` fResume, 90 s) → `PowerSetRequest` → 사용자 작업의 `SendInput` → 전원 버튼 경로 | 타이머는 181 s 뒤에야 신호되었고, `PowerSetRequest(DisplayRequired)`는 실패했다(SystemRequired만 성공). 그 뒤 서비스의 8 s 대기가 **14분** 걸렸고, 사람이 키보드로 기기를 깨운 뒤에야 끝났다. 입력 주입과 전원 버튼 단계는 실행되지 않았다 | 깨우기 로그, 507 사유 Input Keyboard |
| 사용자 세션에서 주입한 키보드 입력 | 진입 9 s 뒤에는 퇴장을 일으켰다(507 Input Keyboard). 더 긴 대기에서는 주입하는 프로세스가 얼어 있어 동작하지 않았다 | System 로그 |

해석(추정, Microsoft의 Modern Standby 문서와 일치): 화면을 켜는 Modern Standby 퇴장은 사용자 존재 입력(전원 버튼, 덮개,
키보드/터치/펜 HID, 얼굴 인식)으로만 일어난다. 깨우기 타이머와 WakeToRun은 화면을 끈 채 탄력성(유지 보수) 단계만 열고,
그동안 데스크톱 프로세스와 예약 작업 프로세스는 DAM이 얼려 둔다. 세션 0 서비스는 화면 요청을 낼 수 없고, 짧게 받은 CPU
시간이 끝나면 시스템은 DRIPS로 돌아간다. 그래서 윈도우 쪽 트레이스는 사람이 전원 버튼을 눌러서만 받고
(`standby-trace.ps1`의 기본), 반복 측정과 긴 측정은 RTC로 스스로 깨어나는 리눅스 s2idle에서 한다.

## 10. 리눅스 자동 측정(`tools/linux/s2idle-trace.sh`)

예를 들어 `sudo tools/linux/s2idle-trace.sh -n 5 -s 300`으로 실행한다. 사람 없이 `rtcwake -m freeze -s N`으로 N초 s2idle 뒤
RTC 알람으로 깨어나기를 되풀이하고, 주기마다 아래 항목을 `~/sp9-s2idle-<host>-<time>/cycleK/`에 남기며 주기당 한 줄을
`summary.tsv`에 모은다. 바꾼 설정(`pm_test`, `pm_debug_messages`, `pm_print_times`, dynamic debug, ftrace)은 끝날 때
되돌린다.

| 수집 | 윈도우 대응 | 볼 것 |
|---|---|---|
| `pmc_core/slp_s0_residency_usec`, `substate_residencies`, `package_cstate_show`, `ltr_show`, `substate_status_registers`, 전후 | HW DRIPS(97.8%), sleepstudy SoC 차단 요인 | 경과 시간 대비 SLP_S0 비율. 0이면 `substate_status_registers`와 `ltr_show`에서 막는 IP |
| `low_power_idle_system_residency_us`, `low_power_idle_cpu_residency_us` | LPIT SLP_S0 카운터(윈도우 HwLowPowerStateTime의 출처) | pmc_core 값과 맞는지 |
| `pm_debug_messages`를 켠 dmesg(주기 경계 표시로 잘라 낸다) | 4절의 2, 4, 6, 9–13단계 | LPS0 `_DSM` 호출 순서, "LPI: Constraint not met"(3절 표와 8절의 측정 제약과 비교) |
| ftrace `power:device_pm_callback_*`, `power:suspend_resume`, `power:wakeup_source_*`, `surface_aggregator:*` | SSH 수면 알림, SMF | SAM 요청(화면 꺼짐/켜짐 0x15/0x16, D0 퇴장/진입 0x33/0x34, 팬 0x0f)과 대기 중 SAM 이벤트 |
| `suspend_stats`(`last_hw_sleep`), `pm_wakeup_irq`, `wakeup_sources` 변화 | 퇴장 사유, sleepstudy 활동 | RTC 외의 깨어남(SAM IRQ = G7, 덮개, 네트워크) |
| 배터리 `energy_now`(또는 charge × voltage) 전후 → mW | sleepstudy 소모(배터리 세션 49–52 mW) | AC에서는 의미 없다. 배터리로 긴 주기(≥ 10분) |
| `-t devices` / `platform`(`/sys/power/pm_test`) | — | 실제로 잠들지 않고 드라이버 콜백까지만 돌려 실패 위치를 좁힌다 |
| `--turbostat` | RAPL 65 mW(AC 대기) | 주기 전체의 SYS%LPI, Pkg%pc10, PkgWatt |

판정 기준: 모든 주기가 RTC로만 깨어나고(`pm_wakeup_irq`가 RTC/ACPI SCI) SLP_S0가 경과 시간의 90% 이상이면 윈도우와 같은
수준으로 본다. 그보다 낮으면 dmesg 제약 목록과 `substate_status_registers`에서 막는 장치를 찾아 6절 순서로 고친다.

## 11. 남은 것

- 윈도우의 실제 호출 순서와 간격(fn3 → fn7 → fn5/fn6 반복 → fn9/fn8 → fn4). Kernel-Acpi 이벤트 35가 이것을 담는지부터
  트레이스로 확인한다.
- Intel fn3–6을 누가 부르는지(Intel PEP, 추정).
- SAPD → SMF 뒤의 SAM 명령. ETW에 나오지 않으면 SSH UART를 로직 분석기로 봐야 한다.
- 윈도우가 D0 퇴장/진입을 CID 0x33/0x34로, 화면 꺼짐/켜짐을 0x15/0x16으로 보내는지(선로에서 트레이스하지 않음).
- HDA, HECI, NVMe 항목의 추가 값 `0x81`이 무슨 뜻인지, 리눅스에 대응하는 것이 있는지.
- NVS 플래그(`UM00`, `IM0x`, `THCE`, `TRE0-3`, `DME0/1`, `IPTP`)의 실제 값. 리눅스에서 `acpidbg`나
  `check_lps0_constraints` 로그로 확인한다.
- logman 세션으로 캡처한 완전한 대기 한 번(Kernel-Acpi `_DSM`과 SAPD Notify, SSH 수면 명령, 장치 D상태 순서). 사람이 전원
  버튼을 눌러야 한다(9절).
- 깨어 있을 때 Type-C PCIe 루트 포트 `TRP2/3`는 Kernel-Pep 표에서 D0인데, Intel PEP 루트 포트 제약 배열에는 D3 값이 있다.
  대기 중의 값과 배열 형식을 확인한다.

## 12. 대기 전력 추적

배터리에서 리눅스 s2idle은 약 187 mW, 윈도우 Modern Standby는 49–118 mW를 쓴다(PWR-4). SLP_S0 체류율은 둘 다 약 99 %라,
차이는 체류율이 아니라 SoC 상태의 깊이와 SoC 밖 소비자에서 온다. 원인은 찾지 못했고, 이 절은 배제한 것을 기록한다.

### 12.1 측정 수단

| 수단 | 방법 | 판정 |
|---|---|---|
| 복귀 직후 배터리 `power_now` | `rtcwake -m freeze` 직후 읽는다. 약 20 s 동안 수면 중 방전율을 유지하다가 갱신된다 | 쓴다. 1 mW까지 재현되고(186–187 mW, 6회) 1시간 `energy_now` 차이(190 mW)와 맞는다. 3분 절전 한 번이면 비교할 수 있다 |
| 배터리 `energy_now` 차이 | 절전 전후 | 게이지 눈금이 10 mWh라 10분 절전에서는 ±60 mW. 1시간 이상에서만 쓴다 |
| RAPL `package-0` | `intel-rapl:0/energy_uj` 전후 | 10분 절전에서 6–7 mW. 절전 앞뒤에 깨어 있는 3 s가 포함되므로 절전이 짧을수록 높게 나온다 |
| RAPL `psys` | `intel-rapl:1/energy_uj` | 깨어 있을 때 배터리 수치의 약 2/3(4.3 W 대 6.5 W), 10분 절전에서 12–13 mW. 대기 중 기기 전체를 보지 못한다 |
| PMC 요구 표 | `pmc_core/substate_requirements`(커널 패치 0032). `lpm_latch_mode`에 `S0i2.0`을 쓰고 절전하면 상태 열이 그 상태에 들어간 순간의 값이 된다 | 무엇이 S0i3.0 진입을 막는지 바로 보여 준다 |

### 12.2 SoC: 윈도우는 S0i3.0, 리눅스는 S0i2.0

8.1절의 윈도우 덮개 대기에서 Intel PEP의 `ResidencyCounter`는 SLP_S0 13.08 s 가운데 **S0i3.0 12.06 s(92 %)**, S0i2.0
1.02 s를 준다. 리눅스에서는 S0i3.0이 늘 0이다.

`substate_requirements`에 따르면 S0i3.0이 S0i2.0보다 더 요구하는 것은 `MainPLL_OFF`, `Fast_XTAL_Osc_OFF`,
`XTAL_USB2PLL_OFF`, `ADSP_D3`, `CNVI_REQ`, `ISH_REQ`다. 리눅스 s2idle 중 S0i2.0 진입 시점에 래치하면 **`MainPLL_OFF`와
`Fast_XTAL_Osc_OFF`만 충족되지 않고** 나머지는 충족된다. 배제한 것:

| 가설 | 시험 | 결과 |
|---|---|---|
| LTR(CNV 646 µs 등) | `ltr_ignore`로 XHCI, ME, CNV, THC0 무시 | S0i3.0 0. `intel_pmc_core`는 절전 중 이미 모든 LTR을 무시한다(`ltr_ignore_all_suspend`) |
| ACPI PM 타이머(ADL에서 이것이 돌면 크리스털이 켜진 채 남는다. coreboot는 끈다) | PWRMBASE+0x18FC 읽기 | bit 1이 이미 1(펌웨어가 껐다) |
| 드라이버가 없는 GNA(`00:08.0`)가 D0에 남는다 | PMCSR로 D3hot | S0i3.0 0 |
| NVMe와 루트 포트 `00:06.0`이 D0 | 링크 ASPM을 꺼서 `nvme_suspend`가 shutdown + D3hot 경로를 타게 한다 | 둘 다 D3hot이면 SLP_S0 자체가 0으로 떨어지고 대기가 2 W를 쓴다. 이 루트 포트에는 D3hot이 아니라 D0 + L1.2가 맞다 |
| `\_SB.SSH` D3 | SSH에는 `_PS0`/`_PS3`가 없다 | ACPI D3 전환은 아무것도 하지 않는다 |
| 디스플레이 | i915 `suspend_late` | 이미 DC9와 Wa_14010685332(`SBCLK_RUN_REFCLK_DIS`)를 한다 |
| 카메라 IMGCLKOUT(INT3472 클럭은 `_DSM`으로 켜고 끄며, 하드웨어 상태를 읽을 수 없다) | 세 카메라를 한 번씩 스트리밍해 클럭이 꺼지게 한 뒤 절전 | S0i3.0 0 |
| HPET 메인 카운터(펌웨어가 돌게 둔다, `ENABLE_CNF` = 1. 리눅스는 PC10 때문에 HPET을 쓰지 않지만 멈추지도 않는다) | 0xFED00010에 0을 쓰고 절전. 복귀 뒤에도 0 | S0i3.0 0 |
| 크리스털 정지 조건(PWRM 0x1B4C CPPMVRIC2: HPET 24 MHz 요청 bit 23, 오디오 DSP ROSC 22, USB2 PLL 20, 오디오 PLL 19. 모두 0 = 조건에 포함) | 네 비트를 1로 써서 조건에서 빼고 30 s 절전 뒤 되돌림 | S0i3.0 0 |
| IPU6가 완전히 꺼지지 않음(복귀 때마다 `psys: Failed to get runtime PM`) | 드라이버를 unbind하고 PMCSR로 D3hot | S0i3.0 0 |
| 여러 개를 한꺼번에(무선 rfkill, ithc·IPU6·GNA D3hot, HPET 카운터 정지) | 60 s 절전 | S0i3.0 0 |
| 윈도우가 진입 때 부르는 `XHCI._PS3`와 `_DSW` | RTD3 SSDT에 XHCI `PS3X`가 없어 `_PS3`는 아무것도 하지 않는다. `_DSW`는 빈 메서드다 | 리눅스와 차이 없음. NVMe에는 `_DSD` `StorageD3Enable = 0`이 있으므로 D0가 펌웨어의 의도다 |
| 드라이버가 없는 Shared SRAM(`14.2`)이 D0에 남는다 | PMCSR로 D3hot, AC에서 60 s 절전 | S0i3.0 0 |
| 윈도우가 대기 진입 때 되풀이하는 `UA00._PS3` | `SOD3`: PMCSR에 D3를, BAR0에 0을 쓴다 | 리눅스도 절전 중 `1e.0`을 D3hot에 둔다. 전력 차이는 없을 것으로 본다 |
| 대기 중 잦은 깨어남(손익분기 시간에 이르지 못해 강등) | 60 s s2idle 동안 ftrace(irq, hrtimer, local_timer, cpu_idle) | `timekeeping_freeze` 호출 사이 59.8 s에 이벤트 0: 끊김 없는 한 번의 수면 |
| Microsoft LPS0 `_DSM` 함수 건너뜀("Duplicate LPS0 _DSM functions") | `s2idle.c` | 정보 메시지일 뿐이다. Intel과 Microsoft 함수를 모두 부른다 |
| LPM 우선순위(0x1C7C = 0x01346257, 모드당 4비트: S0i2.0 = 7, S0i3.0 = 6. LPM_EN 0x1C78 = 0x9, 이 두 모드만 켜짐) | 둘을 바꿔 0x01347256으로 두고 60 s 절전 뒤 되돌림 | S0i3.0 0 |

PWRM 0x1818 PM_CFG = 0x2b4e0004이므로 bit 29 `ALLOW_24_OSC_SD` = 1이다: BIOS는 크리스털 정지를 허락한다. 레지스터 뜻은
Intel 문서 795262(MTL IOE-P. 오프셋은 coreboot의 ADL `pmc.h`와 같다)를 따른다. ADL-P에서 같은 증상(MainPLL과 Fast XTAL만
미충족, 해결되지 않음)이 intel/S0ixSelftestTool #43과 #41에 보고되어 있다. ACPI 테이블도 맞아떨어진다: HPET 비교기
인터럽트는 모두 꺼져 있고 `TIME_SYNC_0` 핀은 GPIO 모드다. 이 둘은 데이터시트(Intel 763122 Vol 1)가 크리스털이 켜진 채
남는 조건으로 드는 나머지 두 가지다.

### 12.3 SoC 밖

복귀 직후 `power_now`, 배터리에서 3분 절전, 화면 꺼짐, Type Cover 붙임:

| 바꾼 것 | `power_now` |
|---|---|
| 없음 | 187 mW |
| `rfkill block all` | 187 mW |
| `ithc` unbind | 187 mW |
| 키보드 백라이트 0, Wi-Fi와 Bluetooth 모듈 내림 | 186 mW |
| `snd_hda_intel` unbind | 431 mW(드라이버가 없으면 코덱과 앰프가 꺼지지 않는다) |
| Type Cover 뗌(펜은 커버에 둔 채). 같은 세션에서 커버를 붙이면 188 mW | 180 mW(커버와 펜 충전 몫 약 8 mW) |
| `ithc` unbind + 터치 IC 전원 핀(`PRTP._ON`이 켜는 GPP_F9)을 0으로 | 190 mW |

무선과 터치 IC는 (전원을 끊어도) 대기 소모에 드러나지 않는다. 터치 IC 전원 자원의 `PRTP._OFF`는 비어 있어 펌웨어는 IC
전원을 끊지 않는다. ithc는 절전 때 IC에 sleep 명령을 보내지 않지만, unbind해도 바뀐 것이 없으므로 IC는 스스로 유휴에
들어가는 것으로 본다(추정).

남은 것: 윈도우 대기 중의 PMC 레지스터를 위의 것과 비교하는 일(윈도우에서 레지스터 도구가 필요하다), 그리고 SPI 컨트롤러
`1f.5`를 D3로 내리는 일(시도하지 않음: 펌웨어 플래시를 쥐고 있어 멈출 가능성이 크다).
