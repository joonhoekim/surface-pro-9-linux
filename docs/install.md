# Installing

For a first installation on a Surface Pro 9, start with Windows and the disk. If Linux is already installed,
go straight to your distribution below. See [support](#support) for tested releases and camera availability.

## The steps

1. [Prepare the device](install-prepare.md). Back up your files and save the BitLocker recovery key before
   changing partitions or UEFI settings.
2. **Install Linux** in the free space with the distribution's installer. Keep the EFI system partition.
   The NixOS guide includes this step.
3. **Follow one guide** to install the kernel and device support.

| Guide | What to install |
|---|---|
| [NixOS](install-nixos.md) | This repository's kernel and module from its flake |
| [Debian and Ubuntu](install-debian-ubuntu.md) | linux-surface's kernel and this project's apt packages |
| [Arch Linux](install-arch.md) | linux-surface's kernel and this project's pacman packages |
| [From source](install-from-source.md) (other distributions) | Build this repository's kernel locally and run the install scripts |

**Reboot once after installing the components**, then [check the installation](#check-the-installation).
The kernel command line, initramfs, PSR and kernel modules take effect at boot.

## Support

| Release | Support | On the device | Cameras (`sp9-libcamera`) |
|---|---|---|---|
| NixOS | Supported | Extensively, internal disk, dual boot[^nixos] | yes (module) |
| Ubuntu 26.04 | Supported | Once[^once] | yes |
| Debian 13 | Supported | Once[^once] | yes, with trixie-backports (PipeWire 1.6) |
| Arch Linux | Works, best effort[^arch] | Once[^once] | yes |
| Ubuntu 24.04 | Works without cameras, outside the support target | Once[^once] | no: neither camera works[^ubuntu-2404] |
| Ubuntu 26.10, Debian testing | Best effort | Containers only | yes |
| Any other ([from source](install-from-source.md)) | Best effort | Never | by hand |

Each packaged release gets a build of every applicable package. [Report your results](#report-what-you-see)
for any distribution.

[^nixos]: The device this project is developed on runs it; the measurements in
    [hardware-status.md](hardware-status.md) were made on it.

[^once]: One pass from an SD card in a USB card reader, Secure Boot off, packages built locally. Not covered:
    installing to the internal NVMe disk, dual boot, disk encryption, standby power with the NVMe disk. Results:
    [Ubuntu 26.04](test-results.md#ubuntu-2604-packaged-route), [Debian 13](test-results.md#debian-13-packaged-route),
    [Arch](test-results.md#arch-linux-packaged-route), [Ubuntu 24.04](test-results.md#ubuntu-2404-packaged-route).

[^arch]: A rolling release: `sp9-dkms` is built for exact linux-surface kernel releases, and linux-surface's Arch
    kernel moves to a new one often ([kernel updates](#kernel-updates)).

[^ubuntu-2404]: There is no `sp9-libcamera` for it, and its libcamera 0.2 finds no camera. Its WirePlumber 0.4
    ignores the speaker and microphone rules, so the speaker protection filter does not attach.

### What was verified

All packaged releases were checked in containers. Device tests of the packages used locally built packages
on an SD card with Secure Boot off. See [test coverage and untested steps](install-reference.md#what-was-verified),
including the unverified source build.

## Check the installation

After rebooting, check which kernel is running.

```sh
uname -r
cat /proc/cmdline
```

| Installation | `uname -r` | Kernel command line |
|---|---|---|
| NixOS | 7.3.4 | Neither `pci=hpiosize=0` nor `i915.enable_psr` |
| From source | 7.3.4-sp9 | Same as NixOS |
| Debian, Ubuntu, Arch | Contains `surface` | `pci=hpiosize=0` if `sp9-cmdline` took effect |

With the helper, run `sp9-ctl status` to see all daemon properties. Look for `Device` set to `surface-pro-9`.
On packaged installations, `sp9-ctl packages` shows versions, the running kernel's DKMS modules and the update
command. If it says "not covered", see [kernel updates](#kernel-updates).

For PSR, rotation, cameras or a full report, follow the [diagnostic checks](#diagnostic-checks).
Use the [test plan](test-plan.md) to check that the hardware works.

## Known limits you will meet first

Drawing works without Bluetooth. Pair the pen for the tail button, battery level and haptics. For volume,
use the "Speakers" filter and leave the raw sink at 100 %. Touch does not wake the device from suspend.
See [device behaviour and workarounds](install-reference.md#known-limits-you-will-meet-first) for cameras,
audio, power, firmware and other limits.

## What an installation consists of

[Compare the components](install-reference.md#what-an-installation-consists-of) for each installation method.
The package manager or Nix handles downloads and installation.

### The packages

`sp9` installs the platform files, helper and touch daemon, replacing iptsd. apt installs recommended packages
by default. On Arch, name them explicitly. See the [package list](install-reference.md#the-packages) for
optional features and dependencies.

### Kernel updates

NixOS pins the kernel in the flake. On Debian, Ubuntu and Arch, check `/usr/src/sp9-*/kernels` before
upgrading. To keep the patches, hold the kernel until `sp9-dkms` lists the new release. Otherwise DKMS skips
the build and the stock modules load. See [how to hold the kernel and which fixes you lose](install-reference.md#kernel-updates).

## Diagnostic checks

Check PSR and the accelerometer rule. With the patched libcamera 0.8.0, `cam -l` should list both cameras.

```sh
sudo cat /sys/kernel/debug/dri/0000:00:02.0/i915_edp_psr_status    # "PSR mode: PSR1 enabled"
cat /sys/bus/iio/devices/iio:device*/in_accel_hysteresis 2>/dev/null   # 0: the sensor rule applied
```

For a read-only **post-install check**, run the command for your system.[^check-path] It collects everything
that can be checked unattended on any distribution. Read `summary.txt` first, then the file for each area
in `~/sp9-check-<host>/`.

| System | Command |
|---|---|
| Debian, Ubuntu | `sudo /usr/libexec/sp9-helper/post-install-check.sh` |
| Arch | `sudo /usr/lib/sp9-helper/post-install-check.sh` |
| NixOS, from source | `sudo tools/linux/post-install-check.sh` from the repository root |

```sh
less ~/sp9-check-*/summary.txt
```

With the helper, `sp9-ctl diagnostics` runs the same collector and produces a tar.gz report.

Each line in the summary shows `MATCH`, `DIFF`, `MISSING`, `INFO` or `SKIP`. A skipped check needs root
or a missing tool. `MATCH` means the value agrees with the research notes. Confirm actual behaviour
with the [test plan](test-plan.md).

**Read the report before sharing it.** The collector masks MAC addresses, UUIDs, serial numbers and Wi-Fi
network names. It omits the names of paired Bluetooth devices other than the pen. The kernel log,
ACPI tables and firmware versions still describe your machine.

[^check-path]: The `sp9-helper` package installs the script. On NixOS or when installing from source,
    use a clone of the repository (`git clone https://github.com/joonhoekim/surface-pro-9-linux`).

## Report what you see

On-device results help verify outstanding items. Debian testing and Ubuntu 26.10 have no device results yet.

- For one [test plan](test-plan.md) item, use the
  [Test result](https://github.com/joonhoekim/surface-pro-9-linux/issues/new?template=test-result.yml) issue form.
- For a broader account of your device, post in
  [Device reports](https://github.com/joonhoekim/surface-pro-9-linux/discussions/categories/device-reports).

Include the distribution and release, `uname -r`, `sp9-ctl packages`,[^packages-output] whether Secure Boot
is on and the DKMS key enrolled, and which touch daemon runs (`sp9-digitizerd` or iptsd). For cameras,
say whether `sp9-libcamera` is installed. Describe what you measured or saw as the test plan specifies.

The [diagnostic checks](#diagnostic-checks) collect most of this. [Review the output](../CONTRIBUTING.md)
before posting it.

[^packages-output]: Package versions, which `sp9-dkms` modules are loaded, the Secure Boot advice if any.
