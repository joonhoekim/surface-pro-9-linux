#!/usr/bin/env bash
# SPDX-License-Identifier: MIT
# Copyright (C) 2026 Joonhoe Kim
# ithc-rearm.sh -- bring touch and pen back when the THC has RX data pending but raises no interrupt.
#
#   tools/linux/ithc-rearm.sh [-n] [-f]
#
#   -n  only report the state, change nothing
#   -f  re-arm even when nothing looks pending
#
# For kernels without patch 0033. In the stalled state dma_rx[1].status keeps ERROR/HAVE_DATA set and
# the interrupt count stands still (docs/digitizerd.md 14). Clearing and setting the interrupt enable
# bits of dma_rx[1].control raises the interrupt again; the driver then empties the ring buffer and
# input continues, without a reset and without restarting sp9-digitizerd.
# Uses the driver's debugfs command file (root, no lockdown). Each register access is a kernel log line.

set -u
DRY=0
FORCE=0
while getopts "nfh" o; do
	case $o in
	n) DRY=1 ;;
	f) FORCE=1 ;;
	*) sed -n '4,15p' "$0" | sed 's/^# \{0,1\}//'; exit 2 ;;
	esac
done
if [ "$(id -u)" -ne 0 ]; then
	args=()
	[ "$DRY" = 1 ] && args+=(-n)
	[ "$FORCE" = 1 ] && args+=(-f)
	exec sudo "$0" "${args[@]}"
fi

PCI=0000:00:10.6
CMD=/sys/kernel/debug/ithc/$PCI/cmd
[ -w "$CMD" ] || { echo "ithc-rearm: $CMD is missing (driver not bound, or debugfs not mounted)" >&2; exit 1; }

# 0x120c: control (byte 0), head, tail, control2. 0x1210: status.
reg() {
	echo "r $1" >"$CMD" || return 1
	dmesg | grep -F "debug read $1 = " | tail -n 1 | sed 's/.*= //'
}
irqs() { awk '/ithc/ { s = 0; for (i = 2; i <= NF; i++) if ($i ~ /^[0-9]+$/) s += $i; print s; exit }' /proc/interrupts; }
show() { echo "$1: irq $(irqs), control/head/tail $(reg 0x120c), status $(reg 0x1210)"; }

show "before"
status=$(reg 0x1210)
# ERROR (bit 3) or HAVE_DATA (bit 5).
pending=$(((status & 0x28) != 0))
if [ "$pending" = 1 ]; then
	# Data that is being processed right now also shows as pending: look twice.
	sleep 0.3
	i0=$(irqs)
	sleep 0.3
	[ "$(irqs)" != "$i0" ] && pending=0
	[ $(($(reg 0x1210) & 0x28)) = 0 ] && pending=0
fi
if [ "$pending" = 0 ] && [ "$FORCE" = 0 ]; then
	echo "nothing pending without an interrupt: not stalled in this way"
	exit 0
fi
[ "$DRY" = 1 ] && { echo "stalled: RX data pending and no interrupts (-n: not re-arming)"; exit 3; }

echo "w 0x120c 0x28 0x00" >"$CMD"
echo "w 0x120c 0x28 0x28" >"$CMD"
sleep 0.5
show "after"
if [ $(($(reg 0x1210) & 0x128)) = $((0x100)) ]; then
	echo "re-armed: RX is enabled and nothing is pending"
else
	echo "still not clean: rebind the driver (echo $PCI > /sys/bus/pci/drivers/ithc/unbind, then bind)" >&2
	exit 1
fi
