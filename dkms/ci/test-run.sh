#!/usr/bin/env bash
# SPDX-License-Identifier: MIT
# Copyright (C) 2026 Joonhoe Kim
# Test run.sh's orchestration without network access, containers or kernel builds.
set -euo pipefail
HERE=$(dirname "$(readlink -f "$0")")
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
mkdir -p "$T/dkms/ci" "$T/bin"
cp "$HERE/run.sh" "$T/dkms/ci/"
printf '%s\n' debian-pinned arch-pinned >"$T/dkms/targets.tsv"
cat >"$T/dkms/gen.sh" <<'STUB'
#!/usr/bin/env bash
set -eu
shift 2 # --cache DIR
printf 'gen %s\n' "$*" >>"$CALLS"
case $1 in
version) echo 1.0 ;;
targets) echo "$2-pinned" ;;
tree)
	if [[ " $* " == *" ${BAD_TAG:-never} "* ]]; then exit 1; fi
	mkdir -p "$3" ;;
esac
STUB
cat >"$T/dkms/ci/new-targets.sh" <<'STUB'
#!/usr/bin/env bash
set -eu
echo discovery >>"$CALLS"
printf '%s\n' debian-bad debian-good arch-bad arch-good
exit "${DISCOVERY_STATUS:-0}"
STUB
cat >"$T/bin/container" <<'STUB'
#!/usr/bin/env bash
set -eu
printf 'container %s\n' "$*" >>"$CALLS"
case " $* " in
*build-deb.sh*) touch "$OUTPUT/packages/sp9.deb" ;;
*build-arch.sh*) touch "$OUTPUT/packages/sp9.pkg.tar.zst" ;;
esac
echo 'ok stub'
exit "${CONTAINER_STATUS:-0}"
STUB
cat >"$T/bin/gh" <<'STUB'
#!/usr/bin/env bash
set -eu
printf 'gh %s\n' "$*" >>"$CALLS"
[ "$3" != "${DOWNLOAD_BAD:-never}" ]
STUB
chmod +x "$T/dkms/gen.sh" "$T/dkms/ci/new-targets.sh" "$T/bin/"*
export PATH="$T/bin:$PATH" CONTAINER=container IMAGES_DEBIAN=stub:1 IMAGE_ARCH=stub:1
export CALLS="$T/calls" OUTPUT="$T/out"
unset NO_NEW BAD_TAG DISCOVERY_STATUS CONTAINER_STATUS DOWNLOAD_BAD
check() {
	local expected=$1; shift
	rm -rf "$OUTPUT"; : >"$CALLS"
	local status=0
	env "$@" "$T/dkms/ci/run.sh" "${KIND:-debian}" "$OUTPUT" >"$T/log" 2>&1 || status=$?
	if [ "$status" != "$expected" ]; then
		cat "$T/log"; echo "expected $expected, got $status: $*" >&2; exit 1
	fi
}
has() { grep -q -- "$1" "$CALLS" || { cat "$CALLS"; echo "missing: $1" >&2; exit 1; }; }
not_has() { if grep -q -- "$1" "$CALLS"; then cat "$CALLS"; echo "unexpected: $1" >&2; exit 1; fi; }
check 0
not_has discovery; has 'download debian-pinned'; not_has 'download debian-good'
echo 'ok default checks pinned targets only'
check 0 NO_NEW=0
has discovery; has 'download debian-good'; has '/trees/candidates/debian-good/sp9'
not_has 'download arch-good'
echo 'ok explicit discovery checks each candidate of the requested kind'
check 1 NO_NEW=0 BAD_TAG=debian-bad
has 'download debian-pinned'; has 'download debian-good'; not_has 'download debian-bad'
has 'container-test.sh debian /w/out/pkg/debian-good /w/out/trees/candidates/debian-good/sp9'
echo 'ok one rejected candidate does not suppress other candidates or pinned tests'
check 1 BAD_TAG=debian-pinned
not_has container; not_has 'gh release'
echo 'ok pinned source rejection stops package building'
check 1 NO_NEW=0 DISCOVERY_STATUS=1
has 'download debian-pinned'; not_has 'download debian-good'
[ -e "$OUTPUT/discovery-failed" ] && [ ! -s "$OUTPUT/candidates.tsv" ]
echo 'ok failed discovery rejects partial output but still tests pinned targets'
check 1 NO_NEW=0 DOWNLOAD_BAD=debian-bad
has 'download debian-good'; not_has 'container-test.sh debian /w/out/pkg/debian-bad'
echo 'ok failed download does not suppress the next target'
check 1 CONTAINER_STATUS=1
has 'download debian-pinned'
echo 'ok container failure is reported'
check 2 NO_NEW=wrong
not_has gen; not_has discovery
echo 'ok invalid discovery mode rejected before work starts'
KIND=wrong check 2
not_has gen
echo 'ok invalid kind rejected before work starts'
KIND=arch check 1 NO_NEW=0 BAD_TAG=arch-bad
has 'download arch-pinned'; has 'download arch-good'; not_has 'download arch-bad'
not_has 'download debian-good'
echo 'ok Arch uses the same isolated candidate checks'
