<!-- source-blob: 56df64203257 -->
# dkms/patches/

DKMS 빌드에만 있는 조정이다. `dkms/gen.sh`가 `kernel/patches/`의 패치 다음에 모듈의 파일 사본에 적용하며, 커널
트리에는 절대 적용하지 않는다.

| 패치 | 모듈 | 이유 |
|---|---|---|
| `ipu-bridge-genksyms.patch` | ipu-bridge | 기본 `include/media/ipu-bridge.h`의 MODVERSIONS CRC를 유지해 기본 IPU 드라이버가 DKMS 모듈 위에 올라가게 한다. 함께 넣는 헤더가 대상의 것과 다를 때만 적용한다 |
| `0012-registry-sp9-dptf.patch` | surface_aggregator_registry | 7.3.5부터의 linux-surface 릴리스를 위한 커널 패치 0012. 이 릴리스들에서 Surface Pro 9, 10, 11(Intel)은 자기 그룹 `ssam_node_group_sp9_dptf`를 갖는다(Surface Pro 12는 RTC 노드 없이 예전 그룹을 유지한다). 0012가 적용되지 않는 곳에서만 쓴다(`ALT_PATCHES`) |
| `ucsi-surface-hid-generic.patch` | ucsi_surface_hid | UCSI 장치를 generic HID 그룹에서 맞춰 HID core 패치 0007이 필요 없게 하고, 같은 ID의 UCSI가 아닌 장치는 일반 HID로 돌아가게 한다 |
