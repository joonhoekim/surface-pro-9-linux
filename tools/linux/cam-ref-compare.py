#!/usr/bin/env python3
# SPDX-License-Identifier: MIT
# Copyright (C) 2026 Joonhoe Kim
"""Compares in numbers photos of the same scene taken on Windows and on Linux (sets as cam-ref.sh takes them).

For each photo: brightness (mean BT.709 Y), R/G and B/G of the channel means, saturation (mean HSV S), sharpness
(Laplacian variance and Tenengrad, divided by the brightness) and the noise of flat areas (median absolute deviation
of a 3x3 high-pass). Linux photos are first turned to the orientation of the Windows ones (--rear-rotate,
--front-mirror). With --sbs DIR it also writes side-by-side JPEGs.
"""
import argparse
import pathlib

import numpy as np
from PIL import Image


def load(path, rotate=0, mirror=False):
    im = Image.open(path).convert("RGB")
    if rotate:
        im = im.rotate(rotate)
    if mirror:
        im = im.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
    return im


def conv3(y, k):
    p = np.pad(y, 1, mode="edge")
    out = np.zeros_like(y)
    for dy in range(3):
        for dx in range(3):
            if k[dy][dx]:
                out += k[dy][dx] * p[dy:dy + y.shape[0], dx:dx + y.shape[1]]
    return out


def stats(im):
    a = np.asarray(im, dtype=np.float64) / 255.0
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    y = 0.2126 * r + 0.7152 * g + 0.0722 * b
    mx, mn = a.max(axis=2), a.min(axis=2)
    sat = np.where(mx > 0, (mx - mn) / np.maximum(mx, 1e-9), 0)
    lap = conv3(y, [[0, 1, 0], [1, -4, 1], [0, 1, 0]])
    gx = conv3(y, [[-1, 0, 1], [-2, 0, 2], [-1, 0, 1]])
    gy = conv3(y, [[-1, -2, -1], [0, 0, 0], [1, 2, 1]])
    ym = y.mean()
    grad = np.hypot(gx, gy)
    flat = grad < np.percentile(grad, 30)
    noise = np.median(np.abs(lap[flat])) * 1.4826 / 2
    return {
        "Y": ym,
        "R/G": r.mean() / g.mean(),
        "B/G": b.mean() / g.mean(),
        "S": sat.mean(),
        "lapvar": lap.var() / ym ** 2,
        "tenengrad": (grad ** 2).mean() / ym ** 2,
        "noise": noise / ym,
    }


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("windows", type=pathlib.Path, help="directory of the Windows set")
    ap.add_argument("linux", type=pathlib.Path, help="directory of the Linux set")
    ap.add_argument("--rear-rotate", type=int, default=180)
    ap.add_argument("--front-mirror", action="store_true")
    ap.add_argument("--sbs", type=pathlib.Path)
    args = ap.parse_args()

    keys = ["Y", "R/G", "B/G", "S", "lapvar", "tenengrad", "noise"]
    print("image\tOS\t" + "\t".join(keys))
    for wp in sorted(args.windows.glob("*.png")):
        lp = args.linux / wp.name
        if not lp.exists():
            continue
        rear = wp.name.startswith("Rear")
        w = load(wp)
        l = load(lp, rotate=args.rear_rotate if rear else 0, mirror=(not rear) and args.front_mirror)
        for os_, im in (("win", w), ("linux", l)):
            s = stats(im)
            print(f"{wp.stem}\t{os_}\t" + "\t".join(f"{s[k]:.4f}" for k in keys))
        if args.sbs:
            args.sbs.mkdir(parents=True, exist_ok=True)
            h = 720
            ws = w.resize((w.width * h // w.height, h))
            ls = l.resize((l.width * h // l.height, h))
            out = Image.new("RGB", (ws.width + ls.width, h))
            out.paste(ws, (0, 0))
            out.paste(ls, (ws.width, 0))
            out.save(args.sbs / f"{wp.stem}.jpg", quality=90)


if __name__ == "__main__":
    main()
