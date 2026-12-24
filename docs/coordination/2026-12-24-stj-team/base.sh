#!/bin/bash
# The common copy of St. Jasper's all four campus roles start from: main's map with the drafted landings on it, in the
# order of docs/map-briefs/st_johns/CAPACITY.md. Nothing in maps/ is touched.
#   bash docs/coordination/2026-12-24-stj-team/base.sh <folder for the copies> [your steps.json …]
# Writes 0-today.json, 1-front.json, 2-chapel.json, 3-pryce.json, 4-base.json (the common copy) and, with step lists of your
# own, 5-yours.json; then prints what each holds against the limits. Your own lists get the seeds 200, 201, … in their order
# (the seed makes the new ids: with one for all, two lists that both place something stopped with "ID already exists").
set -e
cd "$(dirname "$0")/../../.."
OUT=${1:?a folder for the copies}; shift; mkdir -p "$OUT"
B=docs/map-briefs/st_johns
RUN="node --experimental-transform-types --no-warnings"
step() { # <map in> <map out> <seed:list> …
  local from=$1 to=$2; shift 2
  cp "$from" "$to.tmp"
  for x in "$@"; do SEED=${x%%:*} $RUN tools/maps/apply-steps.ts "$to.tmp" "$to.tmp" "${x#*:}" > "$to.log" 2>&1 || { tail -3 "$to.log"; exit 1; }; done
  mv "$to.tmp" "$to"
}
cp maps/st_johns.json "$OUT/0-today.json"
step "$OUT/0-today.json" "$OUT/1-front.json" 31:$B/draft-old-buildings.json 61:$B/draft-capacity.json 101:$B/draft-room-pair.json 111:$B/draft-old-pieces-out.json 91:$B/draft-front-rooms.json
step "$OUT/1-front.json" "$OUT/2-chapel.json" 8:$B/draft-chapel-layout.json
step "$OUT/2-chapel.json" "$OUT/3-pryce.json" 11:$B/draft-pryce-hall.json
step "$OUT/3-pryce.json" "$OUT/4-base.json" 71:$B/draft-devarne-rooms.json
ALL=("$OUT"/0-today.json "$OUT"/1-front.json "$OUT"/2-chapel.json "$OUT"/3-pryce.json "$OUT"/4-base.json)
if [ $# -gt 0 ]; then
  OWN=(); for f in "$@"; do OWN+=("$((200 + ${#OWN[@]})):$f"); done
  step "$OUT/4-base.json" "$OUT/5-yours.json" "${OWN[@]}"
  ALL+=("$OUT/5-yours.json")
fi
$RUN docs/coordination/2026-12-24-stj-team/counts.ts "${ALL[@]}"
