#!/usr/bin/env bash
# SPDX-License-Identifier: MIT
# Copyright (C) 2026 Joonhoe Kim
# ithc-miss-test.sh -- make the THC miss its RX interrupts on purpose and watch whether input goes on.
#
#   tools/linux/ithc-miss-test.sh [SECONDS]
#
# Clears the interrupt enable bits of dma_rx[1].control (0x28 in 0x120c), so data arriving from the
# touch IC sets the status bits without raising an interrupt: the state of a missed interrupt
# (docs/digitizerd.md 14). Asks for touch or pen input, prints the interrupt count, the
# sp9-digitizerd report count and the status once a second, then sets the bits again.
# With patch 0033 the reports keep growing while the interrupt count stands still, and the kernel log
# shows "rx data pending without an interrupt". Without it the reports stop at a full ring (16) until
# the bits are set again. Default 10 s. Root, driver debugfs, no lockdown.

set -u
SECS=${1:-10}
case $SECS in ''|*[!0-9]*) sed -n '4,15p' "$0" | sed 's/^# \{0,1\}//'; exit 2 ;; esac
[ "$(id -u)" -eq 0 ] || exec sudo "$0" "$SECS"

CMD=/sys/kernel/debug/ithc/0000:00:10.6/cmd
[ -w "$CMD" ] || { echo "ithc-miss-test: $CMD is missing (driver not bound, or debugfs not mounted)" >&2; exit 1; }
irqs() { awk '/ithc/ { s = 0; for (i = 2; i <= NF; i++) if ($i ~ /^[0-9]+$/) s += $i; print s; exit }' /proc/interrupts; }
reports() {
	busctl --system get-property io.github.joonhoekim.Sp9Digitizer1 /io/github/joonhoekim/Sp9Digitizer1 \
		io.github.joonhoekim.Sp9Digitizer1.Diagnostics Reports 2>/dev/null | awk '{ print $2 }'
}
status() {
	echo "r 0x1210" >"$CMD"
	dmesg | grep -F "debug read 0x1210 = " | tail -n 1 | sed 's/.*= //'
}
say() { echo "== $1"; }

mark="ithc-miss-test-$$-$(date +%s)"
echo "$mark" >/dev/kmsg
restore() { echo "w 0x120c 0x28 0x28" >"$CMD"; }
trap restore EXIT

echo "w 0x120c 0x28 0x00" >"$CMD"
say "Keep drawing on the screen with the pen or a finger for ${SECS} s."
for i in $(seq 1 "$SECS"); do
	sleep 1
	echo "t+$i  irq $(irqs)  reports $(reports)  status $(status)"
done
restore
trap - EXIT
sleep 1
echo "after  irq $(irqs)  reports $(reports)  status $(status)"
say "Done, you can stop."
echo "---- kernel log ----"
dmesg | sed -n "/$mark/,\$p" | grep -v -e "debug read" -e "debug command" -e "debug write" | tail -n +2
