#!/bin/bash
# The common copy of St. Jasper's all four campus roles start from: main's map with every finished list on it, in the order
# they go on the map. Nothing in maps/ is touched.
#   bash docs/coordination/2026-12-24-stj-team/base.sh <folder for the copies> [your steps.json …]
# Writes 0-today.json, one copy per building (1-front, 2-chapel, 3-pryce, 3-devarne, 3-gym, 3-halls), 4-base.json (the common
# copy, with the grounds) and, with step lists of your own, 5-yours.json; then prints what each holds against the limits. Every
# list has a seed of its own here (the seed makes the new ids: with one for all, two lists that both place something stop with
# "ID already exists"); yours get 200, 201, … in their order, so no list below may use a seed from 200 on.
# (Capacity's stages.ts reads the `step` lines below: one line a stage, $B or a path from the repository's root.)
set -e
cd "$(dirname "$0")/../../.."
OUT=${1:?a folder for the copies}; shift; mkdir -p "$OUT"
B=docs/map-briefs/st_johns
RUN="node --experimental-transform-types --no-warnings"
step() { # <map in> <map out> <seed:list> …
  local from=$1 to=$2; shift 2
  cp "$from" "$to.tmp"
  for x in "$@"; do SEED=${x%%:*} $RUN tools/maps/apply-steps.ts "$to.tmp" "$to.tmp" "${x#*:}" > "$to.log" 2>&1 || { echo "$x"; tail -3 "$to.log"; exit 1; }; done
  mv "$to.tmp" "$to"
}
cp maps/st_johns.json "$OUT/0-today.json"
step "$OUT/0-today.json" "$OUT/1-front.json" 31:$B/draft-old-buildings.json 61:$B/draft-capacity.json 101:$B/draft-room-pair.json 111:$B/draft-old-pieces-out.json 91:$B/draft-front-rooms.json 32:docs/verify/2026-12-24-stj-architecture/steps-front.json
step "$OUT/1-front.json" "$OUT/2-chapel.json" 8:$B/draft-chapel-layout.json 9:$B/draft-chapel-outside.json
step "$OUT/2-chapel.json" "$OUT/3-pryce.json" 11:$B/draft-pryce-hall.json 121:$B/draft-old-showers.json
step "$OUT/3-pryce.json" "$OUT/3-devarne.json" 71:$B/draft-devarne-rooms.json 72:docs/verify/2026-12-24-stj-architecture/steps-devarne-porch.json 73:docs/verify/2026-12-24-stj-architecture/steps-devarne-stair-head.json 74:docs/verify/2026-12-24-stj-architecture/steps-devarne-after-patches.json
step "$OUT/3-devarne.json" "$OUT/3-gym.json" 131:docs/verify/2026-12-24-stj-athletics/steps-ways.json 132:docs/verify/2026-12-24-stj-athletics/steps-gym-front.json 133:docs/verify/2026-12-24-stj-athletics/gym-starts-six.steps.json
step "$OUT/3-gym.json" "$OUT/3-halls.json" 51:$B/draft-brennock.json 81:$B/draft-aldergrove.json 41:$B/draft-wexcombe.json 42:$B/draft-lantern-hall.json 43:docs/verify/2026-12-24-stj-architecture/steps-clock-door.json 44:docs/verify/2026-12-24-stj-architecture/steps-lantern-timber.json
step "$OUT/3-halls.json" "$OUT/4-base.json" 141:docs/verify/2026-12-24-stj-architecture/steps-walks.json 142:docs/verify/2026-12-24-stj-architecture/steps-walk-gym.json 143:docs/verify/2026-12-24-stj-architecture/steps-beds-mulch.json 149:docs/verify/2026-12-24-stj-architecture/steps-beds-mulch-2.json 144:docs/verify/2026-12-24-stj-architecture/steps-beds-plants.json 145:docs/verify/2026-12-24-stj-architecture/steps-beds-flowers.json 146:docs/verify/2026-12-24-stj-architecture/steps-oak.json 147:docs/verify/2026-12-24-stj-architecture/steps-cairn-flowers.json 148:docs/verify/2026-12-24-stj-architecture/steps-gym-portal.json
ALL=("$OUT"/0-today.json "$OUT"/1-front.json "$OUT"/2-chapel.json "$OUT"/3-pryce.json "$OUT"/3-devarne.json "$OUT"/3-gym.json "$OUT"/3-halls.json "$OUT"/4-base.json)
if [ $# -gt 0 ]; then
  OWN=(); for f in "$@"; do OWN+=("$((200 + ${#OWN[@]})):$f"); done
  step "$OUT/4-base.json" "$OUT/5-yours.json" "${OWN[@]}"
  ALL+=("$OUT/5-yours.json")
fi
$RUN docs/coordination/2026-12-24-stj-team/counts.ts "${ALL[@]}"
