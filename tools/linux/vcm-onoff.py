#!/usr/bin/env python3
# SPDX-License-Identifier: MIT
# Copyright (C) 2026 Joonhoe Kim
"""Starts and stops the rear lens (VCM) while recording with the internal microphones, and measures how loud the start
(the move up to the focus position) and the stop (parking) are.

Start: opens the VCM subdevice and writes focus_absolute (the driver powers up and moves to it).
Stop: closes the file (runtime suspend parks the lens, after the 1 s autosuspend delay). For each event it gives the
maximum RMS (10 ms windows) in the 2-12 kHz band in dB above the quiet start, as vcm-noise.py does.
usage: vcm-onoff.py OUTDIR [repetitions, default 4] [focus position, default 523]
"""
import os
import subprocess
import sys
import time
import wave

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
vn = __import__("vcm-noise")

WINDOW_S = 2.4


def main():
    out = sys.argv[1]
    reps = int(sys.argv[2]) if len(sys.argv) > 2 else 4
    pos = int(sys.argv[3]) if len(sys.argv) > 3 else 523
    os.makedirs(out, exist_ok=True)
    wav = os.path.join(out, "onoff.wav")
    dev = vn.subdev()
    rec = subprocess.Popen(["pw-record", "--rate", str(vn.RATE), "--channels", "1", "--format", "s16", wav])
    time.sleep(0.8)
    t0 = time.monotonic()
    marks = [("quiet", 0.0)]
    time.sleep(1.0)
    for _ in range(reps):
        fd = os.open(dev, os.O_RDWR)
        marks.append(("on", time.monotonic() - t0))
        vn.focus(fd, pos)
        time.sleep(2.5)
        marks.append(("off", time.monotonic() - t0))
        os.close(fd)
        time.sleep(3.0)
    rec.terminate()
    rec.wait()

    with wave.open(wav) as w:
        x = np.frombuffer(w.readframes(w.getnframes()), "<i2").astype(np.float64)
    r = vn.bandpass_rms(x)
    off = 80
    floor = np.median(r[off: off + 90])
    res = {}
    for k, t in marks:
        if k == "quiet":
            continue
        a = off + int(t * 100)
        seg = r[a: a + int(WINDOW_S * 100)]
        res.setdefault(k, []).append(20 * np.log10(seg.max() / floor))
    print(f"floor={floor:.1f}")
    for k, v in res.items():
        print(f"  {k:4s} " + " ".join(f"{d:5.1f}" for d in v) + f"  dB (median {np.median(v):.1f})")


if __name__ == "__main__":
    main()
