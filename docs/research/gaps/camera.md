# Cameras: Windows reference values and the differences in linux-surface

In short: the front camera needs the `0x4800` fix (this repository's patches 0001–0006) and the rear camera's autofocus
needs the DW9800 VCM mapping (patch 0011); with those, patches 0020–0022, 0025 and 0026 and the patched libcamera 0.8.0 both
cameras work in applications. The IR camera (VD55G0) works with ST's driver and patches 0027–0031, and the front sensor's binned mode
does not work.

The subjects are the IPU6 (`8086:465d`), the front OV5693 (`OVTI5693`, `MSHW0340`), the rear OV13858 (`OVTID858`, `MSHW0341`),
the IR VD55G0 (`SMO55F0`, `MSHW0342`) and three `INT3472` control-logic devices. The Windows side is the ACPI tables, PnP tree,
registry and Media Foundation queries on this device; the Linux side is linux-surface `patches/7.3/0013-cameras.patch` and its base, v7.3.4.

Notation: `LS:N` is a line number in linux-surface `patches/7.3/0013-cameras.patch`, and `L/path:N` is a file and line number in the
Linux v7.3.4 source tree (a bare file name such as `ipu-bridge.c:N` is a file in the same tree). ACPI objects are named by device path,
method and package index; unless a table is named they are in the DSDT. The ACPI tables are not in this repository: dump and decompile
them on your own device with [`tools/windows/dump-acpi.ps1`](../../../tools/windows/dump-acpi.ps1), or see
<https://github.com/linux-surface/acpidumps> (directory `surface_pro_9_intel`). `#N` is an issue or pull request of linux-surface/linux-surface, and `kernel#N` one of
linux-surface/kernel. A patch number such as "patch 0015" is one of this repository's patches in `kernel/patches`; linux-surface's
patches are named by file. Test IDs (`CAM-n`) refer to [test-plan.md](../../test-plan.md) and [test-results.md](../../test-results.md).

## Summary

- **The direct reason the front OV5693 does not work with linux-surface 7.3 alone is `MIPI_CTRL00` (0x4800).** The Linux `ov5693.c`
  never writes this register (linux-surface#2171 writes `0x2d`). At the default value (0x00) clock-lane gating is off and the IPU6
  CSI-2 receiver receives no packets. A user reported 2592x1944 at 28.6 fps on an SP9 with only bit 5 set (linux-surface/kernel#180,
  upstream media `next` 0e12587945f6), and **the linux-surface 7.3 patches, the base kernel here, do not contain this fix** (this repository's patches 0001–0006 add it).
- The Linux binned 1296x972 mode does not change the PLL and produces no frames on IPU6 when a flip is on (#2234; measured,
  difference 2). #2252 makes it work on an SP7+ with its own PLL, analog and window values.
- The VCM of the rear OV13858 is SSDB `vcmtype=0x11`, and the dw9719 driver's **DW9800K** configuration drives it (measured,
  patch 0011). The ipu-bridge VCM table ends at 9, so it drops the VCM with "Unknown VCM type 17". There is no autofocus.
- INT3472 GPIO type 0x08 (rear control logic) is a type upstream does not know, and linux-surface registers it on every device under the
  non-standard name `pwr1`.
- The IR VD55G0 has no driver in mainline or in linux-surface's patches, and the upstream `vd55g1` driver does not list it (4.1).
  ST's VD55G0 driver, as adapted for the Surface Pro 11 in linux-surface/kernel#164, runs it with patches 0027–0031; patch 0015 sets
  the 24 MHz MCLK its SSDB asks for.

Measurements on Linux 7.3.4 (libcamera 0.7.2 SoftISP) are in the "Verification on Linux" column of section 3 and in section 5. Values
without a stated patch range are from a kernel with patches 0001–0017. In short:

- The front camera delivers frames in the 2592x1944 mode (measured: 90/90 frames at 28.65 fps, the image is upright and in focus,
  `0x4800`=0x20 while streaming).
- The front 1296x972 binned mode fails (measured). The symptom is not `Transfer FIFO overflow` but `Frame sync error` on every frame, and
  only when at least one flip is enabled. Patch 0020 stops offering this mode (it does not fix it). libcamera requests of 1280x720 and
  below therefore go to the 2592x1944 mode too and deliver frames (measured: 1280x720 120/120).
- The rear camera delivers frames (measured: 1920x1080 30/30), the VCM binds as `dw9800k` and `focus_absolute` appears. The image is
  upright and the patched libcamera's autofocus focuses (observed; 6.3). When the camera is not in use the rear sensor and VCM are powered off
  (patch 0021, measured). Patch 0022 addresses boots in which the lens device did not appear (with that kernel it appeared in 1/1 boots).
- Three defects that showed in applications (purple lines, exposure that moved oddly, no rear focus) were not in the kernel but in
  libcamera's software ISP and in the gain ranges the sensor drivers advertise (section 6). With libcamera 0.8.0 and the patches of
  `userspace/libcamera` the lines are gone and the exposure settles (measured with `cam`, then observed in a camera application). The
  contrast autofocus is implemented and sweeps the lens (measured). The rear image stayed diffuse at every lens position
  (measured) while an opaque protective film covered the rear camera of the test unit; with the film removed it focuses (observed; 6.3).

## 1. Windows reference values

### 1.1 Topology

| Item | Front | Rear | IR |
|---|---|---|---|
| ACPI path | `\_SB.PC00.I2C3.CAMF` | `\_SB.PC00.I2C2.CAMR` | `\_SB.PC00.I2C2.CAM3` |
| HID / `_SUB` (returned by the method `GCSM`) | `OVTI5693` / `MSHW0340` | `OVTID858` / `MSHW0341` | `SMO55F0` / `MSHW0342` |
| `_DEP` control logic | `ICL1` (I2C3, `_UID 1`) | `ICL0` (I2C2, `_UID 0`) | `ICL2` (I2C2, `_UID 2`) |
| I2C controller (PnP parent) | `8086:51eb` (I2C3) | `8086:51ea` (I2C2) | `8086:51ea` (I2C2) |
| `_CRS` I2C (all 400 kHz, 0x61A80) | 0x36 sensor, 0x50 EEPROM | 0x10 sensor, 0x0C VCM, 0x50 EEPROM | 0x60 sensor |
| `_DSM 26257549…` I2C device table (bus<<24 \| addr<<8 \| kind) | `0x03003600`, `0x03005002` | `0x02001000`, `0x02000C01`, `0x02005002` | `0x02006000` |
| `_PLD` | FRONT, Rotation 0 | BACK, Rotation 0 | FRONT, Rotation 0 |
| Windows driver | `ov5693.sys` | `ov13858.sys` | `vd55g0.sys` |

The low byte of the I2C device table reads as 0 = sensor, 1 = VCM, 2 = EEPROM (consistent across the three sensors). The front camera has
no VCM (fixed focus). The IPU6 is `PCI(0500)` `\_SB.PC00.IPU0` with service `iaisp64`, and the AVStream camera `INT3480` enumerates as
`IPUA` under GFX0 (defined in the SSDT with OEM table ID `IPUSSDT`; PnP query).

### 1.2 SSDB (sensor `SSDB`, 108 bytes) decoded

Decoded exactly as `struct ipu_sensor_ssdb` (ipu-bridge). The buffers are the `SSDB` objects of `CAMF` (front), `CAMR` (rear) and `CAM3` (IR).

| Field (offset in the buffer) | Front OV5693 | Rear OV13858 | IR VD55G0 |
|---|---|---|---|
| sku (0x01) | 0x20 | 0x20 | 0x20 |
| link (0x1C) = CSI-2 port | **2** | **1** | **3** |
| lanes (0x1D) | **2** | **4** | **1** |
| maxlanespeed (0x46) | 0 | 0 | 0 |
| romtype (0x4E) | 0x09 | 0x09 | 0x00 |
| vcmtype (0x4F) | 0 | **0x11** | 0 |
| platforminfo/subinfo (0x50/0x51) | 0x0F/0x01 | 0x0F/0x01 | 0x0F/0x01 |
| flash (0x52) | 2 | 2 | 2 |
| privacyled (0x53) | 1 | 1 | 1 |
| degree (0x54) | **0** | **0** | 0 |
| mipilinkdefined (0x55) | 1 | 1 | 1 |
| mclkspeed (0x56) | **19 200 000** | **19 200 000** | **24 000 000** |
| controllogicid (0x5A) | 1 | 0 | 2 |
| mclkport (0x5E) | 0 | 0 | 0 |

### 1.3 INT3472 control logic (CLDB + GPIO `_DSM 79234640…`)

All three have CLDB `control_logic_type=1` (discrete, not a PMIC) and `sensor_card_sku=0x20`. There is no TPS68470.
There is no clock GPIO (type 0x0c); the sensor MCLK is switched on through `\_SB.ICLK.CLKC/CLKF` (PCH IMGCLKOUT),
called by `_DSM 82c0d13a…`. A GPIO `_DSM` value is `bit24-31 = sensor-on value, bit8-15 = pin, bit0-7 = type`. Every pin matches the
`_CRS` pin number and every on value is 1.

| Control logic | CLDB (id, clock_source) | `_CRS` pin (GPI0) → `_DSM` value | Type as read by upstream v7.3.4 |
|---|---|---|---|
| ICL1 → front | id 1, IMGCLK **3** | 0xB0 → `0x0100B00B`, 0x4C → `0x01004C00`, 0xA0 → `0x0100A00D` | 0x0B power enable (`avdd`), 0x00 reset, 0x0D privacy LED |
| ICL0 → rear | id 0, IMGCLK **2** | 0x4A → `0x01004A0B`, 0x43 → `0x01004300`, 0x49 → `0x0100490D`, 0x44 → `0x01004408` | avdd, reset, privacy LED, **0x08 = not defined upstream** |
| ICL2 → IR | id 2, IMGCLK **1** | 0xAF → `0x0100AF0B`, 0x10 → `0x01001010`, 0x47 → `0x01004700`, 0x46 → `0x0100460D` | avdd, **0x10 = DOVDD** (upstream's reading), reset, privacy LED |


### 1.4 Driver packages

The Windows drivers are `ov5693.inf`, `ov13858.inf`, `vd55g0.inf` and `iactrllogic64.inf` (`ACPI\INT3472`, `ACPI\INT346F`), all version
63.22000.10.17589 (PnP query). Lane count, port and MCLK come from ACPI (1.2). No registry overrides
(`MipiLanes/MipiPort/MipiDataFormat/MipiMBps` under `Services\camera`) are set on this device (registry query).

### 1.5 OV5693 `MIPI_CTRL00` (0x4800)

The Linux `ov5693.c` of v7.3.4 does not write `0x4800`. linux-surface#2171 writes `0x4800=0x2d`, and upstream `0e12587945f6` (this
repository's patch 0006) sets bit 5 (clock-lane gating) when the link has a non-continuous clock. On this device the register reads
0x20 while streaming with patches 0001–0006 (measured, difference 1).

### 1.6 Rear VCM

- SSDB VCM type **0x11** (1.2). Types 1–9 are the same as in the ipu-bridge table; ipu-bridge stops at 9.
- With type 0x11 mapped to the dw9719 driver's `dw9800k` configuration (patch 0011) the VCM binds at 0x0C, a written focus value reads
  back from its registers 0x03/0x04, and the image changes over DAC 400–800 (measured, difference 4).

## 2. State of linux-surface and upstream

| Subject | State | Source |
|---|---|---|
| IPU6 `8086:465d` | Upstream `intel-ipu6`, ADL-P path with `intel/ipu/ipu6ep_fw.bin` | L/drivers/media/pci/intel/ipu6/ipu6.c:537–540 |
| ipu-bridge sensor table | v7.3.4 has none of `OVTI5693`, `OVTID858`, `SMO55F0`. linux-surface adds `OVTI5693` (declared with 1 lane, 419.2 MHz) and `OVTID858` (540 MHz) | L/drivers/media/pci/intel/ipu-bridge.c:51–105, LS:965–967 |
| ipu-bridge rotation | A DMI quirk sets 180 degrees for both `OVTI5693` and `OVTID858` on the SP9. The loop checks every entry for the same model, so both apply | LS:1040–1052, LS:1134–1146, ipu-bridge.c:385–388 |
| ipu-bridge VCM table | 9 types (`ad5823`…`lc898212axb`); `vcmtype > 9` warns and is treated as 0 | ipu-bridge.c:208–218, 446–449 |
| ov5693 | The only ACPI ID is `INT33BE`; linux-surface adds `OVTI5693`. Fixed at 2 lanes, 419.2 MHz, 19.2 MHz; `0x4800` not written; the binned mode uses the same PLL. The 7.3 patch changes only the gain range | ov5693.c:121–122,1239–1258,1397–1400; LS:952, LS:1079– |
| ov13858 | Upstream has no regulator, reset or clock control. linux-surface adds `avdd`+`pwr1` regulators, `reset`, `xvclk` and runtime PM (with many debugging `dev_info` calls). No H/V flip controls | LS:697–943 |
| int3472 discrete | Handles types 0x00, 0x01, 0x02, 0x0b, 0x0c, 0x0d, 0x10, 0x12, 0x13; the rest get an "unknown" warning and are ignored. Without a GPIO clock it registers the `_DSM 82c0d13a` clock, with the arguments fixed at `{clock_source, enable, 1}` and the frequency taken from the sensor SSDB mclk | discrete.c:235–276,364–433,458–459; clk_and_regulator.c:22–46,82–101 |
| int3472 0x08 | linux-surface registers 0x08 as the regulator `pwr1` on every device | LS:979–1000 |
| dw9719 | Supports the `dw9800k` model (fixed configuration, no ID register) | L/drivers/media/i2c/dw9719.c:71–73,136–147,446 |
| vd55g1 | Models 0x53354731/0x53354733 only, no ACPI matching, supplies `vcore/vddio/vana`, xclk 6–27 MHz | L/drivers/media/i2c/vd55g1.c:131–165,488–492 |
| VD55G0 | No driver in mainline or in linux-surface's patches. STMicroelectronics' VD55G0 driver (GPL-2.0), adapted for the Surface Pro 11 with an ipu-bridge `SMO55F0` entry, is in linux-surface/kernel#164 (open). ST's datasheet DS13170 and user manual UM2829 are public on st.com (not read for this work) | `gh pr view 164 -R linux-surface/kernel` |
| Wiki | SP9 front not working, rear working, IR not working | linux-surface wiki, `Camera-Support.md` |
| Front camera fix | linux-surface/kernel#180 (v7.2, bit 5 only, open), linux-surface#2171 (0x2d, closed), upstream media `next` 0e12587945f6. Nothing in the 7.3 patch directory writes 0x4800 | `gh pr view`; `grep 4800 patches/7.3/*` gives 0 results |
| Binned mode | linux-surface#2252 (SP7+, port of the Windows table, open), #2234 | `gh pr view 2252` |

## 3. Differences

In the last column, the text before "Measured" is the check and the text after it is the result on this device.

| # | What is wrong or missing | Evidence | Effect | How to close it | Confidence | Verification on Linux |
|---|---|---|---|---|---|---|
| 1 | **ov5693 does not write `MIPI_CTRL00` (0x4800)** | ov5693.c has no 0x4800 (1.5). linux-surface#2171 writes `0x2d`; an SP9 user confirmed streaming with bit 5 (kernel#180) | 0 frames from the front camera, `stream stop time out`. The reason the wiki lists the front camera as not working | `cci_update_bits(0x4800, BIT(5), BIT(5))` before stream-on. Port kernel#180 or upstream 0e12587945f6 to the 7.3 patches | Confirmed (code, upstream fix, measured on this device with the fix) | `cam -c '\_SB_.PC00.I2C3.CAMF' -C10` with and without the patch; while streaming, `i2ctransfer -y <bus> w2@0x36 0x48 0x00 r1`. Measured (kernel with patches 0001–0006): 2592x1944 mode, 90/90 frames, 0 missing sequence numbers, `0x4800`=0x20 while streaming. The failure on a kernel without the patches was not tested (CAM-2). With patch 0020, 1280x720 and 640x480 requests also go to this mode and deliver 120/120 (28.6 fps) and 30/30 frames |
| 2 | **The binned 1296x972 mode gives no frames** | Linux keeps the full-resolution PLL value (0x30b3=0x83) and analog values in the binned mode; #2252 changes them for the SP7+ | No frames in the binned mode (#2234 reports empty buffers with FIFO overflow; this device shows `Frame sync error`). Using full resolution only gives high noise and the AGC goes to maximum (#2252) | Per-mode PLL and analog tables: port the ov5693 commit of #2252. The patch is on hold (4.2) | Failure measured; cause unverified | Capture with `cam` in the binned mode (section 5 item 6) and look for `csi2-* error` lines (`Frame sync error`, `Transfer FIFO overflow`) in the kernel log. Measured: in the sensor's 1296x972 mode, 120/120 libcamera buffers are errors (bytesused 0) and 20/20 buffers of a direct `v4l2-ctl` capture carry the error flag. The log shows `csi2-2 error: Frame sync error`. The buffer sequence number advances by 2 and the frame interval is 34.88 ms (the sensor reports an interval of 1/60); `0x30b3` stays at the full-resolution value 0x83 (CAM-3). In the same mode, with both flips off 20/20 frames arrive at 57 fps, and with either one on every frame is a `Frame sync error` (measured). Because of the 180 rotation libcamera enables both flips. The cause is unverified, so patch 0020 does not fix this mode; it stops offering it on `clock-noncontinuous` links |
| 3 | The HID `OVTI5693` is not in upstream ov5693 or ipu-bridge | ov5693.c:1397–1400, ipu-bridge.c:51–105 | With an upstream-only kernel the front camera does not bind at all. Solved in the linux-surface kernel | Submit the two lines upstream (a plan is mentioned in the text of #2171) | Confirmed | `ls /sys/bus/i2c/devices/ \| grep OVTI5693`, `dmesg \| grep ov5693`. Measured: `Found supported sensor OVTI5693:00`, `ov5693 3-0036` linked to `Intel IPU6 CSI2 2` |
| 4 | **Rear VCM type 0x11 (DW9800) is unknown** | SSDB vcmtype 0x11 (1.2). The ipu-bridge table has 9 types | `Unknown VCM type 17`, no `lens-focus`, no autofocus | Extend `ipu_vcm_types` up to type 0x11=`"dw9800k"` (empty entries in between) and treat an empty name as no VCM. The dw9719 driver binds by the `dw9800k` i2c id | That the `dw9800k` configuration drives the VCM is measured (binding, register readback, image change); the exact part is not identified | `dmesg \| grep -i vcm`; with the sensor powered, `i2ctransfer -y <bus> w1@0x0c 0x00 r1`; `v4l2-ctl -d /dev/v4l-subdevN -L` (focus_absolute). Measured (patch 0011): no "Unknown VCM type" line, `Instantiated dw9800k VCM`, `focus_absolute` 0–1023. The written value reads back from VCM registers 0x03/0x04. The image changes only in the DAC range 400–800 (low-frequency RMS difference 8.1 % between 0 and 1023, 0.43 % when repeating the same value). libcamera 0.7.2 has no focus control; the patched libcamera adds a contrast autofocus, and with it the rear image is sharp and autofocus focuses (observed, CAM-4; section 6.3). With patch 0021 the VCM powers up on the first `focus_absolute` write: writing 900 gives register contents `03 84`. Without patch 0022, in one of two boots the lens device did not appear, with `Error -13 runtime-resuming sensor, cannot instantiate VCM` (measured). With patch 0022 it appeared in the one boot observed (1/1). Whether the race is gone needs more boots |
| 5 | **Handling of INT3472 type 0x08** | ICL0 0x44 → `0x01004408` (1.3). Upstream ignores it; linux-surface maps it globally to `pwr1` | Upstream: the rear sensor's second rail is not switched on, giving -121 (inferred). linux-surface: the name is non-standard, so it is used only by the OV13858 patch, and it conflicts with the SP7+ OV8865, which uses the same type (wiki) | In `int3472_gpio_map`, restrict to `hids={"OVTID858"}`, `type_from=0x08`, `type_to` of the `POWER_ENABLE` kind, `con_id="dvdd"`. ov13858 requests the standard names `avdd/dovdd/dvdd` | Existence of 0x08 confirmed; the kind of physical rail is inferred | Consumers of `INT3472:00-*` in `/sys/kernel/debug/regulator/regulator_summary`; whether reading the OV13858 ID fails with the 0x08 rail off. Measured: `GPIO type 0x08 … con_id=pwr1`; on `INT3472:00`, avdd, pwr1 and the 19.2 MHz clk have the rear sensor as consumer. The test with the 0x08 rail off was not done |
| 6 | ov13858 power control exists only as a linux-surface-specific patch | LS:697–943 (non-standard `pwr1`, many diagnostic `dev_info` calls, unconditional power-on at probe) | Not upstreamable as is. Log noise | Clean up to standard names (`avdd`, `dovdd`, `dvdd`), a `reset` GPIO and `devm_v4l2_sensor_clk_get`, and submit upstream | Confirmed | Amount of `dmesg \| grep ov13858` output. Measured: 7 lines of `ctrl(id:…) is not handled` each time the camera is opened and 4 `dev_info` lines per power transition; several hundred lines per boot |
| 7 | The rotation does not come from firmware | SSDB degree 0, `_PLD` Rotation 0 (all three sensors). linux-surface sets 180 for front and rear by DMI | The value is right according to user confirmation (LS:1119–1125). But ov13858 has no H/V flip controls, so 180 is passed on only as a property and the actual rotation is left to user space. Where Windows gets the rotation from was not found | Adding `V4L2_CID_HFLIP/VFLIP` to ov13858 lets libcamera flip in the sensor (#177 is closed) | Rotation value confirmed externally; absence of flip confirmed | `v4l2-ctl -d /dev/v4l-subdevN -C camera_sensor_rotation` and the actual image orientation. Measured: `camera_sensor_rotation`=180 on both sensors. The front image is upright (hflip=vflip=1). For the rear, libcamera offers only rot180 (a `rot0` request is adjusted) and the image is upright (observed, CAM-1). Both cameras' PipeWire nodes carry `api.libcamera.rotation: 180` |
| 8 | **No VD55G0 driver in mainline or linux-surface's patches** | vd55g1 matches only the model IDs 0x53354731/33 and has no ACPI matching. No ipu-bridge entry for `SMO55F0` | Without this repository's patches: no IR camera, nothing of the Windows Hello kind | Patches 0027–0029 (4.1): ST's VD55G0 driver as adapted in linux-surface/kernel#164, with the supplies as the INT3472 registers them (`avdd`, `dovdd`) and the reset GPIO on the ACPI path; an ipu-bridge `SMO55F0` entry (1 lane, link 3 from the SSDB); the 24 MHz MCLK (patch 0015); the illuminator on sensor GPIO 1 and 10-bit output only | Measured on the device | Before: 0x60 did not respond (`Remote I/O error`) with no driver to power the sensor. Measured with 0027 and 0028 in a booted kernel: model ID 0x4730, revision 0x1111 (cut 1) at probe; `vd55g0 2-0060` → `Intel IPU6 CSI2 3` in the media graph; front and rear still 10/10 frames each. 8-bit output (Y8, SGRBG8) arrives truncated in about 90 % of the frames (`Transfer FIFO overflow`, ISYS error `STR2MMIO`) at every frame size and rate tried; 10-bit output 0 errors in 209 frames. The illuminator lights from sensor GPIO 1 as a strobe and stops once the exposure exceeds about 65 % of the frame. With 0029 loaded as a module: libcamera 90 10-bit frames, 0 CSI-2 errors, and a dark room visible under the illuminator (observed, CAM-8) |
| 9 | The frequency argument of the int3472 DSM clock is fixed at 1 | clk_and_regulator.c:37–39. `\_SB.ICLK.CLKF` changes only IMGCLKOUT bit 0. The IR SSDB mclk is 24 MHz | The IR sensor is given 19.2 MHz while the clk rate is reported as 24 MHz. Front and rear (19.2 MHz) are unaffected | Argument 0 when `mclkspeed == 24000000`, otherwise 1. **Patch 0015** | Meaning of the bit confirmed: coreboot ADL `camera_clock_ctl.asl` (0 = 24 MHz, 1 = 19.2 MHz) | Compare `clk_summary` with the behaviour of the sensor PLL. Measured: `INT3472:01-clk` shows a rate of 24000000. With patches 0027–0029 the IR sensor uses it, answers and streams (difference 8); the actual output frequency is not measured |
| 10 | The EEPROM (0x50, romtype 9) is not used | 0x50 is in `_CRS` and the I2C device table; Windows is taken to identify the module and take LSC/AF calibration from the NVM (inferred) | Operation without per-module calibration. libcamera has no IPU6 tuning for OV13858/OV5693 and uses `uncalibrated.yaml` | Expose it read-only through at24 and decode the calibration, or write libcamera tuning yaml files. The `.aiqb` files are for the Intel HAL only | Confirmed (existence); contents unverified | Read 0x50 with `i2ctransfer` (never write). Measured: the rear 0x50 responds while the sensor is powered (only 1 byte was read). libcamera uses `uncalibrated.yaml`. The comparison with Windows photos is unverified (CAM-6) |
| 11 | Three privacy LEDs | ICL0 0x49, ICL1 0xA0, ICL2 0x46 (1.3) | Linux attaches each to its sensor as a `privacy` LED. Whether the IR one lights while the IR camera streams is unverified | Nothing to do: the mapping is right | Front and rear confirmed (observed) | Watch the LED while each camera streams; `/sys/class/leds/`. Measured (GPIO only): `OVTI5693_00::privacy_led`=1 and gpio-160 high while the front camera streams, `OVTID858_00::privacy_led`=1 and gpio-73 high while the rear camera streams, 0 after stopping. The IR LED (gpio-70) does not change. Streaming a camera lights the LED on that camera's side, front and rear (observed, CAM-5) |
| 12 | IPU0 `_DSM 9a9e6ab4…`/`7192a970…` (CSLU/CSSP) are not used | The IPU SSDT (OEM table ID `IPUSSDT`), device `IPU0`; 0 grep hits in Linux | Effect unknown (the values are NVS variables and cannot be read from a table dump) | If needed, just record the `acpi_evaluate_dsm` results on Linux | Unverified | Read the return values with `acpiexec` or a debugging module |

To restate why the front camera does not work: power, clock, reset, I2C address, lane count and MCLK agree with the ACPI description
(ICL1 provides avdd, reset and privacy; the DSM clock gives 19.2 MHz on IMGCLK 3; 2 lanes). What is missing is the configuration of the
sensor's MIPI block (0x4800); the binned mode fails separately (difference 2).

## 4. Patches

The patches are in [`kernel/patches`](../../../kernel/patches).

| Difference | Result |
|---|---|
| 1 (0x4800) | `kernel/patches/0001`–`0006` (backport from upstream v7.4) |
| 4 (VCM) | Patch 0011 |
| 9 (DSM clock frequency) | Patch 0015: the third `_DSM` argument is 0 when the SSDB mclk is 24 MHz. For 19.2 MHz sensors (front and rear) it stays 1 |
| 8 (VD55G0) | Patches 0027–0031 (4.1) |
| 2 (binned mode) | No patch fixes it (4.2). Patch 0020: the mode is not offered on `clock-noncontinuous` links |
| Sensor gain ranges (6.2) | 0025 (ov5693: 16–992), 0026 (ov13858: 0x80–0x7c0) |

### 4.1 VD55G0: ST's driver, not vd55g1

The upstream `vd55g1` (L/drivers/media/i2c/vd55g1.c) matches the model IDs 0x53354731/0x53354733 only and has no ACPI matching, and
adding a model ID to it is not enough. STMicroelectronics' own VD55G0 driver, as adapted for the Surface Pro 11 in
linux-surface/kernel#164 (not merged), is the base instead:

- **0027** adds the ipu-bridge entry for `SMO55F0` (CSI-2 port 3, one lane, from the SSDB). It goes in only together with 0028: without
  the driver the IPU6 notifier waits for the IR sensor, and the front and rear camera nodes may not appear.
- **0028** is the driver with the Surface Pro 9 changes: the second rail is requested as `dovdd`, the name under which the INT3472
  registers it, and the reset GPIO is requested on the ACPI path too (without it the sensor did not answer, −121).
- **0029** is for the Surface Pro 9: only the 10-bit codes are offered and Y10 is the default (8-bit frames arrive truncated,
  difference 8); the illuminator is sensor GPIO 1 driven as a strobe, on by default on the Surface Pro 9 (DMI), with the exposure range
  held to 60 % of the frame while the strobe is on; the exposure starts manual at 1000 lines with analogue gain 16, because the
  sensor's own auto exposure runs the exposure up to the frame length and the illuminator goes off. The `led_gpio` module parameter
  picks another sensor GPIO.
- **0030** fixes the truncation on the IPU6 side: packed and 8-bit formats went through the input system's MIPI pin with
  long packet headers discarded, which truncated most frames on both camera ports; through the SoC raw pin with the normal store
  mode they arrive intact. **0031** then offers the 8-bit formats again (default Y10).

Face sign-in (howdy, without PAM) was tried on top of it and is not provided
([hardware-status.md](../../hardware-status.md), IR section).

### 4.2 Why the OV5693 binned mode has no fix

- PLL and analog values alone do not bring the mode to life. #2252, verified on a real SP7+, additionally needed whole-array binning with
  an ISP window offset (0x3800–0x3815), a Bayer phase chosen by the parity of the offset, the vertical flip bit when binning, and a
  30 fps limit.
- ov5693 computes VTS and fps from `OV5693_PIXEL_RATE` (a value derived from the link frequency). Whether `PIXEL_RATE` and the link
  frequency have to change in the binned mode is not settled.
- #2252 streamed on the SP7+ while reporting a link frequency of 419.2 MHz. Whether the link frequency value decides success or failure
  has not been confirmed.

What remains to be tried: port the ov5693 commit of #2252 on top of patch 0006 (leaving out the 0x4800 hunk, which overlaps with it)
(section 5 item 6).

## 5. Checks on Linux and their results

1. `dmesg | grep -iE 'int3472|ipu-bridge|ipu6|ov5693|ov13858|vcm'`: the three INT3472 probes, a "GPIO type 0x08 unknown" or `pwr1` line,
   "Unknown VCM type 17", IPU6 firmware authentication (`CSE authenticate_run done`; the kernel does not print the firmware file name
   when loading succeeds), binding of `OVTI5693` and `OVTID858`.
   Measured: three INT3472 probes, `GPIO type 0x08 … con_id=pwr1`, no "Unknown VCM type", `Instantiated dw9800k VCM`,
   `Connected 2 cameras`, the firmware authentication line is present.
2. `/sys/kernel/debug/gpio`, `/sys/kernel/debug/regulator/regulator_summary`, `/sys/kernel/debug/clk/clk_summary`:
   which sensor `INT3472:0x-avdd` and `-clk` are attached to, and the clk rate 19.2 MHz/24 MHz.
   Measured: `INT3472:00` = rear (avdd, pwr1, clk 19.2 MHz), `INT3472:02` = front (avdd, clk 19.2 MHz), `INT3472:01` = IR (avdd, dovdd,
   clk 24 MHz, no consumer).
3. `media-ctl -p`: the links OV5693→CSI2 port 2 (2 lanes) and OV13858→port 1 (4 lanes).
   Measured: `ov13858 2-0010` → `Intel IPU6 CSI2 1`, `ov5693 3-0036` → `Intel IPU6 CSI2 2`, both ENABLED and IMMUTABLE. This output does
   not show the lane count.
4. `cam -l`, `cam -c '\_SB_.PC00.I2C2.CAMR' -C30` (rear baseline), `cam -c '\_SB_.PC00.I2C3.CAMF' -C30` (front; expected to fail on
   unmodified 7.3).
   Measured: 2 cameras. Rear 1920x1080 30/30, 1280x720 120/120, 3840x2160 10/10, 0 buffer errors. For the front see difference 1.
5. If the front camera fails: read 0x4800 with `i2ctransfer` while streaming and check whether frames arrive after setting bit 5; then
   retest with a module carrying the 0x4800 patch.
   Measured: 0x20 (bit 5) while streaming. The kernel is patched, so the front camera did not fail.
6. Binned mode: capture with `cam -c … -s width=1280,height=720` and confirm the sensor mode from the `Input 1296x972` line in the log
   (for a `width=1296,height=972` request libcamera 0.7.2 SoftISP picks the sensor's 2592x1944 mode). Presence of `csi2-* error` lines;
   retest after porting #2252.
   Measured: fail (difference 2). The retest after porting #2252 was not done. On a kernel with patch 0020 the driver does not offer this
   mode, so this request goes to the 2592x1944 mode. Testing the binned mode again needs an `ov5693` module without patch 0020.
7. Rotation: the `camera_sensor_rotation` value and the actual image orientation (front and rear).
   See difference 7.
8. VCM: presence of the `focus_absolute` control with and without the ipu-bridge patch, and the change in focus.
   See difference 4. The state without the patch was not tested.
9. Privacy LED: which LED lights while each camera streams.
   See difference 11.
10. IR: the model ID at 0x60 with `i2ctransfer`. It can be read only while the `INT3472:01` regulators are on.
    Measured without a driver: no response. With patches 0027 and 0028 the driver reads it at probe (difference 8).
11. The results are reflected as "works/fails" in this document and in the hardware status table
    ([hardware-status.md](../../hardware-status.md)).

### 5.1 Linux-side observations not covered by section 3

| Observation | Evidence | Open |
|---|---|---|
| Without patch 0021 the rear sensor and VCM stay powered when the camera is not in use | Measured: `i2c-OVTID858:00` was runtime active for 1006 of 1025 seconds of uptime, with avdd, pwr1 and the 19.2 MHz clock of `INT3472:00` on. The libcamera monitor of wireplumber keeps the lens subdevice open, `dw9719_open` takes a runtime PM reference, and ipu-bridge sets a PM link from the VCM to the sensor (code). The front camera has no VCM and is suspended when not in use. With patch 0021 (the VCM powers up on the first focus write, not on open): in the idle state with wireplumber holding the lens node open, both sensor and VCM are `suspended` (measured) | After one focus write both stay on until wireplumber closes the node. Image quality when focus is never written is unverified |
| CSI-2 errors are logged when a stream stops | Measured: for the front camera `csi2-2 error: Transfer FIFO overflow` and `Inter-frame long packet discarded` on every stream; for the rear, in 7 of 29 raw captures. The delivered frames have no errors and none are missing | Cause unverified |
| After power-up the VCM position and the control value differ | Measured (once): the VCM register read 512 with the control value at 0. The driver apparently does not write the current value after power-up (inferred) | Confirm that it reproduces |
| Auto exposure converges slowly (libcamera 0.7.2) | Measured: front mean 0.02 → 0.39 over 90 frames, rear 0.07 → 0.42 over 120 frames | Fixed with the patched libcamera (6.2) |

## 6. Defects in libcamera's software ISP, and the patches

A camera application (GNOME Snapshot, for one) gets its frames through PipeWire, WirePlumber's libcamera monitor and libcamera's simple
pipeline with the software ISP (SoftISP) and its GPU debayer. The measurements below were taken on that path. Raw frames were captured
straight from the IPU6 ISYS node with [`tools/linux/cam-raw.sh`](../../../tools/linux/cam-raw.sh) (libcamera is not involved); processed
frames with `cam`. The fixes are ten patches on libcamera 0.8.0 ([`userspace/libcamera/`](../../../userspace/libcamera/README.md)) and
the kernel patches 0025 and 0026. On NixOS the option `hardware.surface-pro-9.camera.libcamera` (on by default) rebuilds PipeWire and
WirePlumber against this libcamera ([`nix/libcamera.nix`](../../../nix/libcamera.nix), [nixos.md](../../nixos.md)).

Where the results stand: the patched libcamera was measured with `cam` and through PipeWire with a GStreamer pipeline, and after it
was installed through the NixOS option a person looked at both cameras in Snapshot: no purple lines, and the brightness regulates
normally (observed; [test-results.md](../../test-results.md) CAM-2, CAM-7). The response to a change of lighting was not measured.

### 6.1 Purple lines: the GPU debayer

| Measurement | Value |
|---|---|
| Magenta columns in a processed 1920x1080 frame (libcamera 0.7.2, GPU) | Rear 791 and 1271 (rows 311 and 791), front 731 and 1211 (row 731). Spacing 480. In those columns green is lower by 11–46/255 and red and blue are higher |
| The same frame through the CPU debayer (`LIBCAMERA_SOFTISP_MODE=cpu`) | No lines |
| Column and row means of the raw frames (front and rear, per Bayer position) | No column or row differs from its neighbours |
| libcamera 0.8.0 unpatched | Lines in the same columns |
| With patch 0002 (front and rear; 640x480, 1280x720, 1920x1080, 2560x1440) | No lines; no colour error in the two outermost rows either |

The cause is neither the sensor nor the IPU6 but the way the GPU debayer scales. It draws the whole input scaled to the output size and
reads the nearest texel; where the input position of an output pixel falls on a texel boundary, the centre pixel, its neighbours (their
distance is computed from `stride − 1` and `height − 1`, slightly too large) and the Bayer phase (`floor()`) refer to different pixels.
1920/2108 = 480/527, so such a column and row occur every 480 pixels: the period matches the measured positions. Only the vertical
lines stood out, presumably because there is a single horizontal one near the top (inferred). The same code had three more defects
(from the code, and measured): the scaled image is anchored in one corner, so an output of another aspect ratio is cropped on one side
only; it scales by skipping pixels, which gives staircases; and the statistics window is not the area the output shows but **the corner
of the input, of the size of the output** (6.2).

Patch 0002 debayers the centred area of the input that has the aspect ratio of the output pixel for pixel (texels are read at their
centres) and, when the output is smaller, scales in a second pass (bilinear down to 70 %, mipmaps below). The statistics come from the
same area. Debayer time at a 1280x720 output: 7.3 ms a frame for the front camera, 5.5 ms for the rear (measured; 0.7.2: 7.1–7.7 ms).

### 6.2 Exposure

| Measurement | Value |
|---|---|
| Raw mean against the front `analogue_gain` (in sixteenths) | Proportional from 16 (1x) to 992 (62x). From 993 it drops to the level of 512 (32x) and stays there up to 1023; 1024–2047 repeat lower gains; below 16 the sensor attenuates. The driver's range was 1–2047 |
| Rear `analogue_gain` (in 1/128) | Proportional from 0x80 (1x) to 0x7c0 (15.5x). 0x800 and 0x1000 equal 0x400, 0x1fff equals 0x7ff; 0x40 is brighter than 0x80. The driver's range was 0–0x1fff |
| Black level (10 bit) | Front 16, rear 64 |
| Control delay (written after the frame start; first frame that shows it; [`cam-ctrl-delay`](../../../tools/linux/cam-ctrl-delay.c)) | Exposure 2 and gain 2 for both sensors. libcamera's default assumption is exposure 2, gain 1 |
| First frame after start | The front camera delivers a black one (plain black level) about one time in three |
| Lighting | At 5 ms exposure the frame mean swings between 157 and 193 (flicker of 60 Hz mains) |
| libcamera 0.7.2, front, 640x480 | Settles at 33 ms × 10.4x with a mean output green of 220/255 (blown out). Same scene with the patches: 33 ms × 2.4x, mean 110–116 |
| libcamera 0.7.2, rear, dim scene | The gain climbs to 8191 and the mean swings between 86 and 116 |
| libcamera 0.8.0 unpatched, front, at start | The gain flips 64 → 1 → 32 → 128 → 16 → 64 → 8 → … for 40 frames |
| With the patches, front | Starting from the previous session's values: settled from the first result (frame 5), standard deviation 0.03–1.7 afterwards. Starting dark (exposure 300 lines, 1x): settled at frame 7. Starting bright (62x): settled at frames 19–23 |
| With the patches, rear | Settled at frame 7, standard deviation 0.1–0.6 afterwards |

Several causes overlapped:

- **The metering area was wrong** (GPU path of 0.7.2 and 0.8.0). The statistics window is the top-left corner of the input, of the size
  of the output: with a 640x480 output the exposure is set from the top-left 6 % of 2592x1944. When that corner is dark the image is
  blown out. Patch 0002.
- **Gain ranges the sensors do not follow.** Auto exposure believes the gain reaches 127.9x (front) and 64x (rear) and raises it there,
  where the image gets darker again or does not change. Kernel patches 0025 and 0026 make the ranges the real ones; the tuning files
  carry `minAnalogueGain` and `maxAnalogueGain` as well (patches 0004 and 0010), which takes effect on a kernel without them too.
- **The assumed delay.** With a gain delay of 1 the statistics are attributed to values one frame ahead. Patch 0003 (2 and 2).
- **Loop delay.** The result for statistics frame N went out one frame late, missed frame N+4 and was evaluated only at N+8, so the
  regulation fell apart into two loops taking turns. Patch 0005.
- **The brightness estimate of dark frames.** The gain was applied to the lower edge of each histogram bin, so the first bin always
  stayed 0: a frame that needed 17x got 1434x (measured). Patch 0005.
- **The black first frame** sent the exposure to its maximum. Patch 0005 ignores the statistics of the first frame and leaves the
  sensor values alone until the first result.
- **Flicker.** The exposure time had no relation to the mains period, so the brightness swung and bands moved through the image.
  Patch 0004: once the exposure reaches the flicker period (8.33 ms at 60 Hz) it stays at a multiple of it and the gain makes up the
  rest. The NixOS option `camera.mainsFrequency` selects 50 or 60. In scenes bright enough to need less than one period the flicker
  remains.
- libcamera 0.7.2 also had a smallest gain step of 1/100 of the range (1.28x for the front camera; from the code). 0.8.0 does not.

libcamera 0.8.0 prefers the CSI-2 packed formats on IPU6. On this device every packed buffer arrives with the error flag and no frame
comes out (measured: also when captured directly with `v4l2-ctl`, front and rear, with CSI-2 receiver errors in the kernel log).
Patch 0001 reverts that preference. Why packed capture fails was not investigated.

### 6.3 Rear focus

| Measurement | Value |
|---|---|
| Simple pipeline of libcamera 0.7.2 and 0.8.0 | Finds the lens (`focusLens`) and does not use it. There is no focus control (from the code) |
| `cam` with the patches | `Lens range 400 (far) to 800 (near, 10 dioptres)`; at start it steps from 400 to 800 in steps of 50 (9 positions, 4 frames each), and the metadata carry `AfState`, `LensPosition` and `FocusFoM`. Afterwards the VCM registers hold the last position written (440 = `01 b8`) |
| Device standing on a desk (the rear camera faces a nearby surface) | The contrast varies by less than a factor of 1.2 over the range, so the scan ends as "nothing to focus on" and the lens rests at the default position (1 dioptre = 440). A raw sweep (350–850, steps of 25, up and down) has no maximum either |
| Device held by hand towards a distant scene (a row of ceiling lights) | The contrast of the raw sweep is the same 0.00117 from 350 to 550 and falls above that, to 0.00048 at 850. Even in the sharpest frame a light is a diffuse blob about a tenth of the image width across, with a halo (Tenengrad 0.0037; the front camera looking at the same room gives 0.029–0.070) |
| An object held about 30 cm in front of the camera | The contrast is flat over the whole range, 0.00054–0.00059. The object is a blob without contours |
| Autofocus on those two scenes (three runs each) | "Nothing to focus on" in 4 of 6 runs; in the 2 runs in which the scene moved it chose an end position |
| Reference frame taken on Windows (unattended) | Diffuse in the same way. What the camera was facing is not known |

Implementation (patches 0007–0009): the SoftISP statistics gain a focus measure, the green contrast of the centre half of the image
(squared differences of neighbouring green pairs, divided by the squared brightness). The `Af` algorithm of the IPA scans from the far
end in coarse steps, stops once the contrast has fallen below 60 % of its maximum for two steps, scans the neighbourhood of the maximum
in fine steps and rests at the position a parabola through the samples gives. Continuous mode (the default) scans once at start and
again when the contrast differs from its reference by more than 35 % for four statistics frames in a row. Applications see `AfMode`
(manual, auto, continuous), `AfTrigger` and `LensPosition` (dioptres). PipeWire's libcamera plugin selects continuous mode when
`AfMode` exists (from the code).

**The rear image does not get sharp at any lens position (measured).** With the distant scene the contrast is highest at the low values
(350–550) and falls as the value rises; facing a nearby surface it rises slightly towards 800. That agrees with the direction of
`lensRange: [400, 800]`, low values being far. But at the best position a distant light is still a large blob. A blur of that size
would take a lens almost 1 mm away from its infinity position (estimated with a focal length of 3.5 mm at F2), more than the VCM
travels, and the blob has a diffuse rim instead of the edge of a defocus disc. So the blur is not a matter of the focus position.
The cause was an opaque protective film over the rear camera of the test unit (observed). **With the film removed the rear image is
sharp and autofocus focuses (observed, CAM-1 and CAM-4).** The dioptre scale of the lens range, which lens position goes with which
distance, is still to be measured with [`tools/linux/cam-af-check.sh`](../../../tools/linux/cam-af-check.sh). The focus range Windows Media Foundation reports, 450–700, lies inside the range used here.

Lens power: libcamera opens the lens node when it enumerates the cameras, and after one focus write the VCM and the rear sensor stay
powered until the node is closed (the consequence of patch 0021; measured: with the WirePlumber of 0.7.2 holding the node,
`i2c-OVTID858:00` stays `active` after a focus write). Autofocus writes the focus in every stream, so the sensor would stay on for the
whole session. Patch 0008 closes the lens node while the camera is not streaming. With a WirePlumber built against this libcamera no
process holds the lens node when idle, and the rear sensor is `suspended` again within 3 s of the end of a stream (measured).

### 6.4 Other measurements

| Observation | Evidence | Open |
|---|---|---|
| The CSI-2 packed output of the IPU6 ISYS does not work on this device | Measured: `pBAA` and `pgAA`, 20/20 buffers with the error flag, `csi2-N error` in the kernel log | Cause on the kernel side unverified. libcamera avoids it with patch 0001 |
| Frame rate | Measured: front 28.64 fps (the sensor's default vertical blanking), rear 29.95 fps. Debayer 5.5–7.3 ms a frame | — |
| Through PipeWire | Measured with a WirePlumber built against the patched libcamera, started in place of the session's: the nodes `Built-in Front Camera` and `Built-in Back Camera` appear, and GStreamer `pipewiresrc` received 75/75 frames at 1280x720 and at 1920x1080 from each; no lines, no change of brightness after the first result | — |
| Colour | `Awb` is grey-world and there is no colour correction matrix (the tuning files have none). Saturation is low | A CCM and lens shading correction need shots of a colour chart, or the values of the Windows tuning files (6.6) |
| Noise at high gain | SoftISP has no noise reduction. In dim light the gain goes up to 62x (front) and 15.5x (rear) | — |
| Rear image orientation | Upright (observed, CAM-1) | - |
| Privacy LED | The LED on the side of the streaming camera lights (observed, CAM-5) | - |

### 6.5 What Windows chooses for the same scene (reference)

[`tools/windows/camera-trace.ps1`](../../../tools/windows/camera-trace.ps1) recorded the control values and the frame metadata while
streaming: [windows-trace-rear.tsv](../../reference/camera/windows-trace-rear.tsv) and
[windows-trace-front.tsv](../../reference/camera/windows-trace-front.tsv). The scene: indoor lighting, the rear camera facing a can on the
floor about 1 m away, 1920x1080. The Windows frames of the scene are not published.

**Rear autofocus** (continuous mode, lens range 450–700)

| Start | Movement | Time |
|---|---|---|
| 450 (sent there by hand) | Up in steps of 12–17, past the top to 549, back in steps of 7 to `Focused` at 535, then on down in steps of 7 to 507, where it stops | `Searching` 0.65 s, 1.0 s until it stops |
| 700 (sent there by hand) | Down in steps of 28, then 10–16, turns at 509 and comes back to `Focused` at 519 | `Searching` 1.3 s |
| Right after the stream starts | Up from 498 to 546, `Focused` at 532, then down in steps of 7 to 504 | `Searching` 0.35 s |

- A step takes about 50–130 ms (2–4 frames). Coarse steps (12–28) run past the peak, and small steps (5–7) come back. The whole range is
  not scanned.
- Starting from 700 it searched twice more after `Focused` (out to 559 and back to 485, out to 545 and back to 503): Windows hunts on this
  scene too.
- In this scene it stopped between 501 and 535.

**Exposure and white balance** (frame metadata; `meta_exposure_100ns` is MF_CAPTURE_METADATA_EXPOSURE_TIME, and the ISO and colour
temperature columns are named from their values)

| Camera | Exposure | ISO | Colour temperature | `meta_e7570c8f` (three floats) |
|---|---|---|---|---|
| Rear | 41.7–49.9 ms | 984–1089 | 4014–4025 K | 0.653, 1, 0.555 |
| Front | 37.7–40.0 ms | 1145–1216 | 4764–4768 K | 0.619, 1, 0.521 |

- The colour temperature comes down from 4710 K to 4010 K in about 1.3 s after the start and stays there (rear). The exposure settles
  within 0.5 s.
- `meta_e7570c8f` looks like white balance values in R, G, B order (inferred: as inverse gains, R 1.53 and B 1.80). Its meaning was not
  confirmed.
- The ISO read through the control stays at 200. The metadata carry the real value.

### 6.6 The same scene on Linux, and the Windows tuning values

With the scene, the lighting and the device left as they were for 6.5, [`tools/linux/cam-ref.sh`](../../../tools/linux/cam-ref.sh) took
the same set on Linux (per resolution PNGs at 5.0, 5.5 and 6.0 s after the first frame, a 6 s video, the metadata of every frame; not
published). The numbers come from [`tools/linux/cam-ref-compare.py`](../../../tools/linux/cam-ref-compare.py). Noise is the median
absolute deviation of a high-pass in flat areas, divided by the brightness.

| Photo (the first of the three) | Mean Y | R/G | B/G | Saturation | Noise |
|---|---|---|---|---|---|
| Rear 1920x1080, Windows | 0.540 | 1.044 | 0.936 | 0.170 | 0.005 |
| Rear 1920x1080, Linux | 0.306 | 0.993 | 1.000 | 0.100 | 0.038 |
| Rear 1920x1080, Linux with the Windows LSC and CCM | 0.428 | 1.002 | 0.936 | 0.227 | 0.033 |
| Front 1920x1440, Windows | 0.402 | 0.981 | 0.935 | 0.181 | 0.003 |
| Front 1920x1440, Linux | 0.405 | 1.018 | 0.972 | 0.200 | 0.080 |
| Front 1920x1440, Linux with the Windows LSC and CCM | 0.534 | 1.041 | 0.897 | 0.319 | 0.042 |

- On Linux the rear camera sits at 33.3 ms exposure and 15.5x gain (the limit in the tuning file). Windows lengthens the exposure to
  42–50 ms in the same scene (it lowers the frame rate).
- Linux has no lens shading correction, so the corners of the rear image are dark. Its white balance is grey-world, so the warm cast of
  the indoor lighting that Windows keeps (R/G 1.04, B/G 0.94) is gone.
- Linux has 7–30 times the noise. Windows applies noise reduction (TNR, according to the tuning file) and sharpening. The three Windows
  photos agree to the fourth decimal.
- With the Windows tuning (below) the rear image comes closer in brightness, corners and colour. The front image becomes too bright: the
  exposure is set from statistics taken before the LSC (inferred). Both cameras have lifted blacks and low contrast (Windows applies an
  ADTM contrast curve, according to the tuning file).

**Orientation.** In the output of `cam` the rear image is rotated by 180° and the front image is mirrored left to right (the energy label
"10" in the front image reads "01"; on Windows it reads correctly).

- Rear: the ov13858 has no flip controls, so libcamera passes the rotation on as metadata only (`SPA_META_VideoTransform`).
  Applications that go through PipeWire show it upright (CAM-1). #2227 adds the flips.
- Front: the sensor's native output (no flip) is the Windows image upside down. The ov5693 initial register table sets the mirror bits
  and the `HFLIP` control clears them, so its polarity is inverted. A patch on the list fixes this (Jakob Berg Jespersen, "Surface Pro 7+
  camera flip fixes" v2 2/2); it is patch 0034 here (tested in 6.7).
- On the ov5693, flipping one axis only changes the Bayer order (measured: in the raw means the G positions trade places with the R and
  B positions), while the driver always reports `SBGGR10`, so the image turns magenta. Flipping both axes keeps the order.

**Lens noise.** The lens sounded louder on Linux than on Windows (observed). [`tools/linux/vcm-noise.py`](../../../tools/linux/vcm-noise.py)
moved the lens while recording with the internal microphones (maximum level in 2–12 kHz above the quiet stretches, two runs each).

| Movement | VCM 0x07 = 0x10 (the Linux dw9719 default) | 0x07 = 0x60 (the Windows driver `ov13858.sys`) |
|---|---|---|
| Jump 400↔800 (median) | 45–47 dB | 31 dB |
| Steps of 50 (maximum) | 32–35 dB | 3–4 dB |
| Steps of 7 (maximum) | 9–11 dB | 9–13 dB |

Windows initialises the VCM with the same values as the Linux driver (ringing control 0x02=0x02, SAC mode 0x06=0x40; the Linux sequence
is in [control/camera.md](../control/camera.md) section 2) except register 0x07, which it sets to 0x60. With 0x10 the SAC timing does not
suit the module and the lens rings (inferred). The place to fix it is the VCM node ipu-bridge creates (1.6):
`dongwoon,vcm-prescale = 0x60`. Patch 0035 does that (tested in 6.7). The remaining sound comes from large moves: the Linux
autofocus scans from the far end in steps of 50, and the driver lowers the lens at 1 ms intervals when it powers off (Windows: 10 ms
intervals, 32 at a time).

**The Windows tuning files (.aiqb).** A CMC record has a `{u32 size, u16 format, u16 name}` header, and the name numbers are `cmc_name_id`
of `ia_cmc_types.h` in Intel's ipu6-camera-bins ([`tools/linux/aiqb-dump.py`](../../../tools/linux/aiqb-dump.py)). What can be used:

| Record | Content |
|---|---|
| 25 advanced_color_matrices | A CCM per light source (rows sum to 1), the light source's R/G and B/G and its colour temperature. Rear 6 (2514–6366 K), front 9 (2295–6406 K) |
| 28 lens_shading_correction_4x4 | A 63x47 grid of 4 channels per light source, Q11 (2048 = 1). Corner gain up to 7.5x on the rear, 3.4x on the front. Channel 1 (taken to be R) is the largest |
| 2 general_data | The CMC area (rear 4076x2806, front 2592x1944) and the Bayer order (GRBG on both) |

[`tools/linux/aiqb-tuning.py`](../../../tools/linux/aiqb-tuning.py) turns them into `Awb` `colourGains`, `Lsc` (17x17, UQ<2,6>) and `Ccm`
of a SoftISP tuning YAML, which can be tried with `LIBCAMERA_IPA_CONFIG_PATH`. The LSC of libcamera 0.8.0 is UQ<2,6>, which clips at 4x,
so the rear corners get too little gain. The tuning files of libcamera patch 0021 carry these values (6.7).

### 6.7 The same scenes after kernel patches 0034 and 0035 and the software ISP changes

**Kernel.** With 0034 (OV5693 HFLIP polarity) the front camera's `cam` output reads the right way round and has no magenta cast. With 0035
the driver writes 0x60 to VCM register 0x07 (read back), and the lens noise is what 6.6 measured with the register written by hand: 30 dB
for a jump, 3 dB for steps of 50 and of 7. Parking the lens when the camera stops was then the loudest sound, about 40 dB: the driver
moves it in steps of 16 every millisecond. With those steps 10 ms apart on suspend the parking was 10–17 dB, and the move back to the
focus position on resume stood out (39–46 dB for 18 ms); patch 0036 slows down both.

The knock on resume was not the speed of the steps. With the steps 10 ms apart it stayed 43–47 dB, one burst of about
12 ms at the start. Right after power-on the VCM current register reads 0x200 (512), and the driver steps up from
`focus % 16`, so its first write moves the coil current from 512 to 11 at once. Written by hand over I²C, enabling the
output at 512 is silent (7 dB) and stepping down from 512 by 16 every 10 ms is 16–18 dB; any order that writes a low
value first knocks (50–54 dB), with or without a wait after power-on. Patch 0037 reads the register after power-up and
steps from there. Measured with [`tools/linux/vcm-onoff.py`](../../../tools/linux/vcm-onoff.py) (four starts and stops
each, in a quieter room, so the dB figures are higher for the same sound): the start is 5–14 dB for focus position 523
and 17–20 dB for 900, the stop 22–25 dB, the same loudness as before. That was the module alone; a kernel built with 0037
gives 3–7 dB in 18 of 19 starts at 523, 12–16 dB in four at 900, and 15–19 dB for the stop. The other start had 31 dB for
130 ms, the lens or a noise in the room; it did not come back in the 15 starts after it.

**Software ISP** ([libcamera patches 0011–0021](../../../userspace/libcamera/README.md)). What the tests turned up:

| Symptom | Cause | Change |
|---|---|---|
| Dark rear corners | LSC gains are UQ<2,6> (at most 4x); the rear corners need 7.5x | UQ<3,5> (at most 8x) |
| With LSC the front image is too bright (mean 0.52 for a target of 0.4) | The statistics come before LSC, so the exposure regulation does not see the gain LSC adds | The histogram is stretched by the table's mean green gain |
| With LSC the image turns yellow | The Windows LSC tables raise blue 5–7% less than green on average; the white balance statistics also come before LSC | The colour means are scaled by the table's mean gain per channel |
| Lifted blacks, low contrast | Lens flare; the contrast curve acts on linear values | Flare taken from a histogram quantile is subtracted; the contrast curve moves after the gamma |
| Noise 7–30 times that of Windows, soft detail | The software ISP has no noise reduction or sharpening | At the output size: a bilateral filter on the luma, a luma-guided chroma filter, an unsharp mask that keeps only detail above the noise; the strength follows the total gain and the LSC gain at each pixel |
| Dark rear image (stuck at 33 ms × 15.5x) | The exposure is bound to the default frame length; digital gain is dropped | Vertical blanking grows up to the tuning's `maxFrameDuration` (33 ms, then gain to 6x, then 50 ms, then the rest of the gain), and the digital gain is applied with the colour gains |
| Autofocus takes 2.3 s with long moves | It scans the whole range from the far end | It climbs from the current position in steps of 25, starts once the exposure has settled for 3 statistics frames, and takes contrast changes within 8% as noise |

The first climbing version started while the exposure was still rising, misread the contrast drop of its first step and stopped at
1 dioptre. With the fix it focuses at 3.0 dioptres in 0.67 s (5 steps); the old scan found 2.975.

**Tuning** (patch 0021, built from the [`aiqb-tuning.py`](../../../tools/linux/aiqb-tuning.py) output):

- White balance is Bayesian (a search along the light source curve). Against the white points Windows reports for the same scenes
  (`meta_e7570c8f` in 6.5), the curve's red gains were 8.5% short on both cameras, so they are raised by that much. Why is not known.
- Priors: 1.0 for 3800–5000 K, 0.7 for 3000 and 6500 K, 0.4 for 2300 and 8000 K. The software ISP statistics are one mean over the whole
  image, close to grey world: the rear scene, mostly wooden floor, came out at 3577 K and cold (Windows 4014 K); with the priors 3804 K.
- Exposure targets: 0.48 on the rear (Windows renders this scene brighter), 0.4 on the front.

**Results** (1920x1080, the frame at 6.0 s; Windows / Linux before / now):

| | Rear | Front |
|---|---|---|
| Mean level Y | 0.540 / 0.31 / 0.452 | 0.403 / 0.30 / 0.395 |
| R/G | 1.044 / — / 1.036 | 0.993 / — / 0.999 |
| B/G | 0.936 / — / 0.910 | 0.939 / — / 0.967 |
| Noise | 0.0054 / 0.033 / 0.0110 | 0.0036 / 0.055 / 0.0147 |

Still apart: noise (two to four times that of Windows) and the rear level; the colour was matched on one scene per camera only.


### 6.8 Noise and detail (libcamera patches 0022–0027)

Three independent reviews (noise, detail and focus, tone and colour) each pointed at causes; the changes below are those that measured
better. Rear camera, 1920x1080, the frame at 6.0 s.

| Symptom | Cause | Change | Result |
|---|---|---|---|
| Green and magenta blotches | After the colour correction the chroma noise is coarse, a few to sixteen pixels wide (an eighth of the size lowers it only 1.8 times), and the chroma filter was 9x9 | 0022: the chroma is filtered on mipmap level 2 (4x4 means) of the denoise input, guided by the luma of the output pixel | Chroma noise of the image reduced 4 times: 0.05 → 0.004 (Windows 0.004) |
| Colour ratios pulled towards 1, brightness overestimated | The white balance and exposure statistics counted the flare the shaders subtract as signal, and took the lens shading gain as the arithmetic mean of the table (rear green 2.19); a uniform scene is raised by the harmonic mean (1.88) | 0023 | B/G 0.910 → 0.919 (Windows 0.936), Y +9%. Without the red factor of the tuning R/G was 1.009 and B/G 0.973, worse, so the factor stays |
| Luma noise twice that of Windows | Spatial filters only | 0024, 0025: a temporal filter that averages with the previous output (weight 0.35 for the new frame) and keeps the new frame where the two differ by more than 1–3 times the noise | Frame to frame noise Y 0.0106 → 0.0069, R−G 0.0119 → 0.0063. A hand waved in front of the camera leaves no trail (only the motion blur of the 50 ms exposure) |
| Dark and bright dots (about 4000 in a front camera frame, 5 in the Windows one) | Mostly the unsharp mask raising noise peaks (28 with no sharpening), some defective pixels (30% at the same place in two frames) | 0026: the luma of a pixel stays within the range of its 8 neighbours, the sharpening overshoot within 30% of that range | No visible dots |
| Soft detail | 1920x1080 was captured in the 2112x1188 mode that skips pixels (focus was right: lens position 523, Windows 501–535) | 0027: the largest sensor mode with the GPU software ISP | Tenengrad 0.091 → 0.150 (Windows 0.215), still 20 fps |

When a local build is given `LIBCAMERA_IPA_CONFIG_PATH`, the tuning files must be in a `softisp/` directory below it; otherwise
libcamera reads the tuning files of the source tree without a warning.

The tone curve (Windows lowers the blacks and raises the mid tones by about 1 EV) was left alone: fitted on one scene it would not
hold for others. Still apart: rear brightness (Y 0.47–0.50, Windows 0.54), detail (tenengrad 0.15, Windows 0.22) and luma noise.
