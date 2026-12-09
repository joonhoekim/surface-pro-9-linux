#!/usr/bin/env bash
# SPDX-License-Identifier: MIT
# Copyright (C) 2026 Joonhoe Kim
# digitizer-snapshot.sh -- capture where touch and pen input stops when both go dead.
#
#   tools/linux/digitizer-snapshot.sh [-s SECONDS] [-n] [-o DIR]
#
#   -s SECONDS  length of the input window (default 8)
#   -n          do not print the prompts (someone is already touching the screen)
#   -o DIR      output directory (default: <repo>/private/digitizer-snapshot/<time>)
#
# Run it while the problem is happening, before rebooting. Re-executes itself with sudo.
# During the window the person rubs the screen with a finger and moves the pen on it.
# Each stage of the path is counted over the same window:
#
#   ithc IRQ -> hidraw bytes -> sp9-digitizerd counters (D-Bus) -> virtual evdev bytes
#
# The first stage that stays at zero is where input stops; summary.txt says which.
# Static state (services, journals, kernel log, PCI power, THC registers, daemon threads,
# open fds, libinput devices) goes next to it. The logs can hold unit-specific values (the pen's
# Bluetooth address, for one): read them before sharing. Read-only: nothing is restarted or rebound.
# The register dump goes through the driver's debugfs and adds lines to the kernel log.

set -u
SECS=8
PROMPT=1
OUT=
while getopts "s:no:h" o; do
	case $o in
	s) SECS=$OPTARG ;;
	n) PROMPT=0 ;;
	o) OUT=$OPTARG ;;
	*) sed -n '4,22p' "$0" | sed 's/^# \{0,1\}//'; exit 2 ;;
	esac
done

REPO=$(cd "$(dirname "$(readlink -f "$0")")/../.." && pwd)
[ -n "$OUT" ] || OUT=$REPO/private/digitizer-snapshot/$(date +%Y%m%d-%H%M%S)

if [ "$(id -u)" -ne 0 ]; then
	args=(-s "$SECS" -o "$OUT")
	[ "$PROMPT" = 0 ] && args+=(-n)
	exec sudo "$0" "${args[@]}"
fi

PCI=0000:00:10.6
BUS=io.github.joonhoekim.Sp9Digitizer1
OBJ=/io/github/joonhoekim/Sp9Digitizer1
DIAG=io.github.joonhoekim.Sp9Digitizer1.Diagnostics
mkdir -p "$OUT"
cd "$OUT" || exit 1

say() {
	[ "$PROMPT" = 1 ] || return 0
	echo ">> $1"
}

irq_count() { awk '/ithc/ { s = 0; for (i = 2; i <= NF; i++) if ($i ~ /^[0-9]+$/) s += $i; print s; exit }' /proc/interrupts; }
diag() { busctl --system get-property "$BUS" "$OBJ" "$DIAG" "$1" 2>/dev/null | awk '{print $2}'; }

# Nodes.
HIDRAW=
for u in /sys/class/hidraw/*/device/uevent; do
	grep -qi 'HID_ID=0001:0000045E:00000C52' "$u" && { HIDRAW=$(basename "$(dirname "$(dirname "$u")")"); break; }
done
declare -A EV
for n in /sys/class/input/input*/name; do
	name=$(cat "$n")
	case $name in
	"IPTSD Virtual Touchscreen"* | "IPTSD Virtual Stylus"* | "Intel Touch Host Controller"*)
		ev=$(ls "$(dirname "$n")" | grep -m1 '^event') && EV[$ev]=$name ;;
	esac
done
PID=$(systemctl show -p MainPID --value sp9-digitizerd)

# ---- Static state (before the window, so it shows the dead state as found).
{
	echo "time: $(date -Is)"
	echo "kernel: $(uname -r)"
	echo "boot: $(cat /proc/sys/kernel/random/boot_id)"
	echo "uptime: $(cut -d' ' -f1 /proc/uptime) s"
	echo "hidraw: ${HIDRAW:-none}"
	echo "digitizerd pid: $PID"
	for e in "${!EV[@]}"; do echo "input $e: ${EV[$e]}"; done
} >meta.txt

systemctl status sp9-digitizerd sp9-helperd --no-pager -l >services.txt 2>&1
journalctl -b -u sp9-digitizerd -u sp9-helperd --no-pager -o short-precise >daemons.journal 2>&1
journalctl -b -k --no-pager -o short-precise | grep -E 'ithc|0C52|hidraw|PM: suspend|uhid|Slim Pen' >kernel.txt
journalctl -b --no-pager -o short-precise | grep -E 'PM: suspend (entry|exit)|Lid (opened|closed)|suspend requested' >suspend.txt
journalctl -b --no-pager -o short-precise -n 400 >tail.journal

{
	d=/sys/bus/pci/devices/$PCI
	echo "driver: $(basename "$(readlink "$d/driver" 2>/dev/null)" 2>/dev/null)"
	for f in power_state power/runtime_status power/control power/runtime_suspended_time d3cold_allowed; do
		printf '%s: %s\n' "$f" "$(cat "$d/$f" 2>/dev/null)"
	done
	echo "hid children: $(ls -d "$d"/0001:* 2>/dev/null | xargs -rn1 basename | tr '\n' ' ')"
	echo
	lspci -vvv -s "${PCI#0000:}" 2>&1
} >pci.txt

# THC registers 0x1000-0x12fc, and when the interrupt thread last ran (ms since boot).
THC=/sys/kernel/debug/ithc/$PCI/cmd
RXSTAT=
if [ -w "$THC" ]; then
	for o in $(seq 4096 4 4860); do printf 'r 0x%04x\n' "$o" >"$THC"; done
	dmesg | grep -F 'debug read 0x1' | tail -n 192 | sed 's/.*debug read //' >thc-regs.txt
	RXSTAT=$(awk '$1 == "0x1210" { print $3 }' thc-regs.txt)
fi
{
	echo "now: $(awk '{ printf "%d", $1 * 1000 }' /proc/uptime) ms"
	for t in $(pgrep -x 'irq/[0-9]+-ithc'); do
		echo "$(cat "/proc/$t/comm"): last ran $(awk '/se.exec_start/ { print $3 }' "/proc/$t/sched") ms, $(awk '/^voluntary/ { print $2 }' "/proc/$t/status") runs"
	done
} >irq-thread.txt

if [ -n "$PID" ] && [ "$PID" != 0 ]; then
	{
		grep -E '^(State|Threads|voluntary|nonvoluntary)' "/proc/$PID/status"
		for t in /proc/$PID/task/*; do
			echo "--- tid $(basename "$t") $(cat "$t/comm") state=$(awk '{print $3}' "$t/stat") wchan=$(cat "$t/wchan" 2>/dev/null)"
			cat "$t/stack" 2>/dev/null
		done
		echo "--- fds"
		ls -l "/proc/$PID/fd" 2>/dev/null | awk '{print $(NF-2), $(NF-1), $NF}'
	} >digitizerd-proc.txt
fi
busctl --system introspect "$BUS" "$OBJ" >digitizerd-dbus.txt 2>&1

{
	for e in "${!EV[@]}"; do
		echo "/dev/input/$e (${EV[$e]}) held by:"
		for p in /proc/[0-9]*; do
			ls -l "$p/fd" 2>/dev/null | grep -q "/dev/input/$e\$" && echo "  $(basename "$p") $(cat "$p/comm")"
		done
	done
	[ -n "$HIDRAW" ] && { echo "/dev/$HIDRAW held by:"; for p in /proc/[0-9]*; do ls -l "$p/fd" 2>/dev/null | grep -q "/dev/$HIDRAW\$" && echo "  $(basename "$p") $(cat "$p/comm")"; done; }
} >holders.txt
libinput list-devices >libinput.txt 2>&1

# ---- Input window.
say "Rub the screen with a finger and move the pen on it, for ${SECS} s (starting in 2 s)."
sleep 2

i0=$(irq_count)
r0=$(diag Reports); t0=$(diag TouchFrames); p0=$(diag PenSamples); e0=$(diag ParseErrors)
pids=()
[ -n "$HIDRAW" ] && { timeout "$SECS" cat "/dev/$HIDRAW" | wc -c >"hidraw.bytes" & pids+=($!); }
for e in "${!EV[@]}"; do timeout "$SECS" cat "/dev/input/$e" | wc -c >"$e.bytes" & pids+=($!); done
sleep "$SECS"
wait "${pids[@]}" 2>/dev/null
i1=$(irq_count)
r1=$(diag Reports); t1=$(diag TouchFrames); p1=$(diag PenSamples); e1=$(diag ParseErrors)
say "Done, you can stop."

delta() { [ -n "$1" ] && [ -n "$2" ] && echo $(($2 - $1)) || echo "?"; }
IRQ=$(delta "$i0" "$i1")
HB=$(cat hidraw.bytes 2>/dev/null || echo "?")
REP=$(delta "$r0" "$r1"); TF=$(delta "$t0" "$t1"); PS=$(delta "$p0" "$p1"); PE=$(delta "$e0" "$e1")
VT=0; VS=0; KT=0
for e in "${!EV[@]}"; do
	b=$(cat "$e.bytes" 2>/dev/null || echo 0)
	case ${EV[$e]} in
	"IPTSD Virtual Touchscreen"*) VT=$((VT + b)) ;;
	"IPTSD Virtual Stylus"*) VS=$((VS + b)) ;;
	*) KT=$((KT + b)) ;;
	esac
done

nz() { [ "$1" != "?" ] && [ "$1" -gt 0 ] 2>/dev/null; }
if ! nz "$IRQ" && [ -n "$RXSTAT" ] && [ $((RXSTAT & 0x28)) != 0 ]; then
	V="ithc gets no interrupts while dma_rx[1].status is $RXSTAT (data pending): a missed interrupt, tools/linux/ithc-rearm.sh brings input back (docs/digitizerd.md 14)"
elif ! nz "$IRQ"; then
	V="ithc gets no interrupts${RXSTAT:+ and dma_rx[1].status is $RXSTAT (nothing pending)}: the controller or the digitizer firmware has stopped (kernel side; restarting the daemon will not help)"
elif ! nz "$HB"; then
	V="ithc gets interrupts but hidraw delivers nothing: stuck between ithc DMA and the HID layer"
elif ! nz "$REP"; then
	V="hidraw has data but sp9-digitizerd counted no reports: the daemon is not reading (see digitizerd-proc.txt, its fd may point at a stale node)"
elif ! nz "$TF" && ! nz "$PS"; then
	V="the daemon reads reports but makes no touch frames or pen samples: parsing/processing problem (parse errors: $PE)"
elif ! nz "$VT" && ! nz "$VS"; then
	V="the daemon processes input but nothing reaches the virtual evdev devices: uinput output problem"
else
	V="input reaches the virtual evdev devices: the break is after evdev (compositor/libinput, see holders.txt and libinput.txt)"
fi

cat >summary.txt <<EOF
window: ${SECS} s, hidraw ${HIDRAW:-none}, digitizerd pid ${PID}
ithc irq:                 $IRQ
hidraw bytes:             $HB
digitizerd reports:       $REP
digitizerd touch frames:  $TF
digitizerd pen samples:   $PS
digitizerd parse errors:  $PE
virtual touchscreen bytes: $VT
virtual stylus bytes:      $VS
kernel ithc evdev bytes:   $KT (unused path, for reference)

$V
(assumes the screen was touched and the pen moved during the window; an idle digitizer raises no interrupts)
EOF

[ -n "${SUDO_USER:-}" ] && chown -R "$SUDO_USER:" "$OUT" "$(dirname "$OUT")" 2>/dev/null
cat summary.txt
echo
echo "saved: $OUT"
