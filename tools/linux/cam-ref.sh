#!/usr/bin/env bash
# SPDX-License-Identifier: MIT
# Copyright (C) 2026 Joonhoe Kim
# Takes with libcamera (cam) the same set as a Windows reference capture of a scene:
# for each resolution three PNGs at 5.0, 5.5 and 6.0 s after the start of the stream (first frame), a 6 s 1280x720
# video from the start, and a table of the metadata of every frame.
# usage: cam-ref.sh OUTDIR [front|rear ...]   (default: front rear)
# QUICK=1: 1920x1080 only, no video. CAM: the cam executable to use (default: cam from PATH)
set -euo pipefail

out=${1:?OUTDIR}; shift
cams=("$@"); [ $# -eq 0 ] && cams=(front rear)
mkdir -p "$out"
shm=$(mktemp -d /dev/shm/cam-ref.XXXX)
trap 'rm -rf "$shm"' EXIT

camidx() { case $1 in front) echo '\_SB_.PC00.I2C3.CAMF' ;; rear) echo '\_SB_.PC00.I2C2.CAMR' ;; *) echo "camera: front|rear" >&2; exit 1 ;; esac; }
sizes() { [ -n "${QUICK:-}" ] && { echo 1920x1080; return; }; case $1 in front) echo 1920x1440 1920x1080 ;; rear) echo 3840x2160 1920x1080 ;; esac; }
Cap() { local s=${1^}; echo "$s"; }

# metadata output -> TSV (ms seq AfState LensPosition ExposureTime AnalogueGain ColourTemperature ColourGains FocusFoM)
trace() {
	awk -v OFS='\t' '
	function flush() { if (seq != "") print int((t - t0) * 1000), seq, m["AfState"], m["LensPosition"], m["ExposureTime"], m["AnalogueGain"], m["ColourTemperature"], m["ColourGains"], m["FocusFoM"]; delete m }
	BEGIN { print "ms", "seq", "af_state", "lens_position", "exposure_us", "analogue_gain", "colour_temperature", "colour_gains", "focus_fom" }
	/ seq: [0-9]+ / { flush(); t = $1; if (t0 == "") t0 = t; match($0, /seq: [0-9]+/); seq = substr($0, RSTART + 5, RLENGTH - 5) + 0; next }
	/^\t[A-Za-z]+ = / { k = $1; sub(/^\t/, "", k); v = $0; sub(/^[^=]*= /, "", v); gsub(/ /, "", v); m[k] = v }
	END { flush() }' "$1"
}

# Deletes old frames while streaming (a 4K frame is 33 MB). Only numbers below keep_from are deleted.
prune() {
	local dir=$1 keep_from=$2
	while kill -0 "$3" 2>/dev/null; do
		for f in "$dir"/*.bin; do
			[ -e "$f" ] || continue
			n=${f##*-}; n=$((10#${n%.bin}))
			[ "$n" -lt "$keep_from" ] && rm -f "$f"
		done
		sleep 0.1
	done
}

# number of the first frame at or after a time (ms from the first frame)
seq_at() { awk -F'\t' -v ms="$2" 'NR > 1 && $1 >= ms { print $2; exit }' "$1"; }

topng() { ffmpeg -v error -y -f rawvideo -pix_fmt bgr0 -s "$2" -i "$1" -frames:v 1 "$3"; }

for c in "${cams[@]}"; do
	idx=$(camidx "$c")
	for sz in $(sizes "$c"); do
		w=${sz%x*} h=${sz#*x} name="$(Cap "$c")-$sz"
		rm -f "$shm"/*.bin
		echo ">>> $name: streaming 6.3 s"
		"${CAM:-cam}" -c "$idx" --capture=195 -s "width=$w,height=$h,pixelformat=XRGB8888" --metadata -F"$shm/f-#.bin" \
			>"$out/$name.log" 2>&1 &
		pid=$!
		prune "$shm" 135 "$pid" &
		wait "$pid"
		wait
		trace "$out/$name.log" >"$out/$name-trace.tsv"
		i=1
		for ms in 5000 5500 6000; do
			s=$(seq_at "$out/$name-trace.tsv" "$ms")
			f=$(printf '%s/f-cam0-stream0-%06d.bin' "$shm" "$s")
			topng "$f" "$sz" "$out/$name-$i.png"
			echo "    $name-$i.png = frame $s ($ms ms)"
			i=$((i + 1))
		done
	done

	[ -n "${QUICK:-}" ] && continue
	name="$(Cap "$c")-1280x720-start"
	rm -f "$shm"/*.bin
	echo ">>> $name: 6 s video"
	"${CAM:-cam}" -c "$idx" --capture=190 -s "width=1280,height=720,pixelformat=XRGB8888" --metadata -F"$shm/f-#.bin" \
		>"$out/$name.log" 2>&1
	trace "$out/$name.log" >"$out/$name-trace.tsv"
	last=$(seq_at "$out/$name-trace.tsv" 6000)
	fps=$(awk -F'\t' -v l="$last" 'NR == 2 { a = $1 } $2 == l { b = $1 } END { printf "%.3f", 1000 * (l) / (b - a) }' "$out/$name-trace.tsv")
	for f in "$shm"/f-*.bin; do n=${f##*-}; n=$((10#${n%.bin})); [ "$n" -gt "$last" ] && rm -f "$f"; done
	cat "$shm"/f-*.bin | ffmpeg -v error -y -f rawvideo -pix_fmt bgr0 -s 1280x720 -framerate "$fps" -i - \
		-c:v libx264 -crf 16 -pix_fmt yuv420p "$out/$name.mkv"
	echo "    $name.mkv = frames 0-$last, $fps fps"
done
