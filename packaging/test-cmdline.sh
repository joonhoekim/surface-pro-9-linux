#!/bin/sh
# SPDX-License-Identifier: MIT
# Copyright (C) 2026 Joonhoe Kim
# Simulate dpkg's conffile handling and GRUB regeneration in a temporary root.
set -eu
here=$(cd "$(dirname "$0")" && pwd)
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT

"$here/stage.sh" --layout deb --component cmdline "$work"
cd "$work"
conf=etc/default/grub.d/sp9-platform.cfg
params=$(cat usr/share/sp9-platform/cmdline)
grep -Fq 'apt purge sp9-cmdline' "$here/debian/control"
grep -Fq 'apt purge sp9-cmdline' "$conf"

mkdir -p boot/grub bin
: > boot/grub/grub.cfg
cat > bin/update-grub <<'EOF'
#!/bin/sh
set -eu
GRUB_CMDLINE_LINUX_DEFAULT=quiet
for file in ./etc/default/grub.d/*.cfg; do
	if [ -f "$file" ]; then . "$file"; fi
done
echo "$GRUB_CMDLINE_LINUX_DEFAULT" > boot/grub/grub.cfg
echo update-grub >> calls
EOF
chmod +x bin/update-grub
for script in postinst postrm; do
	sed 's|/etc/default/grub.d/|./etc/default/grub.d/|g; s|/boot/grub/|./boot/grub/|g' \
		"$here/debian/sp9-cmdline.$script" > "$script"
done

PATH="$work/bin" /bin/sh postinst configure
[ "$(cat boot/grub/grub.cfg)" = "quiet $params" ]
PATH="$work/bin" /bin/sh postrm remove
[ -f "$conf" ]
[ "$(wc -l < calls)" -eq 1 ]
[ "$(cat boot/grub/grub.cfg)" = "quiet $params" ]
echo "Removal kept the GRUB parameters"

# dpkg deletes the conffile before invoking postrm purge.
rm "$conf"
PATH="$work/bin" /bin/sh postrm purge
[ "$(wc -l < calls)" -eq 2 ]
[ "$(cat boot/grub/grub.cfg)" = quiet ]
echo "Purge removed the GRUB parameters"
