#!/bin/bash
# pieces.sh <checkout> [patch...]: the third set of campus pieces, whole, in a checkout of main (about eight minutes, most of it one build and
# the whole content check; it takes a browser for the pictures, CHROMIUM). It commits nothing, and no map changes.
# Without names it takes headstones, corridor-paint, teacher-desk, stall-gaps and chapel-bulbs from patches/, in that order: the pieces the later
# landings need (landing.sh), so that those are steps only. With names, only those. No patch needs another one; one that is there already
# (landing.sh takes stall-gaps along with Harlan Pryce and chapel-bulbs with the mends, if they land first) is left out.
#   headstones      a row of three old headstones and a stone obelisk, in the churchyard's landing
#   corridor-paint  the corridors between the cadets' rooms take a colour, white until somebody paints them; no map paints them
#   teacher-desk    the classroom's desk stands across the corner; every classroom on the campus shows it at once
#   stall-gaps      Harlan Pryce's new middle: two gaps beside the washrooms and a sofa that could hold a large body; on no map but the coverage map
#   chapel-bulbs    the chapel's side aisles keep their light without the bare bulb; shows at once
# Then pnpm content:rebuild (tables, the new pictures in MapMaker's palette, provenance, the whole content check), the three records the tests
# compare with (the tiles, the part index, the looks' colours) and the changelog's lines.
set -eo pipefail
T=$(cd "${1:?a checkout}" && pwd); shift; HERE=$(cd "$(dirname "$0")/.." && pwd); D=$(mktemp -d); P=("$@"); [ $# -gt 0 ] || P=(headstones corridor-paint teacher-desk stall-gaps chapel-bulbs)
cd "$T"; F="content tools/content packages/shared packages/client/public CHANGELOG.md docs/CONTENT_PIPELINE.md"
[ -z "$(git status --porcelain --untracked-files=no -- $F)" ] || { echo "STOPPED: content, tools/content, packages/shared, the client's public folder or the changelog already differ from the last commit"; exit 1; }
[ -n "$CHROMIUM" ] || [ ! -x /opt/pw-browsers/chromium ] || export CHROMIUM=/opt/pw-browsers/chromium
log() { LOG="${LOG:+$LOG
}- $1"; }
N=0
for p in "${P[@]}"; do
  if git apply --check --reverse --exclude='*.generated.ts' --exclude=docs/CONTENT_PIPELINE.md "$HERE/patches/$p.patch" 2> /dev/null; then echo "In this checkout already: patches/$p.patch"; continue; fi
  N=$((N+1)); git apply --exclude='*.generated.ts' "$HERE/patches/$p.patch" || { echo "STOPPED at patches/$p.patch; the ones before it are in this checkout"; exit 1; }
  echo "With it: patches/$p.patch"
  case $p in
    headstones) log "MapMaker: a Row of Old Headstones, three weathered stones in one piece, and an Old Stone Obelisk (Gothic).";;
    corridor-paint) log "MapMaker: the corridor between an academy hall's cadet rooms takes a colour with one click on its wall, both sides at once.";;
    teacher-desk) log "St. Jasper's Military Academy: the teacher's desks stand across the corner, with room behind them and to the board.";;
    chapel-bulbs) log "St. Jasper's Military Academy: no bare bulbs in the chapel's side aisles; the light is the same.";;
  esac
done
[ $N -gt 0 ] || { echo "Nothing to add."; exit 0; }
t0=$(date +%s); pnpm content:rebuild > "$D/rebuild.log" 2>&1 || { echo "FAILED: pnpm content:rebuild ($D/rebuild.log)"; tail -8 "$D/rebuild.log"; exit 1; }
grep -aE "palette pictures? need|content OK" "$D/rebuild.log" | cut -c1-600; echo "pnpm content:rebuild took $(( $(date +%s) - t0 )) s"
V="node node_modules/vitest/vitest.mjs run --maxWorkers=1"
UPDATE_TILE_FIXTURE=1 $V packages/shared/test/tilesData.test.ts > "$D/tiles.log" 2>&1 || { echo "FAILED: the tiles' record"; tail -6 "$D/tiles.log"; exit 1; }
UPDATE_PART_INDEX=1 $V packages/shared/test/setPiecePartIndex.test.ts > "$D/index.log" 2>&1 || { echo "FAILED: the part index"; tail -6 "$D/index.log"; exit 1; }
node --experimental-transform-types --no-warnings tools/maps/paint-looks.ts --write > "$D/looks.log" 2>&1 || { echo "FAILED: paint-looks.ts --write"; tail -4 "$D/looks.log"; exit 1; }
[ -z "$LOG" ] || LOG="$LOG" python3 - <<'PY'
import os
s=open('CHANGELOG.md').read(); a='## Unreleased\n'; assert s.count(a)==1; open('CHANGELOG.md','w').write(s.replace(a,a+os.environ['LOG']+'\n'))
PY
rm -r "$D"; echo "In this checkout, not committed:"; git status --short -- $F
