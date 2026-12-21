# Digitizer daemon (sp9-digitizerd)

`sp9-digitizerd` turns raw reports from the Surface Pro 9 (Intel) digitizer (`045E:0C52`) into touch and pen input.
It keeps the virtual devices across suspend and accepts settings from the helper without a restart.
On NixOS, iptsd is still the default.

- [Install the daemon](#installation-and-operation) or [check input and change settings](#check-input-and-change-settings).
- [Try position prediction](#position-prediction) or [troubleshoot input](#troubleshooting).
- [Look up configuration files, D-Bus and tests](#implementation-and-measurements).

<a id="1-status"></a>

## Status

On the NixOS test device, the service starts at boot. Touch, writing, the eraser end, the barrel button and the
helper's pen haptics work. After a resume the daemon found the new hidraw node and input continued[^node-boots]
([measurements](digitizerd-internals.md#12-installation-and-operation), [test log](test-results.md), TOUCH-1 and PEN-4).

[^node-boots]: The node number also changed between two boots (hidraw7, then hidraw0).

Re-entering raw mode **without a node change**, the settings app's sliders with this daemon and position prediction
remain unverified on the device. Finger taps can still cause [false pen contact](#contact-state).

<a id="12-installation-and-operation"></a>

## Installation and operation

Choose one route. Only one daemon should read the digitizer.

- **NixOS.** In the [Surface Pro 9 module](nixos.md), leave `touch.enable` on and set
  `hardware.surface-pro-9.touch.daemon = "digitizerd";`. Enable `hardware.surface-pro-9.helper.enable` for
  `sp9-ctl`. [Apply the configuration](install-nixos.md). To keep iptsd and install just the package alongside it,
  leave `touch.daemon = "iptsd"` and set `digitizerd.package = true`.
- **[Debian and Ubuntu](install-debian-ubuntu.md) or [Arch Linux](install-arch.md).** Install `sp9` as in the
  distribution guide. It pulls in `sp9-digitizerd`, which replaces iptsd. Debian and Ubuntu start the services
  automatically. On Arch run `sudo systemctl enable --now sp9-helperd sp9-digitizerd`.
- **[From source](install-from-source.md).** After installing the prerequisites, run `cargo build --release` in
  `helper/`, then `sudo ./install.sh`. [The installer](../helper/install.sh) masks `iptsd@.service` and starts
  the daemon and helper. To keep iptsd active, use `sudo ./install.sh --keep-iptsd` instead.

### Check input and change settings

1. Run `systemctl status sp9-digitizerd.service`. Look for `active (running)`.
2. Touch the screen and write with the pen. With the [helper](helper.md) installed, run `sp9-ctl pen status`
   while hovering, then again with the tip down. Check the tool, range, contact and report counters.
3. Run `sp9-ctl pen zero-force` to read the settings for writing with a light touch. To change them, use
   `sp9-ctl pen zero-force on` or `sp9-ctl pen zero-force off`, then read them again.

The helper saves settings for the next start and sends changes to the running daemon over
[D-Bus](digitizerd-internals.md#6-d-bus-service). A zero-force change reached the daemon without changing its
process ID on the test device. If the daemon is absent from the bus, the helper restarts iptsd when the drop-in changes.

<a id="13-position-prediction"></a>

## Position prediction

Prediction reduces the gap between the pen tip and the line. **Errors stay in the stroke.** Prediction is off by
default and has been tested only by [replaying captures](digitizerd-internals.md#13-position-prediction).
It applies only to the tip in contact. Hover and the eraser are never predicted.

1. Read the current value with `sp9-ctl pen predict` (0–30 ms).
2. Try `sp9-ctl pen predict 7.5` (one sample). Draw fast lines, small corners and dots. Look for hooks at the
   ends of lines, rounded or extended corners and tails on dots.
3. Try `sp9-ctl pen predict 4` for less correction or `sp9-ctl pen predict off` to switch it off.

## Troubleshooting

If the service cannot open hidraw or uinput, check `journalctl -b -u sp9-digitizerd.service` and the unit's
[`DevicePolicy` and `DeviceAllow`](digitizerd-internals.md#12-installation-and-operation).
If Rnote still shows an eraser pointer after the pen leaves, the pointer does nothing. The daemon sent
`BTN_TOOL_RUBBER 0` in all four captures. The same symptom occurred with iptsd (patches 0001–0017)
under the same configuration.

<a id="14-when-touch-and-pen-stop-together"></a>

### When touch and pen stop together

1. While input is stalled, before a reboot or suspend, run
   [`tools/linux/digitizer-snapshot.sh`](../tools/linux/digitizer-snapshot.sh) from the repository root.
   Rub the screen with a finger and move the pen for the requested interval (8 seconds by default).
2. Read `summary.txt` in the output directory. It compares ithc interrupts, hidraw bytes, daemon counters and
   evdev bytes over the same interval. **Review the logs before sharing** as they can include the pen's Bluetooth address.
3. If RX data is pending with no ithc interrupts, suspend and resume. On kernels without patch 0033,
   [`tools/linux/ithc-rearm.sh`](../tools/linux/ithc-rearm.sh) can also restore interrupts without a restart.
   It writes controller registers through debugfs and needs root with lockdown off.

Patch 0033 logs `rx data pending without an interrupt` if data is pending and the interrupt thread has not run
since the last timer check. Input continued during a test with
[deliberately missed interrupts](digitizerd-internals.md#14-when-touch-and-pen-stop-together).
Recovery from a real stall has yet to be observed.

<a id="15-hover-noise-and-stale-force-confirmations"></a>

### Hover noise and stale force confirmations

#### Contact state

With the pen hovering, taps by the other hand can register as pen contact. The fix reduced false contact samples
from 1238 to 3 in one [replay](digitizerd-internals.md#contact-state). It did not eliminate them.

#### Fixed hover

Even a stationary pen can move the pointer. [Hover smoothing](digitizerd-internals.md#fixed-hover) reduces jitter
in replay but adds delay and a dead band for small movements. Pointing feel still needs checking on the device.

<a id="2-structure"></a>
<a id="3-configuration"></a>
<a id="4-differences-from-iptsd"></a>
<a id="5-verification"></a>
<a id="6-d-bus-service"></a>
<a id="7-defects-found-in-the-c-code-and-candidates-for-improvement"></a>
<a id="8-what-the-live-stream-of-the-reference-captures-shows"></a>
<a id="9-open-decisions"></a>
<a id="10-when-the-c-side-changes"></a>
<a id="11-fixes-made-since-the-port"></a>

## Implementation and measurements

See the [implementation notes](digitizerd-internals.md) for the processing pipeline and differences from iptsd.
For specific questions, see [configuration files](digitizerd-internals.md#3-configuration), [D-Bus interfaces](digitizerd-internals.md#6-d-bus-service),
[replay tests](digitizerd-internals.md#5-verification) and [fixes since the port](digitizerd-internals.md#11-fixes-made-since-the-port).
