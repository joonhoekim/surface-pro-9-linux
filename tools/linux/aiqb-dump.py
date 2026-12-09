#!/usr/bin/env python3
# SPDX-License-Identifier: MIT
# Copyright (C) 2026 Joonhoe Kim
"""Reads the CMC records of an Intel IPU6 tuning file (.aiqb, CPFF container).

A record is a {u32 size, u16 format, u16 name} header followed by its data. The name numbers are `cmc_name_id` of
include/ipu6ep/ia_imaging/ia_cmc_types.h in Intel's ipu6-camera-bins. Only the first AIQB block (CMC) is read.

  aiqb-dump.py FILE                list of records
  aiqb-dump.py FILE --ccm          colour correction matrix per light source (traditional, of advanced_color_matrices)
  aiqb-dump.py FILE --lsc OUT.npz  lens shading grid per light source (lens_shading_correction_4x4),
                                   array [light source, channel, height, width]
"""
import argparse
import struct
import sys

import numpy as np

NAMES = {
    1: "comment", 2: "general_data", 3: "black_level", 5: "saturation_level", 7: "module_sensitivity",
    9: "noise", 13: "optics_and_mechanics", 15: "chromaticity_response", 17: "nvm_info",
    19: "analog_gain_conversion", 20: "digital_gain", 25: "advanced_color_matrices", 26: "hdr",
    28: "lens_shading_correction_4x4", 31: "black_level_global", 33: "lens_shading_correction_4x4_ratio",
    34: "multi_gain_conversions", 37: "media_format",
}


def records(d):
    if d[:4] != b"CPFF" or d[0x38:0x3C] != b"AIQB":
        sys.exit("not a CPFF/AIQB header")
    end = 0x38 + struct.unpack_from("<I", d, 0x3C)[0]
    o = 0x50
    while o + 8 <= end:
        sz, fmt, nid = struct.unpack_from("<IHH", d, o)
        if sz < 8 or o + sz > end:
            sys.exit(f"record boundary does not fit: {o:#x}")
        yield o, sz, fmt, nid
        o += sz


def ccms(d, o):
    nlight, nsect = struct.unpack_from("<HH", d, o + 8)
    p = o + 12 + 4 * nsect
    for _ in range(nlight):
        src, = struct.unpack_from("<I", d, p)
        rg, bg, cx, cy = struct.unpack_from("<4f", d, p + 4)
        cct, = struct.unpack_from("<I", d, p + 20)
        m = np.frombuffer(d[p + 24:p + 60], "<f4").reshape(3, 3)
        yield dict(source=src, cct=cct, r_per_g=rg, b_per_g=bg, cie=(cx, cy), ccm=m)
        p += 60 + 36 * nsect


def lsc(d, o):
    idx = np.frombuffer(d[o + 8:o + 24], "i1").reshape(4, 4)
    nlight, _, w, h = struct.unpack_from("<4H", d, o + 24)
    nch = int((idx >= 0).sum())
    p = o + 32
    lights, grids = [], []
    for _ in range(nlight):
        src, = struct.unpack_from("<I", d, p)
        rg, bg, cx, cy = struct.unpack_from("<4f", d, p + 4)
        p += 22
        g = np.frombuffer(d[p:p + nch * w * h * 2], "<u2").reshape(nch, h, w)
        p += nch * w * h * 2
        lights.append((src, rg, bg, cx, cy))
        grids.append(g)
    return idx, np.array(lights), np.stack(grids)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("file")
    ap.add_argument("--ccm", action="store_true")
    ap.add_argument("--lsc")
    a = ap.parse_args()
    d = open(a.file, "rb").read()
    recs = list(records(d))
    if not a.ccm and not a.lsc:
        for o, sz, fmt, nid in recs:
            print(f"{o:#08x} {sz:7d} fmt={fmt} {nid:2d} {NAMES.get(nid, '?')}")
    if a.ccm:
        for o, sz, fmt, nid in recs:
            if nid == 25:
                for c in ccms(d, o):
                    m = ", ".join(f"{v:.4f}" for v in c["ccm"].ravel())
                    print(f"- ct: {c['cct']}  # source {c['source']}, R/G {c['r_per_g']:.3f}, B/G {c['b_per_g']:.3f}")
                    print(f"  ccm: [ {m} ]")
    if a.lsc:
        for o, sz, fmt, nid in recs:
            if nid == 28:
                idx, lights, grids = lsc(d, o)
                np.savez(a.lsc, index=idx, lights=lights, grids=grids)
                print(f"lsc: {grids.shape} (light source, channel, height, width), channel order {idx.tolist()}")


if __name__ == "__main__":
    main()
