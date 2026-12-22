#!/bin/sh
# Checks a generated Buildroot external tree against a real Buildroot checkout, without building anything:
# loads the defconfig, runs olddefconfig, and fails if a symbol the defconfig sets was dropped (a misspelt symbol,
# a package that does not exist in this Buildroot, or one whose dependencies are not met).
#   engine/os/scripts/check-buildroot.sh <buildroot checkout> <exported tree, the buildroot/ folder>
set -eu
BR="${1:?path of a Buildroot checkout}"
TREE="$(cd "${2:?path of the generated buildroot/ folder}" && pwd)"
OUT="$(mktemp -d)"
trap 'rm -rf "$OUT"' EXIT
status=0
for cfgfile in "$TREE"/configs/*_defconfig; do
  cfg="$(basename "$cfgfile")"
  echo "== $cfg"
  make -C "$BR" O="$OUT" BR2_EXTERNAL="$TREE" "$cfg" >/dev/null
  make -C "$BR" O="$OUT" BR2_EXTERNAL="$TREE" olddefconfig >/dev/null
  grep -v '^#' "$cfgfile" | grep -v '^$' | while IFS= read -r line; do
    sym="${line%%=*}"
    if ! grep -q "^$sym=" "$OUT/.config"; then echo "dropped: $sym" >&2; echo "$sym" >> "$OUT/dropped"; fi
  done
  if [ -s "$OUT/dropped" ]; then status=1; rm -f "$OUT/dropped"; else echo "ok: every symbol of $cfg is known to this Buildroot"; fi
done
exit $status
