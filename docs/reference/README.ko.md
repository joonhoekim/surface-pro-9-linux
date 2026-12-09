<!-- source-blob: 9994a0d21f43 -->
# 참고 데이터

Surface Pro 9 한 대(Intel, SKU `Surface_Pro_9_2038`, i5-1235U, 16 GB, Surface UEFI 24.103.143)에서 윈도우로 읽은 장치 목록과 버전 요약이다. [../hardware.md](../hardware.ko.md)의 바탕이 되는 원자료다: 리눅스 드라이버와 맞춰 볼 하드웨어 ID, 그리고 조사 문서가 가리키는 드라이버·펌웨어 버전.
`audio/`와 `camera/` 아래 파일은 조사 문서가 인용하는 측정 표이고, 일부는 리눅스에서 잰 것이다.

파일은 도구 출력이며 도구가 출력한 그대로 두었다(PowerShell이 쓴 곳은 바이트 순서 표시가 붙은 UTF-8).
모델이 아닌 개별 기기나 그 주변을 기술하는 항목은 지웠다: 수집 시각, 링크 상태, Secure Boot와 BitLocker 상태, 연결된 저장 장치, 페어링된 디스플레이와 그 오디오 엔드포인트. 윈도우가 시스템 언어로 출력한 장치 이름은 윈도우가 같은 장치에 쓰는 영어 이름으로 바꾸었다.
Type Cover 파일에서 인스턴스 경로의 기기별 부분은 꺾쇠 괄호 안의 제품 ID로 바꾸었고(`4&<09AF>&0&0001`), Slim Pen 2 주소와 커버의 인스턴스 접미사는 도구가 가린다(`<addr>`, `<cover>`).

| 파일 | 내용 | 만든 도구 |
|---|---|---|
| [system.txt](system.txt) | 제조사, 모델, SKU, 메모리 크기, UEFI 버전과 날짜, 윈도우 빌드 | [`tools/windows/collect-hwinfo.ps1`](../../tools/windows/collect-hwinfo.ps1) |
| [cpu.txt](cpu.txt) | 프로세서 이름, 코어·스레드 수, 캐시 크기 | `collect-hwinfo.ps1` |
| [memory.txt](memory.txt) | SMBIOS가 보고하는 메모리 모듈: 부품 번호, 크기, 속도 | `collect-hwinfo.ps1` |
| [display.txt](display.txt) | 그래픽 어댑터, 드라이버 버전, 패널 해상도와 주사율 | `collect-hwinfo.ps1` |
| [monitor.txt](monitor.txt) | EDID에서 읽은 내장 패널 제조사와 제품 코드(시리얼 없음) | `collect-hwinfo.ps1` |
| [network.txt](network.txt) | Wi-Fi 어댑터와 드라이버 버전 | `collect-hwinfo.ps1` |
| [pnp-devices.csv](pnp-devices.csv) | 존재하는 모든 PnP 장치: 클래스, 이름, 서비스, 드라이버 버전, INF, 하드웨어 ID와 호환 ID | `collect-hwinfo.ps1` |
| [platform-devices.txt](platform-devices.txt) | 플랫폼의 ACPI, HID, PCI 장치와 클래스, 서비스, 첫 하드웨어 ID | `collect-hwinfo.ps1` |
| [acpi-devices.txt](acpi-devices.txt) | `_HID`별 ACPI 장치와 Surface 서브시스템 ID, 인스턴스 수 | `collect-hwinfo.ps1` |
| [pci-devices.txt](pci-devices.txt) | 벤더, 장치, 서브시스템, 리비전이 붙은 PCI 장치 | `collect-hwinfo.ps1` |
| [usb-devices.txt](usb-devices.txt) | 내장 USB 장치(블루투스 컨트롤러) | `collect-hwinfo.ps1` |
| [firmware-components.txt](firmware-components.txt) | Windows Update가 관리하는 펌웨어 구성 요소와 버전, 리소스 ID | `collect-hwinfo.ps1` |
| [driver-packages.txt](driver-packages.txt) | 장치별 서드파티 드라이버 패키지: INF, 버전, 드라이버 저장소 폴더, 파일 이름과 크기. 패키지 자체는 이 저장소에 없다 | [`tools/windows/driver-map.ps1`](../../tools/windows/driver-map.ps1) |
| [typecover/devices.txt](typecover/devices.txt) | Type Cover(KIP) PnP 장치: 클래스, 서비스, 필터, INF와 버전 | [`tools/windows/typecover-probe.ps1`](../../tools/windows/typecover-probe.ps1) |
| [typecover/layout.txt](typecover/layout.txt) | Type Cover의 모든 컬렉션의 HID 능력: 링크 컬렉션, usage, 범위, 각 필드의 비트 위치 | `typecover-probe.ps1` |
| [typecover/features.txt](typecover/features.txt) | Type Cover의 모든 피처 리포트에 대한 GET 결과를 usage별로 해석한 것 | `typecover-probe.ps1` |
| [typecover/ptp-registry.txt](typecover/ptp-registry.txt) | Precision Touchpad 레지스트리 값: 시스템 기본값과 한 사용자의 설정 | `typecover-probe.ps1` |
| [audio/windows-volume-curve.txt](audio/windows-volume-curve.txt) | 윈도우 스피커 엔드포인트의 볼륨 눈금: 슬라이더 퍼센트마다의 dB | [`tools/windows/volume-curve.ps1`](../../tools/windows/volume-curve.ps1) |
| [audio/windows-volume-acoustic.tsv](audio/windows-volume-acoustic.tsv) | 윈도우 슬라이더 위치마다 내장 마이크로 녹음한 톤의 크기(톤 기본파의 최대 크기 기준 dB) | [`tools/windows/volume-acoustic.py`](../../tools/windows/volume-acoustic.py) |
| [audio/linux-volume-digital.tsv](audio/linux-volume-digital.tsv), [audio/linux-volume-acoustic.tsv](audio/linux-volume-acoustic.tsv) | 리눅스에서 스피커 필터의 볼륨 단계로 같은 것: 디지털(null 싱크 모니터)과 음향(내장 마이크) | [`tools/linux/volume-curve.py`](../../tools/linux/volume-curve.py) |
| [camera/windows-trace-rear.tsv](camera/windows-trace-rear.tsv), [camera/windows-trace-front.tsv](camera/windows-trace-front.tsv) | 실내 장면 하나를 스트리밍하는 동안 시간에 따른 윈도우 카메라 컨트롤과 프레임 메타데이터. 후면 카메라는 렌즈 범위 양 끝에서 시작한 연속 자동 초점도. 캡처 메타데이터 항목은 `meta_*` 열이며, 뜻을 모르는 것은 GUID의 첫 부분을 이름으로 쓴다 | [`tools/windows/camera-trace.ps1`](../../tools/windows/camera-trace.ps1) |
| [firmware-hashes.tsv](firmware-hashes.tsv) | 이 기기에서 읽었지만 이 저장소가 공개하지 않는 펌웨어 데이터(ACPI 테이블, 실행 중인 VBT, EDID)의 sha256과 크기. 자기 덤프와 비교하는 데 쓴다. [`tools/linux/post-install-check.sh`](../../tools/linux/post-install-check.sh)가 읽는다 | [`tools/windows/dump-acpi.ps1`](../../tools/windows/dump-acpi.ps1)의 출력, 리눅스 debugfs `i915_vbt`(자기 길이로 자름), EDID에 대한 `sha256sum` |

자기 기기에서 같은 파일을 만들려면 윈도우에서 도구를 실행한다. 도구는 `hw/windows/`(추적하지 않음)에 쓰고, 개별 기기에 고유한 것은 모두 `private/` 아래에 둔다. ACPI 테이블 자체는 <https://github.com/linux-surface/acpidumps>(디렉터리 `surface_pro_9_intel`)를 본다.
