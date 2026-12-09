#!/usr/bin/env python3
# SPDX-License-Identifier: MIT
# Copyright (C) 2026 Joonhoe Kim
"""Moves the rear lens (VCM) through a fixed sequence while recording with the internal microphones, and measures
how loud each kind of movement is.

For each setting: powers the lens up (first focus write), writes VCM register 0x07 (SAC timing), then makes large
jumps (400 <-> 800), steps of 50 (the width of the autofocus scan) and steps of 7 (the small steps Windows uses).
For each event it gives the maximum RMS (10 ms windows) in the 2-12 kHz band in dB above the quiet stretches.
Calls i2ctransfer through sudo -n.
usage: vcm-noise.py OUTDIR [0x10 0x60 ... | keep]   (keep: leave the value the driver wrote and report it)
"""
import fcntl
import os
import struct
import subprocess
import sys
import time
import wave

import numpy as np

SUBDEV_NAME = "dw9719"
BUS, ADDR = 2, 0x0C
VIDIOC_S_CTRL = 0xC008561C
FOCUS_ABSOLUTE = 0x009A090A
RATE = 48000


def subdev():
    for n in sorted(os.listdir("/sys/class/video4linux")):
        if n.startswith("v4l-subdev"):
            with open(f"/sys/class/video4linux/{n}/name") as f:
                if f.read().startswith(SUBDEV_NAME):
                    return f"/dev/{n}"
    raise SystemExit("no VCM subdevice")


def focus(fd, v):
    fcntl.ioctl(fd, VIDIOC_S_CTRL, struct.pack("<Ii", FOCUS_ABSOLUTE, v))


def plan():
    ev = [("quiet", None, 1.0)]
    for _ in range(3):
        ev += [("jump", 800, 0.6), ("jump", 400, 0.6)]
    for v in range(450, 801, 50):
        ev.append(("step50", v, 0.13))
    ev.append(("rest", 400, 0.8))
    for v in range(407, 478, 7):
        ev.append(("step7", v, 0.1))
    ev.append(("quiet", None, 0.8))
    return ev


def run(out, freq):
    wav = os.path.join(out, f"vcm-{freq}.wav")
    fd = os.open(subdev(), os.O_RDWR)
    focus(fd, 400)
    time.sleep(0.3)
    if freq != "keep":
        subprocess.run(["sudo", "-n", "i2ctransfer", "-f", "-y", str(BUS), f"w2@{ADDR:#x}", "0x07", freq], check=True)
    else:
        r = subprocess.run(["sudo", "-n", "i2ctransfer", "-f", "-y", str(BUS), f"w1@{ADDR:#x}", "0x07", f"r1@{ADDR:#x}"],
                           capture_output=True, text=True, check=True)
        print(f"0x07 as the driver set it: {r.stdout.strip()}")
    rec = subprocess.Popen(["pw-record", "--rate", str(RATE), "--channels", "1", "--format", "s16", wav])
    time.sleep(0.8)
    t0 = time.monotonic()
    marks = []
    for kind, v, dwell in plan():
        marks.append((kind, time.monotonic() - t0))
        if v is not None:
            focus(fd, v)
        time.sleep(dwell)
    time.sleep(0.3)
    rec.terminate()
    rec.wait()
    os.close(fd)
    return wav, marks, dwell


def bandpass_rms(x):
    spec = np.fft.rfft(x)
    f = np.fft.rfftfreq(len(x), 1 / RATE)
    spec[(f < 2000) | (f > 12000)] = 0
    y = np.fft.irfft(spec, len(x))
    win = RATE // 100
    n = len(y) // win
    return np.sqrt((y[: n * win].reshape(n, win) ** 2).mean(axis=1))


def analyze(wav, marks):
    with wave.open(wav) as w:
        x = np.frombuffer(w.readframes(w.getnframes()), "<i2").astype(np.float64)
    r = bandpass_rms(x)
    # 0.8 s between the start of the recording and t0
    off = 80
    q = [r[off + int(t * 100): off + int(t * 100) + 80] for k, t in marks if k == "quiet"]
    floor = np.median(np.concatenate(q))
    res = {}
    for k, t in marks:
        if k == "quiet":
            continue
        a = off + int(t * 100)
        res.setdefault(k, []).append(20 * np.log10(r[a: a + 10].max() / floor))
    return floor, {k: (np.median(v), np.max(v), len(v)) for k, v in res.items()}


def main():
    out = sys.argv[1]
    freqs = sys.argv[2:] or ["0x10", "0x60"]
    os.makedirs(out, exist_ok=True)
    for fq in freqs:
        wav, marks, _ = run(out, fq)
        floor, res = analyze(wav, marks)
        print(f"0x07={fq} floor={floor:.1f}")
        for k, (med, mx, n) in res.items():
            print(f"  {k:7s} median {med:5.1f} dB  max {mx:5.1f} dB  n={n}")
        time.sleep(1.5)


if __name__ == "__main__":
    main()
