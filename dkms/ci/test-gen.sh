#!/usr/bin/env bash
# SPDX-License-Identifier: MIT
# Copyright (C) 2026 Joonhoe Kim
# Exercise the real generator with small, prepared source fixtures, without fetching kernels.
set -euo pipefail
HERE=$(dirname "$(readlink -f "$0")")
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
mkdir -p "$T/repo/dkms/"{modules,patches} "$T/repo/kernel/patches"
D=$T/repo/dkms; CACHE=$T/cache
cp "$HERE/../gen.sh" "$HERE/../select-variant" "$D/"
git -C "$T/repo" init -q
git -C "$T/repo" -c user.name=Fixture -c user.email=fixture@example.invalid commit -q --allow-empty -m fixture
unset SP9_DKMS_TARGETS
commit=1111111111111111111111111111111111111111
sha=2222222222222222222222222222222222222222222222222222222222222222
source_file() { printf '/* fixture */\nint value = %s;\nint untouched = 0;\n' "$1"; }
prepare() {
	local tag=$1 value=$2 dir=$CACHE/src/$1
	mkdir -p "$dir/linux/drivers/fixture"
	source_file "$value" >"$dir/linux/drivers/fixture/driver.c"
	printf '7.3.9 %s %s - v2\n' "$commit" "$sha" >"$dir/stamp"
	: >"$dir/touch"
	printf '%s\t%s-surface\t7.3.9\t%s\t%s\t-\n' "$tag" "${tag#debian-}" "$commit" "$sha" >>"$D/targets.tsv"
	printf 'debian\tdrivers/fixture/driver.c\t%s\t%s\n' "$(sha256sum "$dir/linux/drivers/fixture/driver.c" | cut -d' ' -f1)" "$tag" >>"$D/lock.tsv"
}
patch_file() {
	local from=$1 to=$2 dest=$3
	source_file "$from" >"$T/from"; source_file "$to" >"$T/to"
	diff -u --label a/drivers/fixture/driver.c --label b/drivers/fixture/driver.c "$T/from" "$T/to" >"$dest" || [ $? = 1 ]
}
cat >"$D/modules/fixture.conf" <<'CONF'
NAME=fixture
DIR=drivers/fixture
FILES="drivers/fixture/driver.c"
PATCHES="0001"
KBUILD='obj-m := driver.o'
LS_PATCHES=""
ALT_PATCHES="0001=first.patch|second.patch"
CONF
patch_file 0 2 "$T/repo/kernel/patches/0001-fixture.patch"
patch_file 1 2 "$D/patches/first.patch"
patch_file 3 4 "$D/patches/second.patch"
prepare debian-7.3.9-1 1
prepare debian-7.3.9-2 3
prepare debian-7.3.9-3 2
check() {
	local expected=$1 status=0; shift
	"$D/gen.sh" --cache "$CACHE" tree --out "$T/out" --version 1.0 "$@" >"$T/log" 2>&1 || status=$?
	if [ "$status" != "$expected" ]; then cat "$T/log"; echo "expected $expected, got $status" >&2; exit 1; fi
}
check 0 debian-7.3.9-1 debian-7.3.9-2
grep -q 'as dkms/patches/first.patch' "$T/out/SOURCES"
grep -q 'as dkms/patches/second.patch' "$T/out/SOURCES"
grep -q 'int value = 4;' "$T/out/variants/"*/fixture/driver.c
echo 'ok exact-context alternatives selected independently per target'
# A source change may still allow a patch to apply, but must not pass the review gate.
printf '\n/* unreviewed */\n' >>"$CACHE/src/debian-7.3.9-2/linux/drivers/fixture/driver.c"
check 1 debian-7.3.9-2
grep -q 'files changed since review' "$T/log"
source_file 3 >"$CACHE/src/debian-7.3.9-2/linux/drivers/fixture/driver.c"
echo 'ok alternate patch does not bypass source review'
check 1 debian-7.3.9-1 debian-7.3.9-3
grep -q 'no module left to ship' "$T/log"
echo 'ok fully upstream module is omitted by default'
echo 'STOCK_FALLBACK=1' >>"$D/modules/fixture.conf"
check 0 debian-7.3.9-1 debian-7.3.9-3
[ "$(find "$T/out/variants" -mindepth 1 -maxdepth 1 -type d | wc -l)" = 1 ]
cmp "$CACHE/src/debian-7.3.9-3/linux/drivers/fixture/driver.c" "$T/out/variants/"*/fixture/driver.c
grep -q 'already in the target' "$T/out/SOURCES"
echo 'ok explicit stock fallback keeps exact target source and a shared module layout'
printf '\n/* unreviewed */\n' >>"$CACHE/src/debian-7.3.9-3/linux/drivers/fixture/driver.c"
check 1 debian-7.3.9-3
grep -q 'files changed since review' "$T/log"
echo 'ok stock fallback still requires reviewed source'
