#!/bin/bash
# SPDX-License-Identifier: MIT
# Copyright (C) 2026 Joonhoe Kim
# Exercise install.sh under a temporary root, including failures even root cannot bypass.
set -eu

script=$(dirname "$0")/../install.sh
root=$(mktemp -d)
trap 'rm -rf "$root"' EXIT
export DESTDIR="$root" PREFIX=/usr SYSCONFDIR=/etc
psr=/usr/lib/sp9-platform/sp9-psr1
only_psr=(--without "iptsd,initramfs,cmdline,speakers,sensors")

fail() {
	echo "FAIL: $*" >&2
	exit 1
}
expect_failure() {
	if bash "$script" "$@" > "$root/log" 2>&1; then
		fail "unexpected success: $*"
	fi
	if grep -Eq '^(installed |removed |Done\.|Uninstalled\.)' "$root/log"; then
		fail "reported success after a failed operation: $*"
	fi
}

# A file in place of the parent directory prevents install -D from creating the script.
mkdir -p "$root/usr/lib"
touch "$root/usr/lib/sp9-platform"
expect_failure "${only_psr[@]}"
rm "$root/usr/lib/sp9-platform"

bash "$script" --dry-run "${only_psr[@]}" > "$root/log"
[ ! -e "$root$psr" ] || fail "dry run wrote the script"
bash "$script" "${only_psr[@]}" > "$root/log"
[ -x "$root$psr" ] || fail "missing PSR script"
bash "$script" "${only_psr[@]}" > "$root/log"
if grep -q '^installed ' "$root/log"; then fail "reinstalled unchanged files"; fi

# rm -f cannot delete a directory. Leave the other PSR files for the successful retry.
rm "$root$psr"
mkdir "$root$psr"
expect_failure --uninstall
rmdir "$root$psr"
bash "$script" --uninstall > "$root/log"
[ ! -e "$root/usr/lib/systemd/system/sp9-psr1.service" ] || fail "PSR service left behind"
bash "$script" --uninstall > "$root/log"
if grep -q '^removed ' "$root/log"; then fail "reported removing absent files"; fi
