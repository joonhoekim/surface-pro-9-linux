# Installation reference

For a first installation, [choose your distribution](install.md#the-steps).

- **Before installing** — [Compare components](#what-an-installation-consists-of) · [Package list](#the-packages)
- **After installing** — [Kernel updates](#kernel-updates) · [Device limitations](#known-limits-you-will-meet-first) · [Test coverage](#what-was-verified)

## What an installation consists of

The table shows where each installation method gets its kernel, services and settings.

| Part | NixOS | Debian, Ubuntu, Arch (packages) | From source |
|---|---|---|---|
| **Kernel** | This repository's: v7.3.4 + linux-surface's 7.3 series + the patches of [kernel/](../kernel/README.md), built on the device | linux-surface's, from its repository[^ls-kernel] | This repository's, built with `tools/linux/build-kernel.sh` |
| **Kernel patches as modules** (DKMS overlay) | Not needed: the patches are in the kernel | `sp9-dkms` and `sp9-dkms-bluetooth`, built by DKMS for each installed linux-surface kernel ([dkms/README.md](../dkms/README.md)) | Not needed |
| **Platform files** ([userspace/platform](../userspace/platform/README.md)) | Module options | `sp9-platform` | `userspace/platform/install.sh` |
| **Touch and pen daemon** | `touch.daemon`: `sp9-digitizerd` or iptsd with this repository's pen patches | `sp9-digitizerd`, which replaces iptsd | `helper/install.sh`, or iptsd built with the patches |
| **Device helper** and settings app ([helper.md](helper.md)) | `helper.enable` | `sp9-helper`, `sp9-settings` | `helper/install.sh` |
| **Camera stack**: libcamera 0.8.0 with [this repository's patches](../userspace/libcamera/README.md) | `camera.libcamera`, on by default | `sp9-libcamera`, experimental and opt-in | Built by hand |
| **Firmware** | `hardware.enableRedistributableFirmware`, set by the module | Ubuntu `linux-firmware`; Debian `non-free-firmware`; Arch `linux-firmware-intel` | The distribution's packages |
| **Kernel command line** | Nothing needed with this kernel[^cmdline] | `sp9-cmdline`: GRUB on Debian and Ubuntu, unified kernel images on Arch | Not needed with this kernel |
| **Updates** | `nix flake update`, then a rebuild | apt or pacman, with the distribution's updates | By hand |

[^ls-kernel]: It lacks the patches of [kernel/](../kernel/README.md); the DKMS overlay brings the ones that
    can be built as modules (not the IR camera's). [kernel/PROVENANCE.md](../kernel/PROVENANCE.md) says what each patch changes.

[^cmdline]: `pci=hpiosize=0` and `i915.enable_psr=1` were measured as unnecessary on this repository's kernel. A
    distribution or linux-surface kernel needs `pci=hpiosize=0`; PSR1 comes from the platform files' debugfs
    write instead of the parameter where debugfs is writable.

Nothing of this project downloads or installs anything by itself: the package manager (or Nix) does.

### The packages

| Package | What it is | Pulled in by `sp9` |
|---|---|---|
| `sp9-platform` | The files of [userspace/platform](../userspace/platform/README.md)[^platform-files] | yes |
| `sp9-helper` | The device helper `sp9-helperd` and `sp9-ctl` ([helper.md](helper.md)); it starts only on this model | yes |
| `sp9-digitizerd` | The touch and pen daemon ([digitizerd.md](digitizerd.md)). It replaces iptsd: installing it removes iptsd | yes |
| `sp9-settings` | The settings app | recommended |
| `sp9-dkms` | The kernel patches as modules for the linux-surface kernel ([Debian, Ubuntu](install-debian-ubuntu.md#4-kernel-modules-sp9-dkms-and-secure-boot), [Arch](install-arch.md#4-kernel-modules-sp9-dkms-and-secure-boot)) | recommended |
| `sp9-dkms-bluetooth` | The Bluetooth core with the cover coupling patches; needed for `sp9-ctl pen couple` | no |
| `sp9-cmdline` | `pci=hpiosize=0` on the kernel command line[^sp9-cmdline] | recommended |
| `sp9-libcamera` | Patched libcamera for the cameras, experimental | no |

"Recommended" is apt's: installed with `sp9` unless recommends are off. On Arch these are optional dependencies,
which pacman does not install by itself; name them ([install-arch.md](install-arch.md#3-install-the-packages)). The
reasons for the split are in [packaging/README.md](../packaging/README.md).

[^platform-files]: iptsd preset and pen quirk, the accelerometer rule (with `iio-sensor-proxy`), PSR1 through
    debugfs, `pinctrl_tigerlake` in the initramfs, speaker protection, microphone gain, the echo-cancelled
    microphone.

[^sp9-cmdline]: On Debian and Ubuntu through GRUB (`/etc/default/grub.d`, then `update-grub`); on Arch through
    `/etc/cmdline.d`, for unified kernel images only ([install-arch.md](install-arch.md#kernel-command-line-sp9-cmdline));
    other boot loaders by hand ([userspace/platform/README.md](../userspace/platform/README.md)).

## Kernel updates

- **NixOS.** The flake pins its kernel (v7.3.4 with linux-surface's series and this repository's patches); updating
  nixpkgs does not change it. A new kernel comes with an update of this flake.
- **Debian, Ubuntu, Arch.** Each `sp9-dkms` release covers the linux-surface kernel releases it lists
  (`/usr/src/sp9-*/kernels`). For any other release DKMS skips the build without failing the kernel update
  (`BUILD_EXCLUSIVE_KERNEL` in the generated `dkms.conf`, [dkms/README.md](../dkms/README.md#how-the-sources-are-made);
  seen in containers), `sp9-ctl packages` says "not covered", and the kernel runs linux-surface's stock modules.
  To stay covered, hold linux-surface's kernel until an `sp9-dkms` update lists the new release
  ([Debian and Ubuntu](install-debian-ubuntu.md#4-kernel-modules-sp9-dkms-and-secure-boot),
  [Arch](install-arch.md#4-kernel-modules-sp9-dkms-and-secure-boot)).

On an uncovered kernel, expect to lose the following fixes.[^stock-modules]

- the camera fixes: without patch 0006 the front camera is expected to give no frames, without 0011 the rear camera
  has no focus motor;
- USB-C port and charger information;
- the SAM RTC node and fan floor;
- the Type Cover's mic-mute key and backlight LED;
- the touch controller's feature-response fix;
- the pen's cover coupling (`sp9-dkms-bluetooth`).

[^stock-modules]: Read from the patches ([kernel/PROVENANCE.md](../kernel/PROVENANCE.md)), not run on the device:
    the packaged routes have only been run on covered kernels. Touch and pen are driven by linux-surface's own
    `ithc` and by `sp9-digitizerd` either way, and the helper sets the keyboard backlight through hidraw when the
    LED is missing; both are inferred. Under Secure Boot an uncovered kernel needs no DKMS key: nothing of
    `sp9-dkms` is installed for it, so the stock modules load.

## Known limits you will meet first

The full list is [hardware-status.md](hardware-status.md).

- **Pen.** Drawing works without Bluetooth. The Bluetooth features (tail button, battery level, haptics) need
  the pen to be paired.[^pen-pairing] With the helper, `sp9-ctl pen auto-couple on` bonds the pen when it is put
  into the cover's pen slot, as on Windows, and a pen bonded that way reconnects when it is picked up;
  `sp9-ctl pen ink on` gives the inking haptics, including the continuous waveforms ([helper.md](helper.md#pen)).
  Without the helper, the continuous haptics need `surface-pen-feedback`[^pen-feedback] and the cover coupling
  has to be done by hand ([research/gaps/pen-vendor-exchange.md](research/gaps/pen-vendor-exchange.md)).
- **Pen in drawing applications.** Writing, the barrel button and the eraser end work. After erasing, the
  application may keep showing the eraser cursor when the pen is taken away; it does nothing.
- **Cameras.** Both work with the patched libcamera, the rear one with autofocus; the front sensor always runs its
  full-resolution mode at about 28.6 fps. Colours are uncalibrated (low saturation). Ubuntu 24.04 has no camera
  stack that works.
- **IR camera.** Only with this repository's kernel (NixOS, or built from source): a 10-bit monochrome camera
  with its IR illuminator. Not in `sp9-dkms`, so not on the packaged routes. No face unlock is set up.
- **Speakers.** The volume control you move is the "Speakers" filter sink, which the platform files make the
  default. The raw sink behind it is kept at 100 %; leave it there.
- **Microphones.** The platform files set the first-use gain to +30 dB because the PipeWire default (+60 dB)
  clips.[^mic-gain] For calls there is a separate source, "Microphone (echo cancelled)", which has to be selected
  in the application. It removes the echo, but while the speakers play it also cuts most of your own voice
  (observed). Call quality is unverified.
- **Rotation.** The screen follows the device in a compositor that reads iio-sensor-proxy (observed). Whether
  your desktop holds the orientation while the cover is attached is the desktop's business.
  If rotation stops after suspend, check whether the kernel includes patch 0038.
  The [full kernel](../kernel/README.md) includes it. The DKMS packages do not.
- **Touch.** Works in everyday use with `sp9-digitizerd` (observed). With its thresholds light taps and
  three-finger swipes are all caught, a palm is ignored while the pen hovers, and touch comes back after
  resume (measured). Touch does not wake the device from suspend.
- **Type Cover.** Keys, touchpad, the function row, and detaching and reattaching worked once, on Ubuntu 26.04
  (observed); the repeated detach test has no record.
- **Buttons, external monitor.** With the Type Cover detached (tablet use), the power and volume buttons work
  (observed). An external monitor shows a picture on either USB-C port (observed); two screens over DP MST and
  audio over the monitor work (measured + observed). With an external monitor plugged in, closing the cover
  does not suspend: logind treats the device as docked.
- **Standby power.** On battery s2idle draws about 190 mW, 2–4 times what Windows draws in standby (measured);
  where the difference goes is not known yet.
- **Hibernation.** Not available with zram swap only, the layout tested here.
- **Heat.** Under sustained load the surface gets hotter than on Windows, which lowers the power limit at a
  lower skin temperature.
- **Firmware updates** come through Windows Update, if Windows is kept. A firmware update can put Windows Boot Manager first in the
  boot order again;[^boot-order] `efibootmgr -o` or the UEFI boot configuration restores it.

[^pen-pairing]: By hand: hold the tail button until the pen is in pairing mode and pair it with a
    `NoInputNoOutput` agent. The pen disconnects after about 80 s without use, and a pen paired this way does not
    reconnect; it has to be put in pairing mode again.

[^pen-feedback]: From [userspace/pen](../userspace/pen/README.md); on NixOS the option
    `hardware.surface-pro-9.pen.feedbackService`.

[^mic-gain]: It applies only to an account with no stored volume; on an account that already recorded at 100 %
    run `wpctl set-volume @DEFAULT_AUDIO_SOURCE@ 32%`.

[^boot-order]: Not observed on the test device.

## What was verified

- **Containers:** every package builds in the distribution's official container,[^containers] passes lintian or
  namcap, installs, has its files checked, runs its daemons without the hardware, and is removed without leaving
  a file behind. The repositories are signed and read back by apt and pacman. `sp9-dkms` is built and installed
  against linux-surface's real kernel and header packages ([dkms/README.md](../dkms/README.md)), `sp9-libcamera`
  against each distribution's PipeWire except Ubuntu 24.04's
  ([packaging/libcamera/README.md](../packaging/libcamera/README.md)).
- **Device:** NixOS in depth ([hardware-status.md](hardware-status.md)); one run for each release marked “Once” in the
  [support table](install.md#support).
- **Unverified:** Ubuntu 26.10 and Debian testing on the device; on any packaged release, Secure Boot with the DKMS
  key enrolled through MokManager, installing from the signed repositories, and moving to a new linux-surface
  kernel release. That the files behave there as under NixOS is inferred. The source route was never followed, and
  its kernel build script has not been run to completion.

[^containers]: Ubuntu 24.04, 26.04, 26.10, Debian 13, Debian testing and Arch. The checks cover units, rules,
    D-Bus, polkit, desktop and AppStream files; the helper runs with fake backends, the touch daemon waits for its
    device.
