# SPDX-License-Identifier: MIT
# Copyright (C) 2026 Joonhoe Kim
"""Speaker loudness against the volume slider: play tones at each slider position and record them with the internal mic.

  python -I -X utf8 tools/windows/volume-acoustic.py --out DIR [--volumes 5,10,...] [--freqs 200,1000,4000]
         [--levels -30,-12] [--pause-media]

For every slider position it plays, on both speakers:
  one 1 kHz tone in WASAPI exclusive mode (render APO bypassed; the level should follow the endpoint's dB table, which
  checks that the mic path is linear), then
  each frequency at each signal level in shared mode (render APO active, what users hear).
Writes volume-acoustic.json and volume-acoustic.tsv (mic level of the tone's fundamental, dB re full scale).
The slider is restored at the end. --pause-media sends the media play/pause key before and after.
"""
import argparse
import ctypes
import importlib.util
import json
import os
import sys
import time
from ctypes import POINTER, byref, c_float, c_void_p, wintypes

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location("audio", os.path.join(HERE, "baseline", "audio.py"))
audio = importlib.util.module_from_spec(spec)
spec.loader.exec_module(audio)
FS = audio.FS


class GUID(ctypes.Structure):
    _fields_ = [("d1", wintypes.DWORD), ("d2", wintypes.WORD), ("d3", wintypes.WORD), ("d4", ctypes.c_ubyte * 8)]

    def __init__(self, s):
        super().__init__()
        ctypes.oledll.ole32.CLSIDFromString(ctypes.c_wchar_p(s), byref(self))


def vcall(obj, index, restype, *args):
    vtbl = ctypes.cast(ctypes.cast(obj, POINTER(c_void_p))[0], POINTER(c_void_p))
    proto = ctypes.WINFUNCTYPE(restype, c_void_p, *[type(a) for a in args])
    return proto(vtbl[index])(obj, *args)


class Endpoint:
    """Default render endpoint volume (IAudioEndpointVolume through raw vtable calls)."""

    def __init__(self):
        ctypes.windll.ole32.CoInitializeEx(None, 0)  # already initialised by PortAudio: result ignored
        enum = c_void_p()
        ctypes.oledll.ole32.CoCreateInstance(byref(GUID("{BCDE0395-E52F-467C-8E3D-C4579291692E}")), None, 23,
                                             byref(GUID("{A95664D2-9614-4F35-A746-DE8DB63617E6}")), byref(enum))
        dev = c_void_p()
        self._hr(vcall(enum, 4, ctypes.c_long, ctypes.c_int(0), ctypes.c_int(1), ctypes.pointer(dev)))
        self.vol = c_void_p()
        iid = GUID("{5CDF2C82-841E-4546-9722-0CF74078229A}")
        self._hr(vcall(dev, 3, ctypes.c_long, ctypes.pointer(iid), wintypes.DWORD(23), c_void_p(None), ctypes.pointer(self.vol)))

    @staticmethod
    def _hr(hr):
        if hr < 0:
            raise OSError(f"HRESULT 0x{hr & 0xffffffff:08x}")

    def set(self, scalar):
        self._hr(vcall(self.vol, 7, ctypes.c_long, c_float(scalar), c_void_p(None)))

    def scalar(self):
        v = c_float()
        self._hr(vcall(self.vol, 9, ctypes.c_long, ctypes.pointer(v)))
        return v.value

    def db(self):
        v = c_float()
        self._hr(vcall(self.vol, 8, ctypes.c_long, ctypes.pointer(v)))
        return v.value


def media_key():
    ctypes.windll.user32.keybd_event(0xB3, 0, 0, 0)
    ctypes.windll.user32.keybd_event(0xB3, 0, 2, 0)


def tone(freq, level, mode, seconds=1.0):
    t = np.arange(int(seconds * FS)) / FS
    s = np.sin(2 * np.pi * freq * t) * 10 ** (level / 20)
    fade = int(0.01 * FS)
    s[:fade] *= np.linspace(0, 1, fade)
    s[-fade:] *= np.linspace(1, 0, fade)
    x = audio.play_rec(np.stack([s, s], 1), mode, post=0.4)
    mono = x.mean(1)
    n = 1 << int(np.ceil(np.log2(len(mono) + len(s))))
    c = np.fft.irfft(np.fft.rfft(mono, n) * np.conj(np.fft.rfft(s, n)), n)[:len(mono) - len(s)]
    lag = int(np.argmax(np.abs(c))) if len(c) else 0
    seg = mono[lag + int(0.1 * FS):lag + len(s) - int(0.1 * FS)]
    noise = mono[:int(0.25 * FS)]

    def fund(y):
        X = np.abs(np.fft.rfft(y * np.hanning(len(y)))) / (len(y) / 4)
        fr = np.fft.rfftfreq(len(y), 1 / FS)
        m = (fr > freq * 0.97) & (fr < freq * 1.03)
        return float(np.sqrt(np.sum(X[m] ** 2)))

    return {"fund_db": audio.db(fund(seg)), "noise_fund_db": audio.db(fund(noise)), "rms_db": audio.db(audio.rms(seg)),
            "clipped": int(np.sum(np.abs(x) >= 0.999))}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", required=True)
    ap.add_argument("--volumes", default=",".join(str(v) for v in range(5, 101, 5)))
    ap.add_argument("--freqs", default="200,1000,4000")
    ap.add_argument("--levels", default="-30,-12")
    ap.add_argument("--pause-media", action="store_true")
    a = ap.parse_args()
    os.makedirs(a.out, exist_ok=True)
    ep = Endpoint()
    saved = ep.scalar()
    rows = []
    if a.pause_media:
        media_key()
        time.sleep(1.5)
    try:
        for v in [int(x) for x in a.volumes.split(",")]:
            ep.set(v / 100)
            time.sleep(0.2)
            edb = ep.db()
            plan = [("exclusive", 1000.0, -30.0)] + [("shared", float(f), float(l)) for l in a.levels.split(",")
                                                      for f in a.freqs.split(",")]
            for mode, f, l in plan:
                r = tone(f, l, mode)
                r.update({"percent": v, "endpoint_db": edb, "mode": mode, "freq": f, "level_dbfs": l})
                rows.append(r)
                print(f"{v:3d}% {edb:7.2f} dB {mode:9s} {int(f):5d} Hz {l:5.0f} dBFS -> {r['fund_db']:7.2f} "
                      f"(noise {r['noise_fund_db']:7.2f}, clipped {r['clipped']})", flush=True)
    finally:
        ep.set(saved)
        if a.pause_media:
            media_key()
    with open(os.path.join(a.out, "volume-acoustic.json"), "w", encoding="utf-8") as f:
        json.dump({"restored_scalar": saved, "rows": rows}, f, indent=1)
    with open(os.path.join(a.out, "volume-acoustic.tsv"), "w", encoding="utf-8", newline="\n") as f:
        f.write("percent\tendpoint_db\tmode\tfreq\tlevel_dbfs\tfund_db\tnoise_fund_db\tclipped\n")
        for r in rows:
            f.write(f"{r['percent']}\t{r['endpoint_db']:.2f}\t{r['mode']}\t{int(r['freq'])}\t{r['level_dbfs']:.0f}\t"
                    f"{r['fund_db']:.2f}\t{r['noise_fund_db']:.2f}\t{r['clipped']}\n")


if __name__ == "__main__":
    sys.exit(main())
