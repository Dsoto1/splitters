#!/bin/bash
# join-all.sh <checkout> <map> <out folder> [first stage]: every step list planned or proposed for St. Jasper's, from all four sessions, on one copy, in
# the order they would land; after each stage the counts against the limits (about 6 minutes from main's map). Nothing in the checkout changes.
#   bash docs/map-briefs/st_johns/scripts/join-all.sh <checkout> <checkout>/maps/st_johns.json /tmp/all          everything
#   bash docs/map-briefs/st_johns/scripts/join-all.sh <checkout> after-gym.json /tmp/all yard                     from a stage on
# The checkout needs the pieces the lists use: main since c986655dc with the third set (pieces.sh; or patches/headstones.patch for the yard and
# corridor-paint.patch for the corridors, then node tools/content/tiles.mjs, setpieces.mjs and kitprops.mjs), and patches/step-hint.patch (look-outs). A list that is refused is named and left out.
# The Architecture and the Athletics session's lists are read from their branches as fetched (git fetch first). Seeds: one a list, never twice.
# Each stage's map lies in the out folder as <number>-<stage>.json, the last one as end.json.
T=$(cd "${1:?a checkout}" && pwd); MAP=$(realpath "${2:?a map}"); mkdir -p "${3:?a folder for the copies}"; O=$(cd "$3" && pwd); FIRST=$4
HERE=$(cd "$(dirname "$0")" && pwd); R=$(git -C "$HERE" rev-parse --show-toplevel); D=$HERE/..; RUN="node --experimental-transform-types --no-warnings"
list() { case $1 in # own/…: this folder; arch/…, ath/…: the two sessions' pages on their branches
  own/*) cp "$D/draft-${1#*/}.json" "$O/list.json";;
  arch/*) git -C "$R" show "origin/wip/stj-architecture:docs/verify/2026-12-24-stj-architecture/steps-${1#*/}.json" > "$O/list.json";;
  ath/*) git -C "$R" show "origin/wip/stj-athletics:docs/verify/2026-12-24-stj-athletics/steps-${1#*/}.json" > "$O/list.json";; esac; }
K=0; cp "$MAP" "$O/end.json"; cd "$T" || exit 1
counts() { $RUN "$HERE/counts.mts" "$T" "$1" 2>&1 | sed -nE 's/.*"solid":([0-9]+).*"props":([0-9]+),"kinds":([0-9]+),"lights":([0-9]+).*/\1 \2 \3 \4/p' | head -1; }
say() { read -r b p k l <<< "$(counts "$O/end.json")"; d=$($RUN "$HERE/bars.mts" "$T" "$O/end.json" 2>/dev/null | awk '/^Draws/ {print $2}')
  over=""; [ "$b" -le 3000 ] && [ "$p" -le 1500 ] && [ "$k" -le 120 ] && [ "$l" -le 256 ] && [ "$d" -le 136 ] || over="  OVER A LIMIT"
  printf '%-12s %5s %5s %4s %4s %4s%s\n' "$1" "$b" "$p" "$k" "$l" "$d" "$over"; }
printf '%-12s %5s %5s %4s %4s %4s\n%-12s %5s %5s %4s %4s %4s\n' stage block props kind light draw "(limit)" 3000 1500 120 256 136; say start
stage() { local n=$1 x; shift; K=$((K+1)); [ -z "$FIRST" ] || [ "$FIRST" = "$n" ] || return 0; FIRST=""
  for x in "$@"; do list "${x#*:}" && SEED=${x%%:*} $RUN tools/maps/apply-steps.ts "$O/end.json" "$O/next.json" "$O/list.json" > "$O/last.log" 2>&1 && mv "$O/next.json" "$O/end.json" || echo "  REFUSED, left out: ${x#*:}: $(grep -v '^ *at \|^$' "$O/last.log" | tail -2 | tr '\n' ' ' | cut -c1-240)"; done
  cp "$O/end.json" "$O/$(printf %02d $K)-$n.json"; say "$n"; }
# Approved, in the owner's order.
stage front 31:own/old-buildings 61:own/capacity 101:own/room-pair 91:own/front-rooms 32:own/rectory-windows 33:own/front-two-cars
stage pryce 11:own/pryce-hall 121:own/old-showers 122:own/old-showers-pool
stage mends 157:own/small-mends
[ ! -f packages/shared/src/map/pathJoins.ts ] || stage lamp 158:own/lamp-down # where the paths join (PATH-JUNCTIONS)
stage walk 159:own/front-walk
stage backdoors 226:own/front-back-doors
stage prycewalk 231:own/pryce-walk 234:own/front-belfry # (232, the ceiling lamps: made again)
# Ready or drafted, in the order of the lead's message of 25 December, 19:46 UTC; each waiting for the owner's yes but the drill course, which has it
# (it lands with the rappelling tower). Not here: arch/cairn-bed (219), which needs the Architecture session's island-bed.patch.
stage devarne 71:own/devarne-rooms 72:own/devarne-porch 73:own/devarne-stair-head 74:own/devarne-after-patches 75:own/devarne-lawn
stage brennock 51:own/brennock
stage aldergrove 81:own/aldergrove
stage wexcombe 41:own/wexcombe 43:own/clock-door
stage lantern 42:own/lantern-hall 44:own/lantern-timber
stage gym 123:own/old-showers-pool-off 131:own/gym-ways 132:own/gym-stone
stage gym-flag 133:own/gym-flag
stage gym-maples 134:own/gym-maples
stage walks 141:arch/walks 142:arch/walk-gym 146:arch/oak
stage beds 143:arch/beds-mulch 149:arch/beds-mulch-2 144:arch/beds-plants 145:arch/beds-flowers 147:arch/cairn-flowers 148:arch/gym-portal
stage roads 201:arch/roads
stage post-office 203:arch/post-office 206:arch/post-office-drives
stage planting 204:arch/planting
stage places 207:arch/places 208:arch/places-planting
[ ! -f packages/shared/src/map/pathJoins.ts ] || stage front-walks 214:arch/front-walks # with the path step of the same branch (PATH-STEP)
stage yard 34:own/churchyard
stage gate 228:own/north-east-gate
stage drill 205:arch/drill 209:arch/places-field-walls
# Proposals.
stage colours 135:own/hall-colours
stage corridors 136:own/corridor-colours
stage roof-stair 151:own/wexcombe-roof-stair
stage indoors 137:ath/gym-lines 211:ath/inside-pryce-ravelstone 212:ath/inside-gym 213:ath/inside-brennock 214:ath/inside-wexcombe 215:ath/inside-lantern-hall 210:arch/places-lantern-door 216:ath/inside-wexcombe-arch 217:ath/inside-gym-office
stage stair-halls 233:ath/pryce-stair-halls
stage washrooms 221:ath/washroom-wexcombe 222:ath/washroom-aldergrove 223:ath/washroom-pryce 224:ath/washroom-brennock 225:ath/washroom-wexcombe-lamps
stage starts 155:own/starts-down
stage look-outs 154:own/lookouts
rm -f "$O/list.json" "$O/next.json" "$O/last.log"
