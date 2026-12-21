<!-- source-blob: a5f22b89aff0 -->
# dkms/patches/

`dkms/gen.sh`가 모듈 소스 사본에 쓰는 패치다. `ALT_PATCHES`는 나열된 순서대로 문맥이 정확히 일치하는지
확인한다. 별도 사본에서 업스트림 변경을 역순으로 검증할 때도 같은 방식으로 확인한다. 나머지 조정은 커널
패치를 적용한 뒤에 한다.

| 패치 | 모듈 | 이유 |
|---|---|---|
| `ipu-bridge-genksyms.patch` | ipu-bridge | 기본 `include/media/ipu-bridge.h`의 MODVERSIONS CRC를 유지해 기본 IPU 드라이버가 DKMS 모듈 위에 올라가게 한다. 함께 넣는 헤더가 대상의 것과 다를 때만 적용한다 |
| `0012-registry-sp9-dptf.patch` | surface_aggregator_registry | linux-surface 7.3.5, 7.3.6, 7.3.9-1용 커널 패치 0012. 이 릴리스들에서 Surface Pro 9, 10, 11(Intel)은 자기 그룹 `ssam_node_group_sp9_dptf`를 갖는다(Surface Pro 12는 RTC 노드 없이 예전 그룹을 유지한다). 0012가 적용되지 않는 곳에서만 쓴다(`ALT_PATCHES`) |
| `ucsi-surface-hid-generic.patch` | ucsi_surface_hid | UCSI 장치를 generic HID 그룹에서 맞춰 HID core 패치 0007이 필요 없게 하고, 같은 ID의 UCSI가 아닌 장치는 일반 HID로 돌아가게 한다 |
| `0004-ipu-bridge-two-lane-rear.patch` | ipu-bridge | 문맥에 새 OV13858 2-lane 항목을 넣은 패치 0004. 그 항목과 OV5693 클록 변경을 보존한다 |
| `0004-ipu-bridge-mainline.patch` | ipu-bridge | Linux 원본 [커밋 8e3def7bf410](https://github.com/torvalds/linux/commit/8e3def7bf4102c5b32b597b2f6ea1419174fc480). Linux 7.4에서 OVTI5693 항목은 OVTI5675 다음에 있다. linux-surface용 백포트 두 개에서는 INT33F0 다음에 있다 |
| `0011-ipu-bridge-vcm-debug.patch` | ipu-bridge | SSDB VCM 유형 `0x11`을 `dw9800k`로 매핑하는 패치 0011. Linux 7.4에서 VCM을 조회할 때 나오는 ACPI 디버그 출력을 유지한다 |
| `0012-registry-sp9-renamed.patch` | surface_aggregator_registry | DPTF 노드를 유지하면서 `ssam_node_group_sp9_dptf`를 `ssam_node_group_sp9`로 다시 바꾼 뒤의 패치 0012 |
| `0024-resolve-list-locked.patch` | bluetooth | 후기 안정 커널용 패치 0024. `hci_dev_lock` 아래에서 복사된 키를 비교하고 잠금을 푼 뒤 오래된 항목을 지운다. 대상의 RCU 키 복사를 보존한다 |
