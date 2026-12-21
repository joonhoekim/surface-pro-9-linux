#!/bin/sh
# SPDX-License-Identifier: MIT
# Copyright (C) 2026 Joonhoe Kim
# Exercise the archive path offline. Requires the release tags and their history.
set -eu
here=$(cd "$(dirname "$0")" && pwd)
top=$(cd "$here/.." && pwd)
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT

# Only dependency vendoring needs the network.
cat > "$work/cargo" <<'EOF'
#!/bin/sh
[ "$1" = vendor ] || exit 1
echo '[source.vendored-sources]'
EOF
chmod +x "$work/cargo"
export PATH="$work:$PATH" CARGO_NET_OFFLINE=true

check_archive() {
	ref=$1 version=$2 description=$3 arch_version=$4
	echo "Checking $ref as $version"
	archive=$("$here/source-tarball.sh" "$work" "$ref")
	dir=$work/sp9-linux-$version
	[ "$archive" = "$dir.tar.xz" ]
	tar -xJf "$archive" -C "$work"
	git -C "$top" show "$ref:helper/Cargo.toml" | cmp - "$dir/helper/Cargo.toml"
	[ "$(cat "$dir/VERSION")" = "$version" ]
	[ -f "$dir/DESCRIBE" ]
	[ "$(cat "$dir/DESCRIBE")" = "$description" ]
	[ "$("$here/version.sh" --ref "$ref" --arch)" = "$arch_version" ]
	[ "$("$dir/packaging/version.sh" --arch)" = "$arch_version" ]
}

# A previous annotated tag and the development commit just before the next release.
check_archive v0.2.1 0.2.1 '' 0.2.1
hash=$(git -C "$top" rev-parse --short=7 'v0.2.2^')
check_archive 'v0.2.2^' "0.2.1+git3.g$hash" "v0.2.1-3-g$hash" "0.2.1.r3.g$hash"
echo "Source archive checks passed"
