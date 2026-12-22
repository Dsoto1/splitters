#!/bin/bash
# The kit from the two builds and the traces: pack.sh [drill.js] [more pack.mjs options]. One command, for a newer drill too.
# With everything the full match asked for as well, unless that takes the zip past 100 MB: then the drill's own files, and the rest is named.
D=$(cd "$(dirname "$0")/.." && pwd)
DRILL=${1:-$D/drill/drill.js}; shift
# (OUT and ZIP: elsewhere, for a rehearsal.)
OUT=${OUT:-$D/kit}; ZIP=${ZIP:-$D/b1-evening.zip}
pack() {
  node "$D/pack.mjs" --today "$D/dists/today" --b1 "$D/dists/b1" --trace "$1" --map iron_compound --looks core.dale,core.dale \
    --also core.crewalchemist,core.crewcyborg,core.crewgunslinger --spot 74,0,-30,61.5,0,-21 \
    --drill "$DRILL" --out "$OUT" --zip "$ZIP" "${@:2}"
}
T=$D/traces/drill.json; E=$D/traces/everything.json
if [ -f "$E" ] && ! grep -q '"unfinished"' "$E"; then
  pack "$T,$E" "$@" || exit $?
  [ "$(stat -c %s "$ZIP")" -le 100000000 ] && exit 0
  echo "over 100 MB with everything the full match asked for: packing the drill's own files"
  pack "$T" "$@" || exit $?
  node "$D/work/beyond.mjs" "$E" "$OUT"
else pack "$T" "$@"; fi
