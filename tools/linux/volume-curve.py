#!/usr/bin/env python3
# SPDX-License-Identifier: MIT
# Copyright (C) 2026 Joonhoe Kim
"""Volume scale of a PipeWire sink: set the sink volume, play tones into it and measure them.

  python3 tools/linux/volume-curve.py --sink NODE --capture NODE [--monitor] [--out FILE.tsv]
          [--volumes 5,10,25,50,75,100] [--freqs 1000] [--levels -20] [--seconds 1.0]

--volumes are the percentages volume controls show (wpctl, the panel slider): the sink gets
channelVolumes = (percent/100)^3. For each position it records a stretch of silence (the noise in
the tone's FFT bin) and then each tone, both from --capture, and writes one row per tone:
the sink's channelVolumes read back, the tone level and the noise level (dB re full scale), and
the gain relative to the tone's level in the file.

Digital path: --capture a null sink the filter's output goes to, with --monitor (records the sink's
monitor). Acoustic: --capture the internal mic source; the tone plays on the speakers.
The sink volume is restored at the end.
"""
import argparse
import json
import math
import os
import subprocess
import sys
import tempfile
import time
import wave

import numpy as np

FS = 48000


def node_id(name):
    for o in json.loads(subprocess.run(["pw-dump"], capture_output=True, text=True, check=True).stdout):
        if o.get("type") == "PipeWire:Interface:Node" and o["info"]["props"].get("node.name") == name:
            return o["id"], o
    sys.exit(f"volume-curve: no node {name}")


def channel_volumes(name):
    _, o = node_id(name)
    for p in o["info"]["params"].get("Props", []):
        if "channelVolumes" in p:
            return p["channelVolumes"], p.get("softVolumes")
    return None, None


def write_wav(path, freq, level_db, seconds):
    t = np.arange(int(FS * seconds)) / FS
    x = 10 ** (level_db / 20) * np.sin(2 * math.pi * freq * t)
    ramp = int(FS * 0.01)
    x[:ramp] *= np.linspace(0, 1, ramp)
    x[-ramp:] *= np.linspace(1, 0, ramp)
    pcm = (np.stack([x, x], 1) * 32767).astype("<i2")
    with wave.open(path, "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(FS)
        w.writeframes(pcm.tobytes())


def record(capture, monitor, seconds, play=None):
    """Records `seconds` from `capture` (mono) while `play` (a wav into the sink) runs."""
    with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as f:
        out = f.name
    cmd = ["pw-record", "--target", capture, "--rate", str(FS), "--channels", "1", "--format", "s32"]
    if monitor:
        cmd += ["-P", "stream.capture.sink=true"]
    rec = subprocess.Popen(cmd + [out], stderr=subprocess.DEVNULL)
    time.sleep(0.3)
    if play:
        subprocess.run(play, check=True)
    else:
        time.sleep(seconds)
    time.sleep(0.2)
    rec.terminate()
    rec.wait()
    with wave.open(out, "rb") as w:
        data = np.frombuffer(w.readframes(w.getnframes()), dtype="<i4") / 2.0**31
    os.unlink(out)
    return data


def bin_db(x, freq):
    """Level of the sine at `freq` in x (dB re full-scale sine), Hann window, ±2 bins summed."""
    if len(x) < FS // 4:
        return float("nan")
    w = np.hanning(len(x))
    spec = np.abs(np.fft.rfft(x * w)) / (w.sum() / 2)
    k = int(round(freq * len(x) / FS))
    p = np.sum(spec[max(k - 2, 0):k + 3] ** 2) / 1.5  # Hann: energy spread over the bins
    return 10 * math.log10(max(p, 1e-20))


def steady(x, freq):
    """The middle of the tone: drops the record lead-in and the ramps. The envelope is taken at
    `freq` (demodulated, 10 ms average), so broadband noise louder than the tone does not move it."""
    t = np.arange(len(x)) / FS
    env = np.abs(np.convolve(x * np.exp(-2j * math.pi * freq * t), np.ones(480) / 480, "same"))
    on = np.flatnonzero(env > env.max() * 0.5)
    if len(on) == 0:
        return x[len(x) // 4: -len(x) // 4]
    a, b = on[0], on[-1]
    m = int((b - a) * 0.15)
    return x[a + m: b - m]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--sink", required=True)
    ap.add_argument("--capture", required=True)
    ap.add_argument("--monitor", action="store_true")
    ap.add_argument("--volumes", default="5,10,25,50,75,100")
    ap.add_argument("--freqs", default="1000")
    ap.add_argument("--levels", default="-20")
    ap.add_argument("--seconds", type=float, default=1.0)
    ap.add_argument("--out")
    a = ap.parse_args()

    sid, _ = node_id(a.sink)
    before = subprocess.run(["wpctl", "get-volume", str(sid)], capture_output=True, text=True).stdout.split()[1]
    tmp = tempfile.mkdtemp()
    rows = ["percent\tchannel_volume\tfreq\tlevel_dbfs\ttone_db\tnoise_db\tsnr_db\tgain_db"]
    try:
        for pct in [int(v) for v in a.volumes.split(",")]:
            subprocess.run(["wpctl", "set-volume", str(sid), f"{pct / 100:.4f}"], check=True)
            time.sleep(0.3)
            cv, _ = channel_volumes(a.sink)
            quiet = record(a.capture, a.monitor, a.seconds)
            for freq in [int(f) for f in a.freqs.split(",")]:
                for level in [float(v) for v in a.levels.split(",")]:
                    wav = os.path.join(tmp, f"{freq}_{level}.wav")
                    if not os.path.exists(wav):
                        write_wav(wav, freq, level, a.seconds)
                    x = record(a.capture, a.monitor, a.seconds, ["pw-play", "--target", a.sink, wav])
                    tone = bin_db(steady(x, freq), freq)
                    noise = bin_db(quiet[len(quiet) // 4: -len(quiet) // 4], freq)
                    row = (f"{pct}\t{cv[0]:.6f}\t{freq}\t{level:g}\t{tone:.2f}\t{noise:.2f}"
                           f"\t{tone - noise:.1f}\t{tone - level:.2f}")
                    rows.append(row)
                    print(row, flush=True)
    finally:
        subprocess.run(["wpctl", "set-volume", str(sid), before])
    if a.out:
        with open(a.out, "w") as f:
            f.write("\n".join(rows) + "\n")


if __name__ == "__main__":
    main()
