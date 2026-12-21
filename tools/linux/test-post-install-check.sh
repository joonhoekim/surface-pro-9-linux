#!/usr/bin/env bash
# SPDX-License-Identifier: MIT
# Copyright (C) 2026 Joonhoe Kim
# Exercise the collector without reading hardware or contacting systemd.
set -euo pipefail
cd "$(dirname "$0")"
# shellcheck source=tools/linux/post-install-check.sh
source ./post-install-check.sh

tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
RUN_HOME=$tmp
hostname() { echo test-host; }
first=$(report_dir)
echo old > "$first/10-pen-touch.txt"
second=$(report_dir)
[[ $first != "$second" && -d $second && ! -e $second/10-pen-touch.txt ]]
[[ $(stat -c %a "$second") = 700 ]]
if report_dir "$first" 2>/dev/null; then exit 1; fi
[[ $(cat "$first/10-pen-touch.txt") = old ]]
[[ $(report_dir "$tmp/new report") = "$tmp/new report" ]]
[[ $(report_dir "$second") = "$second" ]] # pre-created by the helper
echo "ok separate reports and explicit output directories"

SUMMARY=$second/summary.txt
inputs=$tmp/inputs
printf 'N: Name="IPTSD Virtual %s 045E:0C52"\n' Touchscreen Stylus > "$inputs"
systemctl() {
	[[ $* == *--state=running* && $* == *sp9-digitizerd.service* && $* == *'iptsd@*.service'* ]] || return 2
	[[ $services != unavailable ]] || return 1
	printf '%s\n' "$services"
}
check() {
	services=$1
	: > "$SUMMARY"
	touch_status "$inputs"
	grep -Eq "^TOUCH +daemon +$2 +$3" "$SUMMARY" || { cat "$SUMMARY"; exit 1; }
}
digitizer='sp9-digitizerd.service loaded active running Touch and pen'
iptsd='iptsd@hidraw0.service loaded active running iptsd'
check "$digitizer" MATCH sp9-digitizerd
grep -Eq '^TOUCH +inputs +INFO +2 ' "$SUMMARY"
if grep -Eq '^TOUCH +dup ' "$SUMMARY"; then exit 1; fi
check "$iptsd" MATCH iptsd
check 'iptsd.service loaded active running iptsd' MATCH iptsd
check "$digitizer"$'\n'"$iptsd" DIFF '.*both running'
check '' MISSING neither
check unavailable SKIP 'cannot query'
echo 'N: Name="Touch 045E:0C52"' >> "$inputs"
check "$digitizer" MATCH sp9-digitizerd
grep -Eq '^TOUCH +dup ' "$SUMMARY"
echo "ok touch daemons and virtual input devices"
