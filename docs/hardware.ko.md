<!-- source-blob: b6dd8f477a84 -->
# 하드웨어 목록

윈도우에서 읽은 Surface Pro 9 (Intel)의 구성이다. 원본 목록은 [`reference/`](reference/)에 있고
[`tools/windows/collect-hwinfo.ps1`](../tools/windows/collect-hwinfo.ps1)로 다시 만든다(관리자 권한 필요 없음).
시리얼, MAC 주소 등 개별 기기를 식별하는 값은 저장소에 없다.

## 기기

| 항목 | 값 | 비고 |
|---|---|---|
| 모델 / SKU | Surface Pro 9, `Surface_Pro_9_2038` | **Intel 모델**(SQ3/ARM 아님). linux-surface의 `surface-gpe` 패치는 이 SKU를 `DMI_EXACT_MATCH`로 맞춘다 |
| CPU | i5-1235U (Alder Lake-P, 2P+8E, 12스레드) | |
| 메모리 | 16 GB LPDDR5 SK Hynix `H58G56AK6BX069`, 5200 MT/s | |
| 저장 장치 | Samsung `MZ9L4256HCJQ-00BMV` (PM9B1) 256 GB NVMe, GPT, 512 B 논리 섹터 | |
| 디스플레이 | 2880x1920, 최대 120 Hz, 패널 LG Display `LGD0719` | EDID는 저장소에 없다. `tools/linux/post-install-check.sh`가 자기 기기의 EDID를 해석한다[^edid] |
| GPU | Iris Xe (`8086:46a8`) | `i915`/`xe` |
| Wi-Fi / BT | Intel AX211 CNVi (`8086:51f0`), BT `8087:0033` | `iwlwifi`, `btusb` |
| 오디오 | Realtek ALC274 (`10ec:0274`, HDA) + Intel SST (`8086:51c8`) | `snd_hda_intel`/SOF |
| 터치와 펜 | Intel THC (`8086:51d0`, "Precise Touch and Stylus") | linux-surface `ithc` + `iptsd` |
| 카메라 | IPU6 (`8086:465d`), 전면 OV5693 (`OVTI5693`), 후면 OV13858 (`OVTID858`), IR VD55G0 (`SMO55F0`), 제어 `INT3472` x3 | linux-surface 위키에 따르면 후면 카메라만 동작한다. 이 저장소의 결과는 [test-results.md](test-results.ko.md)에 있다 |
| 배터리 | 설계 용량 46530 mWh | |
| UEFI | 24.103.143, Secure Boot 켜짐 | 설치 전에 윈도우에서 읽었다. 그 뒤 Secure Boot와 Secure Core를 껐다([install-prepare.md](install-prepare.ko.md#2-uefi-설정)) |
| 절전 | S0 Low Power Idle(Modern Standby)만, S3 없음 | 리눅스에서는 s2idle |

[^edid]: `edid-decode`로, 패널 시리얼 번호가 들어 있는 hex 덤프 없이.

### Surface 전용 장치(ACPI)

| HID | 윈도우 이름 | 리눅스 쪽 |
|---|---|---|
| `MSHW0084` | Surface Serial Hub (SAM) | `surface_aggregator` — Type Cover, 배터리, 센서, 성능 모드가 이것을 거친다 |
| `MSHW0040` | Surface Button | `surface_button` / `soc_button_array` |
| `MSHW0153` | Surface Hot Plug - KIP | `surface_hotplug`/KIP 허브(Type Cover) |
| `MSHW0187`, `MSHW0188` x11 | Thermal Policy / Thermal Zone Sensor | SAM 온도 센서 |
| `MSHW0299` | ACPI Platform Extension | `surface_platform_profile`과 관련 |
| `MSHW0343` | Surface Integration | 미확인 |
| `MSHW0005` | GPIO Laptop or Slate Indicator | 태블릿 모드 스위치 |
| `ACPI000E` (`MSHW0217`) | ACPI Wake Alarm | |

### 펌웨어 구성 요소 버전

| 구성 요소 | 버전 |
|---|---|
| Surface UEFI | 24.103.143.0 |
| Surface System Aggregator (SAM) | 6.603.139.0 |
| Surface ME | 1.42.2872.1 |
| Surface SMF | 93.0.0.49 |
| Surface PD Controller | 3.10.0.0 |
| Surface Retimer | 3.10.0.3 |
| Surface TCON | 161.33.3.35 |
| Touch G6 / Type Cover v7 / Pen | 5.65.139.0 |
| NVMe | (Samsung 업데이트 드라이버 1.10.139.0) |

Surface 펌웨어 업데이트는 Windows Update로 들어온다. 윈도우를 지우기 전에 대기 중인 것을 설치한다. 이 기기의 업데이트는
앞으로 드물 것으로 본다.

## 리눅스 설치 전에 확인할 것

- **BitLocker / 장치 암호화**: 파티션을 바꾸기 전에 윈도우 볼륨의 상태를 확인한다
  (`manage-bde -status C:`). 시험 기기에서는 장치 암호화가 활성화 대기 중이었고, 볼륨을
  복호화했다.[^bitlocker]
- **TPM 2.0**(Intel PTT)이 있다.[^tpm] 설치 전 이것을 읽을 때 **Secure Boot가 켜져 있었다**
  (`Confirm-SecureBootUEFI` = True).
- **펌웨어 부팅 순서**: Windows Boot Manager → Internal Storage → USB Storage → PXE (+ SurfaceFrontPage = UEFI
  설정 화면).
- 윈도우에서 NTFS가 깨끗하게 닫히도록 **빠른 시작과 최대 절전을 끈다**(`powercfg /h off`).
- **Secure Boot / Secure Core**: 위키에 따르면 Secure Core가 켜져 있는 동안 펌웨어는 USB 부팅을 시도하지 않는다.
  systemd-boot와 이 저장소에서 빌드한 커널은 서명되지 않았으므로 Secure Boot를 끈 상태(UEFI 설정 "None")에서만
  부팅된다.[^mok] 시험 기기에서는 Secure Boot와 Secure Core를 모두 껐다.
- 윈도우에서 하이퍼바이저(VBS)가 켜져 있다(`powercfg /a`에서 Hybrid Sleep에 대해 든 이유). 리눅스에는 영향이
  없다.

[^bitlocker]: `manage-bde -off C:`로. 그 뒤 볼륨은 `Fully Decrypted`를 보고했다.

[^tpm]: `INTC` 600.18.1042.2872.

[^mok]: linux-surface의 MOK 서명 키와 함께 쓰는 "Microsoft & 3rd party CA"는 그 키로 서명된 것만 부팅한다.
    linux-surface 자체의 커널 패키지 같은 것이다.

## linux-surface 위키에 나온 Surface Pro 9 (Intel) 상태

이 저장소의 말로 쓴 요약이다. 기준은 위키이며 위키는 시간이 지나며 바뀐다.

기능 표: 키보드, 터치패드, 태블릿 모드, 터치, 펜, 버튼은 동작으로(linux-surface 커널 필요), Wi-Fi, 블루투스, 스피커, 센서는 동작으로,
절전은 동작으로, 최대 절전은 동작으로(조건부), 카메라는 동작하지 않음으로 적혀 있다.[^wiki-cameras]

[^wiki-cameras]: [Camera-Support](https://github.com/linux-surface/linux-surface/wiki/Camera-Support)에서는
    후면 OV13858만 동작으로 표시되어 있다.

알려진 문제와 우회 방법(위키 페이지
[Surface-Pro-9](https://github.com/linux-surface/linux-surface/wiki/Surface-Pro-9)):

- 화면 깜빡임: `i915.enable_psr=0`
- ACPI 인터럽트 폭주(충전 중 덮개 닫기, Thunderbolt 핫플러그): `pci=hpiosize=0`
- 불안정한 터치: `iptsd` 튜닝 값(`ActivationThreshold = 24` 등)
- 전원 버튼과 볼륨 버튼이 동작하지 않음: `pinctrl_tigerlake`를 initramfs에 넣는다(`soc_button_array`와의
  probe 순서 경합)
- 종료가 끝나지 않고 기기가 켜진 채로 있음: linux-surface `surface-shutdown` 패치로 해결(6.1.12-2부터)
- 최대 절전: `HibernateMode=reboot`가 필요할 수 있다

Surface Pro 9를 직접 다루는 linux-surface 패치(7.3 시리즈, base `v7.3.4`): `0007-surface-sam`,
`0011-surface-shutdown`, `0012-surface-gpe`, `0013-cameras`. 터치는 `0006-ithc`(`8086:51d0` = ADL-P THC 포트 1).

## 윈도우에서 더 얻을 수 있는 것

- 관리자 권한이 필요한 정보(BitLocker, TPM, `bcdedit /enum firmware`, `reagentc`, VBS)는
  [`tools/windows/collect-admin.ps1`](../tools/windows/collect-admin.ps1)가 모은다. 전체 출력에는
  GUID가 들어 있어 저장소에 없다.
- ACPI 테이블: 윈도우는 DSDT와 SSDT 11개를 레지스트리에 노출한다
  ([`tools/windows/dump-acpi.ps1`](../tools/windows/dump-acpi.ps1)가 MSDM을 빼고 테이블을 덤프한다). 리눅스에서
  `acpidump`가 돌려주는 것과 비교할 수 있다. 덤프는 이 저장소에 없다. 이 모델의 덤프는 linux-surface가
  공개해 두었다.[^acpidumps]
- 터치 펌웨어와 윈도우 드라이버, 그 데이터 파일은 이 저장소에 없다. 여기 있는 기기별 설정은 이 저장소가 직접
  만든 것이다: 기기에서 읽은 코덱 핀 설정,[^pins] 스피커 필터 체인,[^speaker-filter] 그리고 도우미의 전력 한도
  기본값, 즉 플랫폼이 프로필마다 적용하는 한도([research/control/power-thermal.md](research/control/power-thermal.ko.md)).

[^acpidumps]: <https://github.com/linux-surface/acpidumps>, 디렉터리 `surface_pro_9_intel`. 디컴파일
    (`iasl -d`)은 리눅스에서 한다. winget에 ACPICA 패키지가 없기 때문이다.

[^pins]: [`sp9-alc274-pins.fw`](../userspace/platform/optional/firmware/sp9-alc274-pins.fw). 리눅스가 부팅할 때
    코덱에서 읽는 값과 같다.

[^speaker-filter]: [`60-sp9-speakers.conf`](../userspace/platform/pipewire/pipewire.conf.d/60-sp9-speakers.conf).
    매개변수는 윈도우가 이 스피커에 적용하는 보정을 따른다
    ([research/gaps/audio.md](research/gaps/audio.ko.md) G4).
