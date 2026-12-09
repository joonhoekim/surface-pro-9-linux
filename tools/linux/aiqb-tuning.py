#!/usr/bin/env python3
# SPDX-License-Identifier: MIT
# Copyright (C) 2026 Joonhoe Kim
"""Makes a libcamera SoftISP tuning YAML from the colour correction matrices and lens shading grids of a Windows
tuning file (.aiqb).

Puts Awb colourGains, Lsc and Ccm into the algorithm list of an existing tuning YAML (BASE) and writes OUT.
The LSC grid of Windows (63x47 over the CMC area in the middle of the sensor) is resampled to 17x17 over the whole
Linux raw frame and quantised as UQ<2,6> (64 = 1.0). Gains beyond the range are clipped at --lsc-max.

  aiqb-tuning.py AIQB BASE.yaml OUT.yaml --frame 4224x3136 [--lsc-scale 4 --lsc-max 255]
"""
import argparse
import importlib.util
import pathlib
import re

import numpy as np

here = pathlib.Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location("aiqb_dump", here / "aiqb-dump.py")
aiqb = importlib.util.module_from_spec(spec)
spec.loader.exec_module(aiqb)

# standard colour temperature of each cmc_light_source (enumeration order of ia_cmc_types.h)
STD_CCT = {1: 2856, 4: 5003, 5: 5503, 6: 6504, 7: 7504, 10: 4230, 11: 3450, 12: 2940,
           19: 4000, 20: 3000, 21: 2300, 22: 2856, 23: 2856}
GRID = 17


def bilinear(g, xs, ys):
    h, w = g.shape
    x = np.clip(xs * (w - 1), 0, w - 1)
    y = np.clip(ys * (h - 1), 0, h - 1)
    x0 = np.floor(x).astype(int).clip(0, w - 2)
    y0 = np.floor(y).astype(int).clip(0, h - 2)
    fx, fy = x - x0, y - y0
    a = g[y0[:, None], x0[None, :]]
    b = g[y0[:, None], x0[None, :] + 1]
    c = g[y0[:, None] + 1, x0[None, :]]
    d = g[y0[:, None] + 1, x0[None, :] + 1]
    return (a * (1 - fx) + b * fx) * (1 - fy[:, None]) + (c * (1 - fx) + d * fx) * fy[:, None]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("aiqb")
    ap.add_argument("base")
    ap.add_argument("out")
    ap.add_argument("--frame", required=True, help="size of the Linux raw frame, WxH")
    ap.add_argument("--lsc-scale", type=float, default=64, help="quantised value that stands for 1.0")
    ap.add_argument("--lsc-max", type=int, default=255)
    ap.add_argument("--no-lsc", action="store_true")
    ap.add_argument("--no-ccm", action="store_true")
    a = ap.parse_args()

    d = open(a.aiqb, "rb").read()
    recs = list(aiqb.records(d))
    gen = next(o for o, _, _, n in recs if n == 2)
    cw, ch = np.frombuffer(d[gen + 8:gen + 12], "<u2")
    fw, fh = map(int, a.frame.split("x"))

    ccm = [c for o, _, _, n in recs if n == 25 for c in aiqb.ccms(d, o)]
    cct_of = dict(STD_CCT)
    cct_of.update({c["source"]: c["cct"] for c in ccm})

    lines = []
    # Awb: the inverse of R/G and B/G of each light source is the white balance gain at its colour temperature
    gains = sorted({c["cct"]: (1 / c["r_per_g"], 1 / c["b_per_g"]) for c in ccm}.items())
    lines.append("  - Awb:")
    lines.append("      colourGains:")
    for ct, (r, b) in gains:
        lines.append(f"        - ct: {ct}")
        lines.append(f"          gains: [ {r:.4f}, {b:.4f} ]")

    if not a.no_lsc:
        o = next(o for o, _, _, n in recs if n == 28)
        idx, lights, grids = aiqb.lsc(d, o)
        pos = {int(idx[y, x]): (y, x) for y in range(2) for x in range(2) if idx[y, x] >= 0}
        chan = {pos_: i for i, pos_ in pos.items()}
        # GRBG: (0,1) = R, (1,0) = B, the diagonal = G
        r_i, b_i = chan[(0, 1)], chan[(1, 0)]
        g_i = [chan[(0, 0)], chan[(1, 1)]]
        u = np.linspace(0, 1, GRID)
        xs = (u * fw - (fw - cw) / 2) / cw
        ys = (u * fh - (fh - ch) / 2) / ch
        sets = {}
        for (src, *_), g in zip(lights, grids):
            ct = cct_of.get(int(src))
            if ct is None or ct in sets:
                continue
            g = g.astype(np.float64) / 2048
            comp = {"r": g[r_i], "g": (g[g_i[0]] + g[g_i[1]]) / 2, "b": g[b_i]}
            sets[ct] = {k: np.clip(np.round(bilinear(v, xs, ys) * a.lsc_scale), 0, a.lsc_max).astype(int)
                        for k, v in comp.items()}
        lines.append("  - Lsc:")
        lines.append("      sets:")
        for ct in sorted(sets):
            lines.append(f"        - ct: {ct}")
            for k in "rgb":
                vals = sets[ct][k]
                lines.append(f"          {k}: [")
                for row in vals:
                    lines.append("              " + ", ".join(f"{v:3d}" for v in row) + ",")
                lines.append("            ]")

    if not a.no_ccm:
        lines.append("  - Ccm:")
        lines.append("      ccms:")
        seen = set()
        for c in sorted(ccm, key=lambda c: c["cct"]):
            if c["cct"] in seen:
                continue
            seen.add(c["cct"])
            m = c["ccm"]
            lines.append(f"        - ct: {c['cct']}")
            lines.append("          ccm: [ " + ",\n                 ".join(
                ", ".join(f"{v:8.4f}" for v in row) for row in m) + " ]")

    base = pathlib.Path(a.base).read_text()
    base = re.sub(r"^  - Awb:\n(?:      .*\n)*", "\n".join(lines) + "\n", base, count=1, flags=re.M)
    pathlib.Path(a.out).write_text(base)


if __name__ == "__main__":
    main()
