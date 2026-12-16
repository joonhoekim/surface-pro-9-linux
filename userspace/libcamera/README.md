# userspace/libcamera

Patches for [libcamera](https://libcamera.org) 0.8.0: what the two cameras of the Surface Pro 9 need from the
simple pipeline handler and its software ISP (SoftISP). With an unpatched libcamera the processed image has
purple lines at a fixed spacing, the exposure is off or swings, the rear camera has no focus control, and
0.8.0 delivers no frames at all on this device. The measurements behind each patch are in
[docs/research/gaps/camera.md](../../docs/research/gaps/camera.md), section 6, and in the patch headers.

The NixOS module (`hardware.surface-pro-9.camera.libcamera`, on by default) builds libcamera 0.8.0 with these
patches and PipeWire and WirePlumber against it ([`nix/libcamera.nix`](../../nix/libcamera.nix),
[`nix/pipewire-libcamera.nix`](../../nix/pipewire-libcamera.nix)); `camera.mainsFrequency` selects the 50 Hz
flicker period. On another distribution apply them to the libcamera 0.8.0 sources in the order of their numbers
(`git am` or `patch -p1`). The sensor gain ranges are also corrected in the kernel (patches 0025 and 0026 of
[`kernel/`](../../kernel/README.md)); the tuning files of 0010 carry the same limits, so the patched libcamera
behaves the same on a kernel without them.

The patches are changes to libcamera and carry the licence of the files they touch: LGPL-2.1-or-later for the
library and the IPA module, BSD-2-Clause for the debayer shader `bayer_unpacked.frag`, CC0-1.0 for the meson
build files and the tuning files ([REUSE.toml](../../REUSE.toml) has it per patch).

| Patch | What it does |
|---|---|
| `0001` Revert "libcamera: pipeline: simple: Prefer CSI2 packed bayer formats over unpacket formats" | Reverts the preference for CSI-2 packed Bayer formats that 0.8.0 introduced. On this device the IPU6 ISYS returns every packed buffer with the error flag, for both sensors, and no frame reaches the application. The unpacked formats work |
| `0002` libcamera: software_isp: debayer_egl: Debayer pixel for pixel and scale in a second pass | The GPU debayer scaled the whole input into the output with nearest-texel lookups; where a lookup fell on a texel boundary the pixel got the colours of the wrong Bayer site: magenta lines every 480 pixels at 1920x1080. It now debayers the centred area with the aspect ratio of the output pixel for pixel and scales in a second pass (bilinear, mipmaps below 70 %). The statistics, which were taken from the top-left corner of the input, come from the same area, so exposure and white balance follow what the output shows |
| `0003` libcamera: sensor: Add control delays for ov5693 and ov13858 and the ov13858 black level | Control delays of two frames for exposure and analogue gain of both sensors (measured; the default assumed one frame for the gain), and the black level of the OV13858 |
| `0004` libipa: agc: Take analogue gain limits and a flicker period from the tuning data | `minAnalogueGain` and `maxAnalogueGain` in the tuning data narrow the gain range to what the sensor follows. `flickerPeriod` keeps an exposure time that reaches the mains flicker period at a whole number of periods |
| `0005` ipa: softisp: agc: Fix the luminance estimate of dark frames and the loop delay | Three defects that made the exposure oscillate after a start or a change of light: the luminance estimate of dark frames (the gain it asked for grew without bound), a loop delay of one frame that split the regulation into two alternating loops, and the black first frame of a stream sending the exposure to its maximum |
| `0006` libcamera: software_isp: swstats_cpu: Keep the histogram index in range | Clamps the histogram index: a corrupt frame can carry values beyond its bit depth |
| `0007` libcamera: software_isp: Add focus statistics | A contrast figure for autofocus in the SoftISP statistics: squared differences of neighbouring green pairs over the central half of the image, relative to the brightness |
| `0008` libcamera: software_isp: Let the IPA move the focus lens | The IPA module gets the controls of the focus lens and can move it. The lens device is closed while the camera is not streaming, so that an idle session (WirePlumber) does not keep the lens and the rear sensor powered |
| `0009` ipa: softisp: Add a contrast detection autofocus | The `Af` algorithm: a coarse scan from the far end, a fine scan around the peak, the interpolated maximum as the result; continuous mode scans again when the scene changes. Controls `AfMode`, `AfTrigger`, `LensPosition`; metadata `AfState`, `LensPosition`, `FocusFoM` |
| `0010` ipa: softisp: Add tuning files for ov5693 and ov13858 | Tuning files for the two sensors: gain limits (OV5693 1x–62x, OV13858 1x–15.5x), the lens range of the rear camera (400–800), the flicker period of 60 Hz mains |
| `0011` libcamera: software_isp: Allow lens shading gains up to 8 | Lens shading gains in UQ3.5 instead of UQ2.6: the corners of the rear module need up to 7.5 |
| `0012` ipa: softisp: agc: Account for the lens shading gain | The statistics are taken before lens shading correction; the exposure regulation stretches the histogram by the mean gain of the table so that the image does not end up too bright |
| `0013` ipa: softisp: blc: Subtract veiling flare | `flareQuantile` in the tuning data: the level of that share of the darkest pixels above the black level is subtracted as flare |
| `0014` libcamera: shaders: Apply the contrast curve after the gamma | The contrast S-curve is centred on mid grey of the encoded output instead of on linear values |
| `0015` ipa: softisp: adjust: Take default contrast and saturation from tuning | `contrast` and `saturation` in the tuning data set the values a camera starts with |
| `0016` libcamera: software_isp: Add noise reduction and sharpening | A last GPU pass at the output size: a bilateral filter on the luma, a luma-guided filter on the chroma and an unsharp mask that keeps only detail above the noise. The `Denoise` algorithm sets its strength from the total gain and the tuning data; the lens shading gain at each pixel raises it locally |
| `0017` ipa: softisp: af: Climb the contrast from the current position | Autofocus climbs from the lens position it is at instead of scanning the whole range: about 0.7 s and short lens moves on the rear camera instead of 2.3 s. It starts once the exposure has settled and treats contrast changes within 8% as noise |
| `0018` ipa: softisp: awb: Account for the lens shading gains | The white balance scales the colour means by the mean gain of each channel of the lens shading table, which is not the same in every channel |
| `0019` ipa: softisp: Allow exposures longer than the default frame | With `maxFrameDuration` in the Agc tuning data the regulation extends the vertical blanking for exposures longer than the default frame (33 ms on both sensors) |
| `0020` ipa: softisp: agc: Apply the digital gain | The gain the regulation asks for beyond the sensor's analogue gain is applied with the colour gains |
| `0021` ipa: softisp: Calibrate ov5693 and ov13858 for the Surface Pro 9 | Colour gains, lens shading tables and colour matrices from the module calibration of the Windows driver, noise reduction, flare and contrast, exposures up to 50 ms (20 fps) before the highest gain |
| `0022` libcamera: software_isp: Filter the chroma on a mipmap level | The chroma noise left after the colour correction is blotches a few to sixteen pixels wide; the chroma is filtered on mipmap level 2 of the denoise input, guided by the luma of the output pixel. Coarse chroma noise of the rear camera from 0.05 to 0.004, as in the Windows output |
| `0023` ipa: softisp: Correct the statistics for the flare and the lens shading | The exposure and white balance statistics subtract the flare the shaders subtract, and the lens shading correction counts with the harmonic mean of its gains |
| `0024` libcamera: software_isp: Add a temporal noise filter | Each output pixel is averaged with the previous output where the two differ by no more than the noise; moving parts keep the new frame. Off unless the tuning sets `temporal` |
| `0025` ipa: softisp: Turn on the temporal noise filter for the Surface Pro 9 | A weight of 0.35 for the new frame: frame to frame noise of a still scene about 35% lower |
| `0026` libcamera: shaders: Remove isolated pixels in the denoise pass | The luma of a pixel stays within the range of its 8 neighbours, and the sharpening overshoot within 30% of that range: no dots from defective pixels and sharpened noise |
| `0027` pipeline: simple: Capture the full sensor resolution for the GPU ISP | With the GPU software ISP the largest sensor mode is used, so 1920x1080 on the rear camera comes from the full resolution instead of a mode that skips pixels: about 1.6 times the detail at the same frame rate |
| `0028` ipa: awb: Take the first white balance result of a session at once | The first result is applied as it is and the next ones are averaged, instead of moving a fifth of the way every four frames from the 5000 K starting point. The first frame, which may be black, is left out |
| `0029` ipa: softisp: Compute parameters before the first frame | The first frame after the camera is opened has black level, white balance, colour correction, lens shading correction and noise reduction too |
| `0030` ipa: softisp: lsc: Load the table again in each session | A session that started within 100 K of where the previous one ended kept the old lens shading table and regulated exposure and white balance as if there were none |
| `0031` libcamera: software_isp: Gather focus statistics of every frame on request | The autofocus can have the contrast of every frame during a scan, not only of every fourth |
| `0032` ipa: softisp: Order the autofocus after Agc for the Surface Pro 9 | The order `0033` needs in the tuning file of the rear camera, and its fine focus step |
| `0033` ipa: softisp: af: Check the result and allow a lens that moves each frame | Autofocus compares the contrast at the final position to the peak and scans once more when it is lower, waits until the exposure has reached what the regulation asks for, and starts a session where the previous one focused. With `lensDelay` in the tuning data the lens moves with every frame instead of waiting four frames at each position. That is off here: the delay of this lens is not measured |

**Patches 0028–0033 have not been tested on a Surface Pro 9.** They come from the work on the cameras of another
tablet ([tb323fu-linux](https://github.com/joonhoekim/tb323fu-linux)) and from reading the code. Checked so far: the
whole series applies to 0.8.0 and builds, and the white balance, lens shading and autofocus code was run against
simulated statistics. The measurements below and in camera.md were made without them.

On the device: with the patches up to 0027 the lines are gone and the exposure settles within a few frames (measured
with `cam` and through PipeWire; observed in a camera application). The autofocus sweeps the lens and reports
its state (measured). With it the rear camera focuses (observed); the dioptre scale of the lens range is not
measured. Colour is uncalibrated (grey-world white balance, no colour correction matrix).
[docs/hardware-status.md](../../docs/hardware-status.md) has the status,
[docs/test-results.md](../../docs/test-results.md) the rows CAM-2, CAM-4 and CAM-7. The capture tools used for
the measurements are `cam-raw.sh`, `cam-raw-stats.py`, `cam-ctrl-delay.c`, `cam-focus-sweep.c` and
`cam-af-check.sh` in [`tools/linux/`](../../tools/README.md).
