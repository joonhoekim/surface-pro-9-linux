# Repository layout

For an installation, start with the [distribution guides](install.md). To change the project, find the component
below and read the [contribution guide](../CONTRIBUTING.md) before submitting a patch.

## Kernel and distribution packages

| Task | Start here |
|---|---|
| Review or build the kernel | [Patch series and configuration](../kernel/README.md) · [Origin and status of each patch](../kernel/PROVENANCE.md) |
| Build modules for the linux-surface kernel | [DKMS packages and supported kernels](../dkms/README.md) |
| Build, test or publish packages | [Debian, Ubuntu and Arch packaging](../packaging/README.md) · [libcamera packaging](../packaging/libcamera/README.md) · [Release procedure](releasing.md) |
| Change NixOS integration | [Module options and flake outputs](nixos.md) · [flake.nix](../flake.nix) · [nix/module.nix](../nix/module.nix) |

## Device services and settings

| Component | Files and documentation |
|---|---|
| Device helper | [Settings app and CLI](helper.md) · [D-Bus service and permissions](helper-reference.md) |
| Touch and pen | [sp9-digitizerd](digitizerd.md) · [Digitizer library](../helper/crates/sp9-digitizer/README.md) · [iptsd patches](../userspace/iptsd/README.md) |
| Slim Pen 2 prototypes | [Haptics, connection and speed feedback tools](../userspace/pen/README.md) |
| Cameras | [libcamera patches for exposure, image processing and rear autofocus](../userspace/libcamera/README.md) |
| Shared platform settings | [Audio filters, touch preset, initramfs, kernel parameters and installer](../userspace/platform/README.md) |

## Measurements and research

- Identify a component in the [hardware inventory](hardware.md) or the [Windows device lists](reference/README.md).
- [Compare Linux with Windows](research/gaps/README.md) or look up how Windows controls
  [power and cooling](research/control/power-thermal.md), [standby](research/control/standby.md),
  [charging](research/control/battery-charging.md), [the display](research/control/display.md),
  [input](research/control/input.md), [the Type Cover](research/control/typecover.md) and [cameras](research/control/camera.md).
- [Collect data](../tools/README.md), [run a test](test-plan.md) and [compare results](test-results.md).
