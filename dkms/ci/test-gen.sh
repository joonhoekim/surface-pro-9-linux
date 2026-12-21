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
	local stable=${tag#debian-}; stable=${stable%-*}
	mkdir -p "$dir/linux/drivers/fixture"
	source_file "$value" >"$dir/linux/drivers/fixture/driver.c"
	source_file 0 >"$dir/linux/drivers/fixture/support.c"
	printf '%s %s %s - v2\n' "$stable" "$commit" "$sha" >"$dir/stamp"
	: >"$dir/touch"
	printf '%s\t%s-surface\t%s\t%s\t%s\t-\n' "$tag" "${tag#debian-}" "$stable" "$commit" "$sha" >>"$D/targets.tsv"
	printf 'debian\tdrivers/fixture/driver.c\t%s\t%s\n' "$(sha256sum "$dir/linux/drivers/fixture/driver.c" | cut -d' ' -f1)" "$tag" >>"$D/lock.tsv"
	printf 'debian\tdrivers/fixture/support.c\t%s\t%s\n' "$(sha256sum "$dir/linux/drivers/fixture/support.c" | cut -d' ' -f1)" "$tag" >>"$D/lock.tsv"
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
echo 'ok all-upstream target is rejected when no modules remain'
cat >"$D/modules/support.conf" <<'CONF'
NAME=support
DIR=drivers/fixture
FILES="drivers/fixture/support.c"
PATCHES="0002"
KBUILD='obj-m := support.o'
LS_PATCHES=""
CONF
sed 's|drivers/fixture/driver.c|drivers/fixture/support.c|g' "$T/repo/kernel/patches/0001-fixture.patch" >"$T/repo/kernel/patches/0002-support.patch"
check 0 debian-7.3.9-1 debian-7.3.9-3
for k in 7.3.9-1-surface 7.3.9-3-surface; do
	v=$(awk -v k="$k" '$1 == k { print $2 }' "$T/out/kernels")
	(
		cd "$T/out"
		./select-variant "$k" >/dev/null
		cmp modules "variants/$v/modules"
		kernelver=$k
		# shellcheck disable=SC1091
		. ./dkms.conf
		printf '%s\n' "${BUILT_MODULE_NAME[@]}" >"$T/actual"
		cmp modules "$T/actual"
		for m in "${BUILT_MODULE_NAME[@]}"; do grep -qx "obj-m += $m/" Kbuild; done
		[ "$(grep -c '^obj-m' Kbuild)" = "${#BUILT_MODULE_NAME[@]}" ]
	)
done
[ "$(wc -l <"$T/out/modules")" = 1 ]
[ "$(cat "$T/out/modules")" = support ]
if grep -q fixture "$T/out/Kbuild"; then exit 1; fi
echo 'ok mixed targets select only modules that still need patches in both DKMS and Kbuild'
# Run the status command against the generated variants, without querying the host's modules.
mkdir -p "$T/src" "$T/bin"
ln -s "$T/out" "$T/src/sp9-1.0"
sed 's|^src=/usr/src$|src=./src|' "$HERE/../sp9-dkms-status" >"$T/status"
printf '%s\n' '#!/bin/sh' 'exit 0' >"$T/bin/dkms"
cat >"$T/bin/modinfo" <<'STUB'
#!/bin/sh
case "$2/$4" in
7.3.9-1-surface/fixture) echo "/lib/modules/$2/updates/dkms/$4.ko" ;;
7.3.9-3-surface/support) echo "/lib/modules/$2/kernel/$4.ko" ;;
*) exit 1 ;;
esac
STUB
chmod +x "$T/bin/"*
(cd "$T" && PATH="$T/bin:$PATH" sh ./status 7.3.9-1-surface 7.3.9-3-surface) >"$T/status.log"
grep -Fxq '    fixture: ok: /lib/modules/7.3.9-1-surface/updates/dkms/fixture.ko' "$T/status.log"
grep -Fxq '    support: not found' "$T/status.log"
grep -Fxq '    support: stock module: /lib/modules/7.3.9-3-surface/kernel/support.ko' "$T/status.log"
echo 'ok status distinguishes missing modules from stock and DKMS copies'
(
	kernelver=7.3.999-surface
	# shellcheck disable=SC1091
	. "$T/out/dkms.conf"
	[ "${#BUILT_MODULE_NAME[@]}" = 2 ]
	[[ ! $kernelver =~ $BUILD_EXCLUSIVE_KERNEL ]]
)
if (cd "$T/out" && ./select-variant 7.3.999-surface) >"$T/log" 2>&1; then exit 1; fi
grep -q 'no source variant' "$T/log"
echo 'ok unknown release retains DKMS metadata but cannot select sources'
printf '\n/* unreviewed */\n' >>"$CACHE/src/debian-7.3.9-3/linux/drivers/fixture/support.c"
check 1 debian-7.3.9-3
grep -q 'files changed since review' "$T/log"
echo 'ok mixed module sets still require reviewed source'

# Like ipu-bridge, the second upstream patch changes a line added by the first.
cat >>"$D/modules/fixture.conf" <<'CONF'
PATCHES="0001 0003 0004"
UPSTREAM="0001=7.4 0003=7.4"
CONF
patch_file 2 4 "$T/repo/kernel/patches/0003-fixture.patch"
patch_file 4 5 "$T/repo/kernel/patches/0004-fixture.patch"
prepare debian-7.3.9-4 0
check 0 debian-7.3.9-4
grep -Fxq '  applied 0001 0003 0004' "$T/out/SOURCES"
echo 'ok older series still apply all patches in order'
prepare debian-7.4.1-1 4
check 0 debian-7.4.1-1
grep -Fxq '  skipped 0001 (in v7.4)' "$T/out/SOURCES"
grep -Fxq '  skipped 0003 (in v7.4)' "$T/out/SOURCES"
source_file 5 | cmp - "$T/out/variants/"*/fixture/driver.c
source_file 4 | cmp - "$CACHE/src/debian-7.4.1-1/linux/drivers/fixture/driver.c"
echo 'ok overlapping upstream patches leave the reviewed source intact for later patches'
printf '\n/* unreviewed */\n' >>"$CACHE/src/debian-7.4.1-1/linux/drivers/fixture/driver.c"
check 1 debian-7.4.1-1
grep -q 'files changed since review' "$T/log"
echo 'ok upstream verification does not bypass source review'
prepare debian-7.4.1-2 2
check 1 debian-7.4.1-2
grep -q '0003 is declared in v7.4 but does not reverse-apply' "$T/log"
echo 'ok a missing declared upstream patch stops generation'

# The reverse alternative must restore 0001's context before that patch can be checked.
cat >>"$D/modules/fixture.conf" <<'CONF'
ALT_PATCHES="0001=first.patch|second.patch 0003=backport.patch|mainline.patch"
CONF
patch_file 2 8 "$T/repo/kernel/patches/0003-fixture.patch"
patch_file 2 6 "$D/patches/backport.patch"
patch_file 2 4 "$D/patches/mainline.patch"
prepare debian-7.4.1-3 4
check 0 debian-7.4.1-3
grep -Fxq '  skipped 0003 (in v7.4, verified with dkms/patches/mainline.patch)' "$T/out/SOURCES"
source_file 5 | cmp - "$T/out/variants/"*/fixture/driver.c
patch_file 6 7 "$T/repo/kernel/patches/0004-fixture.patch"
prepare debian-7.4.1-4 6
check 0 debian-7.4.1-4
grep -Fxq '  skipped 0003 (in v7.4, verified with dkms/patches/backport.patch)' "$T/out/SOURCES"
source_file 7 | cmp - "$T/out/variants/"*/fixture/driver.c
echo 'ok reverse checks select the matching upstream or backport context'
check 1 debian-7.4.1-2
grep -q '0003 is declared in v7.4 but does not reverse-apply' "$T/log"
echo 'ok alternatives that only apply forward cannot verify an upstream patch'
