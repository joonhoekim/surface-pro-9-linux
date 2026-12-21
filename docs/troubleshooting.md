# Troubleshooting after installation

## A settings page is missing or a change does not stick

Run `sp9-ctl status` in an active local session.

- If `Device` differs from `surface-pro-9`, another device's helper may be running. If it matches, check
  `Features`. The [settings app](helper-reference.md#settings-app) hides pages for unavailable features.
- If a change prompts for a password, check [which actions require administrator authentication](helper.md#permissions).
- If settings reverted after a manual edit, check `/etc/sp9/helper.toml` **before changing another setting**.
  A syntax or type error makes the helper use defaults. The next change
  [saves the original as `helper.toml.bad` and overwrites the file](helper.md#settings-and-state).

## Several devices stopped working after a kernel update

Compare `uname -r` with the [expected kernel](install.md#check-the-installation).
On Debian, Ubuntu or Arch with the helper, run `sp9-ctl packages`.

- `not covered` means DKMS skipped that build. Check [which fixes are missing](install-reference.md#kernel-updates).
- For `failed`, read the build log at the path shown. For `installed` with `not loaded`, check Secure Boot.
  [Debian and Ubuntu](install-debian-ubuntu.md#4-kernel-modules-sp9-dkms-and-secure-boot) and
  [Arch](install-arch.md#4-kernel-modules-sp9-dkms-and-secure-boot) have different Secure Boot requirements.

## Touch and pen both stopped responding

If you use iptsd, check that [only one daemon reads the digitizer](digitizerd.md#installation-and-operation).
For `sp9-digitizerd`, run `systemctl status sp9-digitizerd.service`.

- If it is running, [capture the stall before suspending or rebooting](digitizerd.md#when-touch-and-pen-stop-together).
  Review the logs before sharing them. They may contain the pen's Bluetooth address.
- If it failed, check [the journal for hidraw or uinput errors](digitizerd.md#troubleshooting).

## The pen writes but does not vibrate

Writing works without Bluetooth. Haptics require pairing. With the helper, run `sp9-ctl pen status`.

- If the pen did not connect through the cover, look up [`CoupleResult`](helper-reference.md#coupling-results).
- If connected, check `InkFeedback`. [Inking haptics](helper.md#inking-haptics) are off by default.
  **Do not run speed feedback alongside `surface-pen-feedback`.**

## An app cannot find the front or rear camera

Ubuntu 24.04 [has no working camera stack](install-debian-ubuntu.md#5-cameras-experimental).
With `sp9-libcamera`, run `/usr/lib/sp9-libcamera/bin/cam -l`. On NixOS or a source installation
with the patched libcamera, run `cam -l`.

- If a camera is missing, check the optional package on [Debian and Ubuntu](install-debian-ubuntu.md#5-cameras-experimental)
  or [Arch](install-arch.md#5-cameras-experimental). On NixOS, check the [module defaults](install-nixos.md#4-enable-this-repositorys-module-and-kernel).
- If both appear, check whether the app uses PipeWire. With `sp9-libcamera`,
  [the distribution's own `cam` still uses its original library](../packaging/libcamera/README.md#risks-and-limits).

## Still unsure of the cause?

Run the [post-install check](install.md#diagnostic-checks) and read `summary.txt`.
**Review the report before [sharing results](install.md#report-what-you-see).** The kernel log and ACPI
tables still describe your machine.
