# Device helper (sp9-helperd)

On the Surface Pro 9 (Intel), `sp9-helperd` provides device settings over D-Bus. Use `sp9-ctl` or the
optional [settings app](#settings-app-sp9-settings). The helper runs on this device under NixOS.

- [Check the installation](#usage) or [install the helper](#installation).
- [Change the power profile, display, keyboard or touch settings](#features).
- [Connect a Slim Pen 2, turn on vibration or write without pressure](#pen).
- [Export a report](#diagnostics) or look up [commands](helper-reference.md#command-examples)
  and [what works on the device](helper-reference.md#features).

## Usage

Start in an active local session. These commands only read settings.

```sh
sp9-ctl status
sp9-ctl battery
sp9-ctl fan
```

`status` lists the properties of every available object (`sp9-ctl --json status` for scripts).
`battery` shows charge, health, cycles, adapter rating, smart charging and the read-only UEFI battery limit.
`fan` shows rpm, SAM temperatures and whether the fan follows a request. If smart charging and fan requests
are both unavailable, check that `surface_aggregator_cdev` is loaded.

## Features

**Power profile.** To use the Windows default on AC, select it and check the table and actual limits
per RAPL zone. The desktop power mode offers only three levels and omits this one.

```sh
sp9-ctl profile balanced-performance
sp9-ctl limits
```

By default the helper follows profile and power source changes, including changes made by
power-profiles-daemon. The kernel sets the SAM thermal and fan profiles. The helper applies the
[power limits and EPP](helper-reference.md#profile-table) measured on Windows. In `low-power` it leaves
RAPL alone. To let power-profiles-daemon set EPP, run `sp9-ctl epp off`.
The skin temperature guard and fan requests are experimental and off by default.

**Other settings.** Choose the row you need. Run `sp9-ctl status` again to check the result.

| Task | Command and next step |
|---|---|
| Change the Type Cover backlight | Run `sp9-ctl kbd` first. Pick a listed level (LED 0–3, hidraw 0, 3, 6, 12). For example, `sp9-ctl kbd 3` works with both |
| Create a panel profile | `sp9-ctl icc` writes `/var/lib/sp9/display/panel-native.icc` from the factory calibration. Assign it in the desktop settings or with `colormgr` |
| Ignore touch while the screen is off | `sp9-ctl touch-off on` targets iptsd's virtual touchscreen. Off by default. Only the switch has been verified |
| Charge to 100 % once | `sp9-ctl battery release` requests a one-time release from smart charging (unverified). Only the firmware can engage it again |

The helper adds no drivers and only reads UEFI variables. The desktop controls brightness, automatic brightness,
refresh rate, VRR and colour management. The [platform files](../userspace/platform/README.md) and NixOS
module handle the kernel command line, initramfs, iptsd preset and speaker processing. Booting is independent of
the helper. For PSR the boot option `i915.enable_psr=1` belongs to the platform. The helper leaves the driver
default in place until you [set a policy](helper-reference.md#command-examples).

## Pen

Run `sp9-ctl pen status` to see the settings. With [sp9-digitizerd](digitizerd.md) it also shows range,
contact, tool, tip signal, reference and counters. If the pen is already connected, skip to
[inking haptics](#inking-haptics).

### Connect through the cover

1. Turn on Bluetooth and put the pen in the Type Cover's pen slot. Cover coupling needs kernel patch 0023
   and administrator authentication.
2. Run `sp9-ctl pen couple`. The helper pairs a new pen, checks and wakes a disconnected bonded pen, and
   leaves a connected pen alone.
3. Check `CoupleResult` for `coupled`, `connected` or `already-coupled`. For `coupling-unavailable`,
   `coupled-no-hid` or another result, see [coupling results](helper-reference.md#coupling-results).
4. To do this automatically when the pen is put back, run `sp9-ctl pen auto-couple on` (off by default).

**After pairing on another operating system**, the stored Bluetooth key may be obsolete. Automatic replacement
is unverified and once missed this case. If the old bond is known to be stale and the pen stays disconnected
with `no-answer`, seat it in the cover and run `sp9-ctl pen couple --force` as administrator.
**This removes the disconnected pen's bond without checking it. If pairing fails the pen is left without a bond.**
Use plain `pen couple` on a system without a bond. Replacing the key here also invalidates the other system's key.

### Inking haptics

**Do not run speed feedback alongside `surface-pen-feedback`.** Both overwrite the same digitizer value.
The lock cannot prevent this. On NixOS `helper.enable` suppresses `pen.feedbackService` at boot and warns.

1. Run `sp9-ctl pen ink on` (off by default). Draw a stroke. Vibration starts at contact and stops on lift.
   The eraser clicks once on touch-down. Continuous vibration needs `sp9-ctl pen speed on` (the default).
2. Adjust strength with `sp9-ctl pen strength 150`. The range is about 2–200 %, with 100 % the Windows default. On the device 30 % was
   imperceptible and 200 % clearly stronger than 100 %.
3. To stop haptics and speed feedback together, run `sp9-ctl pen ink off`.

Inking and speed feedback worked with the earlier frames. The revised `8e a5` frames, 300 mm/s scale,
dead zone and waveform selection are unverified on the device. The default waveform changed to `brush`.
Use `sp9-ctl pen waveform ink` for the old one. See [pen settings](helper-reference.md#pen-settings).

### Write without pressure

If light strokes disappear, check `sp9-ctl pen zero-force`. It is on by default. Write a few firm strokes
so the touch daemon can learn the reference signal. Contact starts at 85 % of that signal and ends below
75 %. The minimum pressure reported is 3 %. If strokes join or hovering draws a line, raise the thresholds
or restore them with `sp9-ctl pen zero-force 85 75`.

Changes reach `sp9-digitizerd` without a restart (measured). With [patched iptsd](../userspace/iptsd/README.md)
this path through the helper is unverified. Changing the drop-in restarts iptsd and briefly interrupts touch
and pen. Unpatched iptsd ignores these keys. Only `sp9-digitizerd` supports
[position prediction](digitizerd-internals.md#13-position-prediction), off by default and unverified through the helper.

## Front-ends

The CLI and the app use the same [D-Bus API](helper-reference.md#d-bus-api) and permissions.

### Settings app (sp9-settings)

If installed, run `sp9-settings` or open a page directly with `sp9-settings --page pen`. This standalone
GTK4/libadwaita app shows only [pages for available features](helper-reference.md#settings-app).
The window opened on the device. Individual controls are unverified.

## Permissions

The daemon runs as root and checks polkit on every call. In an active local session, everyday settings,
including power limits, the skin guard, smart-charging release and haptics, need no password.
Fan requests, PSR policy (debugfs), diagnostics, pen coupling (including enabling automatic coupling)
and reloading settings require administrator authentication, kept for the session.
See `helper/data/io.github.joonhoekim.opendevicehelper.sp9.policy` for actions and `/etc/polkit-1/rules.d/`
for local changes.

## Settings and state

Changes are saved in `/etc/sp9/helper.toml`. See `helper/data/helper.toml.example` for defaults.
After editing by hand, run `sp9-ctl reload`.

- Unknown tables and keys disappear silently on the next save. Out-of-range values normally revert to
  defaults with a journal entry. An unknown waveform reverts to `brush` alone.
- A syntax or type error makes the helper use all defaults. On the next change it saves the original
  as `helper.toml.bad` before overwriting it.
- Reports, the ICC profile and the pen's FastHostId are in `/var/lib/sp9`. The firmware holds the keyboard
  level and fan request. The helper saves neither and withdraws allowed requests at start-up.

## Diagnostics

Run `sp9-ctl diagnostics` and note the path it prints. The read-only post-install check includes the kernel
log, debugfs and ACPI tables, so it needs administrator authentication. It masks MAC addresses, UUIDs,
serials and Wi-Fi network names. Only root and the caller can read the caller-owned archive
`/var/lib/sp9/diagnostics/check-<time>.tar.gz`. The five newest are kept.

## Installation

On [NixOS](nixos.md), enable the helper in the module.

```nix
hardware.surface-pro-9.helper.enable = true;
```

**From source**, start at the repository root with Rust 1.89 or later. The installer outside NixOS is untested.
The live install requires root and SKU `Surface_Pro_9_2038`. The unit checks `ConditionFirmware=` because
the power limits and SAM requests are device-specific.

```sh
cd helper
cargo build --release
```

GTK is optional. To include the app, install development files for GTK 4.12 and libadwaita 1.5 or later
and run `cargo build --release -p sp9-settings` before installing.

**Choose one command.** Only one touch and pen daemon may run. Both install under `/usr/local` with units
in `/etc/systemd/system` and enable and start `sp9-helperd`.

| Touch and pen daemon | Run from `helper/` |
|---|---|
| [sp9-digitizerd](digitizerd.md) (default) | `sudo ./install.sh` stops iptsd, masks `iptsd@.service` so udev cannot start it, and enables and starts `sp9-digitizerd` |
| Keep iptsd | `sudo ./install.sh --keep-iptsd` installs `sp9-digitizerd` without enabling it |

[Check the installation](#usage). To remove a script installation later, `sudo ./install.sh --uninstall`
unmasks iptsd if the script masked it. Settings in `/etc/sp9`, reports in `/var/lib/sp9` and the iptsd drop-in remain.

## Tests

See [test commands and coverage](helper-reference.md#tests) and the
[on-device checklist](helper-reference.md#still-to-verify-on-linux).
