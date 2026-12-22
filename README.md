# surface-pro-9-linux

Run Linux on the **Intel Surface Pro 9** (SKU `Surface_Pro_9_2038`, or SP9). This project adds kernel patches,
packages and a NixOS module to [linux-surface](https://github.com/linux-surface/linux-surface).
The Surface Pro 9 5G (ARM) is outside its scope.

[Korean](README.ko.md) · [Installation guide](docs/install.md) · [Hardware status](#hardware-status) · [Troubleshooting](docs/troubleshooting.md) · [Website](https://joonhoekim.github.io/surface-pro-9-linux/)

On battery, **standby used 2–4 times as much power as on Windows**.
The back also got hotter under sustained load. Camera support depends on the distribution and kernel.

## Install

1. [Prepare the device](docs/install-prepare.md). Back up your data and apply firmware updates through Windows Update.
   You can remove Windows afterwards. Keep it if you plan to compare the two systems.
2. Choose your distribution below. The [support matrix](docs/install.md#support) lists the versions tested on the device.
3. [Check the installation](docs/install.md#check-the-installation), then [configure the device helper](docs/helper.md).

| Guide | Support |
|---|---|
| [NixOS](docs/install-nixos.md) | Supported. Uses this project's kernel. |
| [Ubuntu and Debian](docs/install-debian-ubuntu.md) | Ubuntu 26.04 and Debian 13 are supported. Ubuntu 24.04 lacks cameras. Ubuntu 26.10 and Debian testing were tested only in containers. |
| [Arch Linux](docs/install-arch.md) | Works on a best-effort basis. |
| [Other distributions](docs/install-from-source.md) | Build from source. Unverified. |

On packaged installations, a new linux-surface kernel may temporarily run without this project's patches.
Check [DKMS support before updating](docs/install-reference.md#kernel-updates).

## Hardware status

These results come from one SP9 running NixOS with this project's kernel. Select a part for measurements,
test IDs and known limits. [Other distributions have separate test results](docs/test-results.md).

| Hardware | Verdict | What to expect |
|---|---|---|
| [Display](docs/hardware-status.md#display) | Works | Switching between 60 and 120 Hz blanks the screen for about a second. |
| [Touch](docs/hardware-status.md#touch) | Works | Taps and gestures work with `sp9-digitizerd`. Touch does not wake the device. |
| [Slim Pen 2](docs/hardware-status.md#pen-slim-pen-2) | Works | Writing, tilt and erasing work. The helper adds haptics and reconnection. Taps near a hovering pen can cause stray input. |
| [Front camera](docs/hardware-status.md#front-ov5693) | Works | Up to 1080p tested. The broken 1296×972 sensor mode is disabled. |
| [Rear camera](docs/hardware-status.md#rear-ov13858) | Works | Up to 4K with autofocus. Colours on both cameras are uncalibrated. |
| [IR camera](docs/hardware-status.md#ir-vd55g0) | Works only with this project's kernel | No IR support in `sp9-dkms`. Face sign-in is not included. |
| [Speakers](docs/hardware-status.md#speakers) | Works with a filter that leaves 100 Hz–1 kHz unchanged | Stereo playback works. Loud bass tones can distort. |
| [Microphones](docs/hardware-status.md#microphones) | Works, but echo cancellation can cut your voice | The default input leaves echo cancellation off. |
| [Type Cover](docs/hardware-status.md#type-cover) | Works | Keyboard, touchpad and backlight work. |
| [Buttons and tablet mode](docs/hardware-status.md#buttons-tablet-mode-and-lid) | Works | Detach the cover or fold it back for tablet mode. |
| [Lid](docs/hardware-status.md#buttons-tablet-mode-and-lid) | Works | With an external monitor connected, logind ignores the lid. |
| [Light and orientation sensors](docs/hardware-status.md#ambient-light-and-orientation-sensors) | Works | Rotation works but can stop after suspend on kernels without patch 0038. Automatic brightness is unverified. |
| [Battery and charger](docs/hardware-status.md#battery-and-charging) | Works | Both USB-C ports charge. Set the 80 % limit in UEFI. |
| [USB-C](docs/hardware-status.md#usb-c) | Works | Both ports drive external displays. USB peripherals are unverified. |
| [Fan and temperatures](docs/hardware-status.md#fan-and-temperatures) | Works (reading) | Fan speed and 11 temperature channels are readable. |
| [Performance profiles](docs/hardware-status.md#performance-profiles-and-heat) | Works, but the back runs hotter than on Windows | The skin sensor reached 51 °C under sustained load. |
| [Suspend (s2idle)](docs/hardware-status.md#suspend) | Works, but standby uses 2–4 times the power of Windows | About 190 mW on battery. Hibernation is unverified. |
| [Wi-Fi](docs/hardware-status.md#wi-fi) | Works | Reconnects after resume. |
| [Bluetooth](docs/hardware-status.md#bluetooth) | Works | Pen, mouse and headset tested. The mouse cannot wake the device. |
| [Device helper](docs/hardware-status.md#device-helper) | Works | The settings app opens. Individual controls are unverified. |

<a id="repository-layout"></a>

## Where details live

- **Configure the device** — [Settings and commands](docs/helper.md) · [Touch and pen](docs/digitizerd.md) · [NixOS options](docs/nixos.md#module-options)
- **Check a result** — [Hardware measurements](docs/hardware-status.md) · [Test plan](docs/test-plan.md) · [Test results](docs/test-results.md)
- **Develop or contribute** — [Repository layout](docs/repository.md) · [Windows comparison](docs/research/gaps/README.md) · [Changes](CHANGELOG.md) · [Contributing](CONTRIBUTING.md)

## Licence

[Licences by component](LICENSE) · [REUSE metadata](REUSE.toml) · [Licence texts](LICENSES/) · [Attributions and trademarks](NOTICE)

The SPDX headers and REUSE metadata determine each file's licence. Documentation is CC BY-SA 4.0.
Code and commands quoted in it may also be used under MIT.

This project is independent of linux-surface, Microsoft, Intel and Realtek and has no endorsement from them.

The code and documents were written with the help of an LLM under the author's direction.
