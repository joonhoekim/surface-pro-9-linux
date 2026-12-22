# Changelog

All notable changes to this project are recorded here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project uses
[Semantic Versioning](https://semver.org/spec/v2.0.0.html): one version for the whole repository, tagged
`vX.Y.Z` ([docs/releasing.md](docs/releasing.md)). The kernel and libcamera keep their upstream versions; what
a release fixes is the set of patches on them.

## [Unreleased]

### Fixed

- Kernel patch 0038 restores accelerometer reports when the desktop releases the sensor just before
  suspend. Automatic rotation could stop working after resume. The fix is in the full kernel series
  and is not included in `sp9-dkms`.

## [0.2.2] - 2026-12-20

Also delivers the `0.2.1` digitizer fixes: stale force confirmations expire and hover is smoothed
separately from ink ([details](https://joonhoekim.github.io/surface-pro-9-linux/docs/digitizerd/#15-hover-noise-and-stale-force-confirmations)).
The `0.2.1` tag did not publish packages.

### Added

- Reviewed DKMS inputs for linux-surface 7.3.9, Debian and Arch revisions 1–3, with CI container
  build and install tests on Ubuntu 24.04, Ubuntu 26.04, Debian 13 and Arch. Hardware behaviour on
  these kernels has not been tested.

### Fixed

- Release DKMS checks use only pinned, reviewed targets; daily and explicit manual runs still track new
  upstream kernels and fail on unreviewed changes. A rejected candidate no longer suppresses other
  candidates' tests. Tag releases no longer start a duplicate standalone DKMS run.
- DKMS rebases preserve the newer kernels' camera configuration, registry groups and Bluetooth locking.
  Per-kernel module lists leave the charger to the stock kernel where both fixes are upstream,
  while the same package still builds its replacement for older kernels. Source review, exact release
  matching and build/install checks remain.

## [0.2.1] - 2026-12-20

### Fixed

- `sp9-digitizerd`: expire stale force confirmations so isolated signals cannot accumulate into a press or
  restart contact after release. In a hover-and-finger-tap replay, spurious contact samples fell from 1238 to 3;
  residual raw-signal errors remain ([digitizer daemon](docs/digitizerd.md#hover-noise-and-stale-force-confirmations)).
- `sp9-digitizerd`: smooth hover separately with an adaptive filter and resting-position lock, and do not
  extrapolate hover noise. Contact bypasses the hover filter; ink prediction is unchanged. Fixed-hover replay
  reduced the 95th percentile sample-to-sample motion from 0.482 mm to 0.020 mm; pointing feel is not yet verified.

## [0.2.0] - 2026-12-16

### Added

- **DKMS for linux-surface 7.3.5 and 7.3.6** (`debian-7.3.5-1`, `debian-7.3.6-1`, `arch-7.3.5-1`,
  `arch-7.3.6-1`; container-tested only). These releases read the adapter rating themselves
  (`dptf/adapter_rating_mw`), so `sp9-dkms` leaves out patch 0010 there, and patch 0012 is applied in a form
  rebased onto their registry. The generator gained `ALT_PATCHES`, `SUPERSEDED` and alternatives in
  `LS_PATCHES`. The helper reads either adapter rating file.

- **IR camera** (ST VD55G0), with this repository's kernel only (NixOS module or a source build; not in
  `sp9-dkms`): kernel patches 0027 (ipu-bridge entry), 0028 (ST's driver as adapted in linux-surface/kernel#164,
  with Surface Pro 9 changes) and 0029 (IR illuminator on sensor GPIO 1, 10-bit output), and
  `CONFIG_VIDEO_VD55G0=m` in `sp9.config`. It delivers 10-bit monochrome frames through libcamera and the
  illuminator lights a dark room; face sign-in is not provided. Test CAM-8.
- Kernel patch 0030: the IPU6 captures packed and 8-bit formats intact on this device (they were truncated on
  both camera ports); 0031 offers the IR camera's 8-bit output again.
- Kernel patch 0032: `intel_pmc_core`'s `substate_requirements` debugfs file reads back on Alder Lake-L (it was
  empty). Not in `sp9-dkms`.
- Kernel patch 0033 (also in `sp9-dkms`): touch and pen no longer stop for good when ithc misses one RX
  interrupt. The driver processes data that is still pending after an interrupt and checks for pending data
  without an interrupt every 500 ms. New tools: `tools/linux/digitizer-snapshot.sh` (where touch and pen input
  stops), `tools/linux/ithc-rearm.sh` (brings input back on kernels without 0033) and
  `tools/linux/ithc-miss-test.sh` (makes the THC miss its interrupts on purpose).
- `tools/linux/kmod-dev.sh prepare` works without the kernel's `dev` output when MODVERSIONS and RANDSTRUCT are
  off, using `/proc/config.gz`.
- Standby power research ([docs/research/control/standby.md](docs/research/control/standby.md) section 12): what
  keeps S0i3.0 from being entered (MainPLL and Fast XTAL stay on) and the 17 causes ruled out.
- Speaker volume research ([audio.md](docs/research/gaps/audio.md) G9): the Windows slider scale, read per
  percentage and recorded acoustically, and the Linux measurements of the new scale. New tools:
  `tools/windows/volume-curve.ps1`, `tools/windows/volume-acoustic.py`, `tools/linux/volume-curve.py`. Test AUD-7.
- Camera research ([camera.md](docs/research/gaps/camera.md) 6.5, 6.6): Windows rear autofocus and the exposure,
  ISO and white balance it chooses for a scene; the same scene on Linux (half the brightness on the rear, far more
  noise, no lens shading correction); the image orientation of both cameras; the lens noise of the VCM timing; and
  the colour correction and lens shading data of the Windows tuning files.
  New tools: `tools/windows/camera-trace.ps1`, `tools/linux/cam-ref.sh`, `cam-ref-compare.py`, `aiqb-dump.py`,
  `aiqb-tuning.py`, `vcm-noise.py`.
- Kernel patches 0034 (ov5693 horizontal flip polarity, from the linux-media list), 0035 (dw9800k VCM timing
  against lens ringing), 0036 (slower lens moves when the camera starts and stops) and 0037 (the lens moves from where it is when the
  camera starts). Not in `sp9-dkms` yet.
- libcamera patches 0011–0021: lens shading gains up to 8, exposure and white balance that account for the lens
  shading tables, flare subtraction, contrast after the gamma, noise reduction and sharpening, a hill-climbing
  autofocus, exposures up to 50 ms with digital gain, and tuning files with the module calibration of the Windows
  driver ([camera.md](docs/research/gaps/camera.md) 6.7).
- libcamera patches 0022–0027: chroma noise filtered on a mipmap level, flare and lens shading taken out of the
  exposure and white balance statistics, a temporal noise filter, no dots from defective pixels and sharpening, and
  the full sensor resolution for the GPU software ISP ([camera.md](docs/research/gaps/camera.md) 6.8).
- libcamera patches 0028–0033, not yet tested on a Surface Pro 9: the first white balance result is applied at once,
  the first frame is processed with parameters, the lens shading table is loaded again in each session, and the
  autofocus checks its result, waits for the exposure and starts where the previous session focused
  ([userspace/libcamera](userspace/libcamera/README.md)).

### Changed

- The speaker filter sink applies the Windows volume scale (gain = slider^1.7) instead of PipeWire's cubic one,
  so the lower half of the slider is no longer almost silent. Measured on the digital path and at 1 kHz with the
  internal microphones; the low end of the slider is not yet checked by listening. A stored volume is read as the same percentage, so it is
  louder at first (+7.8 dB at 50 %).

### Fixed

- `sp9-digitizerd`: short swipes scroll as far as the finger moves instead of being cut short or taken for a tap. A contact that is
  down is followed below the activation threshold (`touch.contacts.hold_threshold`), and a jump of its angle no longer holds back its
  position.

## [0.1.0] - 2026-11-21

The first release. The hardware status is in [README.md](README.md) and
[docs/hardware-status.md](docs/hardware-status.md); a part is listed as working only where it was measured or
observed on the device. Of the 20 parts in the README's table, 16 work, 3 work with a caveat (speakers at full
volume, heat under sustained load, standby) and the IR camera does not work.

### Added

#### Kernel and drivers

- **Kernel**: stable v7.3.4 + linux-surface's 7.3 series + 26 patches in [`kernel/patches`](kernel/README.md)
  (6 upstream backports, 4 from a pending linux-surface pull request, 16 local), with a config fragment and
  [PROVENANCE.md](kernel/PROVENANCE.md). They cover the cameras (IPU6 bridge, OV5693, OV13858, DW9719 focus
  motor, INT3472 clock), USB-C through the Surface UCSI HID transport, the charger's adapter rating, the SAM RTC
  node and fan floor, the Type Cover's Fn usages, mic-mute key and keyboard backlight, the touch controller's
  feature responses, PSR2 off on this panel, and the pen's LE legacy OOB pairing (refused when the peer does not
  answer with the OOB flag, instead of falling back to Just Works) and reconnection.
- **DKMS packages** `sp9-dkms` and `sp9-dkms-bluetooth`, which build the patched modules for linux-surface's
  packaged kernels ([dkms/README.md](dkms/README.md)).

#### User space

- **Device helper** `sp9-helperd` with `sp9-ctl` and the settings app `sp9-settings`: power limits per profile,
  fan, battery, keyboard backlight, PSR policy, touch and pen settings, pen haptics, cover coupling of the pen,
  diagnostics ([docs/helper.md](docs/helper.md)). `--version` reports the project version, with a `git describe`
  suffix on development builds.
- **sp9-digitizerd**, a touch and pen daemon for this digitizer derived from iptsd, which keeps its input devices
  across suspend ([docs/digitizerd.md](docs/digitizerd.md)).
- **iptsd patches** 0001–0017 for the Slim Pen 2's position, tilt, contact, pressure and filtering
  ([userspace/iptsd](userspace/iptsd/README.md)).
- **libcamera patches** 0001–0010 for libcamera 0.8.0: frames on this device, no purple lines, a settling
  exposure, rear autofocus ([userspace/libcamera](userspace/libcamera/README.md)).
- **Platform files**: iptsd preset, libinput quirk, sensor udev rule, initramfs module lists, kernel command
  line, PSR1 through i915 debugfs (no tainting kernel parameter), speaker filter chain and microphone settings,
  optional codec pin patch ([userspace/platform](userspace/platform/README.md)).
- **Pen tools** `pen-haptic`, `surface-pen-connect`, `surface-pen-feedback` ([userspace/pen](userspace/pen/README.md)).

#### Distributions

- **NixOS**: the module `nixosModules.default` (`hardware.surface-pro-9.*`) and the flake packages `kernel`,
  `surface-pen-tools`, `sp9-helper`, `sp9-digitizerd`, `libcamera`, `pipewire`, `wireplumber`
  ([docs/nixos.md](docs/nixos.md)).
- **Debian, Ubuntu and Arch packages** (`sp9` and its parts, `sp9-cmdline`, `sp9-libcamera`, the keyrings),
  published as signed apt and pacman repositories with each release ([packaging/README.md](packaging/README.md)).

#### Documentation

- Installation pages: [docs/install.md](docs/install.md) (what an installation consists of, the support table,
  the checks afterwards), the shared preparation ([docs/install-prepare.md](docs/install-prepare.md)), and one
  page each for [Debian and Ubuntu](docs/install-debian-ubuntu.md), [Arch Linux](docs/install-arch.md),
  [NixOS](docs/install-nixos.md) and [installing from source](docs/install-from-source.md).
- The test plan and results, research notes on how the device behaves under Windows and where Linux differs, and
  the measurement tools in [`tools/`](tools/README.md). The website shows the documents with their footnotes in a
  side panel.

### Known issues

- Supported distributions: NixOS, Ubuntu 26.04 and Debian 13; Arch works on the device, best effort. Debian testing
  and Ubuntu 26.10 are built and install-tested in containers only.
- A linux-surface kernel release that `sp9-dkms` does not list runs the stock modules; hold the kernel until it is
  listed ([docs/install.md](docs/install.md#kernel-updates)).
- The packaged route was run on the device once each on Ubuntu 26.04, Debian 13 (with `sp9-libcamera` and
  PipeWire 1.6 from trixie-backports) and Arch (mkinitcpio unified kernel image, systemd-boot), all with Secure Boot
  off ([docs/test-results.md](docs/test-results.md#ubuntu-2604-packaged-route)). Secure Boot with the DKMS key
  enrolled, installing from the signed repositories and the source route are untested on the device.
- Ubuntu 24.04 is not a supported target: it works without cameras (no `sp9-libcamera` for it; its libcamera 0.2
  finds no camera), and WirePlumber 0.4 ignores the speaker and microphone rules, so the speaker protection filter
  is not the default sink ([its table](docs/test-results.md#ubuntu-2404-packaged-route)).
- Debian and Ubuntu: dkms recommends a distribution kernel's headers, which `linux-headers-surface` does not
  provide, so with recommends apt installs headers nothing uses. Section 1 of
  [docs/install-debian-ubuntu.md](docs/install-debian-ubuntu.md) says how to avoid or remove them.
- The pen keeps one bond per host address, and all systems on the device share the Bluetooth controller: coupling
  the pen on another installed system (Windows or another Linux) breaks this system's bond, which the helper does
  not detect. Put the pen in the cover and run `sp9-ctl pen couple --force`
  ([docs/helper.md](docs/helper.md), the section on the pen).
- The helper's guard for a coupling link that comes up through the pen's private address is tested with fakes
  only ([docs/research/gaps/pen-vendor-exchange.md](docs/research/gaps/pen-vendor-exchange.md) section 2.5).
  Patch 0023's refusal of a pairing without the OOB flag is verified on the device.
- Most local kernel patches are marked unverified in [PROVENANCE.md](kernel/PROVENANCE.md); the IR camera has no
  driver; tests that need a person or a second device are open ([docs/test-results.md](docs/test-results.md)).

[Unreleased]: https://github.com/joonhoekim/surface-pro-9-linux/compare/v0.2.2...HEAD
[0.2.2]: https://github.com/joonhoekim/surface-pro-9-linux/compare/v0.2.1...v0.2.2
[0.2.1]: https://github.com/joonhoekim/surface-pro-9-linux/compare/v0.2.0...v0.2.1
[0.2.0]: https://github.com/joonhoekim/surface-pro-9-linux/compare/v0.1.0...v0.2.0
[0.1.0]: https://github.com/joonhoekim/surface-pro-9-linux/releases/tag/v0.1.0
