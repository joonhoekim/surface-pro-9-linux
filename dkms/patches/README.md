# dkms/patches/

`dkms/gen.sh` uses these patches on module source copies. It tries `ALT_PATCHES` in order with exact
context, including when it verifies upstream changes in reverse order on a separate copy. The other
adjustments run after the kernel patches.

| Patch | Module | Why |
|---|---|---|
| `ipu-bridge-genksyms.patch` | ipu-bridge | Keeps the MODVERSIONS CRCs of the stock `include/media/ipu-bridge.h`, so the stock IPU drivers load against the DKMS module. Applied only while the bundled header differs from the target's |
| `0012-registry-sp9-dptf.patch` | surface_aggregator_registry | Kernel patch 0012 for linux-surface 7.3.5, 7.3.6 and 7.3.9-1, where the Surface Pro 9, 10 and 11 (Intel) have their own group `ssam_node_group_sp9_dptf` (the Surface Pro 12 keeps the old group, without the RTC node). Used only where 0012 does not apply (`ALT_PATCHES`) |
| `ucsi-surface-hid-generic.patch` | ucsi_surface_hid | Matches the UCSI device in the generic HID group, so the HID core patch 0007 is not needed, and lets a non-UCSI device on the same ID fall back to plain HID |
| `0004-ipu-bridge-two-lane-rear.patch` | ipu-bridge | Patch 0004 with the newer OV13858 two-lane entry in its context; preserves that entry and the OV5693 clock change |
| `0004-ipu-bridge-mainline.patch` | ipu-bridge | Original Linux [commit 8e3def7bf410](https://github.com/torvalds/linux/commit/8e3def7bf4102c5b32b597b2f6ea1419174fc480). In Linux 7.4 the OVTI5693 entry follows OVTI5675. Both linux-surface backports place it after INT33F0 |
| `0011-ipu-bridge-vcm-debug.patch` | ipu-bridge | Patch 0011 maps SSDB VCM type `0x11` to `dw9800k` and keeps the ACPI debug output around the VCM lookup in Linux 7.4 |
| `0012-registry-sp9-renamed.patch` | surface_aggregator_registry | Patch 0012 after `ssam_node_group_sp9_dptf` is renamed back to `ssam_node_group_sp9`, with the DPTF nodes retained |
| `0024-resolve-list-locked.patch` | bluetooth | Patch 0024 for later stable kernels: compare the copied key under `hci_dev_lock`, then remove the stale entry after unlocking; preserve the target's RCU key copy |
