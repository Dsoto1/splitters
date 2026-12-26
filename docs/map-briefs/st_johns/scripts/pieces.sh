#!/bin/bash
# pieces.sh <checkout> [patch...]: the third set of campus pieces, whole, in a checkout of main (about eight minutes, most of it one build and
# the whole content check; it takes a browser for the pictures, CHROMIUM). It commits nothing, and no map changes.
# Without names it takes headstones, corridor-paint, teacher-desk, room-ways, stair-end-window, stall-gaps, chapel-bulbs, painted-door, hall-doorway, hall-steps and chapel-skirting from
# patches/, in that order: the pieces the later landings need (landing.sh), so that those are steps only. With names, only those. room-ways needs
# teacher-desk under it, hall-steps goes over stair-end-window, no other patch needs another one; one that is there already (landing.sh takes stall-gaps along with Harlan Pryce,
# chapel-bulbs with the mends and painted-door with the walk, if they land first) is left out.
#   headstones      a row of three old headstones and a stone obelisk, in the churchyard's landing
#   corridor-paint  the corridors between the cadets' rooms take a colour, white until somebody paints them; no map paints them
#   teacher-desk    the classroom's desk stands across the corner; every classroom on the campus shows it at once
#   room-ways       the pupils' rows 1.03 m apart, two toilet stalls and the registrar's second desk, so that every body size gets in (the Athletics
#                   session's; positions only); the classrooms show it at once
#   stair-end-window  the halls' stair ends: a sash window over the door, in line with the one above, in the place of one wide bare pane; shows at once
#   stall-gaps      Harlan Pryce's new middle: two gaps beside the washrooms and a sofa that could hold a large body; on no map but the coverage map
#   chapel-bulbs    the chapel's side aisles keep their light without the bare bulb; shows at once
#   painted-door    the Painted Doors in smooth gloss paint (the Architecture session's); shows at once on one door of today's map and on the houses'
#   hall-doorway    Harlan Pryce's new middle: one doorway on each floor 5 cm over, so that its oak frame no longer draws a dark line up a cadet room's
#                   corner (the Athletics session's); shows at once in Harlan Pryce
#   chapel-skirting the chapel's front: the two jambs beside the stair towers go down to the floor, over a stub of pale skirting; shows at once
#   hall-steps      the halls' stair ends: steps in the campus's darker step stone, so that treads and risers can be told apart on Low; shows at once
# Only by its name, until lane A has read it:
#   tower-door      the Square Corner Tower's door in a round arch of stones instead of steps; shows at once at Aldergrove's corner and Brennock's west end
# Then pnpm content:rebuild (tables, the new pictures in MapMaker's palette, provenance, the whole content check), the three records the tests
# compare with (the tiles, the part index, the looks' colours) and the changelog's lines.
set -eo pipefail
T=$(cd "${1:?a checkout}" && pwd); shift; HERE=$(cd "$(dirname "$0")/.." && pwd); D=$(mktemp -d); P=("$@"); [ $# -gt 0 ] || P=(headstones corridor-paint teacher-desk room-ways stair-end-window stall-gaps chapel-bulbs painted-door hall-doorway hall-steps chapel-skirting)
cd "$T"; F="content tools/content packages/shared packages/client/public CHANGELOG.md docs/CONTENT_PIPELINE.md"
[ -z "$(git status --porcelain --untracked-files=no -- $F)" ] || { echo "STOPPED: content, tools/content, packages/shared, the client's public folder or the changelog already differ from the last commit"; exit 1; }
[ -n "$CHROMIUM" ] || [ ! -x /opt/pw-browsers/chromium ] || export CHROMIUM=/opt/pw-browsers/chromium
log() { LOG="${LOG:+$LOG
}- $1"; }
N=0
for p in "${P[@]}"; do
  # (room-ways lies over teacher-desk: with it in, teacher-desk no longer comes off by itself)
  [ $p != teacher-desk ] || ! git apply --check --reverse "$HERE/patches/room-ways.patch" 2> /dev/null || { echo "In this checkout already: patches/teacher-desk.patch, under room-ways.patch"; continue; }
  # (and hall-steps over stair-end-window)
  [ $p != stair-end-window ] || ! git apply --check --reverse "$HERE/patches/hall-steps.patch" 2> /dev/null || { echo "In this checkout already: patches/stair-end-window.patch, under hall-steps.patch"; continue; }
  if git apply --check --reverse --exclude='*.generated.ts' --exclude=docs/CONTENT_PIPELINE.md "$HERE/patches/$p.patch" 2> /dev/null; then echo "In this checkout already: patches/$p.patch"; continue; fi
  N=$((N+1)); git apply --exclude='*.generated.ts' "$HERE/patches/$p.patch" || { echo "STOPPED at patches/$p.patch; the ones before it are in this checkout"; exit 1; }
  echo "With it: patches/$p.patch"
  case $p in
    headstones) log "MapMaker: a Row of Old Headstones, three weathered stones in one piece, and an Old Stone Obelisk (Gothic).";;
    corridor-paint) log "MapMaker: the corridor between an academy hall's cadet rooms takes a colour with one click on its wall, both sides at once.";;
    teacher-desk) log "St. Jasper's Military Academy: the teacher's desks stand across the corner, with room behind them and to the board.";;
    room-ways) log "St. Jasper's Military Academy: the rows in the classrooms stand far enough apart for every body size.";;
    stair-end-window) log "MapMaker: the Stair End Bay has a sash window over its door, in line with the one above, instead of one wide bare pane; St. Jasper's halls show it.";;
    painted-door) log "MapMaker: the Painted Doors are in smooth gloss paint; on High the old one looked like scratched velvet.";;
    tower-door) log "MapMaker: the Square Corner Tower's door has a true round arch of stones; St. Jasper's two towers show it.";;
    hall-doorway) log "St. Jasper's Military Academy: no dark line up the corner of a cadet room beside Harlan Pryce's middle.";;
    hall-steps) log "St. Jasper's Military Academy: the steps of the halls' stairs can be told apart on Low.";;
    chapel-skirting) log "St. Jasper's Military Academy: no stub of pale skirting beside the chapel's two stair towers.";;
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
